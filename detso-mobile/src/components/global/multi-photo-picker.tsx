import React, { useState } from "react";
import { View, TouchableOpacity, ScrollView, ActivityIndicator } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

import { Text } from "./text";
import { useT } from "@/src/features/i18n/store";
import { useThemeColor } from "@/src/lib/theme-colors";

interface MultiPhotoPickerProps {
  photos: string[];
  onChange: (uris: string[]) => void;
  maxPhotos?: number;
  title?: string;
  hint?: string;
  compact?: boolean;
  disabled?: boolean;
}

/**
 * Normalizes picked gallery/camera URIs (.heic/.webp/content://) into portrait-preserving JPEG files.
 */
async function normalizeToJpegUri(uri: string): Promise<string> {
  try {
    const ref = await ImageManipulator.manipulate(uri).renderAsync();
    const result = await ref.saveAsync({
      compress: 0.8,
      format: SaveFormat.JPEG,
    });
    return result.uri;
  } catch {
    return uri;
  }
}

/**
 * Reusable optional portrait multi-photo picker supporting camera capture and multi-select gallery.
 */
export function MultiPhotoPicker({
  photos,
  onChange,
  maxPhotos = 8,
  title,
  hint,
  compact = false,
  disabled = false,
}: MultiPhotoPickerProps) {
  const { t } = useT();
  const colors = useThemeColor();
  const [isProcessing, setIsProcessing] = useState(false);
  const remaining = Math.max(0, maxPhotos - photos.length);
  const isBusy = disabled || isProcessing;

  const appendNormalizedAssets = async (assets: ImagePicker.ImagePickerAsset[]) => {
    const sliced = assets.slice(0, remaining);
    if (sliced.length === 0) return;

    setIsProcessing(true);
    try {
      const normalized = await Promise.all(sliced.map((asset) => normalizeToJpegUri(asset.uri)));
      const next = [...photos];
      for (const uri of normalized) {
        if (next.length >= maxPhotos) break;
        if (!next.includes(uri)) {
          next.push(uri);
        }
      }
      onChange(next);
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePickFromGallery = async () => {
    if (isBusy || remaining <= 0) return;

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
      allowsEditing: false,
    });

    if (!result.canceled && result.assets.length > 0) {
      await appendNormalizedAssets(result.assets);
    }
  };

  const handleTakePhoto = async () => {
    if (isBusy || remaining <= 0) return;

    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchCameraAsync({
      quality: 0.8,
      allowsEditing: false,
    });

    if (!result.canceled && result.assets[0]) {
      await appendNormalizedAssets([result.assets[0]]);
    }
  };

  const handleRemove = (index: number) => {
    if (isBusy) return;
    onChange(photos.filter((_, idx) => idx !== index));
  };

  return (
    <View>
      {title ? (
        <View className="flex-row items-center justify-between mb-1">
          <Text weight="bold" className="text-base text-foreground">
            {title}
          </Text>
          <Text className="text-xs text-muted-foreground">
            {photos.length}/{maxPhotos}
          </Text>
        </View>
      ) : (
        <View className="flex-row items-center justify-between mb-2">
          <Text className="text-xs text-muted-foreground">
            {t("ticket.photoOptionalMulti")}
          </Text>
          <Text className="text-xs text-muted-foreground">
            {photos.length}/{maxPhotos}
          </Text>
        </View>
      )}

      {hint ? (
        <Text className="text-xs text-muted-foreground mb-3">{hint}</Text>
      ) : null}

      {photos.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 10, paddingBottom: remaining > 0 ? 12 : 4 }}
        >
          {photos.map((uri, index) => (
            <View
              key={`${uri}-${index}`}
              className={`relative aspect-[3/4] ${
                compact ? "w-24" : "w-28"
              } rounded-xl overflow-hidden bg-muted border border-border`}
            >
              <Image
                source={{ uri }}
                style={{ width: "100%", height: "100%" }}
                contentFit="contain"
              />
              {!isBusy && (
                <TouchableOpacity
                  onPress={() => handleRemove(index)}
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/65 items-center justify-center"
                >
                  <Ionicons name="close" size={14} color={colors.white} />
                </TouchableOpacity>
              )}
            </View>
          ))}
        </ScrollView>
      )}

      {remaining > 0 && (
        <View className="flex-row gap-x-3">
          <TouchableOpacity
            activeOpacity={0.7}
            disabled={isBusy}
            onPress={handleTakePhoto}
            className={`flex-1 ${
              compact || photos.length > 0 ? "h-14" : "h-20"
            } rounded-xl border border-dashed border-border items-center justify-center flex-row gap-x-2`}
          >
            {isProcessing ? (
              <ActivityIndicator size="small" color={colors.textMuted} />
            ) : (
              <Ionicons name="camera-outline" size={20} color={colors.textMuted} />
            )}
            <Text className="text-xs text-muted-foreground">
              {t("ticket.cameraLabel")}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.7}
            disabled={isBusy}
            onPress={handlePickFromGallery}
            className={`flex-1 ${
              compact || photos.length > 0 ? "h-14" : "h-20"
            } rounded-xl border border-dashed border-border items-center justify-center flex-row gap-x-2`}
          >
            {isProcessing ? (
              <ActivityIndicator size="small" color={colors.textMuted} />
            ) : (
              <Ionicons name="images-outline" size={20} color={colors.textMuted} />
            )}
            <Text className="text-xs text-muted-foreground">
              {t("ticket.galleryLabel")}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}
