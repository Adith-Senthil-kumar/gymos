import { MaterialCommunityIcons } from '@expo/vector-icons';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import {
  EQUIPMENT_ICONS,
  EQUIPMENT_LABELS,
  MUSCLE_COLORS,
  MUSCLE_LABELS,
} from '@/constants/muscles';
import type { Exercise } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { IconName } from '@/types/icons';

interface ExerciseCardProps {
  exercise: Exercise;
  onPress: () => void;
  trailingIcon?: IconName;
  /** Highlight the card as picked (multi-select). */
  selected?: boolean;
}

export const ExerciseCard = memo(function ExerciseCard({
  exercise,
  onPress,
  trailingIcon,
  selected = false,
}: ExerciseCardProps) {
  const t = useAppTheme();
  const muscleColor = MUSCLE_COLORS[exercise.muscleGroup];

  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: t.colors.border }}
      style={[
        styles.row,
        {
          backgroundColor: selected ? `${t.colors.primary}14` : t.colors.card,
          borderColor: selected ? t.colors.primary : t.colors.border,
          borderRadius: t.radius.md,
        },
      ]}
    >
      <View style={[styles.accent, { backgroundColor: muscleColor }]} />
      <View style={styles.body}>
        <Text
          variant="titleSmall"
          numberOfLines={1}
          style={{ color: t.colors.text, fontWeight: '600' }}
        >
          {exercise.name}
        </Text>
        <View style={styles.meta}>
          <View
            style={[styles.pill, { backgroundColor: `${muscleColor}22` }]}
          >
            <Text style={[styles.pillText, { color: muscleColor }]}>
              {MUSCLE_LABELS[exercise.muscleGroup]}
            </Text>
          </View>
          <View style={styles.equipment}>
            <MaterialCommunityIcons
              name={EQUIPMENT_ICONS[exercise.equipment]}
              size={13}
              color={t.colors.textMuted}
            />
            <Text style={[styles.equipmentText, { color: t.colors.textMuted }]}>
              {EQUIPMENT_LABELS[exercise.equipment]}
            </Text>
          </View>
        </View>
      </View>
      <MaterialCommunityIcons
        name={trailingIcon ?? 'chevron-right'}
        size={22}
        color={trailingIcon ? t.colors.primary : t.colors.textMuted}
      />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingRight: 12,
    marginBottom: 8,
    overflow: 'hidden',
  },
  accent: { width: 4, alignSelf: 'stretch' },
  body: { flex: 1, paddingVertical: 12, paddingLeft: 12 },
  meta: { flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 10 },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  pillText: { fontSize: 11, fontWeight: '700' },
  equipment: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  equipmentText: { fontSize: 12 },
});
