import { useHeaderHeight } from '@react-navigation/elements';
import {
  useNavigation,
  useRoute,
  type NavigationAction,
  type RouteProp,
} from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { format } from 'date-fns';
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput as NativeInput,
  View,
} from 'react-native';
import {
  ActivityIndicator,
  Button,
  IconButton,
  Text,
  TextInput,
} from 'react-native-paper';
import {
  Card,
  ConfirmDialog,
  EmojiScale,
  EmptyState,
  GradientButton,
  MonthCalendar,
  SheetModal,
} from '@/components/ui';
import { ExercisePickerSheet } from '@/components/workout/ExercisePickerSheet';
import { ENERGY_EMOJIS, MOOD_EMOJIS } from '@/constants/ratings';
import {
  addPastSession,
  getAllExercises,
  getSessionDetail,
  updateSession,
  type SessionEdit,
} from '@/db/queries';
import type { Exercise } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useSettingsStore } from '@/store/settingsStore';
import type { WorkoutStackParamList } from '@/types/navigation';
import { parseDateKey, toDateKey, todayKey } from '@/utils/date';
import { notifyDbError } from '@/utils/dbSafe';
import {
  blankSet,
  cycleSetType,
  draftFromSets,
  isUnfilled,
  parseDraftSet,
  sessionTimes,
  type DraftExercise,
  type DraftSet,
} from '@/utils/sessionEdit';

type Nav = StackNavigationProp<WorkoutStackParamList, 'EditWorkout'>;
type Rt = RouteProp<WorkoutStackParamList, 'EditWorkout'>;

interface Draft {
  name: string;
  /** YYYY-MM-DD */
  date: string;
  minutes: string;
  notes: string;
  mood: number | null;
  energy: number | null;
  exercises: DraftExercise[];
}

