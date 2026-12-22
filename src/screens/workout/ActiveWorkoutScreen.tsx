import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Button, IconButton, Menu, Snackbar, Text } from 'react-native-paper';
import {
  Card,
  ConfirmDialog,
  EmojiScale,
  EmptyState,
  GradientButton,
  SheetModal,
  Stopwatch,
  UndoSnackbar,
  useUndoableDelete,
} from '@/components/ui';
import { IntraGroupRest } from '@/components/workout/IntraGroupRest';
import { PRBadge } from '@/components/workout/PRBadge';
import { PlateCalculatorSheet } from '@/components/workout/PlateCalculatorSheet';
import { RestTimer } from '@/components/workout/RestTimer';
import { SetRow, type SetRowActions } from '@/components/workout/SetRow';
import { SubstituteSheet } from '@/components/workout/SubstituteSheet';
import { WorkoutSummaryCard } from '@/components/workout/WorkoutSummaryCard';
import { GRADIENTS } from '@/constants/colors';
import { MUSCLE_COLORS, MUSCLE_LABELS } from '@/constants/muscles';
import { ENERGY_EMOJIS, MOOD_EMOJIS } from '@/constants/ratings';
import {
  deleteLoggedSet,
  deleteSession,
  finishSession,
  getExerciseHistory,
  getLastSessionForExercise,
  getPRForExercise,
  logSet,
  purgeSets,
  restoreSets,
  softDeleteSets,
  updateLoggedSet,
} from '@/db/queries';
import type { WorkoutSet } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useHaptics } from '@/hooks/useHaptics';
import { useSettingsStore } from '@/store/settingsStore';
import {
  groupRoundTarget,
  selectCompletedSetCount,
  selectTotalVolume,
  useWorkoutStore,
  type ActiveExercise,
  type ActiveSet,
} from '@/store/workoutStore';
import type { IconName } from '@/types/icons';
import type { WorkoutStackParamList } from '@/types/navigation';
import { notifyDbError, safeWrite } from '@/utils/dbSafe';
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
import {
  suggestProgression,
  type ExerciseHistory,
  type Suggestion,
} from '@/utils/progression';
import { combineSessionNotes } from '@/utils/sessionNotes';

type Nav = StackNavigationProp<WorkoutStackParamList, 'ActiveWorkout'>;

/** A rendered block: either a standalone exercise or a superset/circuit group. */
type RenderBlock =
  | { kind: 'single'; ex: ActiveExercise; index: number }
  | {
      kind: 'group';
      groupId: string;
      members: { ex: ActiveExercise; index: number }[];
    };

const SUGGESTION_ICONS: Record<Suggestion['kind'], IconName> = {
  raise: 'trending-up',
  reps: 'plus-circle-outline',
  repeat: 'repeat',
  lighter: 'trending-down',
};

