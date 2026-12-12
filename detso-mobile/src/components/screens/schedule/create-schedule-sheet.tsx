import React, { forwardRef, useCallback, useEffect, useMemo } from 'react';
import { View, Keyboard } from 'react-native';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { BottomSheetModal, BottomSheetBackdrop, BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { z } from 'zod';

import { Text } from '@/src/components/global/text';
import { Button } from '@/src/components/global/button';
import { FormBottomSheetInput } from '@/src/components/global/form-bottom-sheet-input';
import { FormDatePicker } from '@/src/components/global/date-picker';
import { AsyncSelect } from '@/src/components/global/select-searchable';
import { useT, useLanguageStore } from '@/src/features/i18n/store';
import { useAuthStore } from '@/src/features/auth/store';
import { useCreateSchedule } from '@/src/features/schedule/hooks';
import { projectService } from '@/src/features/project/service';
import { userService } from '@/src/features/user/service';
import { useTabBarHeight } from '@/src/hooks/use-tab-bar-height';
import { Project } from '@/src/lib/types';
import { useThemeColor } from '@/src/lib/theme-colors';

const buildCreateScheduleSchema = (t: (key: string) => string) =>
  z.object({
    title: z.string().optional(),
    technician_id: z.string().min(1, t('validation.technicianRequired')),
    project_id: z.string().optional(),
    start_time: z.date(),
    end_time: z.date().optional(),
    notes: z.string().optional(),
  });

type CreateScheduleFormData = z.infer<ReturnType<typeof buildCreateScheduleSchema>>;

interface CreateScheduleSheetProps {
  defaultDate?: Date;
  defaultProject?: { id: string; title: string };
  onSuccess?: () => void;
}

function CreateScheduleSheetInner(
  { defaultDate, defaultProject, onSuccess }: CreateScheduleSheetProps,
  ref: React.ForwardedRef<BottomSheetModal>
) {
  const { t } = useT();
  const locale = useLanguageStore((s) => s.locale);
  const user = useAuthStore((s) => s.user);
  const isOwner = user?.role === 'TENANT_OWNER';
  const colors = useThemeColor();
  const createMutation = useCreateSchedule();
  const { contentPaddingBottom } = useTabBarHeight();
  const resolver = useMemo(() => zodResolver(buildCreateScheduleSchema(t)), [t, locale]);

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<CreateScheduleFormData>({
    resolver,
    defaultValues: {
      title: '',
      technician_id: '',
      project_id: defaultProject?.id || '',
      start_time: defaultDate || new Date(),
      end_time: undefined,
      notes: '',
    },
  });

  useEffect(() => {
    reset({
      title: '',
      technician_id: '',
      project_id: defaultProject?.id || '',
      start_time: defaultDate || new Date(),
      end_time: undefined,
      notes: '',
    });
  }, [defaultDate, defaultProject?.id, reset]);

  const onSubmit = async (data: CreateScheduleFormData) => {
    try {
      // Transform form data to API format
      const payload = {
        title: data.title || null,
        technician_id: data.technician_id,
        start_time: data.start_time.toISOString(),
        end_time: data.end_time?.toISOString() || null,
        status: 'SCHEDULED' as const,
        notes: data.notes || null,
        ticket_id: null,
        project_id: isOwner ? (data.project_id || null) : null,
      };

      await createMutation.mutateAsync(payload);
      reset({
        title: '',
        technician_id: '',
        project_id: defaultProject?.id || '',
        start_time: defaultDate || new Date(),
        end_time: undefined,
        notes: '',
      });
      
      // Close sheet
      if (ref && typeof ref !== 'function' && ref.current) {
        ref.current.dismiss();
      }
      
      onSuccess?.();
    } catch (error) {
      // Error handled by mutation
      console.error('Create schedule error:', error);
    }
  };

  const handleClose = useCallback(() => {
    reset({
      title: '',
      technician_id: '',
      project_id: defaultProject?.id || '',
      start_time: defaultDate || new Date(),
      end_time: undefined,
      notes: '',
    });
    if (ref && typeof ref !== 'function' && ref.current) {
      ref.current.dismiss();
    }
  }, [reset, ref, defaultProject?.id, defaultDate]);

  // Workaround: restore sheet position saat keyboard dismiss
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidHide', () => {
      if (ref && typeof ref !== 'function' && ref.current) {
        ref.current.snapToIndex(0);
      }
    });
    return () => sub.remove();
  }, [ref]);

  // Fetch technicians for select
  const fetchTechnicians = async (search: string, page: number) => {
    const response = await userService.getAll({
      page,
      limit: 20,
      search,
      role: 'TENANT_TEKNISI',
    });

    return {
      data: response.data.users.map((user: any) => ({
        value: user.id,
        label: user.profile?.full_name || user.username,
        description: user.username,
      })),
      hasNextPage: response.data.pagination.hasNextPage,
    };
  };

  const fetchProjects = async (search: string, page: number) => {
    const response = await projectService.getAll({
      page,
      limit: 20,
      search,
    });

    return {
      data: (response.data.projects || []).map((proj: Project) => ({
        value: proj.id,
        label: proj.title,
      })),
      hasNextPage: Boolean(response.data.pagination?.hasNextPage),
    };
  };

  const renderBackdrop = useCallback(
    (props: any) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.5}
      />
    ),
    []
  );

  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={['90%']}
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: colors.card }}
      handleIndicatorStyle={{ backgroundColor: colors.textMuted }}
      enablePanDownToClose
      enableDismissOnClose
      enableContentPanningGesture={false}
      enableHandlePanningGesture={true}
      keyboardBehavior="fillParent"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
    >
      <View className="flex-1">
        {/* Header */}
        <View className="px-4 py-3 border-b border-border">
          <Text className="text-lg font-semibold">
            {t('schedule.createTitle') || 'Buat Jadwal Baru'}
          </Text>
        </View>

        {/* Form - Scrollable */}
        <BottomSheetScrollView 
          className="flex-1 px-4 pt-4" 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: contentPaddingBottom }}
        >
          {/* Title (Optional) */}
          <FormBottomSheetInput
            control={control}
            name="title"
            label={t('schedule.form.title') || 'Judul'}
            placeholder={t('schedule.form.titlePlaceholder') || 'Contoh: Instalasi WiFi'}
          />

          {/* Technician */}
          <AsyncSelect
            control={control}
            name="technician_id"
            label={t('schedule.form.technician') || 'Teknisi'}
            placeholder={t('schedule.form.technicianPlaceholder')}
            fetchOptions={fetchTechnicians}
          />

          {/* Project (Optional, Owner only) */}
          {isOwner && (
            <AsyncSelect
              key={`project-${defaultProject?.id || 'free'}`}
              control={control}
              name="project_id"
              label={t('schedule.form.project')}
              placeholder={t('schedule.form.projectPlaceholder')}
              fetchOptions={fetchProjects}
              initialLabel={defaultProject?.title || ''}
              allowClear={!defaultProject}
              disabled={!!defaultProject}
            />
          )}

          {/* Start Date & Time */}
          <FormDatePicker
            control={control}
            name="start_time"
            label={t('schedule.form.startTime') || 'Waktu Mulai'}
            mode="datetime"
            minimumDate={new Date()}
          />

          {/* End Date & Time (Optional) */}
          <FormDatePicker
            control={control}
            name="end_time"
            label={t('schedule.form.endTime') || 'Waktu Selesai'}
            mode="datetime"
            placeholder={t('schedule.form.endTimePlaceholder') || 'Opsional'}
          />

          {/* Notes (Optional) */}
          <FormBottomSheetInput
            control={control}
            name="notes"
            label={t('schedule.form.notes') || 'Catatan'}
            placeholder={t('schedule.form.notesPlaceholder') || 'Catatan tambahan...'}
            multiline
            numberOfLines={4}
          />

          {/* Action Buttons */}
          <View className="flex-row gap-3 mt-6 mb-8">
            <Button
              variant="outline"
              onPress={handleClose}
              className="flex-1"
              disabled={isSubmitting}
            >
              <Text className="text-foreground font-semibold">
                {t('common.cancel')}
              </Text>
            </Button>

            <Button
              onPress={handleSubmit(onSubmit)}
              className="flex-1"
              isLoading={isSubmitting}
              disabled={isSubmitting}
            >
              <Text className="text-primary-foreground font-semibold">
                {t('schedule.form.submit') || 'Buat Jadwal'}
              </Text>
            </Button>
          </View>
        </BottomSheetScrollView>
      </View>
    </BottomSheetModal>
  );
}

export const CreateScheduleSheet = forwardRef(CreateScheduleSheetInner);
