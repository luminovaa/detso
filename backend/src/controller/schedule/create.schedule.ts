import { Request, Response } from 'express';
import { Detso_Role } from '@prisma/client';
import {
  asyncHandler,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ValidationError,
} from '../../utils/error-handler';
import { responseData } from '../../utils/response-handler';
import { prisma } from '../../utils/prisma';
import { trimOrNull } from '../../utils/request.utils';
import { createWorkScheduleSchema } from './validation/validation.schedule';
import { formatSchedule, SCHEDULE_INCLUDE } from './schedule.helper';

export const createWorkSchedule = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const user = req.user;
  if (!user || !user.tenant_id) {
    throw new AuthenticationError('Sesi tidak valid atau Tenant ID tidak ditemukan');
  }
  const tenant_id = user.tenant_id;

  const validationResult = createWorkScheduleSchema.safeParse(req.body);
  if (!validationResult.success) {
    throw new ValidationError('Validasi gagal', validationResult.error.issues);
  }

  const {
    technician_id,
    start_time,
    end_time,
    status,
    notes,
    title,
    ticket_id: rawTicketId,
    project_id: rawProjectId,
  } = validationResult.data;

  const ticket_id = trimOrNull(rawTicketId);
  const project_id = trimOrNull(rawProjectId);

  if (ticket_id && project_id) {
    throw new ValidationError('Jadwal hanya dapat terhubung ke Tiket atau Project, tidak keduanya');
  }

  const technician = await prisma.detso_User.findFirst({
    where: {
      id: technician_id,
      tenant_id,
      deleted_at: null,
    },
  });

  if (!technician) {
    throw new NotFoundError('Teknisi tidak ditemukan atau bukan dari divisi Anda');
  }

  if (ticket_id) {
    const ticket = await prisma.detso_Ticket.findFirst({
      where: {
        id: ticket_id,
        tenant_id,
        deleted_at: null,
      },
    });

    if (!ticket) {
      throw new NotFoundError('Tiket tidak ditemukan');
    }

    const existingSchedule = await prisma.detso_Work_Schedule.findUnique({
      where: { ticket_id },
    });

    if (existingSchedule) {
      throw new ValidationError('Tiket ini sudah dijadwalkan sebelumnya');
    }
  }

  if (project_id) {
    if (user.role !== Detso_Role.TENANT_OWNER) {
      throw new AuthorizationError('Hanya Owner yang dapat menautkan jadwal ke project');
    }

    const project = await prisma.detso_Project.findFirst({
      where: {
        id: project_id,
        tenant_id,
        deleted_at: null,
      },
    });

    if (!project) {
      throw new NotFoundError('Project tidak ditemukan');
    }
  }

  const schedule = await prisma.detso_Work_Schedule.create({
    data: {
      tenant_id,
      title: trimOrNull(title),
      technician_id,
      start_time: new Date(start_time),
      end_time: end_time ? new Date(end_time) : null,
      status,
      notes: trimOrNull(notes),
      ticket_id,
      project_id,
      created_at: new Date(),
    },
    include: SCHEDULE_INCLUDE,
  });

  responseData(res, 201, 'Jadwal kerja berhasil dibuat', formatSchedule(schedule, user.role));
});
