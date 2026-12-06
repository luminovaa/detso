import { Request, Response } from 'express';
import { asyncHandler, NotFoundError, ValidationError, AuthenticationError } from '../../utils/error-handler';
import { responseData } from '../../utils/response-handler';
import { updateTicketSchema, updateTicketStatusSchema } from './validation/validation.ticket';
import { prisma } from '../../utils/prisma';
import { Detso_Role, Prisma, TicketAction } from '@prisma/client';
import {
    cleanupMulterFiles,
    extractMulterFiles,
    mapUploadedFiles,
} from '../../config/upload-file';
import { getParam, trimOrNull } from '../../utils/request.utils';
import { formatHistoryImages } from './ticket-image.helper';

export const editTicket = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const rawFiles = extractMulterFiles(req, ['images', 'image']);
    const cleanupUploadedFile = () => cleanupMulterFiles(rawFiles);

    // [NEW] 1. Ambil tenant_id
    const user = req.user;
    if (!user || !user.tenant_id) {
        await cleanupUploadedFile();
        throw new AuthenticationError('Sesi tidak valid atau Tenant ID tidak ditemukan');
    }
    const tenant_id = user.tenant_id;

    const id = getParam(req.params.id);
    const uploadedImages = mapUploadedFiles(rawFiles, 'storage/public/tickets');
    const uploadedImage = uploadedImages[0];

    const validationResult = updateTicketSchema.safeParse({
        ...req.body,
        image: uploadedImage?.path
    });

    if (!validationResult.success) {
        await cleanupUploadedFile();
        throw new ValidationError('Validasi gagal', validationResult.error.issues);
    }

    const {
        title, description, priority, type, status, assigned_to, service_id: rawServiceId, resolved_at, image
    } = validationResult.data;

    const isTeknisi = user.role === Detso_Role.TENANT_TEKNISI;
    // TENANT_TEKNISI hanya boleh mengedit tiket yang ditugaskan ke dirinya dan tidak boleh mengubah penugasan
    const effectiveAssignedTo = isTeknisi
        ? undefined
        : assigned_to === undefined
            ? undefined
            : trimOrNull(assigned_to);
    const service_id = rawServiceId === undefined ? undefined : trimOrNull(rawServiceId);
    const normalizedDescription = description === undefined ? undefined : description ?? '';
    const updated_by = user.id;

    // [NEW] 2. Cari Tiket dengan Filter Tenant (+ assigned_to bila TENANT_TEKNISI)
    const existingTicket = await prisma.detso_Ticket.findFirst({
        where: {
            id,
            tenant_id: tenant_id, // <--- Filter Tenant
            ...(isTeknisi ? { assigned_to: user.id } : {}),
            deleted_at: null
        },
        include: {
            technician: effectiveAssignedTo ? {
                select: { id: true, username: true }
            } : undefined
        }
    });

    if (!existingTicket) {
        await cleanupUploadedFile();
        throw new NotFoundError('Ticket tidak ditemukan atau akses ditolak');
    }

    // [NEW] 3. Validasi Service Baru (Wajib milik Tenant ini)
    if (service_id) {
        const service = await prisma.detso_Service_Connection.findFirst({
            where: {
                id: service_id,
                tenant_id: tenant_id, // <--- Filter Tenant
                deleted_at: null
            }
        });

        if (!service) {
            await cleanupUploadedFile();
            throw new NotFoundError('Layanan tidak ditemukan');
        }

        // Validasi tambahan: Layanan harus milik customer yang sama
        if (service.customer_id !== existingTicket.customer_id) {
            await cleanupUploadedFile();
            throw new ValidationError('Layanan tidak dimiliki oleh customer ini');
        }
    }

    // [NEW] 4. Validasi Teknisi Baru (Wajib Karyawan Tenant ini)
    if (effectiveAssignedTo) {
        const technician = await prisma.detso_User.findFirst({
            where: {
                id: effectiveAssignedTo,
                tenant_id: tenant_id, // <--- Filter Tenant
                deleted_at: null
            }
        });

        if (!technician) {
            await cleanupUploadedFile();
            throw new NotFoundError('Teknisi tidak ditemukan di perusahaan Anda');
        }
    }

    try {
        const result = await prisma.$transaction(async (tx) => {
            const historyEntries: {
                action: TicketAction;
                description: string;
                image?: string;
                images?: string[];
            }[] = [];
            const updateData: Prisma.Detso_TicketUncheckedUpdateInput = {
                updated_at: new Date()
            };

            // --- Logic Deteksi Perubahan (Sama seperti sebelumnya) ---
            if (title !== undefined && title !== existingTicket.title) {
                updateData.title = title;
                historyEntries.push({
                    action: 'UPDATED' as const,
                    description: `Judul diubah dari "${existingTicket.title}" menjadi "${title}"`
                });
            }

            if (normalizedDescription !== undefined && normalizedDescription !== existingTicket.description) {
                updateData.description = normalizedDescription;
                historyEntries.push({
                    action: 'UPDATED' as const,
                    description: `Deskripsi diubah`
                });
            }

            if (priority !== undefined && priority !== existingTicket.priority) {
                updateData.priority = priority;
                historyEntries.push({
                    action: 'PRIORITY_CHANGED' as const,
                    description: `Priority diubah dari ${existingTicket.priority} menjadi ${priority}`
                });
            }
            if (type !== undefined && type !== existingTicket.type) {
                updateData.type = type;
                historyEntries.push({
                    action: 'UPDATED' as const,
                    description: `Tipe diubah dari ${existingTicket.type} menjadi ${type}`
                });
            }

            if (service_id !== undefined && service_id !== existingTicket.service_id) {
                updateData.service_id = service_id;
                historyEntries.push({
                    action: 'UPDATED' as const,
                    description: `Layanan diubah`
                });
            }

            // Logic Status Change
            if (status !== undefined && status !== existingTicket.status) {
                updateData.status = status;

                if (status === 'RESOLVED' || status === 'CLOSED') {
                    updateData.resolved_at = new Date();
                } else if (status === 'OPEN' && existingTicket.status === 'CLOSED') {
                    updateData.resolved_at = null;
                }

                let action: TicketAction = 'STATUS_CHANGED';
                let descriptionText = `Status diubah dari ${existingTicket.status} menjadi ${status}`;

                if (status === 'CLOSED' && existingTicket.status !== 'CLOSED') {
                    action = 'CLOSED';
                    descriptionText = `Ticket ditutup`;
                } else if (status === 'RESOLVED' && existingTicket.status !== 'RESOLVED') {
                    action = 'RESOLVED';
                    descriptionText = `Ticket diselesaikan`;
                } else if (status === 'OPEN' && existingTicket.status === 'CLOSED') {
                    action = 'REOPENED';
                    descriptionText = `Ticket dibuka kembali`;
                }

                const historyEntry: {
                    action: TicketAction;
                    description: string;
                    image?: string;
                    images?: string[];
                } = {
                    action,
                    description: descriptionText
                };

                if ((status === 'RESOLVED' || status === 'CLOSED') && uploadedImages.length > 0) {
                    historyEntry.image = uploadedImages[0].path;
                    historyEntry.images = uploadedImages.map((img) => img.path);
                } else if ((status === 'RESOLVED' || status === 'CLOSED') && image) {
                    historyEntry.image = image;
                    historyEntry.images = [image];
                }
                historyEntries.push(historyEntry);

                // Auto Complete Schedule
                if (status === 'RESOLVED' || status === 'CLOSED') {
                    await tx.detso_Work_Schedule.updateMany({
                        where: { ticket_id: id }, // Aman karena ticket_id sudah divalidasi milik tenant di atas
                        data: {
                            status: 'COMPLETED',
                            end_time: new Date(),
                            updated_at: new Date()
                        }
                    });
                }
            }

            // Logic Assignment Technician
            if (effectiveAssignedTo !== undefined && effectiveAssignedTo !== existingTicket.assigned_to) {
                updateData.assigned_to = effectiveAssignedTo;

                if (effectiveAssignedTo) {
                    historyEntries.push({
                        action: 'ASSIGNED' as const,
                        description: `Ticket ditugaskan kepada teknisi baru`
                    });

                    // Update or Create Schedule
                    const existingSchedule = await tx.detso_Work_Schedule.findFirst({
                        where: { ticket_id: id }
                    });

                    if (existingSchedule) {
                        await tx.detso_Work_Schedule.update({
                            where: { id: existingSchedule.id },
                            data: {
                                technician_id: effectiveAssignedTo,
                                updated_at: new Date()
                            }
                        });
                    } else {
                        // [NEW] 5. Inject Tenant ID saat buat jadwal baru
                        await tx.detso_Work_Schedule.create({
                            data: {
                                tenant_id: tenant_id, // <--- INJECT (PENTING)
                                technician_id: effectiveAssignedTo,
                                ticket_id: id,
                                start_time: new Date(),
                                status: 'SCHEDULED'
                            }
                        });
                    }
                } else {
                    // Unassign
                    historyEntries.push({
                        action: 'UPDATED' as const,
                        description: `Penugasan teknisi dihapus`
                    });

                    await tx.detso_Work_Schedule.deleteMany({
                        where: { ticket_id: id }
                    });
                }
            }

            if (resolved_at !== undefined) {
                updateData.resolved_at = resolved_at ? new Date(resolved_at) : null;
            }

            const updatedTicket = await tx.detso_Ticket.update({
                where: { id },
                data: updateData,
                include: {
                    customer: { select: { id: true, name: true, phone: true } },
                    service: { select: { id: true, id_pel: true, package_name: true } },
                    technician: effectiveAssignedTo !== undefined ? {
                        select: { id: true, username: true, profile: { select: { full_name: true } } }
                    } : undefined
                }
            });

            const createdHistories = await Promise.all(
                historyEntries.map(entry =>
                    tx.detso_Ticket_History.create({
                        data: {
                            ticket_id: id,
                            action: entry.action,
                            description: entry.description,
                            image: entry.image || null,
                            created_by: updated_by || null,
                            created_at: new Date(),
                            images: entry.images && entry.images.length > 0
                                ? {
                                    create: entry.images.map((url) => ({ image_url: url })),
                                }
                                : undefined,
                        },
                        include: {
                            images: {
                                select: { id: true, image_url: true },
                            },
                        },
                    })
                )
            );

            return { ticket: updatedTicket, histories: createdHistories };
        });

        const willAttachStatusImages =
            status !== undefined &&
            status !== existingTicket.status &&
            (status === 'RESOLVED' || status === 'CLOSED');
        if (!willAttachStatusImages && rawFiles.length > 0) {
            await cleanupUploadedFile();
        }

        responseData(res, 200, 'Ticket berhasil diperbarui', {
            ticket: result.ticket,
            history: result.histories.map(h => ({
                ...h,
                ...formatHistoryImages(h),
            }))
        });

    } catch (error) {
        await cleanupUploadedFile();
        throw error;
    }
});

