import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { asyncHandler, AuthenticationError, NotFoundError, ValidationError } from '../../utils/error-handler';
import { responseData } from '../../utils/response-handler';
import { prisma } from '../../utils/prisma';
import { getPagination } from '../../utils/pagination';
import { getParam } from '../../utils/request.utils';
import { projectPaginationSchema } from './validation/validation.project';
import { formatProject, PROJECT_INCLUDE } from './project.helper';

export const getAllProjects = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const user = req.user;
  if (!user || !user.tenant_id) {
    throw new AuthenticationError('Sesi tidak valid atau Tenant ID tidak ditemukan');
  }

  const validationResult = projectPaginationSchema.safeParse(req.query);
  if (!validationResult.success) {
    throw new ValidationError('Validasi gagal', validationResult.error.issues);
  }

  const { page, limit, search, status } = validationResult.data;

  const whereClause: Prisma.Detso_ProjectWhereInput = {
    tenant_id: user.tenant_id,
    deleted_at: null,
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const totalItems = await prisma.detso_Project.count({ where: whereClause });
  const { skip, pagination } = getPagination({ page, limit, totalItems });

  const projects = await prisma.detso_Project.findMany({
    where: whereClause,
    skip,
    take: limit,
    include: PROJECT_INCLUDE,
    orderBy: { created_at: 'desc' },
  });

  responseData(res, 200, 'Daftar project berhasil diambil', {
    projects: projects.map(formatProject),
    pagination,
  });
});

export const getProjectById = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const user = req.user;
  if (!user || !user.tenant_id) {
    throw new AuthenticationError('Sesi tidak valid atau Tenant ID tidak ditemukan');
  }

  const id = getParam(req.params.id);

  const project = await prisma.detso_Project.findFirst({
    where: {
      id,
      tenant_id: user.tenant_id,
      deleted_at: null,
    },
    include: PROJECT_INCLUDE,
  });

  if (!project) {
    throw new NotFoundError('Project tidak ditemukan');
  }

  responseData(res, 200, 'Detail project berhasil diambil', {
    project: formatProject(project),
  });
});
