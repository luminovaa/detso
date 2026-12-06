import { Request, Response } from 'express';
import { asyncHandler, AuthenticationError, ValidationError } from '../../utils/error-handler';
import { responseData } from '../../utils/response-handler';
import { prisma } from '../../utils/prisma';
import {
  cleanupMulterFiles,
  extractMulterFiles,
  mapUploadedFiles,
} from '../../config/upload-file';
import { createProjectSchema } from './validation/validation.project';
import { formatProject, PROJECT_INCLUDE } from './project.helper';

export const createProject = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const rawFiles = extractMulterFiles(req, ['photos']);
  const cleanupFiles = () => cleanupMulterFiles(rawFiles);

  const user = req.user;
  if (!user || !user.tenant_id) {
    await cleanupFiles();
    throw new AuthenticationError('Sesi tidak valid atau Tenant ID tidak ditemukan');
  }

  const validationResult = createProjectSchema.safeParse(req.body);
  if (!validationResult.success) {
    await cleanupFiles();
    throw new ValidationError('Validasi gagal', validationResult.error.issues);
  }

  const { title, description, status } = validationResult.data;
  const uploadedPhotos = mapUploadedFiles(rawFiles, 'storage/public/projects');

  let project;
  try {
    project = await prisma.detso_Project.create({
      data: {
        tenant_id: user.tenant_id,
        created_by: user.id,
        title,
        description: description || '',
        status,
        photos:
          uploadedPhotos.length > 0
            ? {
                create: uploadedPhotos.map((photo) => ({
                  photo_url: photo.path,
                  uploaded_by: user.id,
                })),
              }
            : undefined,
      },
      include: PROJECT_INCLUDE,
    });
  } catch (error) {
    await cleanupFiles();
    throw error;
  }

  responseData(res, 201, 'Project berhasil dibuat', {
    project: formatProject(project),
  });
});
