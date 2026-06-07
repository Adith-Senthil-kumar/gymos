import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import * as Haptics from 'expo-haptics';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Button, IconButton, Menu, Text } from 'react-native-paper';
import {
  Card,
  ConfirmDialog,
  EmptyState,
  GradientButton,
  SheetModal,
  Stopwatch,
} from '@/components/ui';
import { PRBadge } from '@/components/workout/PRBadge';
import { RestTimer } from '@/components/workout/RestTimer';
import { SetRow } from '@/components/workout/SetRow';
import { WorkoutSummaryCard } from '@/components/workout/WorkoutSummaryCard';
import { GRADIENTS } from '@/constants/colors';
import { MUSCLE_COLORS, MUSCLE_LABELS } from '@/constants/muscles';
import {
  deleteLoggedSet,
  deleteSession,
  finishSession,
  getLastSessionForExercise,
  getPRForExercise,
  getProgressiveOverloadHint,
  logSet,
  updateLoggedSet,
} from '@/db/queries';
import type { WorkoutSet } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useSettingsStore } from '@/store/settingsStore';
import {
  selectCompletedSetCount,
  selectTotalVolume,
  useWorkoutStore,
  type ActiveExercise,
  type ActiveSet,
} from '@/store/workoutStore';
import type { WorkoutStackParamList } from '@/types/navigation';
import {
  formatVolume,
  formatWeight,
  toDisplayWeight,
  trimNumber,
} from '@/utils/format';
import {
  cancelRestNotification,
  ensureNotificationPermissions,
  scheduleRestCompleteNotification,
} from '@/utils/notifications';
import { estimate1RM } from '@/utils/oneRm';

type Nav = StackNavigationProp<WorkoutStackParamList, 'ActiveWorkout'>;

type PendingDelete =
  | { type: 'set'; exerciseId: number; set: ActiveSet }
  | { type: 'exercise'; index: number; name: string };