export default function EditWorkoutScreen() {
  const t = useAppTheme();
  const navigation = useNavigation<Nav>();
  const { sessionId, date: newDate } = useRoute<Rt>().params;
  const isNew = sessionId == null;
  const headerHeight = useHeaderHeight();
  const weightUnit = useSettingsStore((s) => s.weightUnit);

  const [draft, setDraft] = useState<Draft | null>(null);
  const [loading, setLoading] = useState(!isNew);
  const [dateOpen, setDateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [library, setLibrary] = useState<Exercise[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [leaveAction, setLeaveAction] = useState<NavigationAction | null>(null);
  const times = useRef<{ startedAt: Date; endedAt: Date; minutes: string } | null>(
    null,
  );
  /** Draft as loaded; null once it may be left without asking. */
  const original = useRef<Draft | null>(null);
  const current = useRef<Draft | null>(null);
  current.current = draft;

  useEffect(() => {
    navigation.setOptions({ title: isNew ? 'Add Workout' : 'Edit Workout' });
  }, [navigation, isNew]);

  useEffect(() => {
    getAllExercises().then(setLibrary).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (sessionId == null) {
      const blank: Draft = {
        name: '',
        date: newDate ?? todayKey(),
        minutes: '60',
        notes: '',
        mood: null,
        energy: null,
        exercises: [],
      };
      original.current = blank;
      setDraft(blank);
      return;
    }
    let active = true;
    getSessionDetail(sessionId)
      .then((s) => {
        if (!active) return;
        setLoading(false);
        if (!s) return;
        const endedAt = s.endedAt ?? s.startedAt;
        const minutes = String(
          Math.round((endedAt.getTime() - s.startedAt.getTime()) / 60000),
        );
        times.current = { startedAt: s.startedAt, endedAt, minutes };
        const loaded: Draft = {
          name: s.name ?? '',
          date: toDateKey(s.startedAt),
          minutes,
          notes: s.notes ?? '',
          mood: s.mood,
          energy: s.energy,
          exercises: draftFromSets(s.sets, weightUnit),
        };
        original.current = loaded;
        setDraft(loaded);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sessionId, newDate, weightUnit]);

  useEffect(
    () =>
      navigation.addListener('beforeRemove', (e) => {
        if (
          original.current === null ||
          JSON.stringify(original.current) === JSON.stringify(current.current)
        ) {
          return;
        }
        e.preventDefault();
        setLeaveAction(e.data.action);
      }),
    [navigation],
  );

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: t.colors.background }]}>
        <ActivityIndicator color={t.colors.primary} />
      </View>
    );
  }
  if (!draft) {
    return (
      <View style={[styles.center, { backgroundColor: t.colors.background }]}>
        <EmptyState
          icon="alert-circle-outline"
          title="Session not found"
          message="This workout may have been deleted."
        />
      </View>
    );
  }

  const patch = (p: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...p } : d));

  const changeSets = (
    exerciseId: number,
    change: (sets: DraftSet[]) => DraftSet[],
  ) =>
    patch({
      exercises: draft.exercises
        .map((ex) =>
          ex.exerciseId === exerciseId ? { ...ex, sets: change(ex.sets) } : ex,
        )
        .filter((ex) => ex.sets.length > 0),
    });

  const changeSet = (exerciseId: number, key: string, p: Partial<DraftSet>) =>
    changeSets(exerciseId, (sets) =>
      sets.map((s) => (s.key === key ? { ...s, ...p } : s)),
    );

  const addSet = (exerciseId: number) =>
    changeSets(exerciseId, (sets) => [...sets, blankSet(sets[sets.length - 1])]);

  const addExercise = (exercise: Exercise) => {
    setPickerOpen(false);
    if (draft.exercises.some((ex) => ex.exerciseId === exercise.id)) {
      addSet(exercise.id);
      return;
    }
    patch({
      exercises: [
        ...draft.exercises,
        { exerciseId: exercise.id, name: exercise.name, sets: [blankSet()] },
      ],
    });
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    const edit: SessionEdit = {
      name: draft.name.trim() || null,
      notes: draft.notes.trim() || null,
      mood: draft.mood,
      energy: draft.energy,
      ...sessionTimes(draft, times.current),
      exercises: draft.exercises.map((ex) => ({
        exerciseId: ex.exerciseId,
        sets: ex.sets
          .filter((s) => !isUnfilled(s))
          .map((s) => parseDraftSet(s, weightUnit)),
      })),
    };
    try {
      if (sessionId == null) await addPastSession(edit);
      else await updateSession(sessionId, edit);
      original.current = null;
      navigation.goBack();
    } catch (e) {
      notifyDbError(e);
      setSaving(false);
    }
  };

  const hasSets = draft.exercises.some((ex) => ex.sets.some((s) => !isUnfilled(s)));

  const inputStyle = [
    styles.input,
    {
      color: t.colors.text,
      backgroundColor: t.colors.surfaceVariant,
      borderColor: t.colors.border,
    },
  ];
  const labelStyle = [styles.label, { color: t.colors.textSecondary }];

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: t.colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={headerHeight}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.topRow}>
          <TextInput
            mode="outlined"
            label="Name"
            value={draft.name}
            onChangeText={(name) => patch({ name })}
            style={styles.flex}
          />
          <TextInput
            mode="outlined"
            label="Minutes"
            value={draft.minutes}
            onChangeText={(v) => patch({ minutes: v.replace(/[^0-9]/g, '') })}
            keyboardType="number-pad"
            style={styles.minutes}
          />
        </View>

        <Button
          mode="outlined"
          icon="calendar"
          style={{ marginTop: 12 }}
          accessibilityLabel={`Date: ${draft.date}. Tap to change`}
          onPress={() => setDateOpen(true)}
        >
          {format(parseDateKey(draft.date), 'EEEE, d MMM yyyy')}
        </Button>

        {draft.exercises.map((ex) => (
          <Card key={ex.exerciseId} style={{ marginTop: 12 }}>
            <View style={styles.exHeader}>
              <Text style={[styles.exName, { color: t.colors.text }]}>{ex.name}</Text>
              <IconButton
                icon="trash-can-outline"
                size={20}
                style={styles.noMargin}
                iconColor={t.colors.danger}
                accessibilityLabel={`Remove ${ex.name}`}
                onPress={() => changeSets(ex.exerciseId, () => [])}
              />
            </View>
            <View style={styles.setRow}>
              {['Set', weightUnit, 'Reps', 'RPE'].map((h, i) => (
                <Text
                  key={h}
                  style={[
                    i === 0 ? styles.badge : styles.flex,
                    styles.colHead,
                    { color: t.colors.textMuted },
                  ]}
                >
                  {h}
                </Text>
              ))}
              <View style={styles.removeCol} />
            </View>
            {ex.sets.map((s, i) => {
              const kind = s.isWarmup ? 'Warm-up' : s.isDropSet ? 'Drop' : 'Working';
              const color = s.isWarmup
                ? t.colors.warning
                : s.isDropSet
                  ? t.colors.primary
                  : t.colors.textSecondary;
              const fields = [
                { key: 'weight', label: `Weight in ${weightUnit}`, pad: 'decimal-pad' },
                { key: 'reps', label: 'Reps', pad: 'number-pad' },
                { key: 'rpe', label: 'RPE', pad: 'decimal-pad' },
              ] as const;
              return (
                <View key={s.key} style={styles.setRow}>
                  <Pressable
                    onPress={() => changeSet(ex.exerciseId, s.key, cycleSetType(s))}
                    accessibilityRole="button"
                    accessibilityLabel={`Set ${i + 1}: ${kind}. Tap to change type`}
                    style={[
                      styles.badge,
                      styles.badgeBox,
                      { backgroundColor: `${color}22` },
                    ]}
                  >
                    <Text style={{ color, fontWeight: '700', fontSize: 13 }}>
                      {s.isWarmup
                        ? 'W'
                        : s.isDropSet
                          ? 'D'
                          : ex.sets
                              .slice(0, i + 1)
                              .filter((x) => !x.isWarmup && !x.isDropSet).length}
                    </Text>
                  </Pressable>
                  {fields.map((f) => (
                    <NativeInput
                      key={f.key}
                      value={s[f.key]}
                      onChangeText={(v) =>
                        changeSet(ex.exerciseId, s.key, { [f.key]: v })
                      }
                      keyboardType={f.pad}
                      selectTextOnFocus
                      placeholder={f.key === 'rpe' ? '–' : '0'}
                      placeholderTextColor={t.colors.textMuted}
                      accessibilityLabel={`Set ${i + 1} ${f.label}`}
                      style={inputStyle}
                    />
                  ))}
                  <IconButton
                    icon="close"
                    size={18}
                    style={[styles.noMargin, styles.removeCol]}
                    iconColor={t.colors.textMuted}
                    accessibilityLabel={`Remove set ${i + 1}`}
                    onPress={() =>
                      changeSets(ex.exerciseId, (sets) =>
                        sets.filter((x) => x.key !== s.key),
                      )
                    }
                  />
                </View>
              );
            })}
            <Button icon="plus" compact onPress={() => addSet(ex.exerciseId)}>
              Add set
            </Button>
          </Card>
        ))}
        {draft.exercises.length > 0 ? (
          <Text style={[styles.hint, { color: t.colors.textMuted }]}>
            Tap a set number to switch between working, warm-up and drop set.
          </Text>
        ) : null}
        <Button
          mode="outlined"
          icon="plus"
          style={{ marginTop: 14 }}
          onPress={() => setPickerOpen(true)}
        >
          Add exercise
        </Button>

        <Text style={labelStyle}>Mood</Text>
        <EmojiScale
          emojis={MOOD_EMOJIS}
          value={draft.mood}
          onChange={(mood) => patch({ mood })}
        />
        <Text style={labelStyle}>Energy</Text>
        <EmojiScale
          emojis={ENERGY_EMOJIS}
          value={draft.energy}
          onChange={(energy) => patch({ energy })}
        />
        <TextInput
          mode="outlined"
          label="Notes (optional)"
          value={draft.notes}
          onChangeText={(notes) => patch({ notes })}
          multiline
          style={{ marginTop: 18 }}
        />

        <GradientButton
          label={isNew ? 'Add Workout' : 'Save Changes'}
          icon="check"
          style={{ marginTop: 22 }}
          disabled={saving || (isNew && !hasSets)}
          onPress={save}
        />
      </ScrollView>

      <SheetModal
        visible={dateOpen}
        onDismiss={() => setDateOpen(false)}
        title="Workout date"
      >
        <MonthCalendar
          key={draft.date}
          selectedKey={draft.date}
          onPick={(date) => {
            patch({ date });
            setDateOpen(false);
          }}
        />
      </SheetModal>
      <ExercisePickerSheet
        visible={pickerOpen}
        exercises={library}
        onSelect={addExercise}
        onDismiss={() => setPickerOpen(false)}
      />
      <ConfirmDialog
        visible={leaveAction !== null}
        destructive
        icon="content-save-alert-outline"
        title="Discard changes?"
        message="This workout hasn't been saved."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onConfirm={() => {
          original.current = null;
          if (leaveAction) navigation.dispatch(leaveAction);
          setLeaveAction(null);
        }}
        onDismiss={() => setLeaveAction(null)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 40 },
  topRow: { flexDirection: 'row', gap: 10 },
  minutes: { width: 104 },
  exHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  exName: { fontSize: 16, fontWeight: '700', flex: 1 },
  noMargin: { margin: 0 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  colHead: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
  badge: { width: 32 },
  badgeBox: {
    height: 42,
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
  removeCol: { width: 32 },
  hint: { fontSize: 12, marginTop: 10 },
  label: { fontSize: 13, fontWeight: '600', marginTop: 18, marginBottom: 8 },
});
