import type { EditedSet } from '@/db/queries';
import type { Exercise, WorkoutSet } from '@/db/schema';
import type { WeightUnit } from '@/store/settingsStore';
import { toDisplayWeight, toKg, trimNumber } from './format';

/** A set while it is being edited: numbers as typed, in the display unit. */
export interface DraftSet {
  key: string;
  weight: string;
  reps: string;
  rpe: string;
  isWarmup: boolean;
  isDropSet: boolean;
  /** Stored row; absent for a set added while editing. */
  source?: { id: number; weightKg: number; weight: string };
}

export interface DraftExercise {
  exerciseId: number;
  name: string;
  sets: DraftSet[];
}

export function draftFromSets(
  sets: readonly (WorkoutSet & { exercise: Pick<Exercise, 'name'> })[],
  unit: WeightUnit,
): DraftExercise[] {
  const list: DraftExercise[] = [];
  for (const s of sets) {
    let ex = list.find((e) => e.exerciseId === s.exerciseId);
    if (!ex) {
      ex = { exerciseId: s.exerciseId, name: s.exercise.name, sets: [] };
      list.push(ex);
    }
    const weight = trimNumber(toDisplayWeight(s.weightKg, unit));
    ex.sets.push({
      key: `s${s.id}`,
      weight,
      reps: String(s.reps),
      rpe: s.rpe != null ? trimNumber(s.rpe) : '',
      isWarmup: s.isWarmup,
      isDropSet: s.isDropSet,
      source: { id: s.id, weightKg: s.weightKg, weight },
    });
  }
  return list;
}

let nextKey = 0;

/** A new working set, starting from the previous set's weight and reps. */
export function blankSet(previous?: DraftSet): DraftSet {
  nextKey += 1;
  return {
    key: `n${nextKey}`,
    weight: previous?.weight ?? '',
    reps: previous?.reps ?? '',
    rpe: '',
    isWarmup: false,
    isDropSet: false,
  };
}

/** An added set nothing was typed into; not worth saving. */
export function isUnfilled(s: DraftSet): boolean {
  return !s.source && !s.weight.trim() && !s.reps.trim();
}

/** Working → warm-up → drop → working. */
export function cycleSetType(
  s: Pick<DraftSet, 'isWarmup' | 'isDropSet'>,
): Pick<DraftSet, 'isWarmup' | 'isDropSet'> {
  if (s.isWarmup) return { isWarmup: false, isDropSet: true };
  if (s.isDropSet) return { isWarmup: false, isDropSet: false };
  return { isWarmup: true, isDropSet: false };
}

const parse = (text: string): number | null => {
  const n = parseFloat(text.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

export function parseDraftSet(s: DraftSet, unit: WeightUnit): EditedSet {
  const rpe = parse(s.rpe);
  return {
    id: s.source?.id,
    // Untouched weights keep their exact value instead of a rounded round trip.
    weightKg:
      s.source && s.source.weight === s.weight
        ? s.source.weightKg
        : toKg(Math.max(0, parse(s.weight) ?? 0), unit),
    reps: Math.max(0, Math.round(parse(s.reps) ?? 0)),
    rpe: rpe == null ? null : Math.min(10, Math.max(1, rpe)),
    isWarmup: s.isWarmup,
    isDropSet: s.isDropSet,
  };
}
