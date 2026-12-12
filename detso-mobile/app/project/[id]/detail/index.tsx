import React, { useMemo, useRef, useState } from "react";
import {
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { Href, router, useLocalSearchParams } from "expo-router";
import { BottomSheetModal } from "@gorhom/bottom-sheet";

import { ScreenWrapper } from "@/src/components/global/screen-wrapper";
import { GroupedSection } from "@/src/components/screens/dashboard/grouped-section";
import { Text } from "@/src/components/global/text";
import { Badge } from "@/src/components/global/badge";
import { MultiPhotoPicker } from "@/src/components/global/multi-photo-picker";
import { ImageViewer, ImageViewerImage } from "@/src/components/global/image-viewer";
import { ProjectStatusSelector } from "@/src/components/screens/project/project-status-selector";
import { CreateScheduleSheet } from "@/src/components/screens/schedule/create-schedule-sheet";

import {
  useProject,
  useUpdateProjectStatus,
  useAddProjectPhotos,
  useDeleteProjectPhoto,
  useDeleteProject,
} from "@/src/features/project/hooks";
import { getProjectStatusMeta } from "@/src/features/project/status-helpers";
import {
  buildProjectPhotosFormData,
  PROJECT_MAX_TOTAL_PHOTOS,
  PROJECT_MAX_UPLOAD_BATCH,
} from "@/src/features/project/form-helpers";
import { useLanguageStore, useT } from "@/src/features/i18n/store";
import { useAuthStore } from "@/src/features/auth/store";
import { formatRelativeTime } from "@/src/lib/format-date";
import { formatScheduleTime, getScheduleStatusVariant } from "@/src/lib/schedule-utils";
import { Project, ProjectStatus } from "@/src/lib/types";
import { useThemeColor } from "@/src/lib/theme-colors";

export default function ProjectDetailScreen() {
  const { t } = useT();
  const locale = useLanguageStore((s) => s.locale);
  const colors = useThemeColor();
  const user = useAuthStore((s) => s.user);
  const canDeleteProject = user?.role === "TENANT_OWNER";
  const isOwner = user?.role === "TENANT_OWNER";
  const { id } = useLocalSearchParams<{ id: string }>();
  const createScheduleSheetRef = useRef<BottomSheetModal>(null);

  const { data: projectRes, isLoading } = useProject(id);
  const updateStatus = useUpdateProjectStatus();
  const addPhotos = useAddProjectPhotos();
  const deletePhoto = useDeleteProjectPhoto();
  const deleteProject = useDeleteProject();

  const project: Project | undefined = projectRes?.data?.project;

  const [newPhotos, setNewPhotos] = useState<string[]>([]);
  const [showPhotoUploader, setShowPhotoUploader] = useState(false);
  const [viewerVisible, setViewerVisible] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);

  const photos = useMemo(() => project?.photos || [], [project?.photos]);
  const schedules = useMemo(() => project?.schedules || [], [project?.schedules]);

  const viewerImages = useMemo<ImageViewerImage[]>(
    () =>
      photos.map((p, idx) => ({
        uri: p.photo_url,
        label: `${t("project.docsSectionTitle")} (${idx + 1}/${photos.length})`,
      })),
    [photos, t],
  );

  const handleOpenViewer = (index: number) => {
    setViewerIndex(index);
    setViewerVisible(true);
  };

  const handleStatusChange = (status: ProjectStatus) => {
    if (!project || project.status === status || updateStatus.isPending) return;
    updateStatus.mutate({ id, status });
  };

  const handleUploadNewPhotos = () => {
    if (newPhotos.length === 0) return;
    const formData = buildProjectPhotosFormData(id, newPhotos);
    addPhotos.mutate(
      { id, formData },
      {
        onSuccess: () => {
          setNewPhotos([]);
          setShowPhotoUploader(false);
        },
      },
    );
  };

  const handleDeletePhoto = (photoId: string) => {
    Alert.alert(
      t("project.deletePhotoConfirm"),
      t("project.deletePhotoMessage"),
      [
        { text: t("project.cancelBtn"), style: "cancel" },
        {
          text: t("project.deleteBtn"),
          style: "destructive",
          onPress: () => deletePhoto.mutate({ projectId: id, photoId }),
        },
      ],
    );
  };

  const handleDeleteProject = () => {
    Alert.alert(
      t("project.deleteConfirm"),
      t("project.deleteMessage"),
      [
        { text: t("project.cancelBtn"), style: "cancel" },
        {
          text: t("project.deleteBtn"),
          style: "destructive",
          onPress: () => {
            deleteProject.mutate(id, {
              onSuccess: () => router.back(),
            });
          },
        },
      ],
    );
  };

  if (isLoading) {
    return (
      <ScreenWrapper headerTitle={t("project.detailTitle")} showBackButton>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </ScreenWrapper>
    );
  }

  if (!project) {
    return (
      <ScreenWrapper headerTitle={t("project.detailTitle")} showBackButton>
        <View className="flex-1 items-center justify-center">
          <Text className="text-muted-foreground">{t("common.notFound")}</Text>
        </View>
      </ScreenWrapper>
    );
  }

  const statusMeta = getProjectStatusMeta(project.status);
  const remainingSlots = Math.max(0, PROJECT_MAX_TOTAL_PHOTOS - photos.length);

  return (
    <ScreenWrapper headerTitle={t("project.detailTitle")} showBackButton>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="bg-card border border-border rounded-2xl p-4 mb-5">
          <View className="flex-row items-center justify-between mb-3">
            <Badge colorVariant={statusMeta.variant}>{t(statusMeta.labelKey)}</Badge>
            <Text className="text-xs text-muted-foreground">
              {formatRelativeTime(project.created_at, locale)}
            </Text>
          </View>
          <Text weight="bold" className="text-lg text-foreground mb-1">
            {project.title}
          </Text>
          {project.description ? (
            <Text className="text-sm text-muted-foreground leading-5 mb-3">
              {project.description}
            </Text>
          ) : null}
          <Text className="text-xs text-muted-foreground">
            {t("project.createdBy")}:{" "}
            {project.creator?.full_name || project.creator?.username || "-"}
          </Text>
        </View>

        <GroupedSection title={t("project.statusLabel")}>
          <View className="p-3">
            <ProjectStatusSelector
              value={project.status}
              onChange={handleStatusChange}
              disabled={updateStatus.isPending}
              variant="solid"
            />
          </View>
        </GroupedSection>

        <GroupedSection title={`${t("project.docsSectionTitle")} (${photos.length})`}>
          <View className="p-4">
            {photos.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10 }}
              >
                {photos.map((photo, index) => (
                  <View
                    key={photo.id}
                    className="relative aspect-[3/4] w-40 rounded-xl overflow-hidden bg-muted border border-border"
                  >
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => handleOpenViewer(index)}
                      className="w-full h-full"
                    >
                      <Image
                        source={{ uri: photo.photo_url }}
                        style={{ width: "100%", height: "100%" }}
                        contentFit="contain"
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDeletePhoto(photo.id)}
                      className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/65 items-center justify-center"
                    >
                      <Ionicons name="trash-outline" size={14} color={colors.white} />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            ) : (
              <Text className="text-sm text-muted-foreground italic text-center py-4">
                {t("project.noDocs")}
              </Text>
            )}

            {remainingSlots > 0 && (
              <View className="mt-4">
                {showPhotoUploader ? (
                  <View className="pt-3 border-t border-border/60">
                    <MultiPhotoPicker
                      photos={newPhotos}
                      onChange={setNewPhotos}
                      maxPhotos={Math.min(PROJECT_MAX_UPLOAD_BATCH, remainingSlots)}
                      compact
                    />
                    <View className="flex-row gap-2 mt-3">
                      <TouchableOpacity
                        onPress={() => {
                          setShowPhotoUploader(false);
                          setNewPhotos([]);
                        }}
                        className="flex-1 h-10 rounded-xl border border-border items-center justify-center"
                      >
                        <Text className="text-xs text-foreground">
                          {t("project.cancelBtn")}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        disabled={newPhotos.length === 0 || addPhotos.isPending}
                        onPress={handleUploadNewPhotos}
                        className={`flex-1 h-10 rounded-xl items-center justify-center ${
                          newPhotos.length > 0 && !addPhotos.isPending
                            ? "bg-primary"
                            : "bg-muted"
                        }`}
                      >
                        <Text
                          weight="semibold"
                          className={`text-xs ${
                            newPhotos.length > 0 && !addPhotos.isPending
                              ? "text-primary-foreground"
                              : "text-muted-foreground"
                          }`}
                        >
                          {addPhotos.isPending
                            ? t("project.uploadingPhotos")
                            : t("project.savePhotos")}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => setShowPhotoUploader(true)}
                    className="h-10 rounded-xl border border-dashed border-primary/50 bg-primary/5 flex-row items-center justify-center gap-x-2"
                  >
                    <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
                    <Text weight="semibold" className="text-xs text-primary">
                      {t("project.addPhotos")}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        </GroupedSection>

        <GroupedSection
          title={`${t("project.schedulesSectionTitle")} (${schedules.length})`}
          actionLabel={isOwner ? t("project.scheduleBtn") : undefined}
          onAction={isOwner ? () => createScheduleSheetRef.current?.present() : undefined}
        >
          <View className="p-4">
            {schedules.length > 0 ? (
              <View className="gap-3">
                {schedules.map((sched) => (
                  <View
                    key={sched.id}
                    className="p-3.5 rounded-xl bg-background border border-border"
                  >
                    <View className="flex-row items-center justify-between gap-2 mb-1.5">
                      <Text weight="semibold" className="text-sm text-foreground flex-1" numberOfLines={1}>
                        {sched.title || project.title}
                      </Text>
                      <Badge colorVariant={getScheduleStatusVariant(sched.status)}>
                        {t(`schedule.status.${sched.status.toLowerCase()}`)}
                      </Badge>
                    </View>
                    <View className="flex-row items-center gap-1.5 mb-1">
                      <Ionicons name="time-outline" size={14} color={colors.textMuted} />
                      <Text className="text-xs text-muted-foreground">
                        {formatScheduleTime(sched.start_time, sched.end_time, locale as "en" | "id")}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-1.5">
                      <Ionicons name="person-outline" size={14} color={colors.textMuted} />
                      <Text className="text-xs text-muted-foreground">
                        {sched.technician?.full_name || sched.technician?.username || "-"}
                      </Text>
                    </View>
                    {sched.notes ? (
                      <Text className="text-xs text-muted-foreground mt-1.5" numberOfLines={2}>
                        {sched.notes}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : (
              <Text className="text-sm text-muted-foreground italic text-center py-4">
                {t("project.noSchedules")}
              </Text>
            )}
          </View>
        </GroupedSection>
      </ScrollView>

      <View className="border-t border-border bg-background pt-3 pb-2">
        <View className="flex-row gap-x-3">
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push(`/project/${id}/edit` as Href)}
            className="flex-1 min-h-11 h-11 rounded-xl bg-primary flex-row items-center justify-center gap-x-2"
          >
            <Ionicons name="pencil-outline" size={18} color={colors.white} />
            <Text weight="semibold" className="text-sm text-primary-foreground">
              {t("project.editTitle")}
            </Text>
          </TouchableOpacity>

          {canDeleteProject && (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleDeleteProject}
              className="min-h-11 min-w-11 h-11 w-11 rounded-xl bg-destructive/10 items-center justify-center"
            >
              <Ionicons name="trash-outline" size={18} color={colors.error} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ImageViewer
        visible={viewerVisible}
        images={viewerImages}
        initialIndex={viewerIndex}
        onClose={() => setViewerVisible(false)}
      />

      {isOwner && (
        <CreateScheduleSheet
          ref={createScheduleSheetRef}
          defaultProject={{ id: project.id, title: project.title }}
        />
      )}
    </ScreenWrapper>
  );
}
