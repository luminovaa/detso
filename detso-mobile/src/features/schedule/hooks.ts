import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { scheduleService } from './service';
import { CreateWorkScheduleInput, ScheduleFilterInput, UpdateScheduleInput } from './schema';
import { projectKeys } from '@/src/features/project/hooks';
import { eventBus, EVENTS } from '@/src/lib/event-bus';
import { showToast } from '@/src/components/global/toast';
import { showErrorToast } from '@/src/lib/api-error';
import { useT } from '@/src/features/i18n/store';

// ─── Query Keys ──────────────────────────────────────────────────
export const scheduleKeys = {
  all: ['schedules'] as const,
  lists: () => [...scheduleKeys.all, 'list'] as const,
  list: (params?: ScheduleFilterInput) => [...scheduleKeys.lists(), params] as const,
  details: () => [...scheduleKeys.all, 'detail'] as const,
  detail: (id: string) => [...scheduleKeys.details(), id] as const,
};

// ─── Queries ─────────────────────────────────────────────────────

/** Fetch work schedules with optional month/year/technician filters. */
export function useSchedules(params?: ScheduleFilterInput) {
  return useQuery({
    queryKey: scheduleKeys.list(params),
    queryFn: () => scheduleService.getAll(params),
  });
}

/** Fetch a single schedule by ID. */
export function useSchedule(id: string) {
  return useQuery({
    queryKey: scheduleKeys.detail(id),
    queryFn: () => scheduleService.getById(id),
    enabled: !!id,
  });
}

// ─── Mutations ───────────────────────────────────────────────────

/** Create a new work schedule. */
export function useCreateSchedule() {
  const qc = useQueryClient();
  const { t } = useT();

  return useMutation({
    mutationFn: (data: CreateWorkScheduleInput) => scheduleService.create(data),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
      qc.invalidateQueries({ queryKey: projectKeys.all });
      if (res?.data?.project_id) {
        eventBus.emit(EVENTS.PROJECT.UPDATED, { projectId: res.data.project_id });
      }
      eventBus.emit(EVENTS.SCHEDULE.CREATED, { scheduleId: res?.data?.id ?? '' });
      showToast.success(t('common.success'), t('schedule.createSuccess'));
    },
    onError: (error) => {
      showErrorToast(error, t('schedule.createFailed'));
    },
  });
}

/** Update an existing work schedule. */
export function useUpdateSchedule() {
  const qc = useQueryClient();
  const { t } = useT();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateScheduleInput }) =>
      scheduleService.update(id, data),
    onSuccess: (res, { id }) => {
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(id) });
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
      qc.invalidateQueries({ queryKey: projectKeys.all });
      if (res?.data?.project_id) {
        eventBus.emit(EVENTS.PROJECT.UPDATED, { projectId: res.data.project_id });
      }
      eventBus.emit(EVENTS.SCHEDULE.UPDATED, { scheduleId: id });
      showToast.success(t('common.success'), t('schedule.updateSuccess'));
    },
    onError: (error) => {
      showErrorToast(error, t('schedule.updateFailed'));
    },
  });
}

/** Delete a work schedule. */
export function useDeleteSchedule() {
  const qc = useQueryClient();
  const { t } = useT();

  return useMutation({
    mutationFn: (id: string) => scheduleService.delete(id),
    onSuccess: (_res, id) => {
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
      qc.invalidateQueries({ queryKey: projectKeys.all });
      eventBus.emit(EVENTS.SCHEDULE.DELETED, { scheduleId: id });
      showToast.success(t('common.success'), t('schedule.deleteSuccess'));
    },
    onError: (error) => {
      showErrorToast(error, t('schedule.deleteFailed'));
    },
  });
}

/** Complete a schedule (with optional photo upload). */
export function useCompleteSchedule() {
  const qc = useQueryClient();
  const { t } = useT();

  return useMutation({
    mutationFn: ({ id, formData }: { id: string; formData: FormData }) =>
      scheduleService.complete(id, formData),
    onSuccess: (res, { id }) => {
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(id) });
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
      qc.invalidateQueries({ queryKey: projectKeys.all });
      if (res?.data?.project_id) {
        eventBus.emit(EVENTS.PROJECT.UPDATED, { projectId: res.data.project_id });
      }
      eventBus.emit(EVENTS.SCHEDULE.UPDATED, { scheduleId: id });
      showToast.success(t('common.success'), t('schedule.completeSuccess'));
    },
    onError: (error) => {
      showErrorToast(error, t('schedule.completeFailed'));
    },
  });
}
