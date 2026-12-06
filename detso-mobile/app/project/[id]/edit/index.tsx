import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { ScreenWrapper } from "@/src/components/global/screen-wrapper";
import { Card } from "@/src/components/global/card";
import { FormInput } from "@/src/components/global/form-input";
import { Text } from "@/src/components/global/text";
import { MultiPhotoPicker } from "@/src/components/global/multi-photo-picker";
import { ProjectStatusSelector } from "@/src/components/screens/project/project-status-selector";

import { useProject, useUpdateProject } from "@/src/features/project/hooks";
import { createUpdateProjectSchema, UpdateProjectInput } from "@/src/features/project/schema";
import {
  buildEditProjectPayload,
  PROJECT_MAX_TOTAL_PHOTOS,
  PROJECT_MAX_UPLOAD_BATCH,
} from "@/src/features/project/form-helpers";
import { useLanguageStore, useT } from "@/src/features/i18n/store";
import { Project, ProjectStatus } from "@/src/lib/types";
import { useThemeColor } from "@/src/lib/theme-colors";

export default function ProjectEditScreen() {
  const { t } = useT();
  const locale = useLanguageStore((s) => s.locale);
  const colors = useThemeColor();
  const { id } = useLocalSearchParams<{ id: string }>();

  const { data: projectRes, isLoading } = useProject(id);
  const updateProject = useUpdateProject();
  const project: Project | undefined = projectRes?.data?.project;

  const initializedIdRef = useRef<string | null>(null);
  const [status, setStatus] = useState<ProjectStatus>("IN_PROGRESS");
  const [deletePhotoIds, setDeletePhotoIds] = useState<string[]>([]);
  const [newPhotos, setNewPhotos] = useState<string[]>([]);

  const updateSchema = useMemo(() => createUpdateProjectSchema(locale), [locale]);

  const { control, handleSubmit, reset, setValue } = useForm<UpdateProjectInput>({
    resolver: zodResolver(updateSchema),
    defaultValues: {
      title: "",
      description: "",
      status: "IN_PROGRESS",
    },
  });

  useEffect(() => {
    if (project && initializedIdRef.current !== project.id) {
      initializedIdRef.current = project.id;
      reset({
        title: project.title,
        description: project.description || "",
        status: project.status,
      });
      setStatus(project.status);
    }
  }, [project, reset]);

  const existingPhotos = useMemo(() => project?.photos || [], [project?.photos]);
  const remainingSlots = Math.max(
    0,
    PROJECT_MAX_TOTAL_PHOTOS - (existingPhotos.length - deletePhotoIds.length),
  );
  const maxNewPhotosAllowed = Math.min(PROJECT_MAX_UPLOAD_BATCH, remainingSlots);

  useEffect(() => {
    if (newPhotos.length > maxNewPhotosAllowed) {
      setNewPhotos((prev) => prev.slice(0, maxNewPhotosAllowed));
    }
  }, [newPhotos.length, maxNewPhotosAllowed]);

  const toggleDeleteExistingPhoto = (photoId: string) => {
    setDeletePhotoIds((prev) =>
      prev.includes(photoId) ? prev.filter((item) => item !== photoId) : [...prev, photoId],
    );
  };

  const onSubmit = (data: UpdateProjectInput) => {
    const formData = buildEditProjectPayload({
      id,
      data,
      fallbackTitle: project?.title,
      status,
      deletePhotoIds,
      newPhotos,
    });

    updateProject.mutate(
      { id, data: formData },
      {
        onSuccess: () => router.back(),
      },
    );
  };

  if (isLoading) {
    return (
      <ScreenWrapper headerTitle={t("project.editTitle")} showBackButton>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </ScreenWrapper>
    );
  }

  if (!project) {
    return (
      <ScreenWrapper headerTitle={t("project.editTitle")} showBackButton>
        <View className="flex-1 items-center justify-center">
          <Text className="text-muted-foreground">{t("common.notFound")}</Text>
        </View>
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper headerTitle={t("project.editTitle")} showBackButton>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingVertical: 16, paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Card className="rounded-xl p-4 mb-4">
            <Text weight="bold" className="text-base text-foreground mb-3">
              {t("project.infoSection")}
            </Text>
            <View className="gap-y-3">
              <FormInput
                control={control}
                name="title"
                label={t("project.titleLabel")}
                placeholder={t("project.titlePlaceholder")}
              />

              <FormInput
                control={control}
                name="description"
                label={t("project.descriptionLabel")}
                placeholder={t("project.descriptionPlaceholder")}
                isTextarea
                numberOfLines={4}
              />

              <View>
                <Text weight="medium" className="text-sm text-foreground mb-2">
                  {t("project.statusLabel")}
                </Text>
                <ProjectStatusSelector
                  value={status}
                  onChange={(nextStatus) => {
                    setStatus(nextStatus);
                    setValue("status", nextStatus);
                  }}
                />
              </View>
            </View>
          </Card>

          {existingPhotos.length > 0 && (
            <Card className="rounded-xl p-4 mb-4">
              <Text weight="bold" className="text-base text-foreground mb-3">
                {t("project.existingDocs")} ({existingPhotos.length})
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10 }}
              >
                {existingPhotos.map((photo) => {
                  const marked = deletePhotoIds.includes(photo.id);
                  return (
                    <TouchableOpacity
                      key={photo.id}
                      activeOpacity={0.8}
                      onPress={() => toggleDeleteExistingPhoto(photo.id)}
                      className={`relative aspect-[3/4] w-28 rounded-xl overflow-hidden bg-muted border-2 ${
                        marked ? "border-destructive opacity-50" : "border-border"
                      }`}
                    >
                      <Image
                        source={{ uri: photo.photo_url }}
                        style={{ width: "100%", height: "100%" }}
                        contentFit="contain"
                      />
                      <View
                        className={`absolute top-1.5 right-1.5 w-6 h-6 rounded-full items-center justify-center ${
                          marked ? "bg-destructive" : "bg-black/65"
                        }`}
                      >
                        <Ionicons
                          name={marked ? "refresh-outline" : "trash-outline"}
                          size={13}
                          color={colors.white}
                        />
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </Card>
          )}

          {maxNewPhotosAllowed > 0 && (
            <Card className="rounded-xl p-4 mb-4">
              <MultiPhotoPicker
                photos={newPhotos}
                onChange={setNewPhotos}
                maxPhotos={maxNewPhotosAllowed}
                title={t("project.newDocs")}
                hint={t("project.docsHint")}
              />
            </Card>
          )}
        </ScrollView>

        <View className="border-t border-border bg-background pt-3 pb-2">
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleSubmit(onSubmit)}
            disabled={updateProject.isPending}
            className={`h-12 rounded-xl items-center justify-center ${
              !updateProject.isPending ? "bg-primary" : "bg-muted"
            }`}
          >
            <Text
              weight="semibold"
              className={`text-base ${
                !updateProject.isPending ? "text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {updateProject.isPending ? t("project.updating") : t("project.saveBtn")}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </ScreenWrapper>
  );
}
