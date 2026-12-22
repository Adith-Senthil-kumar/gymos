import { MaterialCommunityIcons } from '@expo/vector-icons';
import { memo, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { Menu, Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { WeightUnit } from '@/store/settingsStore';
import type { ActiveSet } from '@/store/workoutStore';
import { toDisplayWeight, toKg, trimNumber } from '@/utils/format';

const RPE_OPTIONS = [6, 7, 8, 9, 10];

function toInput(value: number): string {
  // Two decimals: what's shown is saved back, and 61.25 must not become 61.3.
  return value > 0 ? String(Math.round(value * 100) / 100) : '';
}

/**
 * Identity-stable callbacks (created once in ActiveWorkoutScreen). Receiving
 * these instead of per-render closures is what lets memo() skip re-rendering
 * every row whenever any other set in the workout changes.
 */
export interface SetRowActions {
  changeWeightKg: (exerciseId: number, setId: string, kg: number) => void;
  changeReps: (exerciseId: number, setId: string, reps: number) => void;
  toggleComplete: (exerciseId: number, setId: string) => void;
  setRpe: (exerciseId: number, setId: string, rpe: number | null) => void;
  cycleType: (exerciseId: number, setId: string) => void;
  openPlates: (weightKg: number) => void;
  deleteSet: (exerciseId: number, setId: string) => void;
}

interface SetRowProps {
  set: ActiveSet;
  exerciseId: number;
  weightUnit: WeightUnit;
  placeholderWeight?: string;
  placeholderReps?: string;
  actions: SetRowActions;
}

export const SetRow = memo(function SetRow({
  set,
  exerciseId,
  weightUnit,
  placeholderWeight,
  placeholderReps,
  actions,
}: SetRowProps) {
  const t = useAppTheme();
  const [weightText, setWeightText] = useState(() =>
    toInput(toDisplayWeight(set.weightKg, weightUnit)),
  );
  const [repsText, setRepsText] = useState(() => toInput(set.reps));
  const [menuOpen, setMenuOpen] = useState(false);
  const weightFocused = useRef(false);
  const repsFocused = useRef(false);

  useEffect(() => {
    if (!weightFocused.current) {
      setWeightText(toInput(toDisplayWeight(set.weightKg, weightUnit)));
    }
  }, [set.weightKg, weightUnit]);
  useEffect(() => {
    if (!repsFocused.current) setRepsText(toInput(set.reps));
  }, [set.reps]);

  const completed = set.completed;
  const fieldBg = completed ? t.colors.surfaceVariant : t.colors.background;
  // Set type, toggled by long-pressing the number: warmup (W) / drop set (D).
  const setType = set.isWarmup ? 'warmup' : set.isDropSet ? 'drop' : 'normal';
  const typeColor =
    setType === 'warmup'
      ? t.colors.warning
      : setType === 'drop'
        ? t.colors.primary
        : t.colors.textSecondary;

  // Buffer typing locally; only push to the store on blur / before completing.
  // Writing to the store on every keystroke re-renders the whole workout screen,
  // which on Android drops keystrokes and re-runs its auto-scroll effects.
  const handleWeight = (text: string) => setWeightText(text);
  const handleReps = (text: string) => setRepsText(text.replace(/[^0-9]/g, ''));

  const commitWeight = () => {
    const n = parseFloat(weightText.replace(',', '.'));
    actions.changeWeightKg(
      exerciseId,
      set.id,
      Number.isFinite(n) ? toKg(n, weightUnit) : 0,
    );
  };
  const commitReps = () => {
    const n = parseInt(repsText.replace(/[^0-9]/g, ''), 10);
    actions.changeReps(exerciseId, set.id, Number.isFinite(n) ? n : 0);
  };

  const renderRightActions = () => (
    <Pressable
      onPress={() => actions.deleteSet(exerciseId, set.id)}
      accessibilityRole="button"
      accessibilityLabel={`Delete set ${set.setNumber}`}
      style={[styles.delete, { backgroundColor: t.colors.danger }]}
    >
      <MaterialCommunityIcons name="trash-can-outline" size={20} color="#fff" />
      <Text style={styles.deleteText}>Delete</Text>
    </Pressable>
  );

  return (
    <ReanimatedSwipeable
      renderRightActions={renderRightActions}
      overshootRight={false}
    >
      <View
        style={[
          styles.row,
          {
            backgroundColor: completed ? `${t.colors.success}14` : t.colors.card,
          },
        ]}
      >
        <Pressable
          onLongPress={() => actions.cycleType(exerciseId, set.id)}
          delayLongPress={300}
          accessibilityRole="button"
          accessibilityLabel={`Set ${set.setNumber}${
            setType === 'warmup'
              ? ', warmup'
              : setType === 'drop'
                ? ', drop set'
                : ''
          }. Long press to change set type`}
          hitSlop={6}
          style={[
            styles.numWrap,
            {
              backgroundColor:
                setType === 'normal'
                  ? t.colors.surfaceVariant
                  : `${typeColor}22`,
            },
          ]}
        >
          <Text style={[styles.numText, { color: typeColor }]}>
            {setType === 'warmup' ? 'W' : setType === 'drop' ? 'D' : set.setNumber}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => actions.openPlates(set.weightKg)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Open plate calculator"
          style={[styles.plateBtn, { borderColor: t.colors.border }]}
        >
          <MaterialCommunityIcons
            name="dumbbell"
            size={16}
            color={t.colors.textSecondary}
          />
        </Pressable>

        <TextInput
          value={weightText}
          onChangeText={handleWeight}
          onFocus={() => {
            weightFocused.current = true;
          }}
          onBlur={() => {
            weightFocused.current = false;
            commitWeight();
            const n = parseFloat(weightText.replace(',', '.'));
            setWeightText(toInput(Number.isFinite(n) ? n : 0));
          }}
          keyboardType="decimal-pad"
          placeholder={placeholderWeight ?? '0'}
          placeholderTextColor={t.colors.textMuted}
          accessibilityLabel={`Weight in ${weightUnit}`}
          style={[
            styles.input,
            {
              color: t.colors.text,
              backgroundColor: fieldBg,
              borderColor: t.colors.border,
            },
          ]}
        />
        <Text style={[styles.times, { color: t.colors.textMuted }]}>×</Text>
        <TextInput
          value={repsText}
          onChangeText={handleReps}
          onFocus={() => {
            repsFocused.current = true;
          }}
          onBlur={() => {
            repsFocused.current = false;
            commitReps();
            const n = parseInt(repsText.replace(/[^0-9]/g, ''), 10);
            setRepsText(toInput(Number.isFinite(n) ? n : 0));
          }}
          keyboardType="number-pad"
          placeholder={placeholderReps ?? '0'}
          placeholderTextColor={t.colors.textMuted}
          accessibilityLabel="Reps"
          style={[
            styles.input,
            {
              color: t.colors.text,
              backgroundColor: fieldBg,
              borderColor: t.colors.border,
            },
          ]}
        />

        <Menu
          visible={menuOpen}
          onDismiss={() => setMenuOpen(false)}
          anchor={
            <Pressable
              onPress={() => setMenuOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={
                set.rpe != null ? `RPE ${trimNumber(set.rpe)}` : 'Set RPE'
              }
              style={[styles.rpe, { borderColor: t.colors.border }]}
            >
              <Text
                style={[
                  styles.rpeText,
                  {
                    color:
                      set.rpe != null ? t.colors.primary : t.colors.textMuted,
                  },
                ]}
              >
                {set.rpe != null ? `@${trimNumber(set.rpe)}` : 'RPE'}
              </Text>
            </Pressable>
          }
        >
          {RPE_OPTIONS.map((v) => (
            <Menu.Item
              key={v}
              title={`RPE ${v}`}
              onPress={() => {
                actions.setRpe(exerciseId, set.id, v);
                setMenuOpen(false);
              }}
            />
          ))}
          <Menu.Item
            title="Clear"
            onPress={() => {
              actions.setRpe(exerciseId, set.id, null);
              setMenuOpen(false);
            }}
          />
        </Menu>

        <Pressable
          onPress={() => {
            // Commit any in-progress typing so the logged set uses fresh values
            // (tapping the check doesn't blur the inputs with persistTaps on).
            if (weightFocused.current) commitWeight();
            if (repsFocused.current) commitReps();
            actions.toggleComplete(exerciseId, set.id);
          }}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={
            completed
              ? `Set ${set.setNumber} completed. Tap to undo`
              : `Mark set ${set.setNumber} complete`
          }
          accessibilityState={{ selected: completed }}
          style={[
            styles.check,
            {
              backgroundColor: completed ? t.colors.success : 'transparent',
              borderColor: completed ? t.colors.success : t.colors.border,
            },
          ]}
        >
          <MaterialCommunityIcons
            name="check-bold"
            size={18}
            color={completed ? '#fff' : t.colors.textMuted}
          />
        </Pressable>
      </View>
    </ReanimatedSwipeable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    gap: 8,
    borderRadius: 10,
    marginTop: 6,
  },
  numWrap: {
    width: 30,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numText: { fontSize: 13, fontWeight: '700' },
  plateBtn: {
    width: 28,
    height: 42,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: 42,
    borderWidth: 1,
    borderRadius: 8,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
    paddingVertical: 0,
  },
  times: { fontSize: 14 },
  rpe: {
    width: 42,
    height: 42,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rpeText: { fontSize: 12, fontWeight: '700' },
  check: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delete: {
    width: 88,
    flexDirection: 'row',
    gap: 4,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    marginTop: 6,
  },
  deleteText: { color: '#fff', fontWeight: '700', fontSize: 12 },
});
