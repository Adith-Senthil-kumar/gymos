import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { GradientButton, SheetModal } from '@/components/ui';
import {
  EQUIPMENT_ICONS,
  EQUIPMENT_LABELS,
  MUSCLE_COLORS,
  MUSCLE_LABELS,
} from '@/constants/muscles';
import type { Exercise } from '@/db/schema';
import type { ExercisePR } from '@/db/queries/workoutQueries';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { WeightUnit } from '@/store/settingsStore';
import { formatWeight } from '@/utils/format';

interface ExerciseDetailSheetProps {
  exercise: Exercise | null;
  pr: ExercisePR | null;
  visible: boolean;
  weightUnit: WeightUnit;
  onDismiss: () => void;
  onAddToWorkout: (exercise: Exercise) => void;
  /** Offered for the user's own exercises only. */
  onEdit: (exercise: Exercise) => void;
  onDelete: (exercise: Exercise) => void;
}

export function ExerciseDetailSheet({
  exercise,
  pr,
  visible,
  weightUnit,
  onDismiss,
  onAddToWorkout,
  onEdit,
  onDelete,
}: ExerciseDetailSheetProps) {
  const t = useAppTheme();
  if (!exercise) return null;
  const muscleColor = MUSCLE_COLORS[exercise.muscleGroup];

  return (
    <SheetModal visible={visible} onDismiss={onDismiss} title={exercise.name}>
      <View style={styles.meta}>
        <View style={[styles.pill, { backgroundColor: `${muscleColor}22` }]}>
          <Text style={[styles.pillText, { color: muscleColor }]}>
            {MUSCLE_LABELS[exercise.muscleGroup]}
          </Text>
        </View>
        <View style={styles.equip}>
          <MaterialCommunityIcons
            name={EQUIPMENT_ICONS[exercise.equipment]}
            size={15}
            color={t.colors.textSecondary}
          />
          <Text style={{ color: t.colors.textSecondary }}>
            {EQUIPMENT_LABELS[exercise.equipment]}
          </Text>
        </View>
      </View>

      {pr ? (
        <View
          style={[
            styles.prRow,
            { backgroundColor: `${t.colors.warning}1A`, borderRadius: t.radius.md },
          ]}
        >
          <MaterialCommunityIcons name="trophy" size={18} color={t.colors.warning} />
          <Text style={{ color: t.colors.text, fontWeight: '600' }}>
            PR: {formatWeight(pr.weightKg, weightUnit)} × {pr.reps}
            {'  '}
            <Text style={{ color: t.colors.textSecondary }}>
              (≈ {formatWeight(pr.estimatedOneRM, weightUnit)} 1RM)
            </Text>
          </Text>
        </View>
      ) : null}

      {exercise.instructions ? (
        <Text style={[styles.instructions, { color: t.colors.textSecondary }]}>
          {exercise.instructions}
        </Text>
      ) : null}

      <GradientButton
        label="Add to Workout"
        icon="plus"
        style={{ marginTop: 24 }}
        onPress={() => onAddToWorkout(exercise)}
      />
      {exercise.isCustom ? (
        <View style={styles.ownActions}>
          <Button icon="pencil" onPress={() => onEdit(exercise)}>
            Edit
          </Button>
          <Button
            icon="trash-can-outline"
            textColor={t.colors.danger}
            onPress={() => onDelete(exercise)}
          >
            Delete
          </Button>
        </View>
      ) : null}
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  meta: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  pill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  pillText: { fontSize: 12, fontWeight: '700' },
  equip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  prRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    marginTop: 16,
  },
  instructions: { marginTop: 16, lineHeight: 21, fontSize: 14 },
  ownActions: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 8 },
});