export default function ActiveWorkoutScreen() {
  const t = useAppTheme();
  const navigation = useNavigation<Nav>();
  const haptic = useHaptics();
  const weightUnit = useSettingsStore((s) => s.weightUnit);
  const weightSteps = useSettingsStore((s) => s.weightSteps[s.weightUnit]);

  const exercises = useWorkoutStore((s) => s.exercises);
  const startedAt = useWorkoutStore((s) => s.startedAt);
  const sessionId = useWorkoutStore((s) => s.sessionId);
  const sessionName = useWorkoutStore((s) => s.sessionName);
  const updateSet = useWorkoutStore((s) => s.updateSet);
  const toggleSetCompleted = useWorkoutStore((s) => s.toggleSetCompleted);
  const addSet = useWorkoutStore((s) => s.addSet);
  const removeSet = useWorkoutStore((s) => s.removeSet);
  const insertSetAt = useWorkoutStore((s) => s.insertSetAt);
  const prefillSets = useWorkoutStore((s) => s.prefillSets);
  const applySuggestion = useWorkoutStore((s) => s.applySuggestion);
  const markSetPr = useWorkoutStore((s) => s.markSetPr);
  const setSetDbId = useWorkoutStore((s) => s.setSetDbId);
  const setExerciseNotes = useWorkoutStore((s) => s.setExerciseNotes);
  const removeExerciseAt = useWorkoutStore((s) => s.removeExerciseAt);
  const insertExerciseAt = useWorkoutStore((s) => s.insertExerciseAt);
  const substituteExercise = useWorkoutStore((s) => s.substituteExercise);
  const moveExercise = useWorkoutStore((s) => s.moveExercise);
  const startRest = useWorkoutStore((s) => s.startRest);
  const activeGroups = useWorkoutStore((s) => s.activeGroups);
  const advanceGroup = useWorkoutStore((s) => s.advanceGroup);
  const completeGroupRound = useWorkoutStore((s) => s.completeGroupRound);
  const endSession = useWorkoutStore((s) => s.endSession);

  const [prevByExercise, setPrevByExercise] = useState<
    Record<number, WorkoutSet[]>
  >({});
  const [historyByExercise, setHistoryByExercise] = useState<
    Record<number, ExerciseHistory>
  >({});
  const [menuIndex, setMenuIndex] = useState<number | null>(null);
  const [prBadge, setPrBadge] = useState<{ visible: boolean; label?: string }>({
    visible: false,
  });
  const [summaryVisible, setSummaryVisible] = useState(false);
  const [discardConfirm, setDiscardConfirm] = useState(false);
  const [notes, setNotes] = useState('');
  const [mood, setMood] = useState<number | null>(null);
  const [energy, setEnergy] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const undo = useUndoableDelete();
  // Pending intra-group transition rest: which group, after which member index,
  // and for how long. Gates advanceGroup until the countdown ends / is skipped.
  const [intraRest, setIntraRest] = useState<{
    groupId: string;
    afterIndex: number;
    seconds: number;
  } | null>(null);
  // Weight (kg) whose plate breakdown is shown; null = sheet closed.
  const [plateWeightKg, setPlateWeightKg] = useState<number | null>(null);
  const [substituteTarget, setSubstituteTarget] = useState<{
    index: number;
    exerciseId: number;
    name: string;
  } | null>(null);
  const [prefillTarget, setPrefillTarget] = useState<{
    exerciseId: number;
    name: string;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const scrollRef = useRef<ScrollView>(null);
  const prevCount = useRef(exercises.length);
  // Layout maps for superset auto-scroll: group card y (content-absolute) +
  // member wrapper y (within the card) → scroll target for the next exercise.
  const cardYRef = useRef<Record<string, number>>({});
  const memberYRef = useRef<Record<number, number>>({});
  const prevPointersRef = useRef<Record<string, number>>({});
  // Set ids with a toggle in flight — blocks double-taps on ✓ from logging the
  // same set twice while the async PR check + DB insert resolve.
  const togglingSetIds = useRef<Set<string>>(new Set());

  const heroGradient =
    t.scheme === 'light' ? GRADIENTS.heroLight : GRADIENTS.heroDark;

  // Auto-scroll to the newest exercise when one is added.
  useEffect(() => {
    if (exercises.length > prevCount.current) {
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    }
    prevCount.current = exercises.length;
  }, [exercises.length]);

  // Auto-scroll to the next exercise in a superset/circuit when its round
  // pointer advances mid-round. Standalone exercises never advance a group, so
  // this never fires for them.
  useEffect(() => {
    activeGroups.forEach((g) => {
      const prev = prevPointersRef.current[g.groupId] ?? 0;
      if (g.currentExerciseIndex > prev && g.currentExerciseIndex > 0) {
        const exId = g.exerciseIds[g.currentExerciseIndex];
        if (exId != null) {
          const gi = exercises.findIndex(
            (e) => e.groupId === g.groupId && String(e.exerciseId) === exId,
          );
          const cardY = cardYRef.current[g.groupId];
          const memberY = gi >= 0 ? memberYRef.current[gi] : undefined;
          if (cardY != null && memberY != null) {
            const y = Math.max(0, cardY + memberY - 12);
            requestAnimationFrame(() =>
              scrollRef.current?.scrollTo({ y, animated: true }),
            );
          }
        }
      }
      prevPointersRef.current[g.groupId] = g.currentExerciseIndex;
    });
  }, [activeGroups, exercises]);

  // Previous-session reference + history for every exercise in the session.
  const exerciseIdsKey = exercises.map((e) => e.exerciseId).join(',');
  useEffect(() => {
    let active = true;
    const ids = exercises.map((e) => e.exerciseId);
    void Promise.all(
      ids.map((id) =>
        Promise.all([
          getLastSessionForExercise(id).catch(() => [] as WorkoutSet[]),
          getExerciseHistory(id).catch(() => null),
        ]),
      ),
    ).then((results) => {
      if (!active) return;
      const prevMap: Record<number, WorkoutSet[]> = {};
      const historyMap: Record<number, ExerciseHistory> = {};
      ids.forEach((id, i) => {
        const r = results[i];
        if (!r) return;
        const [prev, history] = r;
        prevMap[id] = prev;
        if (history) historyMap[id] = history;
      });
      setPrevByExercise(prevMap);
      setHistoryByExercise(historyMap);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exerciseIdsKey]);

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

  const triggerRest = (exercise: ActiveExercise) => {
    const rest = exercise.restSeconds > 0 ? exercise.restSeconds : 90;
    startRest(rest);
    void ensureNotificationPermissions().then((ok) => {
      if (ok) void scheduleRestCompleteNotification(rest);
    });
  };

  const handleToggle = async (exercise: ActiveExercise, set: ActiveSet) => {
    if (togglingSetIds.current.has(set.id)) return;
    togglingSetIds.current.add(set.id);
    try {
      await doToggle(exercise, set);
    } finally {
      togglingSetIds.current.delete(set.id);
    }
  };

  const doToggle = async (exercise: ActiveExercise, set: ActiveSet) => {
    // The row buffers typed weight/reps and commits them just before this fires,
    // so re-read the set from the store to log the freshest values.
    const fresh =
      useWorkoutStore
        .getState()
        .exercises.find((e) => e.exerciseId === exercise.exerciseId)
        ?.sets.find((s) => s.id === set.id) ?? set;
    if (!fresh.completed) {
      // Mark complete optimistically, before the awaits — the UI responds
      // instantly and a racing tap sees the set as already completed.
      toggleSetCompleted(exercise.exerciseId, set.id);
      setIntraRest(null);
      let isPr = false;
      let prLabel: string | undefined;
      try {
        if (!fresh.isWarmup && fresh.reps > 0 && fresh.weightKg > 0) {
          const prev = await getPRForExercise(exercise.exerciseId);
          const newE1rm = estimate1RM(fresh.weightKg, fresh.reps);
          if (newE1rm > (prev?.estimatedOneRM ?? 0) + 0.01) {
            isPr = true;
            prLabel = `${formatWeight(fresh.weightKg, weightUnit)} × ${fresh.reps}`;
          }
        }
        if (sessionId) {
          const dbId = await logSet(sessionId, exercise.exerciseId, {
            setNumber: fresh.setNumber,
            weightKg: fresh.weightKg,
            reps: fresh.reps,
            rpe: fresh.rpe,
            isWarmup: fresh.isWarmup,
            isDropSet: fresh.isDropSet,
            isPr,
          });
          setSetDbId(exercise.exerciseId, set.id, dbId);
        }
      } catch (e) {
        // DB write failed — undo the optimistic completion so UI matches disk.
        toggleSetCompleted(exercise.exerciseId, set.id);
        notifyDbError(e);
        return;
      }
      haptic();
      if (isPr) {
        markSetPr(exercise.exerciseId, set.id, true);
        setPrBadge({ visible: true, label: prLabel });
      }
      // Rest timing: standalone exercises rest after every completed set;
      // superset/circuit members only rest once the round is finished (i.e.
      // after the last exercise of the group), advancing otherwise.
      const group = exercise.groupId
        ? activeGroups.find((g) => g.groupId === exercise.groupId)
        : undefined;
      // Group logic only runs while the shared rounds remain (= the fewest sets
      // among members). Once those are done, extra sets on longer exercises
      // detach and complete as standalone sets with normal rest behaviour.
      const groupActive =
        !!group &&
        group.exerciseIds.includes(String(exercise.exerciseId)) &&
        group.roundsCompleted < groupRoundTarget(group, exercises);
      if (group && groupActive) {
        const pos = group.exerciseIds.indexOf(String(exercise.exerciseId));
        if (pos >= group.exerciseIds.length - 1) {
          completeGroupRound(group.groupId);
          triggerRest(exercise);
        } else if (exercise.intraGroupRestSeconds > 0) {
          // Transition rest between exercises: hold here and show a short
          // countdown ring; advanceGroup fires when it finishes or is skipped.
          setIntraRest({
            groupId: group.groupId,
            afterIndex: pos,
            seconds: exercise.intraGroupRestSeconds,
          });
        } else {
          advanceGroup(group.groupId);
        }
      } else {
        // Standalone exercise, or a detached set beyond the group's shared rounds.
        triggerRest(exercise);
      }
    } else {
      if (fresh.dbId) {
        try {
          await deleteLoggedSet(fresh.dbId);
        } catch (e) {
          // Keep the set marked complete — the logged row still exists.
          notifyDbError(e);
          return;
        }
        setSetDbId(exercise.exerciseId, set.id, null);
      }
      toggleSetCompleted(exercise.exerciseId, set.id);
    }
  };

  const handleChangeWeight = (exerciseId: number, set: ActiveSet, kg: number) => {
    updateSet(exerciseId, set.id, { weightKg: kg });
    if (set.completed && set.dbId)
      safeWrite(updateLoggedSet(set.dbId, { weightKg: kg }));
  };
  const handleChangeReps = (exerciseId: number, set: ActiveSet, reps: number) => {
    updateSet(exerciseId, set.id, { reps });
    if (set.completed && set.dbId)
      safeWrite(updateLoggedSet(set.dbId, { reps }));
  };
  const handleRpe = (exerciseId: number, set: ActiveSet, rpe: number | null) => {
    updateSet(exerciseId, set.id, { rpe });
    if (set.completed && set.dbId)
      safeWrite(updateLoggedSet(set.dbId, { rpe }));
  };
  const handleCycleType = (exerciseId: number, set: ActiveSet) => {
    // Long-press cycles the set type: normal → warmup (W) → drop set (D) → normal.
    const next = set.isWarmup
      ? { isWarmup: false, isDropSet: true }
      : set.isDropSet
        ? { isWarmup: false, isDropSet: false }
        : { isWarmup: true, isDropSet: false };
    updateSet(exerciseId, set.id, next);
    if (set.completed && set.dbId)
      safeWrite(updateLoggedSet(set.dbId, next));
  };
  // Delete a set immediately with a 4s undo window. Soft-delete the logged DB
  // row (if any), drop it from the store, then purge on expiry / restore on undo.
  const handleDeleteSet = (exercise: ActiveExercise, set: ActiveSet) => {
    const index = exercise.sets.findIndex((s) => s.id === set.id);
    const dbId = set.dbId;
    if (dbId != null) safeWrite(softDeleteSets([dbId]));
    removeSet(exercise.exerciseId, set.id);
    undo.trigger({
      label: `set ${set.setNumber}`,
      onUndo: () => {
        insertSetAt(exercise.exerciseId, index < 0 ? 0 : index, set);
        if (dbId != null) safeWrite(restoreSets([dbId]));
      },
      onExpire: () => {
        if (dbId != null) safeWrite(purgeSets([dbId]));
      },
    });
  };

  // Remove an exercise immediately with a 4s undo window: soft-delete its logged
  // sets, drop the exercise from the store, purge on expiry / restore on undo.
  const handleRemoveExercise = (index: number) => {
    const exercise = exercises[index];
    if (!exercise) return;
    const dbIds = exercise.sets
      .map((s) => s.dbId)
      .filter((id): id is number => id != null);
    if (dbIds.length > 0) safeWrite(softDeleteSets(dbIds));
    removeExerciseAt(index);
    undo.trigger({
      label: exercise.name,
      onUndo: () => {
        insertExerciseAt(index, exercise);
        if (dbIds.length > 0) safeWrite(restoreSets(dbIds));
      },
      onExpire: () => {
        if (dbIds.length > 0) safeWrite(purgeSets(dbIds));
      },
    });
  };

  const applyPrefill = (exerciseId: number) => {
    const prev = prevByExercise[exerciseId] ?? [];
    if (prev.length === 0) return;
    prefillSets(
      exerciseId,
      prev.map((s) => ({
        weightKg: s.weightKg,
        reps: s.reps,
        isWarmup: s.isWarmup,
        isDropSet: s.isDropSet,
      })),
    );
    haptic();
  };

  const handleUseLast = (exercise: ActiveExercise) => {
    const prev = prevByExercise[exercise.exerciseId] ?? [];
    if (prev.length === 0) {
      setToast('No previous session found');
      return;
    }
    // "Entered values" = a completed set or a weight the user has typed in.
    const hasEntered = exercise.sets.some((s) => s.completed || s.weightKg > 0);
    if (hasEntered) {
      setPrefillTarget({ exerciseId: exercise.exerciseId, name: exercise.name });
    } else {
      applyPrefill(exercise.exerciseId);
    }
  };

  const goToPicker = () =>
    navigation.navigate('ExerciseLibrary', {
      mode: 'pick',
      pickTarget: 'session',
    });

  const leaveWorkout = async () => {
    await cancelRestNotification();
    endSession();
    setSummaryVisible(false);
    navigation.popTo('WorkoutHome');
  };

  const saveWorkout = async () => {
    if (saving) return;
    setSaving(true);
    try {
      if (sessionId) {
        const state = useWorkoutStore.getState();
        await finishSession(sessionId, {
          endedAt: new Date(),
          totalVolumeKg: selectTotalVolume(state),
          notes: combineSessionNotes(notes, state.exercises),
          mood,
          energy,
        });
      }
      haptic();
      await leaveWorkout();
    } catch (e) {
      // Keep the session open so nothing logged is lost.
      notifyDbError(e);
    } finally {
      setSaving(false);
    }
  };

  const discardWorkout = async () => {
    setDiscardConfirm(false);
    try {
      if (sessionId) await deleteSession(sessionId);
      await leaveWorkout();
    } catch (e) {
      notifyDbError(e);
    }
  };

  const completedCount = selectCompletedSetCount(useWorkoutStore.getState());
  const totalVolume = selectTotalVolume(useWorkoutStore.getState());
  const prCount = exercises.reduce(
    (n, ex) => n + ex.sets.filter((s) => s.isPr).length,
    0,
  );

  // The header + set table + notes for a single exercise. `breadcrumb` is null
  // for standalone exercises (numeric session badge) and "1 of N" for members
  // of a superset/circuit.
  // Latest handlers behind an identity-stable facade. SetRow is memo()'d, so
  // it must receive stable callbacks; these resolve the fresh exercise/set
  // from the store at call time instead of closing over render-stale copies.
  const setRowHandlersRef = useRef({
    handleChangeWeight,
    handleChangeReps,
    handleToggle,
    handleRpe,
    handleCycleType,
    handleDeleteSet,
    setPlateWeightKg,
  });
  setRowHandlersRef.current = {
    handleChangeWeight,
    handleChangeReps,
    handleToggle,
    handleRpe,
    handleCycleType,
    handleDeleteSet,
    setPlateWeightKg,
  };
  const setRowActions = useMemo<SetRowActions>(() => {
    const find = (exerciseId: number, setId: string) => {
      const ex = useWorkoutStore
        .getState()
        .exercises.find((e) => e.exerciseId === exerciseId);
      const s = ex?.sets.find((x) => x.id === setId);
      return ex && s ? { ex, s } : null;
    };
    return {
      changeWeightKg: (exerciseId, setId, kg) => {
        const hit = find(exerciseId, setId);
        if (hit)
          setRowHandlersRef.current.handleChangeWeight(exerciseId, hit.s, kg);
      },
      changeReps: (exerciseId, setId, reps) => {
        const hit = find(exerciseId, setId);
        if (hit)
          setRowHandlersRef.current.handleChangeReps(exerciseId, hit.s, reps);
      },
      toggleComplete: (exerciseId, setId) => {
        const hit = find(exerciseId, setId);
        if (hit) void setRowHandlersRef.current.handleToggle(hit.ex, hit.s);
      },
      setRpe: (exerciseId, setId, rpe) => {
        const hit = find(exerciseId, setId);
        if (hit) setRowHandlersRef.current.handleRpe(exerciseId, hit.s, rpe);
      },
      cycleType: (exerciseId, setId) => {
        const hit = find(exerciseId, setId);
        if (hit) setRowHandlersRef.current.handleCycleType(exerciseId, hit.s);
      },
      openPlates: (weightKg) =>
        setRowHandlersRef.current.setPlateWeightKg(weightKg),
      deleteSet: (exerciseId, setId) => {
        const hit = find(exerciseId, setId);
        if (hit) setRowHandlersRef.current.handleDeleteSet(hit.ex, hit.s);
      },
    };
  }, []);

  const renderExercise = (
    ex: ActiveExercise,
    index: number,
    breadcrumb: string | null,
    isCurrent: boolean,
  ) => {
    const muscleColor = MUSCLE_COLORS[ex.muscleGroup];
    const prev = prevByExercise[ex.exerciseId] ?? [];
    const history = historyByExercise[ex.exerciseId];
    // Nothing left to suggest once every working set is ticked off.
    const suggestion =
      history && ex.sets.some((s) => !s.completed && !s.isWarmup)
        ? suggestProgression(history, ex.targets, weightUnit, weightSteps)
        : null;
    return (
      <>
        <View style={styles.exHeader}>
          {breadcrumb ? (
            <View
              style={[
                styles.crumb,
                {
                  backgroundColor: isCurrent ? muscleColor : `${muscleColor}22`,
                  borderColor: muscleColor,
                },
              ]}
            >
              <Text
                style={{
                  color: isCurrent ? t.colors.onPrimary : muscleColor,
                  fontWeight: '800',
                  fontSize: 11,
                }}
              >
                {breadcrumb}
              </Text>
            </View>
          ) : (
            <View style={[styles.exIndex, { backgroundColor: `${muscleColor}22` }]}>
              <Text style={{ color: muscleColor, fontWeight: '800', fontSize: 13 }}>
                {index + 1}
              </Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={[styles.exName, { color: t.colors.text }]} numberOfLines={1}>
              {ex.name}
            </Text>
            <Text style={{ color: muscleColor, fontWeight: '700', fontSize: 12 }}>
              {MUSCLE_LABELS[ex.muscleGroup]}
            </Text>
          </View>
          <IconButton
            icon="history"
            accessibilityLabel="Use last session's sets"
            size={20}
            iconColor={t.colors.textSecondary}
            onPress={() => handleUseLast(ex)}
          />
          <Menu
            visible={menuIndex === index}
            onDismiss={() => setMenuIndex(null)}
            anchor={
              <IconButton
                icon="dots-vertical"
                accessibilityLabel={`Options for ${ex.name}`}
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
              leadingIcon="swap-horizontal"
              title="Substitute exercise"
              onPress={() => {
                setMenuIndex(null);
                setSubstituteTarget({
                  index,
                  exerciseId: ex.exerciseId,
                  name: ex.name,
                });
              }}
            />
            <Menu.Item
              leadingIcon="trash-can-outline"
              title="Remove exercise"
              onPress={() => {
                setMenuIndex(null);
                handleRemoveExercise(index);
              }}
            />
          </Menu>
        </View>

        {ex.plan ? (
          <Text style={[styles.previous, { color: t.colors.textSecondary }]}>
            Plan: {ex.plan}
          </Text>
        ) : null}
        {prev.length > 0 ? (
          <Text style={[styles.previous, { color: t.colors.textMuted }]}>
            Last time:{' '}
            {prev
              .map((s) => `${formatWeight(s.weightKg, weightUnit, false)}×${s.reps}`)
              .join(', ')}
          </Text>
        ) : null}
        {suggestion ? (
          <View style={[styles.hint, { backgroundColor: `${t.colors.primary}14` }]}>
            <MaterialCommunityIcons
              name={SUGGESTION_ICONS[suggestion.kind]}
              size={16}
              color={t.colors.primary}
            />
            <Text style={{ color: t.colors.primary, fontSize: 12, flex: 1 }}>
              {suggestion.text}
            </Text>
            <Button
              compact
              mode="text"
              accessibilityLabel={`Use suggested sets for ${ex.name}`}
              onPress={() => {
                haptic();
                applySuggestion(ex.exerciseId, suggestion.sets);
              }}
            >
              Use
            </Button>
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
              exerciseId={ex.exerciseId}
              weightUnit={weightUnit}
              placeholderWeight={
                p ? trimNumber(toDisplayWeight(p.weightKg, weightUnit)) : undefined
              }
              placeholderReps={p ? String(p.reps) : undefined}
              actions={setRowActions}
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
      </>
    );
  };

  const renderSingleCard = (block: Extract<RenderBlock, { kind: 'single' }>) => (
    <Card key={`${block.ex.exerciseId}-${block.index}`} style={styles.exCard}>
      {renderExercise(block.ex, block.index, null, false)}
    </Card>
  );

  const renderGroupCard = (block: Extract<RenderBlock, { kind: 'group' }>) => {
    const tracker = activeGroups.find((g) => g.groupId === block.groupId);
    const pointer = tracker?.currentExerciseIndex ?? 0;
    const rounds = tracker?.roundsCompleted ?? 0;
    // Y = the fewest sets among members; a round is one set from each. Members
    // with extra sets finish the remainder solo.
    const totalRounds = tracker
      ? groupRoundTarget(tracker, exercises)
      : Math.min(...block.members.map((m) => m.ex.sets.length));
    const displayRounds = Math.max(1, totalRounds);
    const curRound = Math.min(rounds + 1, displayRounds);
    const groupComplete = totalRounds > 0 && rounds >= totalRounds;
    const hasExtra = block.members.some((m) => m.ex.sets.length > totalRounds);
    const kind = block.members.length >= 3 ? 'Circuit' : 'Superset';
    const primary = t.colors.primary;
    return (
      <View
        key={`group-${block.groupId}`}
        onLayout={(e: LayoutChangeEvent) => {
          cardYRef.current[block.groupId] = e.nativeEvent.layout.y;
        }}
      >
        <Card style={[styles.exCard, styles.groupCard, { borderLeftColor: primary }]}>
          <View style={styles.groupHeader}>
            <MaterialCommunityIcons
              name={kind === 'Circuit' ? 'sync' : 'link-variant'}
              size={18}
              color={primary}
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.groupKind, { color: primary }]}>{kind}</Text>
              <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>
                {`${block.members.length} exercises · back-to-back`}
              </Text>
            </View>
            <View
              style={[
                styles.roundPill,
                { backgroundColor: `${primary}1A`, borderColor: `${primary}55` },
              ]}
            >
              <Text style={{ color: primary, fontWeight: '800', fontSize: 12 }}>
                {groupComplete
                  ? 'Rounds done'
                  : `Round ${curRound} of ${displayRounds}`}
              </Text>
            </View>
          </View>
          {groupComplete && hasExtra ? (
            <Text
              style={{
                color: t.colors.textMuted,
                fontSize: 12,
                marginBottom: 4,
              }}
            >
              Rounds complete — remaining sets run solo with normal rest.
            </Text>
          ) : null}
          {block.members.map((m, i) => {
            const isCurrent = !groupComplete && pointer === i;
            const showNext = !groupComplete && pointer === i && pointer > 0;
            return (
              <View
                key={`${m.ex.exerciseId}-${m.index}`}
                onLayout={(e: LayoutChangeEvent) => {
                  memberYRef.current[m.index] = e.nativeEvent.layout.y;
                }}
              >
                {i > 0 ? (
                  intraRest &&
                  intraRest.groupId === block.groupId &&
                  intraRest.afterIndex === i - 1 ? (
                    <IntraGroupRest
                      seconds={intraRest.seconds}
                      nextName={m.ex.name}
                      onDone={() => {
                        advanceGroup(block.groupId);
                        setIntraRest(null);
                      }}
                      onSkip={() => {
                        advanceGroup(block.groupId);
                        setIntraRest(null);
                      }}
                    />
                  ) : showNext ? (
                    <View
                      style={[
                        styles.nextBanner,
                        {
                          backgroundColor: `${primary}14`,
                          borderColor: `${primary}40`,
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name="arrow-right"
                        size={16}
                        color={primary}
                      />
                      <Text
                        style={{ color: primary, fontWeight: '700', fontSize: 13, flex: 1 }}
                        numberOfLines={1}
                      >
                        {`Next: ${m.ex.name}`}
                      </Text>
                    </View>
                  ) : (
                    <View
                      style={[styles.groupDivider, { backgroundColor: t.colors.border }]}
                    />
                  )
                ) : null}
                {renderExercise(
                  m.ex,
                  m.index,
                  `${i + 1} of ${block.members.length}`,
                  isCurrent,
                )}
              </View>
            );
          })}
        </Card>
      </View>
    );
  };

  const blocks: RenderBlock[] = [];
  exercises.forEach((ex, index) => {
    if (ex.groupId) {
      const last = blocks[blocks.length - 1];
      if (last && last.kind === 'group' && last.groupId === ex.groupId) {
        last.members.push({ ex, index });
        return;
      }
      blocks.push({ kind: 'group', groupId: ex.groupId, members: [{ ex, index }] });
    } else {
      blocks.push({ kind: 'single', ex, index });
    }
  });

  return (
    <View style={[styles.flex, { backgroundColor: t.colors.background }]}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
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
          blocks.map((block) =>
            block.kind === 'group'
              ? renderGroupCard(block)
              : renderSingleCard(block),
          )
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
          exercisesCount={
            exercises.filter((e) => e.sets.some((s) => s.completed)).length
          }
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
        <Text style={[styles.rateLabel, { color: t.colors.textSecondary }]}>
          How did it feel?
        </Text>
        <EmojiScale emojis={MOOD_EMOJIS} value={mood} onChange={setMood} />
        <Text style={[styles.rateLabel, { color: t.colors.textSecondary }]}>
          Energy
        </Text>
        <EmojiScale emojis={ENERGY_EMOJIS} value={energy} onChange={setEnergy} />
        {completedCount === 0 ? (
          <Text style={[styles.rateLabel, { color: t.colors.textMuted }]}>
            Tick off at least one set to save this workout.
          </Text>
        ) : null}
        <GradientButton
          label="Save Workout"
          colors={GRADIENTS.success}
          style={{ marginTop: 20 }}
          disabled={completedCount === 0 || saving}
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
        visible={prefillTarget !== null}
        icon="backup-restore"
        title="Use last session?"
        message={`Replace the current sets for ${
          prefillTarget?.name ?? 'this exercise'
        } with the weights and reps from your last session? Sets you've ticked off are kept.`}
        confirmLabel="Replace"
        onConfirm={() => {
          if (prefillTarget) applyPrefill(prefillTarget.exerciseId);
          setPrefillTarget(null);
        }}
        onDismiss={() => setPrefillTarget(null)}
      />

      <PlateCalculatorSheet
        visible={plateWeightKg !== null}
        weightKg={plateWeightKg ?? 0}
        unit={weightUnit}
        onDismiss={() => setPlateWeightKg(null)}
      />

      <SubstituteSheet
        visible={substituteTarget !== null}
        exerciseId={substituteTarget?.exerciseId ?? 0}
        currentName={substituteTarget?.name ?? ''}
        onDismiss={() => setSubstituteTarget(null)}
        onSelect={(opt) => {
          if (exercises.some((e) => e.exerciseId === opt.id)) {
            setToast(`${opt.name} is already in this workout`);
          } else if (substituteTarget) {
            substituteExercise(substituteTarget.index, {
              exerciseId: opt.id,
              name: opt.name,
              muscleGroup: opt.muscleGroup,
            });
          }
          setSubstituteTarget(null);
        }}
      />

      <Snackbar
        visible={toast !== null}
        onDismiss={() => setToast(null)}
        duration={2200}
      >
        {toast ?? ''}
      </Snackbar>

      <UndoSnackbar
        item={undo.item}
        onUndo={undo.undo}
        durationMs={undo.durationMs}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  rateLabel: { fontSize: 13, fontWeight: '600', marginTop: 16, marginBottom: 8 },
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
    paddingLeft: 10,
    paddingVertical: 2,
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
  groupCard: { borderLeftWidth: 4 },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  groupKind: { fontSize: 16, fontWeight: '800', letterSpacing: 0.3 },
  roundPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  crumb: {
    minWidth: 30,
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    marginVertical: 14,
  },
  groupDivider: { height: StyleSheet.hairlineWidth, marginVertical: 16 },
});
