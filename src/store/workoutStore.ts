import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { MuscleGroup, RoutineSetTarget } from '@/db/schema';

/** A single logged set within the active session. */
export interface ActiveSet {
  /** Stable local id for list rendering. */
  id: string;
  /** Row id once persisted to workout_sets (null until completed). */
  dbId: number | null;
  setNumber: number;
  weightKg: number;
  reps: number;
  rpe: number | null;
  isWarmup: boolean;
  isDropSet: boolean;
  completed: boolean;
  isPr: boolean;
}

/** An exercise being performed in the active session. */
export interface ActiveExercise {
  exerciseId: number;
  name: string;
  muscleGroup: MuscleGroup;
  restSeconds: number;
  notes: string;
  /** Prescription from the routine (rep range, target RPE, coaching note). */
  plan?: string | null;
  /** The routine's per-set targets; drives the progression suggestion. */
  targets?: RoutineSetTarget[] | null;
  sets: ActiveSet[];
  /** Superset/circuit group this exercise belongs to (null = standalone). */
  groupId: string | null;
  /** Position within its group (from routine_exercises.group_order). */
  groupOrder: number | null;
  /** Optional rest (seconds) before advancing to the next exercise in the group; 0 = none. */
  intraGroupRestSeconds: number;
}

/** Input describing an exercise to pre-load when starting from a routine. */
export interface SessionExerciseInput {
  exerciseId: number;
  name: string;
  muscleGroup: MuscleGroup;
  targetSets: number;
  targetReps: number;
  restSeconds: number;
  /** Per-set prescription from the routine; when present it overrides the flat
   *  targetSets/targetReps and seeds reps, weight and warm-up flags per set. */
  setTargets?: RoutineSetTarget[] | null;
  /** Prescription text shown under the exercise name. */
  plan?: string | null;
  groupId?: string | null;
  groupOrder?: number | null;
  intraGroupRestSeconds?: number | null;
}

export interface StartSessionInput {
  routineId: number | null;
  name: string | null;
  exercises: SessionExerciseInput[];
}

/** Live round-tracking for one superset / circuit group during a session. */
export interface ExerciseGroup {
  groupId: string;
  /** Member exercise ids (as strings), in group order. */
  exerciseIds: string[];
  /** Index within `exerciseIds` of the exercise currently up in the round. */
  currentExerciseIndex: number;
  roundsCompleted: number;
}

/** Minimal shape needed to derive groups (satisfied by both inputs & active exercises). */
type GroupableExercise = {
  exerciseId: number;
  groupId?: string | null;
  groupOrder?: number | null;
};

interface WorkoutState {
  /** DB id once the session row is created (null while purely in-memory). */
  sessionId: number | null;
  routineId: number | null;
  sessionName: string | null;
  startedAt: number | null; // epoch ms
  exercises: ActiveExercise[];
  currentExerciseIndex: number;
  /** Live superset/circuit round trackers for the current session. */
  activeGroups: ExerciseGroup[];

  // Rest timer
  isRestTimerRunning: boolean;
  restEndsAt: number | null; // epoch ms
  restTotalSeconds: number;

  // Actions
  startSession: (input: StartSessionInput) => void;
  setSessionId: (id: number) => void;
  endSession: () => void;
  setCurrentExerciseIndex: (index: number) => void;
  /** Build the superset/circuit trackers from the loaded exercises. */
  initGroups: (exercises: GroupableExercise[]) => void;
  /** Move a group's pointer to its next exercise (no wrap). */
  advanceGroup: (groupId: string) => void;
  /** Finish a superset/circuit round: bump round count, reset pointer to 0. */
  completeGroupRound: (groupId: string) => void;
  addExercise: (input: SessionExerciseInput) => void;
  removeExercise: (exerciseId: number) => void;
  removeExerciseAt: (index: number) => void;
  /** Re-insert a removed exercise at its original position (undo). */
  insertExerciseAt: (index: number, exercise: ActiveExercise) => void;
  /**
   * Swap an exercise for an alternative for the rest of the session. Sets that
   * were already completed stay under the original exercise.
   */
  substituteExercise: (
    index: number,
    sub: { exerciseId: number; name: string; muscleGroup: MuscleGroup },
  ) => void;
  moveExercise: (index: number, direction: -1 | 1) => void;
  setExerciseNotes: (exerciseId: number, notes: string) => void;
  addSet: (exerciseId: number) => void;
  updateSet: (
    exerciseId: number,
    setId: string,
    patch: Partial<
      Pick<ActiveSet, 'weightKg' | 'reps' | 'rpe' | 'isWarmup' | 'isDropSet'>
    >,
  ) => void;
  toggleSetCompleted: (exerciseId: number, setId: string) => void;
  markSetPr: (exerciseId: number, setId: string, isPr: boolean) => void;
  setSetDbId: (exerciseId: number, setId: string, dbId: number | null) => void;
  removeSet: (exerciseId: number, setId: string) => void;
  /** Re-insert a removed set at its original position (undo). */
  insertSetAt: (exerciseId: number, index: number, set: ActiveSet) => void;
  /**
   * Fill an exercise's remaining sets with weights/reps from a prior session.
   * Completed sets are kept: they are already logged.
   */
  prefillSets: (
    exerciseId: number,
    entries: {
      weightKg: number;
      reps: number;
      isWarmup?: boolean;
      isDropSet?: boolean;
    }[],
  ) => void;
  /**
   * Fill the working sets still to do with suggested weights and reps, adding
   * sets if there are too few. Warm-ups, drop sets and done sets stay as is.
   */
  applySuggestion: (
    exerciseId: number,
    suggested: { weightKg: number; reps: number }[],
  ) => void;
  startRest: (seconds: number) => void;
  stopRest: () => void;
  adjustRest: (deltaSeconds: number) => void;
}

