import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '@/src/components/global/text';
import { Button } from '@/src/components/global/button';
import { MultiPhotoPicker } from '@/src/components/global/multi-photo-picker';
import { useT } from '@/src/features/i18n/store';
import { Schedule } from '@/src/lib/types';
import { useThemeColor } from '@/src/lib/theme-colors';

interface CompleteScheduleSectionProps {
  schedule: Schedule;
  photos: string[];
  setPhotos: (uris: string[]) => void;
  notes: string;
  setNotes: (text: string) => void;
  completeProject?: boolean;
  setCompleteProject?: (value: boolean) => void;
  onComplete: () => void;
  isLoading: boolean;
}

export function CompleteScheduleSection({
  schedule,
  photos,
  setPhotos,
  notes,
  setNotes,
  completeProject = false,
  setCompleteProject,
  onComplete,
  isLoading,
}: CompleteScheduleSectionProps) {
  const { t } = useT();
  const colors = useThemeColor();
  const hasTicket = !!schedule.ticket_id;
  const hasProject = !!schedule.project_id;

  return (
    <View className="px-4 py-4 border-t border-border">
      <Text className="text-sm font-semibold mb-3">
        {t('schedule.completeTitle')}
      </Text>

      {/* Photo Upload */}
      <View className="mb-4">
        <MultiPhotoPicker
          photos={photos}
          onChange={setPhotos}
          maxPhotos={hasTicket || hasProject ? 8 : 1}
          compact
          disabled={isLoading}
        />
      </View>

      {hasProject && setCompleteProject && (
        <TouchableOpacity
          activeOpacity={0.7}
          disabled={isLoading}
          onPress={() => setCompleteProject(!completeProject)}
          className="flex-row items-center gap-2.5 mb-4 py-2.5 px-3 rounded-xl border border-border bg-muted/20"
        >
          <Ionicons
            name={completeProject ? 'checkbox' : 'square-outline'}
            size={20}
            color={completeProject ? colors.primary : colors.textMuted}
          />
          <Text className="text-sm text-foreground flex-1">
            {t('schedule.completeProjectToggle')}
          </Text>
        </TouchableOpacity>
      )}

      {/* Notes Input */}
      <View className="mb-4">
        <Text className="text-sm text-muted-foreground mb-2">
          {t('schedule.completeNotesLabel')}
        </Text>
        <BottomSheetTextInput
          className="border border-border rounded-lg p-3 text-foreground min-h-[80px]"
          placeholder={t('schedule.completeNotesPlaceholder')}
          placeholderTextColor={colors.textMuted}
          value={notes}
          onChangeText={setNotes}
          multiline
          numberOfLines={3}
          style={{ textAlignVertical: 'top' }}
        />
      </View>

      {/* Complete Button */}
      <Button
        onPress={onComplete}
        isLoading={isLoading}
      >
        <View className="flex-row items-center gap-2">
          <Ionicons name="checkmark-circle" size={16} color={colors.white} />
          <Text className="text-primary-foreground font-semibold">
            {hasTicket
              ? t('schedule.completeBtnWithTicket')
              : hasProject
                ? t('schedule.completeBtnWithProject')
                : t('schedule.completeBtn')
            }
          </Text>
        </View>
      </Button>
    </View>
  );
}
