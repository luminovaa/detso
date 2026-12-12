import { Request, Response } from 'express';
import { Detso_Role, Prisma } from '@prisma/client';
import {
  asyncHandler,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ValidationError,
} from '../../utils/error-handler';
import { updateScheduleSchema } from './validation/validation.schedule';
import { prisma } from '../../utils/prisma';
import { responseData } from '../../utils/response-handler';
import { getParam, trimOrNull } from '../../utils/request.utils';
import {
  cleanupMulterFiles,
  extractMulterFiles,
  getUploadedFileInfo,
  mapUploadedFiles,
} from '../../config/upload-file';
import { log } from '../../config/logger.config';
import { PROJECT_MAX_TOTAL_PHOTOS } from '../project/project.helper';
import { formatSchedule, SCHEDULE_INCLUDE } from './schedule.helper';

export const editSchedule = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const rawImageFiles = extractMulterFiles(req, ['image']);
  const rawPhotoFiles = extractMulterFiles(req, ['photos']);
  const allRawFiles = [...rawImageFiles, ...rawPhotoFiles];
  const cleanupAllFiles = () => cleanupMulterFiles(allRawFiles);

  const user = req.user;
  if (!user || !user.tenant_id) {
    await cleanupAllFiles();
    throw new AuthenticationError('Sesi tidak valid atau Tenant ID tidak ditemukan');
  }
  const tenant_id = user.tenant_id;
  const scheduleId = getParam(req.params.id);

  const uploadedImage = rawImageFiles[0]
    ? getUploadedFileInfo(rawImageFiles[0], 'storage/public/schedules')
    : undefined;
  const uploadedProjectPhotos = mapUploadedFiles(rawPhotoFiles, 'storage/public/projects');

  const validationResult = updateScheduleSchema.safeParse({
    ...req.body,
    image: uploadedImage?.path,
  });

  if (!validationResult.success) {
    await cleanupAllFiles();
    throw new ValidationError('Validasi gagal', validationResult.error.issues);
  }

  const {
    technician_id,
    start_time,
    end_time,
    title,
    status,
    notes,
    ticket_id: rawTicketId,
    project_id: rawProjectId,
    complete_project,
    image,
  } = validationResult.data;

  const normalizedTicketId = rawTicketId === undefined ? undefined : trimOrNull(rawTicketId);
  const normalizedProjectId = rawProjectId === undefined ? undefined : trimOrNull(rawProjectId);

  const existingSchedule = await prisma.detso_Work_Schedule.findFirst({
    where: {
      id: scheduleId,
      tenant_id,
    },
    include: {
      technician: true,
      ticket: true,
      project: {
        select: { id: true, deleted_at: true },
      },
    },
  });

  if (!existingSchedule) {
    await cleanupAllFiles();
    throw new NotFoundError('Schedule tidak ditemukan atau akses ditolak');
  }

  if (user.role === Detso_Role.TENANT_TEKNISI) {
    if (existingSchedule.technician_id !== user.id) {
      await cleanupAllFiles();
      throw new AuthorizationError('Anda hanya dapat menyelesaikan jadwal milik Anda sendiri');
    }

    const attemptsDisallowedFieldChange =
      technician_id !== undefined ||
      normalizedTicketId !== undefined ||
      normalizedProjectId !== undefined ||
      start_time !== undefined ||
      title !== undefined ||
      (status !== undefined && status !== 'COMPLETED');

    if (attemptsDisallowedFieldChange) {
      await cleanupAllFiles();
      throw new AuthorizationError('Teknisi hanya diperbolehkan menandai jadwal selesai');
    }
  } else if (user.role === Detso_Role.TENANT_ADMIN) {
    if (existingSchedule.project_id !== null || normalizedProjectId !== undefined) {
      await cleanupAllFiles();
      throw new AuthorizationError('Admin tidak memiliki akses ke jadwal project');
    }
  } else if (
    normalizedProjectId !== undefined &&
    normalizedProjectId !== existingSchedule.project_id &&
    user.role !== Detso_Role.TENANT_OWNER
  ) {
    await cleanupAllFiles();
    throw new AuthorizationError('Hanya Owner yang dapat menautkan jadwal ke project');
  }

  const effectiveTicketId =
    normalizedTicketId !== undefined ? normalizedTicketId : existingSchedule.ticket_id;
  const effectiveProjectId =
    normalizedProjectId !== undefined ? normalizedProjectId : existingSchedule.project_id;

  if (effectiveTicketId && effectiveProjectId) {
    await cleanupAllFiles();
    throw new ValidationError('Jadwal hanya dapat terhubung ke Tiket atau Project, tidak keduanya');
  }

  if (uploadedProjectPhotos.length > 0 && !effectiveProjectId) {
    await cleanupAllFiles();
    throw new ValidationError('Upload multi-foto hanya didukung untuk jadwal yang terhubung ke Project');
  }

  if (technician_id && technician_id !== existingSchedule.technician_id) {
    const technician = await prisma.detso_User.findFirst({
      where: {
        id: technician_id,
        tenant_id,
        deleted_at: null,
      },
    });

    if (!technician) {
      await cleanupAllFiles();
      throw new NotFoundError('Teknisi tidak ditemukan di data perusahaan Anda');
    }
  }

  if (normalizedTicketId !== undefined && normalizedTicketId !== existingSchedule.ticket_id) {
    if (normalizedTicketId) {
      const ticket = await prisma.detso_Ticket.findFirst({
        where: {
          id: normalizedTicketId,
          tenant_id,
          deleted_at: null,
        },
      });

      if (!ticket) {
        await cleanupAllFiles();
        throw new NotFoundError('Tiket tidak ditemukan');
      }

      const existingTicketSchedule = await prisma.detso_Work_Schedule.findFirst({
        where: {
          ticket_id: normalizedTicketId,
          tenant_id,
          id: { not: scheduleId },
        },
      });

      if (existingTicketSchedule) {
        await cleanupAllFiles();
        throw new ValidationError('Tiket sudah memiliki jadwal lain');
      }
    }
  }

  if (normalizedProjectId !== undefined && normalizedProjectId !== existingSchedule.project_id) {
    if (normalizedProjectId) {
      const project = await prisma.detso_Project.findFirst({
        where: {
          id: normalizedProjectId,
          tenant_id,
          deleted_at: null,
        },
      });

      if (!project) {
        await cleanupAllFiles();
        throw new NotFoundError('Project tidak ditemukan');
      }
    }
  }

  const needsProjectSync =
    Boolean(effectiveProjectId) &&
    (uploadedProjectPhotos.length > 0 || (status === 'COMPLETED' && Boolean(complete_project)));
  const useSerializable = Boolean(effectiveProjectId && uploadedProjectPhotos.length > 0);

  let updatedSchedule;
  try {
    updatedSchedule = await prisma.$transaction(
      async (tx) => {
        if (needsProjectSync && effectiveProjectId) {
          const activeProject = await tx.detso_Project.findFirst({
            where: {
              id: effectiveProjectId,
              tenant_id,
              deleted_at: null,
            },
            include: {
              photos: { select: { id: true } },
            },
          });

          if (!activeProject) {
            throw new NotFoundError('Project tidak ditemukan atau sudah dihapus');
          }

          if (uploadedProjectPhotos.length > 0) {
            if (
              activeProject.photos.length + uploadedProjectPhotos.length >
              PROJECT_MAX_TOTAL_PHOTOS
            ) {
              throw new ValidationError(
                `Maksimal total ${PROJECT_MAX_TOTAL_PHOTOS} foto dokumentasi per project`,
              );
            }

            await tx.detso_Project_Photo.createMany({
              data: uploadedProjectPhotos.map((photo) => ({
                project_id: effectiveProjectId,
                photo_url: photo.path,
                uploaded_by: user.id,
              })),
            });
          }

          if (status === 'COMPLETED' && complete_project) {
            await tx.detso_Project.update({
              where: { id: effectiveProjectId },
              data: {
                status: 'COMPLETED',
                updated_at: new Date(),
              },
            });
          }
        }

        const schedule = await tx.detso_Work_Schedule.update({
          where: { id: scheduleId },
          data: {
            title: title !== undefined ? trimOrNull(title) : undefined,
            technician_id: technician_id !== undefined ? technician_id : undefined,
            start_time: start_time ? new Date(start_time) : undefined,
            end_time: end_time !== undefined ? (end_time ? new Date(end_time) : null) : undefined,
            status: status !== undefined ? status : undefined,
            notes: notes !== undefined ? trimOrNull(notes) : undefined,
            ticket_id: normalizedTicketId !== undefined ? normalizedTicketId : undefined,
            project_id: normalizedProjectId !== undefined ? normalizedProjectId : undefined,
            image: image !== undefined ? image : undefined,
            updated_at: new Date(),
          },
          include: SCHEDULE_INCLUDE,
        });

        if (normalizedTicketId !== undefined && normalizedTicketId !== existingSchedule.ticket_id) {
          if (normalizedTicketId) {
            await tx.detso_Ticket.update({
              where: { id: normalizedTicketId },
              data: {
                assigned_to: technician_id || existingSchedule.technician_id,
                updated_at: new Date(),
              },
            });

            await tx.detso_Ticket_History.create({
              data: {
                ticket_id: normalizedTicketId,
                action: 'ASSIGNED',
                description: 'Tiket ditugaskan kepada teknisi melalui update schedule',
                created_by: user.id,
                created_at: new Date(),
              },
            });
          }

          if (existingSchedule.ticket_id) {
            await tx.detso_Ticket.update({
              where: { id: existingSchedule.ticket_id },
              data: {
                assigned_to: null,
                updated_at: new Date(),
              },
            });
          }
        } else if (
          normalizedTicketId === undefined ||
          normalizedTicketId === existingSchedule.ticket_id
        ) {
          const currentTicketId = existingSchedule.ticket_id;
          if (
            currentTicketId &&
            technician_id &&
            technician_id !== existingSchedule.technician_id
          ) {
            await tx.detso_Ticket.update({
              where: { id: currentTicketId },
              data: {
                assigned_to: technician_id,
                updated_at: new Date(),
              },
            });

            await tx.detso_Ticket_History.create({
              data: {
                ticket_id: currentTicketId,
                action: 'ASSIGNED',
                description: 'Teknisi diubah dari jadwal kerja',
                created_by: user.id,
                created_at: new Date(),
              },
            });
          }
        }

        const activeTicketId = schedule.ticket_id || existingSchedule.ticket_id;
        if (activeTicketId && status && status !== existingSchedule.status) {
          await tx.detso_Ticket_History.create({
            data: {
              ticket_id: activeTicketId,
              action: 'STATUS_CHANGED',
              description: `Status schedule diubah menjadi ${status}`,
              created_by: user.id,
              created_at: new Date(),
            },
          });
        }

        return schedule;
      },
      useSerializable ? { isolationLevel: Prisma.TransactionIsolationLevel.Serializable } : undefined,
    );
  } catch (error) {
    log.error('Gagal memperbarui jadwal kerja', { scheduleId, error });
    await cleanupAllFiles();
    throw error;
  }

  responseData(res, 200, 'Schedule berhasil diperbarui', formatSchedule(updatedSchedule, user.role));
});