let idCounter = 0;
function makeId(): string {
  idCounter += 1;
  return `s${Date.now().toString(36)}_${idCounter}`;
}

function makeSet(setNumber: number, reps: number, weightKg = 0): ActiveSet {
  return {
    id: makeId(),
    dbId: null,
    setNumber,
    weightKg,
    reps,
    rpe: null,
    isWarmup: false,
    isDropSet: false,
    completed: false,
    isPr: false,
  };
}

function buildExercise(input: SessionExerciseInput): ActiveExercise {
  const scheme = input.setTargets;
  const sets =
    scheme && scheme.length > 0
      ? scheme.map((target, i) => ({
          ...makeSet(i + 1, target.reps, target.weightKg ?? 0),
          isWarmup: target.isWarmup,
        }))
      : Array.from({ length: Math.max(1, input.targetSets) }, (_, i) =>
          makeSet(i + 1, input.targetReps),
        );
  return {
    exerciseId: input.exerciseId,
    name: input.name,
    muscleGroup: input.muscleGroup,
    restSeconds: input.restSeconds,
    notes: '',
    plan: input.plan ?? null,
    targets: scheme ?? null,
    sets,
    groupId: input.groupId ?? null,
    groupOrder: input.groupOrder ?? null,
    intraGroupRestSeconds: input.intraGroupRestSeconds ?? 0,
  };
}

/**
 * Build the session's exercise list. Session state is keyed by exercise id, so
 * an exercise listed twice in a routine day becomes one entry holding the sets
 * of both.
 */
function buildExercises(inputs: SessionExerciseInput[]): ActiveExercise[] {
  const byId = new Map<number, ActiveExercise>();
  for (const input of inputs) {
    const built = buildExercise(input);
    const existing = byId.get(input.exerciseId);
    if (existing) {
      existing.sets = renumber([...existing.sets, ...built.sets]);
      existing.targets = [...(existing.targets ?? []), ...(built.targets ?? [])];
    } else byId.set(input.exerciseId, built);
  }
  // Merging can leave a superset with one member; that one is standalone.
  const list = [...byId.values()];
  return list.map((ex) =>
    ex.groupId && list.filter((e) => e.groupId === ex.groupId).length < 2
      ? { ...ex, groupId: null, groupOrder: null }
      : ex,
  );
}

/** Group exercises by group_id (ordered by group_order) into round trackers. */
function buildGroups(exercises: GroupableExercise[]): ExerciseGroup[] {
  const order: string[] = [];
  const members = new Map<string, GroupableExercise[]>();
  for (const ex of exercises) {
    if (!ex.groupId) continue;
    let list = members.get(ex.groupId);
    if (!list) {
      list = [];
      members.set(ex.groupId, list);
      order.push(ex.groupId);
    }
    list.push(ex);
  }
  return order.map((groupId) => {
    const list = [...(members.get(groupId) ?? [])].sort(
      (a, b) => (a.groupOrder ?? 0) - (b.groupOrder ?? 0),
    );
    return {
      groupId,
      exerciseIds: list.map((m) => String(m.exerciseId)),
      currentExerciseIndex: 0,
      roundsCompleted: 0,
    };
  });
}

/**
 * How many rounds a group runs: the fewest set "slots" among members that
 * still have at least one set. Members with extra sets run the remainder solo,
 * so this stays correct even when set counts are uneven or change mid-session.
 */
