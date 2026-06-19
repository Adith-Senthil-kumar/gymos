import { create } from 'zustand';
import type { MuscleGroup, RoutineSetTarget } from '@/db/schema';
import { defaultSetTargets } from '@/utils/routine';

/** A draft exercise row in the routine being built/edited. */
export interface DraftRoutineExercise {
  /** Stable local key for list rendering / reordering. */
  key: string;
  exerciseId: number;
  name: string;
  muscleGroup: MuscleGroup;
  /** Ordered per-set prescription (warm-ups, ranges, reps, weight, RPE). */
  setTargets: RoutineSetTarget[];
  restSeconds: number;
  notes: string;
  /** The training day this exercise belongs to. */
  dayLabel: string;
  /** Shared id across a superset/circuit group (null = standalone). */
  groupId: string | null;
  /** Position within the group. */
  groupOrder: number | null;
  /** Optional rest (seconds) between this exercise and the next in its group; 0 = none. */
  intraGroupRestSeconds: number;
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
  /** Append a new day that is a copy of the current day's exercises. */
  duplicateDay: () => void;
  renameDay: (oldLabel: string, newLabel: string) => void;
  removeDay: (label: string) => void;
  addExercise: (input: {
    exerciseId: number;
    name: string;
    muscleGroup: MuscleGroup;
  }) => void;
  /** Append several exercises to the current day in one batch. */
  addExercises: (
    inputs: { exerciseId: number; name: string; muscleGroup: MuscleGroup }[],
  ) => void;
  removeExercise: (key: string) => void;
  /** Group an exercise with the one directly below it (new superset). */
  groupWithNext: (key: string) => void;
  /** Join an exercise to the group of the exercise directly above it. */
  addToGroupAbove: (key: string) => void;
  /** Remove an exercise from its group (dissolves the group if <2 left). */
  removeFromGroup: (key: string) => void;
  /** Replace the ordering of the *current day's* exercises after a drag. */
  reorderCurrentDay: (exercises: DraftRoutineExercise[]) => void;
  updateExercise: (
    key: string,
    patch: Partial<
      Pick<
        DraftRoutineExercise,
        'setTargets' | 'restSeconds' | 'notes' | 'intraGroupRestSeconds'
      >
    >,
  ) => void;
  reset: () => void;
}

let keyCounter = 0;
function makeKey(): string {
  keyCounter += 1;
  return `d${Date.now().toString(36)}_${keyCounter}`;
}

/** RFC4122-ish v4 id (local, not security-sensitive) for a superset group. */
function makeGroupId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Enforce group integrity over the exercise list: each group must be a
 * contiguous run of ≥2 rows. After a drag, the longest contiguous run of a
 * group is kept (members outside it are ungrouped), group_order is renumbered
 * by position, and any group left with <2 members is dissolved.
 */
function normalizeGroups(
  exercises: DraftRoutineExercise[],
): DraftRoutineExercise[] {
  const indicesByGroup = new Map<string, number[]>();
  exercises.forEach((e, i) => {
    if (!e.groupId) return;
    const arr = indicesByGroup.get(e.groupId) ?? [];
    arr.push(i);
    indicesByGroup.set(e.groupId, arr);
  });

  const patch = new Map<
    number,
    { groupId: string | null; groupOrder: number | null }
  >();

  for (const [groupId, indices] of indicesByGroup) {
    const runs: number[][] = [];
    let run: number[] = [];
    let prev = -2;
    for (const idx of indices) {
      if (idx === prev + 1) run.push(idx);
      else {
        if (run.length) runs.push(run);
        run = [idx];
      }
      prev = idx;
    }
    if (run.length) runs.push(run);

    let keep = runs[0] ?? [];
    for (const r of runs) if (r.length > keep.length) keep = r;

    if (keep.length < 2) {
      for (const idx of indices) patch.set(idx, { groupId: null, groupOrder: null });
    } else {
      keep.forEach((idx, order) => patch.set(idx, { groupId, groupOrder: order }));
      for (const idx of indices) {
        if (!keep.includes(idx)) patch.set(idx, { groupId: null, groupOrder: null });
      }
    }
  }

  if (patch.size === 0) return exercises;
  return exercises.map((e, i) => {
    const p = patch.get(i);
    return p ? { ...e, ...p } : e;
  });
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

  duplicateDay: () =>
    set((state) => {
      const label = nextDayName(state.days);
      // Remap group ids so the copy's supersets are independent of the source.
      const groupIdMap = new Map<string, string>();
      const clones: DraftRoutineExercise[] = state.exercises
        .filter((e) => e.dayLabel === state.currentDay)
        .map((e) => {
          let groupId = e.groupId;
          if (groupId) {
            const mapped = groupIdMap.get(groupId) ?? makeGroupId();
            groupIdMap.set(groupId, mapped);
            groupId = mapped;
          }
          return { ...e, key: makeKey(), dayLabel: label, groupId };
        });
      return {
        days: [...state.days, label],
        currentDay: label,
        exercises: [...state.exercises, ...clones],
      };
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
          setTargets: defaultSetTargets(),
          restSeconds: 90,
          notes: '',
          dayLabel: state.currentDay,
          groupId: null,
          groupOrder: null,
          intraGroupRestSeconds: 0,
        },
      ],
    })),

  addExercises: (inputs) =>
    set((state) => ({
      exercises: [
        ...state.exercises,
        ...inputs.map((input) => ({
          key: makeKey(),
          exerciseId: input.exerciseId,
          name: input.name,
          muscleGroup: input.muscleGroup,
          setTargets: defaultSetTargets(),
          restSeconds: 90,
          notes: '',
          dayLabel: state.currentDay,
          groupId: null,
          groupOrder: null,
          intraGroupRestSeconds: 0,
        })),
      ],
    })),

  removeExercise: (key) =>
    set((state) => ({
      exercises: normalizeGroups(state.exercises.filter((e) => e.key !== key)),
    })),

  groupWithNext: (key) =>
    set((state) => {
      const day = state.exercises.filter((e) => e.dayLabel === state.currentDay);
      const idx = day.findIndex((e) => e.key === key);
      const cur = day[idx];
      const next = day[idx + 1];
      if (!cur || !next) return state;
      const groupId = makeGroupId();
      const exercises = state.exercises.map((e) => {
        if (e.key === cur.key) return { ...e, groupId, groupOrder: 0 };
        if (e.key === next.key) return { ...e, groupId, groupOrder: 1 };
        return e;
      });
      return { exercises: normalizeGroups(exercises) };
    }),

  addToGroupAbove: (key) =>
    set((state) => {
      const day = state.exercises.filter((e) => e.dayLabel === state.currentDay);
      const idx = day.findIndex((e) => e.key === key);
      const cur = day[idx];
      const above = day[idx - 1];
      if (!cur || !above || !above.groupId) return state;
      const groupId = above.groupId;
      const exercises = state.exercises.map((e) =>
        e.key === cur.key ? { ...e, groupId, groupOrder: 999 } : e,
      );
      return { exercises: normalizeGroups(exercises) };
    }),

  removeFromGroup: (key) =>
    set((state) => ({
      exercises: normalizeGroups(
        state.exercises.map((e) =>
          e.key === key ? { ...e, groupId: null, groupOrder: null } : e,
        ),
      ),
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
      return { exercises: normalizeGroups(result) };
    }),

  updateExercise: (key, patch) =>
    set((state) => ({
      exercises: state.exercises.map((e) =>
        e.key === key ? { ...e, ...patch } : e,
      ),
    })),

  reset: () => set(freshBase()),
}));
