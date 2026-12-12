import { Request, Response } from 'express';
import { Detso_Role } from '@prisma/client';
import {
  asyncHandler,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
} from '../../utils/error-handler';
import { responseData } from '../../utils/response-handler';
import { prisma } from '../../utils/prisma';
import { getParam } from '../../utils/request.utils';
import { deleteFile } from '../../config/upload-file';
import { log } from '../../config/logger.config';

export const deleteProject = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const user = req.user;
  if (!user || !user.tenant_id) {
    throw new AuthenticationError('Sesi tidak valid atau Tenant ID tidak ditemukan');
  }

  if (user.role !== Detso_Role.TENANT_OWNER) {
    throw new AuthorizationError('Hanya Owner yang dapat menghapus project');
  }

  const id = getParam(req.params.id);

  const project = await prisma.detso_Project.findFirst({
    where: {
      id,
      tenant_id: user.tenant_id,
      deleted_at: null,
    },
    include: {
      photos: {
        select: { id: true, photo_url: true },
      },
    },
  });

  if (!project) {
    throw new NotFoundError('Project tidak ditemukan atau akses ditolak');
  }

  await prisma.$transaction(async (tx) => {
    await tx.detso_Project.update({
      where: { id },
      data: { deleted_at: new Date() },
    });

    await tx.detso_Project_Photo.deleteMany({
      where: { project_id: id },
    });

    await tx.detso_Work_Schedule.updateMany({
      where: {
        project_id: id,
        status: 'SCHEDULED',
      },
      data: {
        status: 'CANCELLED',
        updated_at: new Date(),
      },
    });
  });

  await Promise.all(
    project.photos.map((photo) =>
      deleteFile(photo.photo_url).catch((err) =>
        log.error('Gagal menghapus file project', { photoUrl: photo.photo_url, error: err }),
      ),
    ),
  );

  responseData(res, 200, 'Project berhasil dihapus', { id });
});