export function groupRoundTarget(
  group: ExerciseGroup,
  exercises: ActiveExercise[],
): number {
  const counts = group.exerciseIds
    .map(
      (id) =>
        exercises.find((e) => String(e.exerciseId) === id)?.sets.length ?? 0,
    )
    .filter((n) => n > 0);
  return counts.length ? Math.min(...counts) : 0;
}

/**
 * After an exercise leaves the session, prune it from its group: drop it from
 * the member list, fix the round pointer, and — if fewer than two members
 * remain — dissolve the group and turn the survivor into a standalone exercise
 * (clear its groupId / groupOrder).
 */
function pruneGroups(
  exercises: ActiveExercise[],
  activeGroups: ExerciseGroup[],
  removed: ActiveExercise | undefined,
): { exercises: ActiveExercise[]; activeGroups: ExerciseGroup[] } {
  if (!removed?.groupId) return { exercises, activeGroups };
  const gid = removed.groupId;
  const removedId = String(removed.exerciseId);

  const updated = activeGroups
    .map((g) => {
      if (g.groupId !== gid) return g;
      const removedPos = g.exerciseIds.indexOf(removedId);
      const exerciseIds = g.exerciseIds.filter((id) => id !== removedId);
      let currentExerciseIndex = g.currentExerciseIndex;
      if (removedPos !== -1 && removedPos < currentExerciseIndex) {
        currentExerciseIndex -= 1;
      }
      currentExerciseIndex = Math.min(
        currentExerciseIndex,
        Math.max(0, exerciseIds.length - 1),
      );
      return { ...g, exerciseIds, currentExerciseIndex };
    })
    .filter((g) => g.exerciseIds.length >= 2);

  // Group dropped below two members → dissolve it; any survivor goes standalone.
  const dissolved = !updated.some((g) => g.groupId === gid);
  const nextExercises = dissolved
    ? exercises.map((e) =>
        e.groupId === gid ? { ...e, groupId: null, groupOrder: null } : e,
      )
    : exercises;

  return { exercises: nextExercises, activeGroups: updated };
}

/** Re-number sets 1..n after insert/remove so set numbers stay contiguous. */
function renumber(sets: ActiveSet[]): ActiveSet[] {
  return sets.map((s, i) => ({ ...s, setNumber: i + 1 }));
}

function updateExercise(
  exercises: ActiveExercise[],
  exerciseId: number,
  fn: (ex: ActiveExercise) => ActiveExercise,
): ActiveExercise[] {
  return exercises.map((ex) => (ex.exerciseId === exerciseId ? fn(ex) : ex));
}

const INITIAL = {
  sessionId: null,
  routineId: null,
  sessionName: null,
  startedAt: null,
  exercises: [] as ActiveExercise[],
  currentExerciseIndex: 0,
  activeGroups: [] as ExerciseGroup[],
  isRestTimerRunning: false,
  restEndsAt: null,
  restTotalSeconds: 0,
};

