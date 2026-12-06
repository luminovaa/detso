import React, { forwardRef, useState, useCallback, useEffect } from "react";
import { View, TouchableOpacity } from "react-native";
import {
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetBackdrop,
  BottomSheetBackdropProps,
  BottomSheetTextInput,
} from "@gorhom/bottom-sheet";

import { Text } from "../../global/text";
import { Badge } from "../../global/badge";
import { MultiPhotoPicker } from "../../global/multi-photo-picker";
import { useT } from "@/src/features/i18n/store";
import { useUpdateTicketStatus } from "@/src/features/ticket/hooks";
import { TicketStatus } from "@/src/lib/types";
import { appendFormDataFiles } from "@/src/lib/form-data";
import { BadgeVariantKey } from "@/src/lib/badge-variants";
import { useThemeColor } from "@/src/lib/theme-colors";
interface UpdateStatusSheetProps {
  ticketId: string;
  currentStatus: TicketStatus;
}

const STATUS_OPTIONS: { value: TicketStatus; labelKey: string; variant: BadgeVariantKey }[] = [
  { value: "OPEN", labelKey: "ticket.statusOpen", variant: "info" },
  { value: "IN_PROGRESS", labelKey: "ticket.statusInProgress", variant: "warning" },
  { value: "RESOLVED", labelKey: "ticket.statusResolved", variant: "success" },
  { value: "CLOSED", labelKey: "ticket.statusClosed", variant: "neutral" },
];

function UpdateStatusSheetInner(
  { ticketId, currentStatus }: UpdateStatusSheetProps,
  ref: React.ForwardedRef<BottomSheetModal>,
) {
    const { t } = useT();
    const colors = useThemeColor();
    const [selectedStatus, setSelectedStatus] = useState<TicketStatus>(currentStatus);
    const [note, setNote] = useState("");
    const [photos, setPhotos] = useState<string[]>([]);
    const updateStatus = useUpdateTicketStatus();

    useEffect(() => {
      setSelectedStatus(currentStatus);
      setNote("");
      setPhotos([]);
    }, [ticketId, currentStatus]);

    const isResolvingOrClosing = selectedStatus === "RESOLVED" || selectedStatus === "CLOSED";
    const canSubmit = selectedStatus !== currentStatus;

    const handleSelectStatus = (status: TicketStatus) => {
      setSelectedStatus(status);
      if (status !== "RESOLVED" && status !== "CLOSED") {
        setPhotos([]);
      }
    };

    const handleDismiss = useCallback(() => {
      setSelectedStatus(currentStatus);
      setNote("");
      setPhotos([]);
    }, [currentStatus]);

    const handleSubmit = () => {
      const formData = new FormData();
      formData.append("status", selectedStatus);
      if (note.trim()) {
        formData.append("description", note.trim());
      }
      if (isResolvingOrClosing && photos.length > 0) {
        appendFormDataFiles(formData, "images", photos, `ticket-${ticketId}`);
      }

      updateStatus.mutate(
        { id: ticketId, formData },
        {
          onSuccess: () => {
            setNote("");
            setPhotos([]);
            if (ref && typeof ref !== "function") {
              ref.current?.close();
            }
          },
        },
      );
    };

    const renderBackdrop = useCallback(
      (props: BottomSheetBackdropProps) => (
        <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.5} />
      ),
      [],
    );

    return (
      <BottomSheetModal
        ref={ref}
        snapPoints={["80%"]}
        backdropComponent={renderBackdrop}
        onDismiss={handleDismiss}
        backgroundStyle={{ backgroundColor: colors.card }}
        handleIndicatorStyle={{ backgroundColor: colors.textMuted }}
      >
        <BottomSheetScrollView
          className="flex-1 px-6 pt-2"
          contentContainerStyle={{ paddingBottom: 36 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Title */}
          <Text weight="bold" className="text-lg text-foreground mb-4">
            {t("ticket.selectNewStatus")}
          </Text>

          {/* Status Options */}
          <View className="gap-y-2 mb-4">
            {STATUS_OPTIONS.map((option) => (
              <TouchableOpacity
                key={option.value}
                activeOpacity={0.7}
                onPress={() => handleSelectStatus(option.value)}
                className={`flex-row items-center p-3 rounded-xl border ${
                  selectedStatus === option.value
                    ? "border-primary bg-primary/5"
                    : "border-border"
                }`}
              >
                <View className={`w-5 h-5 rounded-full border-2 items-center justify-center mr-3 ${
                  selectedStatus === option.value ? "border-primary" : "border-muted-foreground"
                }`}>
                  {selectedStatus === option.value && (
                    <View className="w-2.5 h-2.5 rounded-full bg-primary" />
                  )}
                </View>
                <Badge colorVariant={option.variant}>
                  {t(option.labelKey)}
                </Badge>
                {option.value === currentStatus && (
                  <Text className="text-xs text-muted-foreground ml-2">(current)</Text>
                )}
              </TouchableOpacity>
            ))}
          </View>

          {/* Note Input */}
          <BottomSheetTextInput
            placeholder={t("ticket.noteOptional")}
            value={note}
            onChangeText={setNote}
            multiline
            numberOfLines={2}
            className="border border-border rounded-xl p-3 text-sm text-foreground mb-3"
            placeholderTextColor={colors.textMuted}
            style={{ textAlignVertical: "top", minHeight: 60 }}
          />

          {/* Photo Section */}
          {isResolvingOrClosing && (
            <View className="mb-4">
              <MultiPhotoPicker
                photos={photos}
                onChange={setPhotos}
                compact
              />
            </View>
          )}

          {/* Submit Button */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleSubmit}
            disabled={!canSubmit || updateStatus.isPending}
            className={`h-12 rounded-xl items-center justify-center ${
              canSubmit && !updateStatus.isPending ? "bg-primary" : "bg-muted"
            }`}
          >
            <Text
              weight="semibold"
              className={`text-base ${canSubmit && !updateStatus.isPending ? "text-primary-foreground" : "text-muted-foreground"}`}
            >
              {updateStatus.isPending ? t("ticket.updating") : t("ticket.confirmStatusUpdate")}
            </Text>
          </TouchableOpacity>
        </BottomSheetScrollView>
      </BottomSheetModal>
    );
}

export const UpdateStatusSheet = forwardRef<BottomSheetModal, UpdateStatusSheetProps>(UpdateStatusSheetInner);
UpdateStatusSheet.displayName = "UpdateStatusSheet";
