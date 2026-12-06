import React, { useState, useCallback, useMemo } from "react";
import {
  View,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Href, router } from "expo-router";

import { ScreenWrapper } from "@/src/components/global/screen-wrapper";
import { EmptyState } from "@/src/components/global/empty-state";
import { SearchBar } from "@/src/components/global/search-bar";
import { Text } from "@/src/components/global/text";
import { ProjectSkeletonLoading } from "@/src/components/screens/project/skeleton-loading";
import { ProjectItem } from "@/src/components/screens/project/project-item";

import { useInfiniteProjects, useDeleteProject } from "@/src/features/project/hooks";
import { PROJECT_STATUS_OPTIONS } from "@/src/features/project/status-helpers";
import { useT } from "@/src/features/i18n/store";
import { useTabBarHeight } from "@/src/hooks/use-tab-bar-height";
import { useDebounceSearch } from "@/src/hooks/use-debounce-search";
import { Project, ProjectStatus } from "@/src/lib/types";
import { useThemeColor } from "@/src/lib/theme-colors";

export default function ProjectListScreen() {
  const { t } = useT();
  const colors = useThemeColor();
  const { contentPaddingBottom } = useTabBarHeight();
  const fabBottom = 16;

  const { searchQuery, debouncedSearch, handleSearchChange, clearSearch } = useDebounceSearch();
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | undefined>(undefined);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const {
    data,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch,
    isRefetching,
  } = useInfiniteProjects({
    limit: 10,
    search: debouncedSearch || undefined,
    status: statusFilter,
  });

  const projects: Project[] = useMemo(
    () => data?.pages.flatMap((page) => page?.data?.projects ?? []) ?? [],
    [data?.pages],
  );

  const deleteProject = useDeleteProject();

  const handleRefresh = useCallback(() => {
    refetch();
  }, [refetch]);

  const handleLoadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handleDelete = useCallback(
    (id: string) => {
      setDeletingId(id);
      deleteProject.mutate(id, {
        onSettled: () => setDeletingId(null),
      });
    },
    [deleteProject],
  );

  return (
    <ScreenWrapper
      headerTitle={t("project.title")}
      showBackButton
      isLoading={isLoading && !debouncedSearch}
    >
      <View className="pt-4 pb-2">
        <SearchBar
          value={searchQuery}
          onChangeText={handleSearchChange}
          placeholder={t("project.searchPlaceholder")}
          onClear={clearSearch}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingTop: 10, paddingBottom: 4 }}
        >
          <TouchableOpacity
            onPress={() => setStatusFilter(undefined)}
            className={`px-3.5 py-1.5 rounded-full border ${
              !statusFilter
                ? "bg-primary border-primary"
                : "bg-card border-border"
            }`}
          >
            <Text
              weight="medium"
              className={`text-xs ${
                !statusFilter ? "text-primary-foreground" : "text-foreground"
              }`}
            >
              {t("project.allStatuses")}
            </Text>
          </TouchableOpacity>
          {PROJECT_STATUS_OPTIONS.map((option) => {
            const active = statusFilter === option.value;
            return (
              <TouchableOpacity
                key={option.value}
                onPress={() => setStatusFilter(option.value)}
                className={`px-3.5 py-1.5 rounded-full border ${
                  active ? "bg-primary border-primary" : "bg-card border-border"
                }`}
              >
                <Text
                  weight="medium"
                  className={`text-xs ${
                    active ? "text-primary-foreground" : "text-foreground"
                  }`}
                >
                  {t(option.labelKey)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <ProjectSkeletonLoading />
      ) : (
        <FlatList
          data={projects}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <ProjectItem
              item={item}
              searchQuery={debouncedSearch}
              onDelete={handleDelete}
              isDeleting={deletingId === item.id}
            />
          )}
          contentContainerStyle={{ paddingVertical: 8, paddingBottom: contentPaddingBottom }}
          showsVerticalScrollIndicator={false}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching && !isFetchingNextPage}
              onRefresh={handleRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="briefcase-outline"
              title={t("project.emptyTitle")}
              description={t("project.emptyDesc")}
              actionLabel={t("project.refresh")}
              onAction={handleRefresh}
              isLoading={isRefetching}
            />
          }
          ListFooterComponent={
            isFetchingNextPage ? (
              <View className="py-4 items-center">
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : null
          }
        />
      )}

      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => router.push("/project/create" as Href)}
        className="absolute right-6 w-14 h-14 bg-primary rounded-full items-center justify-center shadow-lg shadow-primary/40 elevation-5"
        style={{ bottom: fabBottom }}
      >
        <Ionicons name="add" size={28} color={colors.white} />
      </TouchableOpacity>
    </ScreenWrapper>
  );
}
