import React, { useMemo, useState } from "react";
import {
  View,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { router } from "expo-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { ScreenWrapper } from "@/src/components/global/screen-wrapper";
import { Card } from "@/src/components/global/card";
import { FormInput } from "@/src/components/global/form-input";
import { Text } from "@/src/components/global/text";
import { MultiPhotoPicker } from "@/src/components/global/multi-photo-picker";
import { ProjectStatusSelector } from "@/src/components/screens/project/project-status-selector";

import { useCreateProject } from "@/src/features/project/hooks";
import { createCreateProjectSchema, CreateProjectInput } from "@/src/features/project/schema";
import {
  buildCreateProjectPayload,
  PROJECT_MAX_UPLOAD_BATCH,
} from "@/src/features/project/form-helpers";
import { useLanguageStore, useT } from "@/src/features/i18n/store";
import { ProjectStatus } from "@/src/lib/types";

export default function ProjectCreateScreen() {
  const { t } = useT();
  const locale = useLanguageStore((s) => s.locale);
  const [status, setStatus] = useState<ProjectStatus>("IN_PROGRESS");
  const [photos, setPhotos] = useState<string[]>([]);

  const projectSchema = useMemo(() => createCreateProjectSchema(locale), [locale]);

  const { control, handleSubmit, setValue } = useForm<CreateProjectInput>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      title: "",
      description: "",
      status: "IN_PROGRESS",
    },
  });

  const createProject = useCreateProject();

  const onSubmit = (data: CreateProjectInput) => {
    const payload = buildCreateProjectPayload(data, status, photos);
    createProject.mutate(payload, {
      onSuccess: () => router.back(),
    });
  };

  return (
    <ScreenWrapper headerTitle={t("project.createTitle")} showBackButton>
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

          <Card className="rounded-xl p-4 mb-4">
            <MultiPhotoPicker
              photos={photos}
              onChange={setPhotos}
              maxPhotos={PROJECT_MAX_UPLOAD_BATCH}
              title={t("project.docsOptionalTitle")}
              hint={t("project.docsHint")}
            />
          </Card>
        </ScrollView>

        <View className="border-t border-border bg-background pt-3 pb-2">
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleSubmit(onSubmit)}
            disabled={createProject.isPending}
            className={`h-12 rounded-xl items-center justify-center ${
              !createProject.isPending ? "bg-primary" : "bg-muted"
            }`}
          >
            <Text
              weight="semibold"
              className={`text-base ${
                !createProject.isPending ? "text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {createProject.isPending ? t("project.creating") : t("project.submitBtn")}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </ScreenWrapper>
  );
}