export const useWorkoutStore = create<WorkoutState>()(
  persist(
    (set) => ({
      ...INITIAL,

      startSession: (input) => {
        const exercises = buildExercises(input.exercises);
        set({
          ...INITIAL,
          routineId: input.routineId,
          sessionName: input.name,
          startedAt: Date.now(),
          exercises,
          currentExerciseIndex: 0,
          activeGroups: buildGroups(exercises),
        });
      },

      setSessionId: (id) => set({ sessionId: id }),

      endSession: () => set({ ...INITIAL }),

      setCurrentExerciseIndex: (index) => set({ currentExerciseIndex: index }),

      initGroups: (exercises) => set({ activeGroups: buildGroups(exercises) }),

      advanceGroup: (groupId) =>
        set((state) => ({
          activeGroups: state.activeGroups.map((g) =>
            g.groupId === groupId
              ? {
                  ...g,
                  currentExerciseIndex: Math.min(
                    g.currentExerciseIndex + 1,
                    Math.max(0, g.exerciseIds.length - 1),
                  ),
                }
              : g,
          ),
        })),

      completeGroupRound: (groupId) =>
        set((state) => ({
          activeGroups: state.activeGroups.map((g) =>
            g.groupId === groupId
              ? {
                  ...g,
                  roundsCompleted: g.roundsCompleted + 1,
                  currentExerciseIndex: 0,
                }
              : g,
          ),
        })),

      addExercise: (input) =>
        set((state) => {
          const at = state.exercises.findIndex(
            (e) => e.exerciseId === input.exerciseId,
          );
          // Already in the session: jump to it instead of adding a twin.
          if (at !== -1) return { currentExerciseIndex: at };
          return {
            exercises: [...state.exercises, buildExercise(input)],
            // Jump to the exercise we just added so it's immediately visible
            // (otherwise adding a 2nd+ exercise silently stays on the first).
            currentExerciseIndex: state.exercises.length,
          };
        }),

      removeExercise: (exerciseId) =>
        set((state) => {
          const removed = state.exercises.find(
            (ex) => ex.exerciseId === exerciseId,
          );
          const filtered = state.exercises.filter(
            (ex) => ex.exerciseId !== exerciseId,
          );
          return pruneGroups(filtered, state.activeGroups, removed);
        }),

      removeExerciseAt: (index) =>
        set((state) => {
          const removed = state.exercises[index];
          const filtered = state.exercises.filter((_, i) => i !== index);
          const { exercises, activeGroups } = pruneGroups(
            filtered,
            state.activeGroups,
            removed,
          );
          return {
            exercises,
            activeGroups,
            currentExerciseIndex: Math.max(
              0,
              Math.min(state.currentExerciseIndex, exercises.length - 1),
            ),
          };
        }),

      insertExerciseAt: (index, exercise) =>
        set((state) => {
          const exercises = [...state.exercises];
          exercises.splice(Math.max(0, Math.min(index, exercises.length)), 0, exercise);
          // Rebuild trackers only when restoring a grouped exercise so other
          // supersets keep their round progress.
          const activeGroups = exercise.groupId
            ? buildGroups(exercises)
            : state.activeGroups;
          return { exercises, activeGroups };
        }),

      substituteExercise: (index, sub) =>
        set((state) => {
          const current = state.exercises[index];
          if (!current) return state;
          if (state.exercises.some((e) => e.exerciseId === sub.exerciseId)) {
            return state;
          }
          const done = current.sets.filter((s) => s.completed);
          const pending = current.sets.filter((s) => !s.completed);
          // Keep the slot's rest/group/targets; the unfinished sets restart
          // without weights since the movement changed.
          const next: ActiveExercise = {
            exerciseId: sub.exerciseId,
            name: sub.name,
            muscleGroup: sub.muscleGroup,
            restSeconds: current.restSeconds,
            notes: '',
            // Rep targets still apply; prescribed weights were for the old lift.
            targets: current.targets?.map((s) => ({ ...s, weightKg: null })),
            sets:
              pending.length > 0
                ? pending.map((s, i) => makeSet(i + 1, s.reps))
                : [makeSet(1, current.sets[current.sets.length - 1]?.reps ?? 10)],
            groupId: current.groupId,
            groupOrder: current.groupOrder,
            intraGroupRestSeconds: current.intraGroupRestSeconds,
          };
          const exercises = state.exercises.map((e, i) =>
            i === index ? next : e,
          );
          if (done.length > 0) {
            // Completed sets are logged under the original exercise, so keep it
            // as a standalone card ahead of the slot (or its superset).
            const at = current.groupId
              ? exercises.findIndex((e) => e.groupId === current.groupId)
              : index;
            exercises.splice(at, 0, {
              ...current,
              sets: done,
              groupId: null,
              groupOrder: null,
            });
          }
          // If it was in a superset, point the tracker at the new exercise id.
          const oldId = String(current.exerciseId);
          const newId = String(sub.exerciseId);
          const activeGroups = current.groupId
            ? state.activeGroups.map((g) =>
                g.groupId === current.groupId
                  ? {
                      ...g,
                      exerciseIds: g.exerciseIds.map((id) =>
                        id === oldId ? newId : id,
                      ),
                    }
                  : g,
              )
            : state.activeGroups;
          return { exercises, activeGroups };
        }),

      moveExercise: (index, direction) =>
        set((state) => {
          const target = index + direction;
          if (target < 0 || target >= state.exercises.length) return state;
          const exercises = [...state.exercises];
          const a = exercises[index];
          const b = exercises[target];
          if (!a || !b) return state;
          exercises[index] = b;
          exercises[target] = a;
          return { exercises };
        }),

      setExerciseNotes: (exerciseId, notes) =>
        set((state) => ({
          exercises: updateExercise(state.exercises, exerciseId, (ex) => ({
            ...ex,
            notes,
          })),
        })),

      addSet: (exerciseId) =>
        set((state) => ({
          exercises: updateExercise(state.exercises, exerciseId, (ex) => {
            const last = ex.sets[ex.sets.length - 1];
            const next = makeSet(
              ex.sets.length + 1,
              last ? last.reps : 0,
              last ? last.weightKg : 0,
            );
            return { ...ex, sets: [...ex.sets, next] };
          }),
        })),

      updateSet: (exerciseId, setId, patch) =>
        set((state) => ({
          exercises: updateExercise(state.exercises, exerciseId, (ex) => ({
            ...ex,
            sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
          })),
        })),

      toggleSetCompleted: (exerciseId, setId) =>
        set((state) => ({
          exercises: updateExercise(state.exercises, exerciseId, (ex) => ({
            ...ex,
            sets: ex.sets.map((s) =>
              s.id === setId
                ? { ...s, completed: !s.completed, isPr: false }
                : s,
            ),
          })),
        })),

      markSetPr: (exerciseId, setId, isPr) =>
        set((state) => ({
          exercises: updateExercise(state.exercises, exerciseId, (ex) => ({
            ...ex,
            sets: ex.sets.map((s) => (s.id === setId ? { ...s, isPr } : s)),
          })),
        })),

      setSetDbId: (exerciseId, setId, dbId) =>
        set((state) => ({
          exercises: updateExercise(state.exercises, exerciseId, (ex) => ({
            ...ex,
            sets: ex.sets.map((s) => (s.id === setId ? { ...s, dbId } : s)),
          })),
        })),

      removeSet: (exerciseId, setId) =>
        set((state) => ({
          exercises: updateExercise(state.exercises, exerciseId, (ex) => ({
            ...ex,
            sets: renumber(ex.sets.filter((s) => s.id !== setId)),
          })),
        })),

      insertSetAt: (exerciseId, index, newSet) =>
        set((state) => ({
          exercises: updateExercise(state.exercises, exerciseId, (ex) => {
            const sets = [...ex.sets];
            sets.splice(Math.max(0, Math.min(index, sets.length)), 0, newSet);
            return { ...ex, sets: renumber(sets) };
          }),
        })),

      prefillSets: (exerciseId, entries) =>
        set((state) => ({
          exercises: updateExercise(state.exercises, exerciseId, (ex) => {
            const done = ex.sets.filter((s) => s.completed);
            const rest = entries.slice(done.length).map((e, i) => ({
              ...makeSet(done.length + i + 1, e.reps, e.weightKg),
              isWarmup: e.isWarmup ?? false,
              isDropSet: e.isDropSet ?? false,
            }));
            return { ...ex, sets: renumber([...done, ...rest]) };
          }),
        })),

      applySuggestion: (exerciseId, suggested) =>
        set((state) => ({
          exercises: updateExercise(state.exercises, exerciseId, (ex) => {
            let i = 0;
            const sets = ex.sets.map((s) => {
              if (s.isWarmup || s.isDropSet) return s;
              const next = suggested[i];
              i += 1;
              return next && !s.completed ? { ...s, ...next } : s;
            });
            const extra = suggested
              .slice(i)
              .map((s) => makeSet(0, s.reps, s.weightKg));
            return { ...ex, sets: renumber([...sets, ...extra]) };
          }),
        })),

      startRest: (seconds) =>
        set({
          isRestTimerRunning: true,
          restTotalSeconds: seconds,
          restEndsAt: Date.now() + seconds * 1000,
        }),

      stopRest: () =>
        set({ isRestTimerRunning: false, restEndsAt: null, restTotalSeconds: 0 }),

      adjustRest: (deltaSeconds) =>
        set((state) =>
          state.restEndsAt
            ? {
                restEndsAt: Math.max(
                  Date.now(),
                  state.restEndsAt + deltaSeconds * 1000,
                ),
                restTotalSeconds: Math.max(
                  5,
                  state.restTotalSeconds + deltaSeconds,
                ),
              }
            : state,
        ),
    }),
    {
      name: 'gymos-active-workout',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

/** True when a workout session is currently in progress. */
export const selectIsSessionActive = (state: WorkoutState): boolean =>
  state.startedAt !== null;

/** Completed working-set volume (kg) in the active session; no warm-ups. */
export const selectTotalVolume = (state: WorkoutState): number =>
  state.exercises.reduce(
    (total, ex) =>
      total +
      ex.sets.reduce(
        (sum, s) => (s.completed && !s.isWarmup ? sum + s.weightKg * s.reps : sum),
        0,
      ),
    0,
  );

/** Count of completed sets in the active session. */
export const selectCompletedSetCount = (state: WorkoutState): number =>
  state.exercises.reduce(
    (count, ex) => count + ex.sets.filter((s) => s.completed).length,
    0,
  );

