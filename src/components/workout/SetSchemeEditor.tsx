import { MaterialCommunityIcons } from '@expo/vector-icons';
import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import type { RoutineSetTarget } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { WeightUnit } from '@/store/settingsStore';
import { toDisplayWeight, toKg, trimNumber } from '@/utils/format';
import { makeSetTarget } from '@/utils/routine';

/* A target plus a stable local id, so rows keep their text buffers across edits. */
interface Row extends RoutineSetTarget {
  _id: string;
}
let seq = 0;
const rid = (): string => `st${(seq += 1)}`;
const toRows = (targets: RoutineSetTarget[]): Row[] =>
  targets.map((t) => ({ ...t, _id: rid() }));
const fromRows = (rows: Row[]): RoutineSetTarget[] =>
  rows.map(({ _id, ...target }) => target);

/** Parse a reps field that may be a single value ("8") or a range ("8-12"). */
function parseReps(text: string): { reps: number; repsMax: number | null } | null {
  const range = text.trim().match(/^(\d+)\s*[-–]\s*(\d+)$/);
  if (range) {
    const lo = parseInt(range[1]!, 10);
    const hi = parseInt(range[2]!, 10);
    if (lo > 0 && hi > lo) return { reps: lo, repsMax: hi };
    if (lo > 0) return { reps: lo, repsMax: null };
    return null;
  }
  const n = parseInt(text.trim(), 10);
  return Number.isFinite(n) && n > 0 ? { reps: n, repsMax: null } : null;
}

const repsText = (s: RoutineSetTarget): string =>
  s.repsMax && s.repsMax > s.reps ? `${s.reps}-${s.repsMax}` : `${s.reps}`;

interface Props {
  initial: RoutineSetTarget[];
  onChange: (targets: RoutineSetTarget[]) => void;
  weightUnit: WeightUnit;
}

/**
 * Edits an ordered per-set prescription: each row is a warm-up or working set
 * with reps (or a range), optional prescribed weight, and optional target RPE.
 * Controlled by the parent via `initial` (read once) + `onChange`; mount with a
 * `key` per exercise so internal row buffers reset cleanly between exercises.
 */
export function SetSchemeEditor({ initial, onChange, weightUnit }: Props) {
  const t = useAppTheme();
  const [rows, setRows] = useState<Row[]>(() =>
    toRows(initial.length ? initial : [makeSetTarget(10)]),
  );

  const commit = (next: Row[]) => {
    setRows(next);
    onChange(fromRows(next));
  };
  const patch = (id: string, p: Partial<RoutineSetTarget>) =>
    commit(rows.map((r) => (r._id === id ? { ...r, ...p } : r)));
  const remove = (id: string) => {
    if (rows.length <= 1) return;
    commit(rows.filter((r) => r._id !== id));
  };
  const addWorking = () => {
    const last = [...rows].reverse().find((r) => !r.isWarmup);
    commit([
      ...rows,
      {
        ...makeSetTarget(last?.reps ?? 10, {
          repsMax: last?.repsMax ?? null,
          weightKg: last?.weightKg ?? null,
          rpe: last?.rpe ?? null,
        }),
        _id: rid(),
      },
    ]);
  };
  const addWarmup = () => {
    // Warm-ups lead the exercise, so insert before the first working set.
    const firstWorking = rows.findIndex((r) => !r.isWarmup);
    const at = firstWorking === -1 ? rows.length : firstWorking;
    const next = [...rows];
    next.splice(at, 0, { ...makeSetTarget(8, { isWarmup: true }), _id: rid() });
    commit(next);
  };

  let workingNo = 0;
  return (
    <View>
      <View style={styles.headerRow}>
        <Text style={[styles.head, { color: t.colors.textMuted, flex: 1 }]}>
          SET
        </Text>
        <Text style={[styles.head, styles.colReps, { color: t.colors.textMuted }]}>
          REPS
        </Text>
        <Text style={[styles.head, styles.colNum, { color: t.colors.textMuted }]}>
          {weightUnit === 'kg' ? 'KG' : 'LB'}
        </Text>
        <Text style={[styles.head, styles.colNum, { color: t.colors.textMuted }]}>
          RPE
        </Text>
        <View style={styles.colDelete} />
      </View>

      <View>
        {rows.map((r) => {
          if (!r.isWarmup) workingNo += 1;
          return (
            <SetSchemeRow
              key={r._id}
              row={r}
              label={r.isWarmup ? 'W' : String(workingNo)}
              weightUnit={weightUnit}
              canDelete={rows.length > 1}
              onPatch={(p) => patch(r._id, p)}
              onRemove={() => remove(r._id)}
            />
          );
        })}
      </View>

      <View style={styles.addRow}>
        <Pressable
          onPress={addWarmup}
          style={[styles.addBtn, { borderColor: t.colors.border }]}
        >
          <MaterialCommunityIcons
            name="fire"
            size={15}
            color={t.colors.textSecondary}
          />
          <Text style={{ color: t.colors.textSecondary, fontWeight: '700', fontSize: 12 }}>
            Warm-up
          </Text>
        </Pressable>
        <Pressable
          onPress={addWorking}
          style={[
            styles.addBtn,
            { borderColor: t.colors.primary, backgroundColor: `${t.colors.primary}14` },
          ]}
        >
          <MaterialCommunityIcons name="plus" size={16} color={t.colors.primary} />
          <Text style={{ color: t.colors.primary, fontWeight: '700', fontSize: 12 }}>
            Add set
          </Text>
        </Pressable>
      </View>

      <Text style={[styles.hint, { color: t.colors.textMuted }]}>
        Tap a set number to toggle a warm-up. Reps accept a range, e.g. 8-12.
      </Text>
    </View>
  );
}

