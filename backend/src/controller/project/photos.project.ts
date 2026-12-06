import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { asyncHandler, AuthenticationError, NotFoundError, ValidationError } from '../../utils/error-handler';
import { responseData } from '../../utils/response-handler';
import { prisma } from '../../utils/prisma';
import { getParam } from '../../utils/request.utils';
import { log } from '../../config/logger.config';
import {
  cleanupMulterFiles,
  deleteFile,
  extractMulterFiles,
  mapUploadedFiles,
} from '../../config/upload-file';
import {
  formatProject,
  PROJECT_INCLUDE,
  PROJECT_MAX_TOTAL_PHOTOS,
} from './project.helper';

export const addProjectPhotos = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const rawFiles = extractMulterFiles(req, ['photos']);
  const cleanupNewFiles = () => cleanupMulterFiles(rawFiles);

  const user = req.user;
  if (!user || !user.tenant_id) {
    await cleanupNewFiles();
    throw new AuthenticationError('Sesi tidak valid atau Tenant ID tidak ditemukan');
  }

  const id = getParam(req.params.id);
  if (rawFiles.length === 0) {
    throw new ValidationError('Minimal 1 foto dokumentasi wajib dipilih');
  }

  const uploadedPhotos = mapUploadedFiles(rawFiles, 'storage/public/projects');

  let updatedProject;
  try {
    updatedProject = await prisma.$transaction(
      async (tx) => {
        const existingProject = await tx.detso_Project.findFirst({
          where: {
            id,
            tenant_id: user.tenant_id!,
            deleted_at: null,
          },
          include: {
            photos: { select: { id: true } },
          },
        });

        if (!existingProject) {
          throw new NotFoundError('Project tidak ditemukan atau akses ditolak');
        }

        if (existingProject.photos.length + uploadedPhotos.length > PROJECT_MAX_TOTAL_PHOTOS) {
          throw new ValidationError(`Maksimal total ${PROJECT_MAX_TOTAL_PHOTOS} foto dokumentasi per project`);
        }

        await tx.detso_Project_Photo.createMany({
          data: uploadedPhotos.map((photo) => ({
            project_id: id,
            photo_url: photo.path,
            uploaded_by: user.id,
          })),
        });

        return tx.detso_Project.update({
          where: { id },
          data: { updated_at: new Date() },
          include: PROJECT_INCLUDE,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    await cleanupNewFiles();
    throw error;
  }

  responseData(res, 200, 'Foto dokumentasi project berhasil ditambahkan', {
    project: formatProject(updatedProject),
  });
});

export const deleteProjectPhoto = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const user = req.user;
  if (!user || !user.tenant_id) {
    throw new AuthenticationError('Sesi tidak valid atau Tenant ID tidak ditemukan');
  }

  const id = getParam(req.params.id);
  const photoId = getParam(req.params.photoId);

  const photo = await prisma.detso_Project_Photo.findFirst({
    where: {
      id: photoId,
      project_id: id,
      project: {
        tenant_id: user.tenant_id,
        deleted_at: null,
      },
    },
    select: {
      id: true,
      photo_url: true,
    },
  });

  if (!photo) {
    throw new NotFoundError('Foto dokumentasi tidak ditemukan');
  }

  await prisma.$transaction(async (tx) => {
    await tx.detso_Project_Photo.delete({ where: { id: photoId } });
    await tx.detso_Project.update({
      where: { id },
      data: { updated_at: new Date() },
    });
  });

  await deleteFile(photo.photo_url).catch((err) =>
    log.error('Gagal menghapus file foto project', { photoUrl: photo.photo_url, error: err }),
  );

  responseData(res, 200, 'Foto dokumentasi berhasil dihapus', { id: photoId });
});