export const updateTicketStatus = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const rawFiles = extractMulterFiles(req, ['images', 'image']);
    const cleanupUploadedFile = () => cleanupMulterFiles(rawFiles);

    // [NEW] 1. Ambil tenant_id
    const user = req.user;
    if (!user || !user.tenant_id) {
        await cleanupUploadedFile();
        throw new AuthenticationError('Sesi tidak valid');
    }
    const tenant_id = user.tenant_id;

    const id = getParam(req.params.id);
    const validationResult = updateTicketStatusSchema.safeParse(req.body);
    if (!validationResult.success) {
        await cleanupUploadedFile();
        throw new ValidationError('Status tidak valid', validationResult.error.issues);
    }

    const { status, description: rawNote, notes: rawLegacyNote } = validationResult.data;
    const customNote = trimOrNull(rawNote ?? rawLegacyNote);
    const updated_by = user.id;

    const uploadedImages = mapUploadedFiles(rawFiles, 'storage/public/tickets');

    if (status !== 'RESOLVED' && status !== 'CLOSED' && rawFiles.length > 0) {
        await cleanupUploadedFile();
    }

    // [NEW] 2. Cari Tiket dengan Filter Tenant (+ assigned_to bila TENANT_TEKNISI)
    const existingTicket = await prisma.detso_Ticket.findFirst({
        where: {
            id,
            tenant_id: tenant_id, // <--- Filter Tenant
            ...(user.role === Detso_Role.TENANT_TEKNISI ? { assigned_to: user.id } : {}),
            deleted_at: null
        }
    });

    if (!existingTicket) {
        await cleanupUploadedFile();
        throw new NotFoundError('Ticket tidak ditemukan');
    }

    try {
        const result = await prisma.$transaction(async (tx) => {
            const updateData: Prisma.Detso_TicketUncheckedUpdateInput = {
                status,
                updated_at: new Date()
            };

            let action: TicketAction = 'STATUS_CHANGED';
            let description = `Status diubah dari ${existingTicket.status} menjadi ${status}`;

            if (status === 'RESOLVED' || status === 'CLOSED') {
                updateData.resolved_at = new Date();
            }

            if (status === 'CLOSED' && existingTicket.status !== 'CLOSED') {
                action = 'CLOSED';
                description = 'Ticket ditutup';
            } else if (status === 'RESOLVED' && existingTicket.status !== 'RESOLVED') {
                action = 'RESOLVED';
                description = 'Ticket diselesaikan';
            } else if (status === 'OPEN' && existingTicket.status === 'CLOSED') {
                action = 'REOPENED';
                description = 'Ticket dibuka kembali';
                updateData.resolved_at = null;
            }

            if (customNote) {
                description = `${description}: ${customNote}`;
            }

            const updatedTicket = await tx.detso_Ticket.update({
                where: { id },
                data: updateData,
                include: {
                    customer: { select: { name: true, phone: true } },
                    technician: { select: { username: true } }
                }
            });

            if (status === 'RESOLVED' || status === 'CLOSED') {
                await tx.detso_Work_Schedule.updateMany({
                    where: { ticket_id: id },
                    data: {
                        status: 'COMPLETED',
                        end_time: new Date(),
                        updated_at: new Date()
                    }
                });
            }

            const historyData: Prisma.Detso_Ticket_HistoryUncheckedCreateInput = {
                ticket_id: id,
                action,
                description,
                created_by: updated_by || null,
                created_at: new Date()
            };

            if ((status === 'RESOLVED' || status === 'CLOSED') && uploadedImages.length > 0) {
                historyData.image = uploadedImages[0].path;
                historyData.images = {
                    create: uploadedImages.map((img) => ({ image_url: img.path })),
                };
            }

            const history = await tx.detso_Ticket_History.create({
                data: historyData,
                include: {
                    images: {
                        select: { id: true, image_url: true },
                    },
                },
            });

            return { ticket: updatedTicket, history };
        });

        responseData(res, 200, `Status ticket berhasil diubah menjadi ${status}`, {
            ticket: result.ticket,
            history: {
                ...result.history,
                ...formatHistoryImages(result.history),
            }
        });

    } catch (error) {
        await cleanupUploadedFile();
        throw error;
    }
});