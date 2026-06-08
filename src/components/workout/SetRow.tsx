import { MaterialCommunityIcons } from '@expo/vector-icons';
import { memo, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { Menu, Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { WeightUnit } from '@/store/settingsStore';
import type { ActiveSet } from '@/store/workoutStore';
import { toDisplayWeight, toKg, trimNumber } from '@/utils/format';

const RPE_OPTIONS = [6, 7, 8, 9, 10];

function toInput(value: number): string {
  return value > 0 ? trimNumber(value) : '';
}

interface SetRowProps {
  set: ActiveSet;
  weightUnit: WeightUnit;
  placeholderWeight?: string;
  placeholderReps?: string;
  onChangeWeightKg: (kg: number) => void;
  onChangeReps: (reps: number) => void;
  onToggleComplete: () => void;
  onSetRpe: (rpe: number | null) => void;
  onCycleType: () => void;
  onOpenPlates: () => void;
  onDelete: () => void;
}

export const SetRow = memo(function SetRow({
  set,
  weightUnit,
  placeholderWeight,
  placeholderReps,
  onChangeWeightKg,
  onChangeReps,
  onToggleComplete,
  onSetRpe,
  onCycleType,
  onOpenPlates,
  onDelete,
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

  const handleWeight = (text: string) => {
    setWeightText(text);
    const n = parseFloat(text.replace(',', '.'));
    onChangeWeightKg(Number.isFinite(n) ? toKg(n, weightUnit) : 0);
  };
  const handleReps = (text: string) => {
    const clean = text.replace(/[^0-9]/g, '');
    setRepsText(clean);
    const n = parseInt(clean, 10);
    onChangeReps(Number.isFinite(n) ? n : 0);
  };

  const renderRightActions = () => (
    <Pressable
      onPress={onDelete}
      style={[styles.delete, { backgroundColor: t.colors.danger }]}
    >
      <MaterialCommunityIcons name="trash-can-outline" size={20} color="#fff" />
      <Text style={styles.deleteText}>Delete</Text>
    </Pressable>
  );

  return (
    <Swipeable renderRightActions={renderRightActions} overshootRight={false}>
      <View
        style={[
          styles.row,
          {
            backgroundColor: completed ? `${t.colors.success}14` : t.colors.card,
          },
        ]}
      >
        <Pressable
          onLongPress={onCycleType}
          delayLongPress={300}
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
          onPress={onOpenPlates}
          hitSlop={6}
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
            setWeightText(toInput(toDisplayWeight(set.weightKg, weightUnit)));
          }}
          keyboardType="decimal-pad"
          placeholder={placeholderWeight ?? '0'}
          placeholderTextColor={t.colors.textMuted}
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
            setRepsText(toInput(set.reps));
          }}
          keyboardType="number-pad"
          placeholder={placeholderReps ?? '0'}
          placeholderTextColor={t.colors.textMuted}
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
                onSetRpe(v);
                setMenuOpen(false);
              }}
            />
          ))}
          <Menu.Item
            title="Clear"
            onPress={() => {
              onSetRpe(null);
              setMenuOpen(false);
            }}
          />
        </Menu>

        <Pressable
          onPress={onToggleComplete}
          hitSlop={6}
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
    </Swipeable>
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
    width: 42,
    height: 42,
    borderRadius: 21,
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
