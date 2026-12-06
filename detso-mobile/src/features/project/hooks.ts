import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { projectService } from './service';
import { CreateProjectInput, GetAllProjectInput, UpdateProjectInput } from './schema';
import { ProjectDetailResponse, ProjectListResponse, ProjectStatus } from '@/src/lib/types';
import { eventBus, EVENTS } from '@/src/lib/event-bus';
import { showToast } from '@/src/components/global/toast';
import { showErrorToast } from '@/src/lib/api-error';
import { useT } from '@/src/features/i18n/store';

export const projectKeys = {
  all: ['projects'] as const,
  lists: () => [...projectKeys.all, 'list'] as const,
  list: (params?: GetAllProjectInput) => [...projectKeys.lists(), params] as const,
  details: () => [...projectKeys.all, 'detail'] as const,
  detail: (id: string) => [...projectKeys.details(), id] as const,
};

export function useInfiniteProjects(params?: Omit<GetAllProjectInput, 'page'>) {
  return useInfiniteQuery<ProjectListResponse>({
    queryKey: [...projectKeys.lists(), 'infinite', params],
    queryFn: ({ pageParam }) =>
      projectService.getAll({
        ...params,
        page: typeof pageParam === 'number' ? pageParam : 1,
        limit: params?.limit ?? 10,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const pagination = lastPage?.data?.pagination;
      return pagination?.hasNextPage ? pagination.currentPage + 1 : undefined;
    },
  });
}

export function useProject(id: string) {
  return useQuery<ProjectDetailResponse>({
    queryKey: projectKeys.detail(id),
    queryFn: () => projectService.getById(id),
    enabled: !!id,
  });
}

export function useCreateProject() {
  const qc = useQueryClient();
  const { t } = useT();

  return useMutation<ProjectDetailResponse, unknown, CreateProjectInput | FormData>({
    mutationFn: (data) => projectService.create(data),
    onSuccess: (res) => {
      const createdId = res?.data?.project?.id ?? '';
      qc.invalidateQueries({ queryKey: projectKeys.lists() });
      eventBus.emit(EVENTS.PROJECT.CREATED, { projectId: createdId });
      showToast.success(t('common.success'), t('project.createdSuccess'));
    },
    onError: (error) => {
      showErrorToast(error, t('project.createFailed'));
    },
  });
}

export function useUpdateProject() {
  const qc = useQueryClient();
  const { t } = useT();

  return useMutation<
    ProjectDetailResponse,
    unknown,
    { id: string; data: UpdateProjectInput | FormData }
  >({
    mutationFn: ({ id, data }) => projectService.update(id, data),
    onSuccess: (_res, { id }) => {
      qc.invalidateQueries({ queryKey: projectKeys.detail(id) });
      qc.invalidateQueries({ queryKey: projectKeys.lists() });
      eventBus.emit(EVENTS.PROJECT.UPDATED, { projectId: id });
      showToast.success(t('common.success'), t('project.updatedSuccess'));
    },
    onError: (error) => {
      showErrorToast(error, t('project.updateFailed'));
    },
  });
}

export function useUpdateProjectStatus() {
  const qc = useQueryClient();
  const { t } = useT();

  return useMutation<ProjectDetailResponse, unknown, { id: string; status: ProjectStatus }>({
    mutationFn: ({ id, status }) => projectService.updateStatus(id, status),
    onSuccess: (_res, { id }) => {
      qc.invalidateQueries({ queryKey: projectKeys.detail(id) });
      qc.invalidateQueries({ queryKey: projectKeys.lists() });
      eventBus.emit(EVENTS.PROJECT.UPDATED, { projectId: id });
      showToast.success(t('common.success'), t('project.statusUpdated'));
    },
    onError: (error) => {
      showErrorToast(error, t('project.updateFailed'));
    },
  });
}

export function useAddProjectPhotos() {
  const qc = useQueryClient();
  const { t } = useT();

  return useMutation<ProjectDetailResponse, unknown, { id: string; formData: FormData }>({
    mutationFn: ({ id, formData }) => projectService.addPhotos(id, formData),
    onSuccess: (_res, { id }) => {
      qc.invalidateQueries({ queryKey: projectKeys.detail(id) });
      qc.invalidateQueries({ queryKey: projectKeys.lists() });
      eventBus.emit(EVENTS.PROJECT.UPDATED, { projectId: id });
      showToast.success(t('common.success'), t('project.photoAdded'));
    },
    onError: (error) => {
      showErrorToast(error, t('project.updateFailed'));
    },
  });
}

export function useDeleteProjectPhoto() {
  const qc = useQueryClient();
  const { t } = useT();

  return useMutation<unknown, unknown, { projectId: string; photoId: string }>({
    mutationFn: ({ projectId, photoId }) => projectService.deletePhoto(projectId, photoId),
    onSuccess: (_res, { projectId }) => {
      qc.invalidateQueries({ queryKey: projectKeys.detail(projectId) });
      qc.invalidateQueries({ queryKey: projectKeys.lists() });
      eventBus.emit(EVENTS.PROJECT.UPDATED, { projectId });
      showToast.success(t('common.success'), t('project.photoDeleted'));
    },
    onError: (error) => {
      showErrorToast(error, t('project.updateFailed'));
    },
  });
}

export function useDeleteProject() {
  const qc = useQueryClient();
  const { t } = useT();

  return useMutation<unknown, unknown, string>({
    mutationFn: (id) => projectService.delete(id),
    onSuccess: (_res, id) => {
      qc.removeQueries({ queryKey: projectKeys.detail(id) });
      qc.invalidateQueries({ queryKey: projectKeys.lists() });
      eventBus.emit(EVENTS.PROJECT.DELETED, { projectId: id });
      showToast.success(t('common.success'), t('project.deletedSuccess'));
    },
    onError: (error) => {
      showErrorToast(error, t('project.deleteFailed'));
    },
  });
}
