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
import { updateProjectSchema } from './validation/validation.project';
import {
  formatProject,
  parseDeletePhotoIds,
  PROJECT_INCLUDE,
  PROJECT_MAX_TOTAL_PHOTOS,
} from './project.helper';

export const editProject = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const rawFiles = extractMulterFiles(req, ['photos']);
  const cleanupNewFiles = () => cleanupMulterFiles(rawFiles);

  const user = req.user;
  if (!user || !user.tenant_id) {
    await cleanupNewFiles();
    throw new AuthenticationError('Sesi tidak valid atau Tenant ID tidak ditemukan');
  }

  const id = getParam(req.params.id);
  const parsedBody = {
    ...req.body,
    delete_photo_ids: parseDeletePhotoIds(req.body?.delete_photo_ids),
  };

  const validationResult = updateProjectSchema.safeParse(parsedBody);
  if (!validationResult.success) {
    await cleanupNewFiles();
    throw new ValidationError('Validasi gagal', validationResult.error.issues);
  }

  const { title, description, status, delete_photo_ids } = validationResult.data;
  const uploadedPhotos = mapUploadedFiles(rawFiles, 'storage/public/projects');

  let txResult;
  try {
    txResult = await prisma.$transaction(
      async (tx) => {
        const existingProject = await tx.detso_Project.findFirst({
          where: {
            id,
            tenant_id: user.tenant_id!,
            deleted_at: null,
          },
          include: {
            photos: {
              select: { id: true, photo_url: true },
            },
          },
        });

        if (!existingProject) {
          throw new NotFoundError('Project tidak ditemukan atau akses ditolak');
        }

        const photosToDelete = delete_photo_ids?.length
          ? existingProject.photos.filter((p) => delete_photo_ids.includes(p.id))
          : [];

        const remainingAfterDelete = existingProject.photos.length - photosToDelete.length;
        if (remainingAfterDelete + uploadedPhotos.length > PROJECT_MAX_TOTAL_PHOTOS) {
          throw new ValidationError(`Maksimal total ${PROJECT_MAX_TOTAL_PHOTOS} foto dokumentasi per project`);
        }

        if (photosToDelete.length > 0) {
          await tx.detso_Project_Photo.deleteMany({
            where: {
              id: { in: photosToDelete.map((p) => p.id) },
              project_id: id,
            },
          });
        }

        if (uploadedPhotos.length > 0) {
          await tx.detso_Project_Photo.createMany({
            data: uploadedPhotos.map((photo) => ({
              project_id: id,
              photo_url: photo.path,
              uploaded_by: user.id,
            })),
          });
        }

        const updatedProject = await tx.detso_Project.update({
          where: { id },
          data: {
            ...(title !== undefined ? { title } : {}),
            ...(description !== undefined ? { description: description ?? '' } : {}),
            ...(status !== undefined ? { status } : {}),
            updated_at: new Date(),
          },
          include: PROJECT_INCLUDE,
        });

        return { updatedProject, photosToDelete };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    await cleanupNewFiles();
    throw error;
  }

  if (txResult.photosToDelete.length > 0) {
    await Promise.all(
      txResult.photosToDelete.map((photo) =>
        deleteFile(photo.photo_url).catch((err) =>
          log.error('Gagal menghapus file foto project', { photoUrl: photo.photo_url, error: err }),
        ),
      ),
    );
  }

  responseData(res, 200, 'Project berhasil diperbarui', {
    project: formatProject(txResult.updatedProject),
  });
});