interface RowProps {
  row: Row;
  label: string;
  weightUnit: WeightUnit;
  canDelete: boolean;
  onPatch: (patch: Partial<RoutineSetTarget>) => void;
  onRemove: () => void;
}

const SetSchemeRow = memo(function SetSchemeRow({
  row,
  label,
  weightUnit,
  canDelete,
  onPatch,
  onRemove,
}: RowProps) {
  const t = useAppTheme();

  const weightDisplay =
    row.weightKg == null ? '' : trimNumber(toDisplayWeight(row.weightKg, weightUnit));
  const rpeDisplay = row.rpe == null ? '' : String(row.rpe);

  const [reps, setReps] = useState(repsText(row));
  const [weight, setWeight] = useState(weightDisplay);
  const [rpe, setRpe] = useState(rpeDisplay);

  // Resync buffers if the committed value changes (e.g. warm-up toggle).
  useEffect(() => setReps(repsText(row)), [row]);
  useEffect(() => setWeight(weightDisplay), [weightDisplay]);
  useEffect(() => setRpe(rpeDisplay), [rpeDisplay]);

  const commitReps = () => {
    const parsed = parseReps(reps);
    if (parsed) onPatch(parsed);
    else setReps(repsText(row)); // revert invalid input
  };
  const commitWeight = () => {
    const trimmed = weight.trim();
    if (!trimmed) return onPatch({ weightKg: null });
    const n = parseFloat(trimmed);
    if (Number.isFinite(n) && n > 0) onPatch({ weightKg: toKg(n, weightUnit) });
    else setWeight(weightDisplay);
  };
  const commitRpe = () => {
    const trimmed = rpe.trim();
    if (!trimmed) return onPatch({ rpe: null });
    const n = parseFloat(trimmed);
    if (Number.isFinite(n)) onPatch({ rpe: Math.max(1, Math.min(10, n)) });
    else setRpe(rpeDisplay);
  };

  // Amber for warm-ups (matches the calorie-status amber), primary for working.
  const badgeColor = row.isWarmup ? '#F59E0B' : t.colors.primary;

  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Pressable
          onPress={() => onPatch({ isWarmup: !row.isWarmup })}
          accessibilityRole="button"
          accessibilityLabel={row.isWarmup ? 'Warm-up set, tap to make working' : 'Working set, tap to make warm-up'}
          style={[styles.badge, { backgroundColor: `${badgeColor}22`, borderColor: badgeColor }]}
        >
          <Text style={{ color: badgeColor, fontWeight: '800', fontSize: 13 }}>
            {label}
          </Text>
        </Pressable>
      </View>

      <TextInput
        mode="outlined"
        dense
        keyboardType="numbers-and-punctuation"
        value={reps}
        onChangeText={setReps}
        onBlur={commitReps}
        style={[styles.colReps, styles.input]}
        contentStyle={styles.inputContent}
      />
      <TextInput
        mode="outlined"
        dense
        keyboardType="numeric"
        placeholder="—"
        value={weight}
        onChangeText={setWeight}
        onBlur={commitWeight}
        style={[styles.colNum, styles.input]}
        contentStyle={styles.inputContent}
      />
      <TextInput
        mode="outlined"
        dense
        keyboardType="numeric"
        placeholder="—"
        value={rpe}
        onChangeText={setRpe}
        onBlur={commitRpe}
        style={[styles.colNum, styles.input]}
        contentStyle={styles.inputContent}
      />
      <Pressable
        onPress={onRemove}
        disabled={!canDelete}
        hitSlop={6}
        accessibilityLabel="Remove set"
        style={styles.colDelete}
      >
        <MaterialCommunityIcons
          name="close"
          size={18}
          color={canDelete ? t.colors.textMuted : 'transparent'}
        />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 2,
    marginBottom: 4,
  },
  head: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  colReps: { width: 86, textAlign: 'center' },
  colNum: { width: 58, textAlign: 'center' },
  colDelete: { width: 28, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  badge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: { height: 44 },
  inputContent: { textAlign: 'center' },
  addRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  addBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  hint: { fontSize: 11, marginTop: 10, lineHeight: 16 },
});
