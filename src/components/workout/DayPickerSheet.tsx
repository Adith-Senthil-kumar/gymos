import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { SheetModal } from '@/components/ui';
import { useAppTheme } from '@/hooks/useAppTheme';

export interface DayOption {
  label: string;
  exerciseCount: number;
}

interface DayPickerSheetProps {
  visible: boolean;
  routineName: string;
  days: DayOption[];
  /** Marked as the one that comes next. */
  nextLabel?: string;
  onPick: (label: string) => void;
  onDismiss: () => void;
}

/** Bottom sheet that asks which day of a multi-day routine to train today. */
export function DayPickerSheet({
  visible,
  routineName,
  days,
  nextLabel,
  onPick,
  onDismiss,
}: DayPickerSheetProps) {
  const t = useAppTheme();
  return (
    <SheetModal
      visible={visible}
      onDismiss={onDismiss}
      title="Which day?"
      subtitle={routineName}
    >
      <View style={styles.list}>
        {days.map((day) => (
          <Pressable
            key={day.label}
            accessibilityRole="button"
            onPress={() => onPick(day.label)}
            style={[
              styles.row,
              {
                backgroundColor: t.colors.surfaceVariant,
                borderColor:
                  day.label === nextLabel ? t.colors.primary : t.colors.border,
                borderRadius: t.radius.md,
              },
            ]}
          >
            <View
              style={[styles.badge, { backgroundColor: `${t.colors.primary}22` }]}
            >
              <MaterialCommunityIcons
                name="calendar-today"
                size={18}
                color={t.colors.primary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.colors.text, fontWeight: '700', fontSize: 16 }}>
                {day.label}
              </Text>
              <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>
                {day.exerciseCount} exercise
                {day.exerciseCount === 1 ? '' : 's'}
                {day.label === nextLabel ? ' · Up next' : ''}
              </Text>
            </View>
            <MaterialCommunityIcons
              name="play-circle"
              size={26}
              color={t.colors.primary}
            />
          </Pressable>
        ))}
      </View>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  badge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
