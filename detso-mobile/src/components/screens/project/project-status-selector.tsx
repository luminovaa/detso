import React from "react";
import { View, TouchableOpacity } from "react-native";
import { Text } from "@/src/components/global/text";
import { PROJECT_STATUS_OPTIONS } from "@/src/features/project/status-helpers";
import { useT } from "@/src/features/i18n/store";
import { ProjectStatus } from "@/src/lib/types";

interface ProjectStatusSelectorProps {
  value: ProjectStatus;
  onChange: (status: ProjectStatus) => void;
  disabled?: boolean;
  variant?: "soft" | "solid";
}

export function ProjectStatusSelector({
  value,
  onChange,
  disabled = false,
  variant = "soft",
}: ProjectStatusSelectorProps) {
  const { t } = useT();

  return (
    <View className="flex-row gap-2">
      {PROJECT_STATUS_OPTIONS.map((option) => {
        const active = value === option.value;
        const activeClass =
          variant === "solid"
            ? "bg-primary border-primary"
            : "bg-primary/10 border-primary";
        const activeTextClass =
          variant === "solid" ? "text-primary-foreground" : "text-primary";

        return (
          <TouchableOpacity
            key={option.value}
            activeOpacity={0.75}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            className={`flex-1 py-2.5 px-2 rounded-xl border items-center ${
              active ? activeClass : "bg-background border-border"
            }`}
          >
            <Text
              weight={active ? "semibold" : "medium"}
              className={`text-xs ${active ? activeTextClass : "text-muted-foreground"}`}
              numberOfLines={1}
            >
              {t(option.labelKey)}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