export default function ActiveWorkoutScreen() {
  const t = useAppTheme();
  const navigation = useNavigation<Nav>();
  const weightUnit = useSettingsStore((s) => s.weightUnit);

  const exercises = useWorkoutStore((s) => s.exercises);
  const startedAt = useWorkoutStore((s) => s.startedAt);
  const sessionId = useWorkoutStore((s) => s.sessionId);
  const sessionName = useWorkoutStore((s) => s.sessionName);
  const updateSet = useWorkoutStore((s) => s.updateSet);
  const toggleSetCompleted = useWorkoutStore((s) => s.toggleSetCompleted);
  const addSet = useWorkoutStore((s) => s.addSet);
  const removeSet = useWorkoutStore((s) => s.removeSet);
  const markSetPr = useWorkoutStore((s) => s.markSetPr);
  const setSetDbId = useWorkoutStore((s) => s.setSetDbId);
  const setExerciseNotes = useWorkoutStore((s) => s.setExerciseNotes);
  const removeExerciseAt = useWorkoutStore((s) => s.removeExerciseAt);
  const moveExercise = useWorkoutStore((s) => s.moveExercise);
  const startRest = useWorkoutStore((s) => s.startRest);
  const endSession = useWorkoutStore((s) => s.endSession);

  const [prevByExercise, setPrevByExercise] = useState<
    Record<number, WorkoutSet[]>
  >({});
  const [hintByExercise, setHintByExercise] = useState<Record<number, string>>(
    {},
  );
  const [menuIndex, setMenuIndex] = useState<number | null>(null);
  const [prBadge, setPrBadge] = useState<{ visible: boolean; label?: string }>({
    visible: false,
  });
  const [summaryVisible, setSummaryVisible] = useState(false);
  const [discardConfirm, setDiscardConfirm] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [notes, setNotes] = useState('');

  const scrollRef = useRef<ScrollView>(null);
  const prevCount = useRef(exercises.length);

  const heroGradient =
    t.scheme === 'light' ? GRADIENTS.heroLight : GRADIENTS.heroDark;

  // Auto-scroll to the newest exercise when one is added.
  useEffect(() => {
    if (exercises.length > prevCount.current) {
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    }
    prevCount.current = exercises.length;
  }, [exercises.length]);

  // Previous-session reference + overload hint for every exercise in the session.
  const exerciseIdsKey = exercises.map((e) => e.exerciseId).join(',');
  useEffect(() => {
    let active = true;
    const ids = exercises.map((e) => e.exerciseId);
    void Promise.all(
      ids.map((id) =>
        Promise.all([
          getLastSessionForExercise(id).catch(() => [] as WorkoutSet[]),
          getProgressiveOverloadHint(id).catch(() => null),
        ]),
      ),
    ).then((results) => {
      if (!active) return;
      const prevMap: Record<number, WorkoutSet[]> = {};
      const hintMap: Record<number, string> = {};
      ids.forEach((id, i) => {
        const r = results[i];
        if (!r) return;
        const [prev, hint] = r;
        prevMap[id] = prev;
        if (hint) {
          hintMap[id] = `Try ${formatWeight(
            hint.suggestedWeightKg,
            weightUnit,
          )} — you hit ${formatWeight(hint.currentWeightKg, weightUnit)} twice`;
        }
      });
      setPrevByExercise(prevMap);
      setHintByExercise(hintMap);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exerciseIdsKey, weightUnit]);

  const openFinish = () => {
    Keyboard.dismiss();
    setSummaryVisible(true);
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      title: sessionName ?? 'Workout',
      headerRight: () => (
        <Button mode="text" textColor={t.colors.primary} onPress={openFinish}>
          Finish
        </Button>
      ),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation, t.colors.primary, sessionName]);

  const elapsed = startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0;

  const handleToggle = async (exercise: ActiveExercise, set: ActiveSet) => {
    if (!set.completed) {
      let isPr = false;
      let prLabel: string | undefined;
      if (!set.isWarmup && set.reps > 0 && set.weightKg > 0) {
        const prev = await getPRForExercise(exercise.exerciseId);
        const newE1rm = estimate1RM(set.weightKg, set.reps);
        if (newE1rm > (prev?.estimatedOneRM ?? 0) + 0.01) {
          isPr = true;
          prLabel = `${formatWeight(set.weightKg, weightUnit)} × ${set.reps}`;
        }
      }
      if (sessionId) {
        const dbId = await logSet(sessionId, exercise.exerciseId, {
          setNumber: set.setNumber,
          weightKg: set.weightKg,
          reps: set.reps,
          rpe: set.rpe,
          isWarmup: set.isWarmup,
          isPr,
        });
        setSetDbId(exercise.exerciseId, set.id, dbId);
      }
      toggleSetCompleted(exercise.exerciseId, set.id);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
        () => undefined,
      );
      if (isPr) {
        markSetPr(exercise.exerciseId, set.id, true);
        setPrBadge({ visible: true, label: prLabel });
      }
      const rest = exercise.restSeconds > 0 ? exercise.restSeconds : 90;
      startRest(rest);
      void ensureNotificationPermissions().then((ok) => {
        if (ok) void scheduleRestCompleteNotification(rest);
      });
    } else {
      if (set.dbId) {
        await deleteLoggedSet(set.dbId);
        setSetDbId(exercise.exerciseId, set.id, null);
      }
      toggleSetCompleted(exercise.exerciseId, set.id);
    }
  };

  const handleChangeWeight = (exerciseId: number, set: ActiveSet, kg: number) => {
    updateSet(exerciseId, set.id, { weightKg: kg });
    if (set.completed && set.dbId) void updateLoggedSet(set.dbId, { weightKg: kg });
  };
  const handleChangeReps = (exerciseId: number, set: ActiveSet, reps: number) => {
    updateSet(exerciseId, set.id, { reps });
    if (set.completed && set.dbId) void updateLoggedSet(set.dbId, { reps });
  };
  const handleRpe = (exerciseId: number, set: ActiveSet, rpe: number | null) => {
    updateSet(exerciseId, set.id, { rpe });
    if (set.completed && set.dbId) void updateLoggedSet(set.dbId, { rpe });
  };
  const handleWarmup = (exerciseId: number, set: ActiveSet) => {
    const next = !set.isWarmup;
    updateSet(exerciseId, set.id, { isWarmup: next });
    if (set.completed && set.dbId) void updateLoggedSet(set.dbId, { isWarmup: next });
  };
  const handleConfirmDelete = async () => {
    const pending = pendingDelete;
    setPendingDelete(null);
    if (!pending) return;
    if (pending.type === 'set') {
      if (pending.set.dbId) await deleteLoggedSet(pending.set.dbId);
      removeSet(pending.exerciseId, pending.set.id);
    } else {
      removeExerciseAt(pending.index);
    }
  };

  const goToPicker = () =>
    navigation.navigate('ExerciseLibrary', {
      mode: 'pick',
      pickTarget: 'session',
    });

  const saveWorkout = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(
      () => undefined,
    );
    if (sessionId) {
      await finishSession(sessionId, {
        endedAt: new Date(),
        totalVolumeKg: selectTotalVolume(useWorkoutStore.getState()),
        notes: notes.trim() || null,
        mood: null,
        energy: null,
      });
    }
    await cancelRestNotification();
    endSession();
    setSummaryVisible(false);
    navigation.navigate('WorkoutHome');
  };

  const discardWorkout = async () => {
    setDiscardConfirm(false);
    if (sessionId) await deleteSession(sessionId);
    await cancelRestNotification();
    endSession();
    setSummaryVisible(false);
    navigation.navigate('WorkoutHome');
  };

  const completedCount = selectCompletedSetCount(useWorkoutStore.getState());
  const totalVolume = selectTotalVolume(useWorkoutStore.getState());
  const prCount = exercises.reduce(
    (n, ex) => n + ex.sets.filter((s) => s.isPr).length,
    0,
  );

  return (
    <View style={[styles.flex, { backgroundColor: t.colors.background }]}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {/* Session stats header */}
        <Card gradient={heroGradient} style={styles.headerCard}>
          <View style={styles.headerTop}>
            <MaterialCommunityIcons
              name="timer-outline"
              size={20}
              color={t.colors.textSecondary}
            />
            <Stopwatch
              startedAt={startedAt}
              style={[styles.stopwatch, { color: t.colors.text }]}
            />
          </View>
          <View style={styles.statRow}>
            <View style={styles.stat}>
              <Text style={[styles.statValue, { color: t.colors.text }]}>
                {formatVolume(totalVolume, weightUnit)}
              </Text>
              <Text style={[styles.statLabel, { color: t.colors.textMuted }]}>
                Volume
              </Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: t.colors.border }]} />
            <View style={styles.stat}>
              <Text style={[styles.statValue, { color: t.colors.text }]}>
                {completedCount}
              </Text>
              <Text style={[styles.statLabel, { color: t.colors.textMuted }]}>
                Sets done
              </Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: t.colors.border }]} />
            <View style={styles.stat}>
              <Text
                style={[
                  styles.statValue,
                  { color: prCount > 0 ? t.colors.warning : t.colors.text },
                ]}
              >
                {prCount}
              </Text>
              <Text style={[styles.statLabel, { color: t.colors.textMuted }]}>
                PRs
              </Text>
            </View>
          </View>
        </Card>

        <RestTimer />

        {exercises.length === 0 ? (
          <EmptyState
            icon="dumbbell"
            title="Empty workout"
            message="Add your first exercise to start logging sets."
            actionLabel="Add Exercise"
            onAction={goToPicker}
          />
        ) : (
          exercises.map((ex, index) => {
            const muscleColor = MUSCLE_COLORS[ex.muscleGroup];
            const prev = prevByExercise[ex.exerciseId] ?? [];
            const hint = hintByExercise[ex.exerciseId];
            return (
              <Card key={`${ex.exerciseId}-${index}`} style={styles.exCard}>
                <View style={styles.exHeader}>
                  <View
                    style={[styles.exIndex, { backgroundColor: `${muscleColor}22` }]}
                  >
                    <Text style={{ color: muscleColor, fontWeight: '800', fontSize: 13 }}>
                      {index + 1}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.exName, { color: t.colors.text }]} numberOfLines={1}>
                      {ex.name}
                    </Text>
                    <Text style={{ color: muscleColor, fontWeight: '700', fontSize: 12 }}>
                      {MUSCLE_LABELS[ex.muscleGroup]}
                    </Text>
                  </View>
                  <Menu
                    visible={menuIndex === index}
                    onDismiss={() => setMenuIndex(null)}
                    anchor={
                      <IconButton
                        icon="dots-vertical"
                        size={22}
                        iconColor={t.colors.textSecondary}
                        onPress={() => setMenuIndex(index)}
                      />
                    }
                  >
                    <Menu.Item
                      leadingIcon="arrow-up"
                      title="Move up"
                      disabled={index === 0}
                      onPress={() => {
                        moveExercise(index, -1);
                        setMenuIndex(null);
                      }}
                    />
                    <Menu.Item
                      leadingIcon="arrow-down"
                      title="Move down"
                      disabled={index === exercises.length - 1}
                      onPress={() => {
                        moveExercise(index, 1);
                        setMenuIndex(null);
                      }}
                    />
                    <Menu.Item
                      leadingIcon="trash-can-outline"
                      title="Remove exercise"
                      onPress={() => {
                        setMenuIndex(null);
                        setPendingDelete({
                          type: 'exercise',
                          index,
                          name: ex.name,
                        });
                      }}
                    />
                  </Menu>
                </View>

                {prev.length > 0 ? (
                  <Text style={[styles.previous, { color: t.colors.textMuted }]}>
                    Last time:{' '}
                    {prev
                      .map((s) => `${formatWeight(s.weightKg, weightUnit, false)}×${s.reps}`)
                      .join(', ')}
                  </Text>
                ) : null}
                {hint ? (
                  <View style={[styles.hint, { backgroundColor: `${t.colors.primary}14` }]}>
                    <MaterialCommunityIcons
                      name="lightbulb-on-outline"
                      size={14}
                      color={t.colors.primary}
                    />
                    <Text style={{ color: t.colors.primary, fontSize: 12, flex: 1 }}>
                      {hint}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.setHeaderRow}>
                  <Text style={[styles.setHeaderCell, { color: t.colors.textMuted, width: 30 }]}>
                    Set
                  </Text>
                  <Text style={[styles.setHeaderCell, { color: t.colors.textMuted, flex: 1, textAlign: 'center' }]}>
                    {weightUnit}
                  </Text>
                  <Text style={[styles.setHeaderCell, { color: t.colors.textMuted, flex: 1, textAlign: 'center' }]}>
                    Reps
                  </Text>
                  <Text style={[styles.setHeaderCell, { color: t.colors.textMuted, width: 42, textAlign: 'center' }]}>
                    RPE
                  </Text>
                  <Text style={[styles.setHeaderCell, { color: t.colors.textMuted, width: 42, textAlign: 'center' }]}>
                    ✓
                  </Text>
                </View>

                {ex.sets.map((set, i) => {
                  const p = prev[i];
                  return (
                    <SetRow
                      key={set.id}
                      set={set}
                      weightUnit={weightUnit}
                      placeholderWeight={
                        p ? trimNumber(toDisplayWeight(p.weightKg, weightUnit)) : undefined
                      }
                      placeholderReps={p ? String(p.reps) : undefined}
                      onChangeWeightKg={(kg) => handleChangeWeight(ex.exerciseId, set, kg)}
                      onChangeReps={(reps) => handleChangeReps(ex.exerciseId, set, reps)}
                      onToggleComplete={() => handleToggle(ex, set)}
                      onSetRpe={(rpe) => handleRpe(ex.exerciseId, set, rpe)}
                      onToggleWarmup={() => handleWarmup(ex.exerciseId, set)}
                      onDelete={() =>
                        setPendingDelete({
                          type: 'set',
                          exerciseId: ex.exerciseId,
                          set,
                        })
                      }
                    />
                  );
                })}

                <Button
                  mode="outlined"
                  icon="plus"
                  compact
                  style={styles.addSet}
                  onPress={() => addSet(ex.exerciseId)}
                >
                  Add Set
                </Button>

                <TextInput
                  value={ex.notes}
                  onChangeText={(text) => setExerciseNotes(ex.exerciseId, text)}
                  placeholder="Notes…"
                  placeholderTextColor={t.colors.textMuted}
                  style={[
                    styles.notes,
                    {
                      color: t.colors.text,
                      backgroundColor: t.colors.surfaceVariant,
                      borderColor: t.colors.border,
                    },
                  ]}
                  multiline
                />
              </Card>
            );
          })
        )}

        {exercises.length > 0 ? (
          <GradientButton
            label="Add Another Exercise"
            icon="plus"
            style={styles.addExercise}
            onPress={goToPicker}
          />
        ) : null}
      </ScrollView>

      <PRBadge
        visible={prBadge.visible}
        label={prBadge.label}
        onDone={() => setPrBadge((v) => ({ ...v, visible: false }))}
      />

      {/* Finish summary */}
      <SheetModal
        visible={summaryVisible}
        onDismiss={() => setSummaryVisible(false)}
        title="Finish workout"
        subtitle="Review and save your session"
      >
        <WorkoutSummaryCard
          durationSeconds={elapsed}
          totalVolumeKg={totalVolume}
          setsCount={completedCount}
          exercisesCount={exercises.length}
          prCount={prCount}
          weightUnit={weightUnit}
        />
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Workout notes (optional)…"
          placeholderTextColor={t.colors.textMuted}
          style={[
            styles.notes,
            {
              color: t.colors.text,
              backgroundColor: t.colors.surfaceVariant,
              borderColor: t.colors.border,
              marginTop: 16,
            },
          ]}
          multiline
        />
        <GradientButton
          label="Save Workout"
          colors={GRADIENTS.success}
          style={{ marginTop: 20 }}
          onPress={saveWorkout}
        />
        <Button
          textColor={t.colors.danger}
          style={{ marginTop: 4 }}
          onPress={() => setDiscardConfirm(true)}
        >
          Discard
        </Button>
      </SheetModal>

      <ConfirmDialog
        visible={discardConfirm}
        icon="trash-can-outline"
        destructive
        title="Discard workout?"
        message="This deletes the in-progress session and every set you've logged. This can't be undone."
        confirmLabel="Discard"
        onConfirm={discardWorkout}
        onDismiss={() => setDiscardConfirm(false)}
      />

      <ConfirmDialog
        visible={pendingDelete !== null}
        icon="trash-can-outline"
        destructive
        title={pendingDelete?.type === 'exercise' ? 'Remove exercise?' : 'Delete set?'}
        message={
          pendingDelete?.type === 'exercise'
            ? `Remove ${pendingDelete.name} and all its sets from this workout?`
            : 'Remove this set from the workout?'
        }
        confirmLabel={pendingDelete?.type === 'exercise' ? 'Remove' : 'Delete'}
        onConfirm={handleConfirmDelete}
        onDismiss={() => setPendingDelete(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  headerCard: { alignItems: 'stretch' },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  stopwatch: { fontSize: 30, fontWeight: '800', fontVariant: ['tabular-nums'] },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginTop: 14,
  },
  stat: { alignItems: 'center', flex: 1 },
  statValue: { fontSize: 17, fontWeight: '800' },
  statLabel: { fontSize: 11, marginTop: 2 },
  statDivider: { width: StyleSheet.hairlineWidth, height: 28 },
  exCard: { marginTop: 12 },
  exHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  exIndex: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exName: { fontSize: 18, fontWeight: '800' },
  previous: { marginTop: 10, fontSize: 13 },
  hint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  setHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    marginBottom: 2,
    paddingHorizontal: 8,
  },
  setHeaderCell: { fontSize: 11, fontWeight: '700' },
  addSet: { marginTop: 12, alignSelf: 'flex-start' },
  notes: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    minHeight: 48,
    textAlignVertical: 'top',
  },
  addExercise: { marginTop: 16 },
});
