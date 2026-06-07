import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { MuscleGroup } from '@/db/schema';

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
  sets: ActiveSet[];
}

/** Input describing an exercise to pre-load when starting from a routine. */
export interface SessionExerciseInput {
  exerciseId: number;
  name: string;
  muscleGroup: MuscleGroup;
  targetSets: number;
  targetReps: number;
  restSeconds: number;
}

export interface StartSessionInput {
  routineId: number | null;
  name: string | null;
  exercises: SessionExerciseInput[];
}

interface WorkoutState {
  /** DB id once the session row is created (null while purely in-memory). */
  sessionId: number | null;
  routineId: number | null;
  sessionName: string | null;
  startedAt: number | null; // epoch ms
  exercises: ActiveExercise[];
  currentExerciseIndex: number;

  // Rest timer
  isRestTimerRunning: boolean;
  restEndsAt: number | null; // epoch ms
  restTotalSeconds: number;

  // Actions
  startSession: (input: StartSessionInput) => void;
  setSessionId: (id: number) => void;
  endSession: () => void;
  setCurrentExerciseIndex: (index: number) => void;
  addExercise: (input: SessionExerciseInput) => void;
  removeExercise: (exerciseId: number) => void;
  removeExerciseAt: (index: number) => void;
  moveExercise: (index: number, direction: -1 | 1) => void;
  setExerciseNotes: (exerciseId: number, notes: string) => void;
  addSet: (exerciseId: number) => void;
  updateSet: (
    exerciseId: number,
    setId: string,
    patch: Partial<Pick<ActiveSet, 'weightKg' | 'reps' | 'rpe' | 'isWarmup'>>,
  ) => void;
  toggleSetCompleted: (exerciseId: number, setId: string) => void;
  markSetPr: (exerciseId: number, setId: string, isPr: boolean) => void;
  setSetDbId: (exerciseId: number, setId: string, dbId: number | null) => void;
  removeSet: (exerciseId: number, setId: string) => void;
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
    completed: false,
    isPr: false,
  };
}

function buildExercise(input: SessionExerciseInput): ActiveExercise {
  const sets = Array.from({ length: Math.max(1, input.targetSets) }, (_, i) =>
    makeSet(i + 1, input.targetReps),
  );
  return {
    exerciseId: input.exerciseId,
    name: input.name,
    muscleGroup: input.muscleGroup,
    restSeconds: input.restSeconds,
    notes: '',
    sets,
  };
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
  isRestTimerRunning: false,
  restEndsAt: null,
  restTotalSeconds: 0,
};

export const useWorkoutStore = create<WorkoutState>()(
  persist(
    (set) => ({
      ...INITIAL,

      startSession: (input) =>
        set({
          ...INITIAL,
          routineId: input.routineId,
          sessionName: input.name,
          startedAt: Date.now(),
          exercises: input.exercises.map(buildExercise),
          currentExerciseIndex: 0,
        }),

      setSessionId: (id) => set({ sessionId: id }),

      endSession: () => set({ ...INITIAL }),

      setCurrentExerciseIndex: (index) => set({ currentExerciseIndex: index }),

      addExercise: (input) =>
        set((state) => ({
          exercises: [...state.exercises, buildExercise(input)],
          // Jump to the exercise we just added so it's immediately visible
          // (otherwise adding a 2nd+ exercise silently stays on the first).
          currentExerciseIndex: state.exercises.length,
        })),

      removeExercise: (exerciseId) =>
        set((state) => ({
          exercises: state.exercises.filter(
            (ex) => ex.exerciseId !== exerciseId,
          ),
        })),

      removeExerciseAt: (index) =>
        set((state) => {
          const exercises = state.exercises.filter((_, i) => i !== index);
          return {
            exercises,
            currentExerciseIndex: Math.max(
              0,
              Math.min(state.currentExerciseIndex, exercises.length - 1),
            ),
          };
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
              s.id === setId ? { ...s, completed: !s.completed } : s,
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

/** Total completed volume (kg) across all exercises in the active session. */
export const selectTotalVolume = (state: WorkoutState): number =>
  state.exercises.reduce(
    (total, ex) =>
      total +
      ex.sets.reduce(
        (sum, s) => (s.completed ? sum + s.weightKg * s.reps : sum),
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

/** Seconds elapsed since the session started (derived from startedAt). */
export const selectElapsedSeconds = (state: WorkoutState): number =>
  state.startedAt ? Math.floor((Date.now() - state.startedAt) / 1000) : 0;

/** Seconds left on the rest timer (derived from restEndsAt). */
export const selectRestSecondsLeft = (state: WorkoutState): number =>
  state.isRestTimerRunning && state.restEndsAt
    ? Math.max(0, Math.ceil((state.restEndsAt - Date.now()) / 1000))
    : 0;
