import React, { useRef, useCallback } from "react";
import { TouchableOpacity, View, Alert } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { BottomSheetModal } from "@gorhom/bottom-sheet";
import { Href, router } from "expo-router";

import { Card } from "../../global/card";
import { Text } from "../../global/text";
import { Badge } from "../../global/badge";
import { HighlightedText } from "../../global/highlighted-text";
import { ActionSheet } from "../../global/action-sheet";
import { useT, useLanguageStore } from "@/src/features/i18n/store";
import { useAuthStore } from "@/src/features/auth/store";
import { getProjectStatusMeta } from "@/src/features/project/status-helpers";
import { Project } from "@/src/lib/types";
import { formatRelativeTime } from "@/src/lib/format-date";
import { useThemeColor } from "@/src/lib/theme-colors";

interface ProjectItemProps {
  item: Project;
  searchQuery?: string;
  onDelete?: (id: string) => void;
  isDeleting?: boolean;
}

export const ProjectItem = React.memo(function ProjectItem({
  item,
  searchQuery = "",
  onDelete,
  isDeleting,
}: ProjectItemProps) {
  const { t } = useT();
  const locale = useLanguageStore((s) => s.locale);
  const colors = useThemeColor();
  const user = useAuthStore((s) => s.user);
  const canDelete = user?.role === "TENANT_OWNER";
  const bottomSheetRef = useRef<BottomSheetModal>(null);

  const statusMeta = getProjectStatusMeta(item.status);
  const coverPhoto = item.photos?.[0]?.photo_url;
  const photoCount = item.photos?.length ?? 0;

  const handlePress = useCallback(() => {
    router.push(`/project/${item.id}/detail` as Href);
  }, [item.id]);

  const handleLongPress = useCallback(() => {
    bottomSheetRef.current?.present();
  }, []);

  const handleEdit = useCallback(() => {
    bottomSheetRef.current?.close();
    router.push(`/project/${item.id}/edit` as Href);
  }, [item.id]);

  const handleDelete = useCallback(() => {
    bottomSheetRef.current?.close();
    Alert.alert(
      t("project.deleteConfirm"),
      t("project.deleteMessage"),
      [
        { text: t("project.cancelBtn"), style: "cancel" },
        {
          text: t("project.deleteBtn"),
          style: "destructive",
          onPress: () => onDelete?.(item.id),
        },
      ],
    );
  }, [item.id, onDelete, t]);

  return (
    <>
      <Card
        className="rounded-2xl mb-3 overflow-hidden border-border/40"
        style={{ opacity: isDeleting ? 0.5 : 1 }}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          className="flex-row items-center p-4"
          onPress={handlePress}
          onLongPress={handleLongPress}
          delayLongPress={250}
        >
          {coverPhoto ? (
            <View className="w-14 h-16 rounded-xl overflow-hidden bg-muted border border-border">
              <Image
                source={{ uri: coverPhoto }}
                style={{ width: "100%", height: "100%" }}
                contentFit="cover"
              />
            </View>
          ) : (
            <View className="w-14 h-16 rounded-xl bg-primary/10 items-center justify-center border border-primary/20">
              <Ionicons name="briefcase-outline" size={24} color={colors.primary} />
            </View>
          )}

          <View className="flex-1 ml-3">
            <View className="flex-row items-center gap-x-2 mb-1.5">
              <Badge colorVariant={statusMeta.variant}>{t(statusMeta.labelKey)}</Badge>
              {photoCount > 0 && (
                <View className="flex-row items-center gap-x-1 px-2 py-0.5 rounded-full bg-muted">
                  <Ionicons name="images-outline" size={11} color={colors.textMuted} />
                  <Text className="text-[11px] text-muted-foreground">
                    {t("project.photoCount", { count: photoCount })}
                  </Text>
                </View>
              )}
            </View>

            <HighlightedText
              text={item.title}
              searchQuery={searchQuery}
              className="text-base text-foreground font-semibold mb-0.5"
              numberOfLines={2}
            />

            {item.description ? (
              <HighlightedText
                text={item.description}
                searchQuery={searchQuery}
                className="text-xs text-muted-foreground mb-1"
                numberOfLines={1}
              />
            ) : null}

            <View className="flex-row items-center justify-between mt-0.5">
              <Text className="text-[11px] text-muted-foreground" numberOfLines={1}>
                {item.creator?.full_name || item.creator?.username || "-"}
              </Text>
              <Text className="text-[11px] text-muted-foreground">
                {formatRelativeTime(item.created_at, locale)}
              </Text>
            </View>
          </View>

          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.textMuted}
            style={{ marginLeft: 8 }}
          />
        </TouchableOpacity>
      </Card>

      <ActionSheet
        ref={bottomSheetRef}
        snapPoints={["40%"]}
        title={item.title}
        cancelLabel={t("project.cancelBtn")}
        actions={[
          {
            key: "detail",
            label: t("project.detailTitle"),
            onPress: () => {
              bottomSheetRef.current?.close();
              handlePress();
            },
            icon: <Ionicons name="eye-outline" size={20} color={colors.primary} />,
            variant: "default",
          },
          {
            key: "edit",
            label: t("project.editTitle"),
            onPress: handleEdit,
            icon: <Ionicons name="create-outline" size={20} color={colors.primary} />,
            variant: "default",
          },
          ...(canDelete
            ? [
                {
                  key: "delete",
                  label: t("project.deleteBtn"),
                  onPress: handleDelete,
                  icon: <Ionicons name="trash-outline" size={20} color={colors.error} />,
                  variant: "destructive" as const,
                  isLoading: isDeleting,
                  disabled: isDeleting,
                },
              ]
            : []),
        ]}
      />
    </>
  );
});
