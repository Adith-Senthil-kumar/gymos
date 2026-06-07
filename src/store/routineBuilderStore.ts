import { create } from 'zustand';
import type { MuscleGroup } from '@/db/schema';

/** A draft exercise row in the routine being built/edited. */
export interface DraftRoutineExercise {
  /** Stable local key for list rendering / reordering. */
  key: string;
  exerciseId: number;
  name: string;
  muscleGroup: MuscleGroup;
  sets: number;
  reps: number;
  restSeconds: number;
  notes: string;
  /** The training day this exercise belongs to. */
  dayLabel: string;
}

interface RoutineBuilderState {
  /** Set when editing an existing routine; null when creating new. */
  routineId: number | null;
  name: string;
  description: string;
  /** Ordered list of training days (e.g. ["Push", "Pull", "Legs"]). */
  days: string[];
  /** The day currently being edited / shown. */
  currentDay: string;
  exercises: DraftRoutineExercise[];

  initNew: () => void;
  initFrom: (data: {
    routineId: number;
    name: string;
    description: string;
    days: string[];
    exercises: DraftRoutineExercise[];
  }) => void;
  setName: (name: string) => void;
  setDescription: (description: string) => void;
  setCurrentDay: (day: string) => void;
  addDay: () => void;
  renameDay: (oldLabel: string, newLabel: string) => void;
  removeDay: (label: string) => void;
  addExercise: (input: {
    exerciseId: number;
    name: string;
    muscleGroup: MuscleGroup;
  }) => void;
  removeExercise: (key: string) => void;
  /** Replace the ordering of the *current day's* exercises after a drag. */
  reorderCurrentDay: (exercises: DraftRoutineExercise[]) => void;
  updateExercise: (
    key: string,
    patch: Partial<
      Pick<DraftRoutineExercise, 'sets' | 'reps' | 'restSeconds' | 'notes'>
    >,
  ) => void;
  reset: () => void;
}

let keyCounter = 0;
function makeKey(): string {
  keyCounter += 1;
  return `d${Date.now().toString(36)}_${keyCounter}`;
}

const FIRST_DAY = 'Day 1';

function freshBase() {
  return {
    routineId: null as number | null,
    name: '',
    description: '',
    days: [FIRST_DAY],
    currentDay: FIRST_DAY,
    exercises: [] as DraftRoutineExercise[],
  };
}

function nextDayName(days: string[]): string {
  for (let i = 1; i <= 30; i += 1) {
    const candidate = `Day ${i}`;
    if (!days.includes(candidate)) return candidate;
  }
  return `Day ${days.length + 1}`;
}

export const useRoutineBuilderStore = create<RoutineBuilderState>((set) => ({
  ...freshBase(),

  initNew: () => set(freshBase()),

  initFrom: (data) =>
    set({
      routineId: data.routineId,
      name: data.name,
      description: data.description,
      days: data.days.length > 0 ? data.days : [FIRST_DAY],
      currentDay: data.days[0] ?? FIRST_DAY,
      exercises: data.exercises,
    }),

  setName: (name) => set({ name }),
  setDescription: (description) => set({ description }),
  setCurrentDay: (currentDay) => set({ currentDay }),

  addDay: () =>
    set((state) => {
      const label = nextDayName(state.days);
      return { days: [...state.days, label], currentDay: label };
    }),

  renameDay: (oldLabel, newLabelRaw) =>
    set((state) => {
      const newLabel = newLabelRaw.trim();
      if (!newLabel || (newLabel !== oldLabel && state.days.includes(newLabel))) {
        return state;
      }
      return {
        days: state.days.map((d) => (d === oldLabel ? newLabel : d)),
        currentDay:
          state.currentDay === oldLabel ? newLabel : state.currentDay,
        exercises: state.exercises.map((e) =>
          e.dayLabel === oldLabel ? { ...e, dayLabel: newLabel } : e,
        ),
      };
    }),

  removeDay: (label) =>
    set((state) => {
      if (state.days.length <= 1) return state;
      const days = state.days.filter((d) => d !== label);
      const currentDay =
        state.currentDay === label ? (days[0] ?? FIRST_DAY) : state.currentDay;
      return {
        days,
        currentDay,
        exercises: state.exercises.filter((e) => e.dayLabel !== label),
      };
    }),

  addExercise: (input) =>
    set((state) => ({
      exercises: [
        ...state.exercises,
        {
          key: makeKey(),
          exerciseId: input.exerciseId,
          name: input.name,
          muscleGroup: input.muscleGroup,
          sets: 3,
          reps: 10,
          restSeconds: 90,
          notes: '',
          dayLabel: state.currentDay,
        },
      ],
    })),

  removeExercise: (key) =>
    set((state) => ({
      exercises: state.exercises.filter((e) => e.key !== key),
    })),

  reorderCurrentDay: (reordered) =>
    set((state) => {
      const result: DraftRoutineExercise[] = [];
      for (const day of state.days) {
        if (day === state.currentDay) {
          result.push(...reordered);
        } else {
          result.push(...state.exercises.filter((e) => e.dayLabel === day));
        }
      }
      return { exercises: result };
    }),

  updateExercise: (key, patch) =>
    set((state) => ({
      exercises: state.exercises.map((e) =>
        e.key === key ? { ...e, ...patch } : e,
      ),
    })),

  reset: () => set(freshBase()),
}));
