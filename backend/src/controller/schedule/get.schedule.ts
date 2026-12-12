import { Request, Response } from 'express';
import { Detso_Role, Prisma } from '@prisma/client';
import {
  asyncHandler,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ValidationError,
} from '../../utils/error-handler';
import { scheduleFilterSchema } from './validation/validation.schedule';
import { prisma } from '../../utils/prisma';
import { formatWIB } from '../../utils/time-fromat';
import { responseData } from '../../utils/response-handler';
import { getParam } from '../../utils/request.utils';
import { formatSchedule, SCHEDULE_INCLUDE } from './schedule.helper';

export const getAllSchedules = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const user = req.user;
  if (!user || !user.tenant_id) {
    throw new AuthenticationError('Sesi tidak valid atau Tenant ID tidak ditemukan');
  }
  const tenant_id = user.tenant_id;

  const queryParams = {
    ...req.query,
    ...req.params,
  };

  const validationResult = scheduleFilterSchema.safeParse(queryParams);
  if (!validationResult.success) {
    throw new ValidationError('Validasi gagal', validationResult.error.issues);
  }

  const { month, year, technician_id, status, project_id } = validationResult.data;

  if (project_id && user.role === Detso_Role.TENANT_ADMIN) {
    throw new AuthorizationError('Admin tidak memiliki akses filter project');
  }

  const currentDate = new Date();
  const targetMonth = month || currentDate.getMonth() + 1;
  const targetYear = year || currentDate.getFullYear();

  const startDate = new Date(targetYear, targetMonth - 1, 1);
  const endDate = new Date(targetYear, targetMonth, 0, 23, 59, 59);

  const effectiveTechnicianId =
    user.role === Detso_Role.TENANT_TEKNISI ? user.id : technician_id;

  const baseStatWhere: Prisma.Detso_Work_ScheduleWhereInput = {
    tenant_id,
    start_time: {
      gte: startDate,
      lte: endDate,
    },
    ...(effectiveTechnicianId ? { technician_id: effectiveTechnicianId } : {}),
    ...(project_id ? { project_id } : {}),
  };

  const whereClause: Prisma.Detso_Work_ScheduleWhereInput = {
    ...baseStatWhere,
    ...(status ? { status } : {}),
  };

  const schedules = await prisma.detso_Work_Schedule.findMany({
    where: whereClause,
    include: SCHEDULE_INCLUDE,
    orderBy: {
      start_time: 'asc',
    },
  });

  const formattedSchedules = schedules.map((schedule) => formatSchedule(schedule, user.role));

  const [scheduledCount, completedCount, cancelledCount] = await Promise.all([
    prisma.detso_Work_Schedule.count({
      where: { ...baseStatWhere, status: 'SCHEDULED' },
    }),
    prisma.detso_Work_Schedule.count({
      where: { ...baseStatWhere, status: 'COMPLETED' },
    }),
    prisma.detso_Work_Schedule.count({
      where: { ...baseStatWhere, status: 'CANCELLED' },
    }),
  ]);

  responseData(res, 200, 'Daftar jadwal berhasil diambil', {
    schedules: formattedSchedules,
    month: targetMonth,
    year: targetYear,
    statistics: {
      total: schedules.length,
      scheduled: scheduledCount,
      completed: completedCount,
      cancelled: cancelledCount,
    },
    date_range: {
      start: formatWIB(startDate),
      end: formatWIB(endDate),
    },
  });
});

export const getScheduleById = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const user = req.user;
  if (!user || !user.tenant_id) {
    throw new AuthenticationError('Sesi tidak valid');
  }
  const tenant_id = user.tenant_id;

  const id = getParam(req.params.id);
  if (!id) {
    throw new NotFoundError('ID jadwal tidak diberikan');
  }

  const schedule = await prisma.detso_Work_Schedule.findFirst({
    where: {
      id,
      tenant_id,
      ...(user.role === Detso_Role.TENANT_TEKNISI ? { technician_id: user.id } : {}),
    },
    include: SCHEDULE_INCLUDE,
  });

  if (!schedule) {
    throw new NotFoundError('Jadwal kerja tidak ditemukan');
  }

  responseData(res, 200, 'Detail jadwal berhasil diambil', formatSchedule(schedule, user.role));
});
