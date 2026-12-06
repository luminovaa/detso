import { appendFormDataFiles } from '@/src/lib/form-data';
import { ProjectStatus } from '@/src/lib/types';
import { CreateProjectInput, UpdateProjectInput } from './schema';

export const PROJECT_MAX_TOTAL_PHOTOS = 20;
export const PROJECT_MAX_UPLOAD_BATCH = 8;

export function buildCreateProjectPayload(
  data: CreateProjectInput,
  status: ProjectStatus,
  photos: string[],
): CreateProjectInput | FormData {
  const cleanTitle = data.title.trim();
  const cleanDescription = data.description?.trim() || undefined;

  if (photos.length > 0) {
    const formData = new FormData();
    formData.append('title', cleanTitle);
    formData.append('status', status);
    if (cleanDescription) {
      formData.append('description', cleanDescription);
    }
    appendFormDataFiles(formData, 'photos', photos, 'project-doc');
    return formData;
  }

  return {
    title: cleanTitle,
    description: cleanDescription,
    status,
  };
}

export function buildEditProjectPayload(params: {
  id: string;
  data: UpdateProjectInput;
  fallbackTitle?: string;
  status: ProjectStatus;
  deletePhotoIds: string[];
  newPhotos: string[];
}): FormData {
  const { id, data, fallbackTitle, status, deletePhotoIds, newPhotos } = params;
  const cleanTitle = data.title?.trim() || fallbackTitle || '';
  const cleanDescription = data.description?.trim() ?? '';

  const formData = new FormData();
  formData.append('title', cleanTitle);
  formData.append('description', cleanDescription);
  formData.append('status', status);
  if (deletePhotoIds.length > 0) {
    formData.append('delete_photo_ids', JSON.stringify(deletePhotoIds));
  }
  if (newPhotos.length > 0) {
    appendFormDataFiles(formData, 'photos', newPhotos, `project-${id}`);
  }
  return formData;
}

export function buildProjectPhotosFormData(projectId: string, photos: string[]): FormData {
  const formData = new FormData();
  appendFormDataFiles(formData, 'photos', photos, `project-${projectId}`);
  return formData;
}
