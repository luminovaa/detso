import express from 'express';
import { Detso_Role } from '@prisma/client';
import authMiddleware, { requireRole } from '../../middleware/middleware';
import { projectUpload } from '../../config/upload.config';
import { createProject } from './create.project';
import { getAllProjects, getProjectById } from './get.project';
import { editProject } from './edit.project';
import { updateProjectStatus } from './status.project';
import { addProjectPhotos, deleteProjectPhoto } from './photos.project';
import { deleteProject } from './delete.project';
import { PROJECT_ALLOWED_ROLES } from './project.helper';

const projectRouter = express.Router();

projectRouter.use(authMiddleware, requireRole(PROJECT_ALLOWED_ROLES));

projectRouter.get('/', getAllProjects);
projectRouter.get('/:id', getProjectById);
projectRouter.post('/', projectUpload, createProject);
projectRouter.put('/status/:id', updateProjectStatus);
projectRouter.post('/:id/photos', projectUpload, addProjectPhotos);
projectRouter.delete('/:id/photos/:photoId', deleteProjectPhoto);
projectRouter.put('/:id', projectUpload, editProject);
projectRouter.delete('/:id', requireRole([Detso_Role.TENANT_OWNER]), deleteProject);

export default projectRouter;
