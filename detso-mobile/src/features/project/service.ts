import api from '@/src/lib/api';
import { ProjectStatus } from '@/src/lib/types';
import { CreateProjectInput, GetAllProjectInput, UpdateProjectInput } from './schema';

export const projectService = {
  getAll: async (params?: GetAllProjectInput) => {
    const response = await api.get('/project', { params });
    return response.data;
  },

  getById: async (id: string) => {
    const response = await api.get(`/project/${id}`);
    return response.data;
  },

  create: async (data: CreateProjectInput | FormData) => {
    const isFormData = data instanceof FormData;
    const response = await api.post('/project', data, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : {},
    });
    return response.data;
  },

  update: async (id: string, data: UpdateProjectInput | FormData) => {
    const isFormData = data instanceof FormData;
    const response = await api.put(`/project/${id}`, data, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : {},
    });
    return response.data;
  },

  updateStatus: async (id: string, status: ProjectStatus) => {
    const response = await api.put(`/project/status/${id}`, { status });
    return response.data;
  },

  addPhotos: async (id: string, formData: FormData) => {
    const response = await api.post(`/project/${id}/photos`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  deletePhoto: async (projectId: string, photoId: string) => {
    const response = await api.delete(`/project/${projectId}/photos/${photoId}`);
    return response.data;
  },

  delete: async (id: string) => {
    const response = await api.delete(`/project/${id}`);
    return response.data;
  },
};
