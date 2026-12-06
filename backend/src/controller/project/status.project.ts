import { Request, Response } from 'express';
import { asyncHandler, AuthenticationError, NotFoundError, ValidationError } from '../../utils/error-handler';
import { responseData } from '../../utils/response-handler';
import { prisma } from '../../utils/prisma';
import { getParam } from '../../utils/request.utils';
import { updateProjectStatusSchema } from './validation/validation.project';
import { formatProject, PROJECT_INCLUDE } from './project.helper';

export const updateProjectStatus = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const user = req.user;
  if (!user || !user.tenant_id) {
    throw new AuthenticationError('Sesi tidak valid atau Tenant ID tidak ditemukan');
  }

  const id = getParam(req.params.id);
  const validationResult = updateProjectStatusSchema.safeParse(req.body);
  if (!validationResult.success) {
    throw new ValidationError('Status project tidak valid', validationResult.error.issues);
  }

  const existing = await prisma.detso_Project.findFirst({
    where: {
      id,
      tenant_id: user.tenant_id,
      deleted_at: null,
    },
    select: { id: true },
  });

  if (!existing) {
    throw new NotFoundError('Project tidak ditemukan atau akses ditolak');
  }

  const updatedProject = await prisma.detso_Project.update({
    where: { id },
    data: {
      status: validationResult.data.status,
      updated_at: new Date(),
    },
    include: PROJECT_INCLUDE,
  });

  responseData(res, 200, 'Status project berhasil diperbarui', {
    project: formatProject(updatedProject),
  });
});
