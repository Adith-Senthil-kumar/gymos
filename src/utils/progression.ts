import type {
  Equipment,
  ExerciseCategory,
  MuscleGroup,
  RoutineSetTarget,
} from '@/db/schema';
import type { WeightStepKey, WeightSteps, WeightUnit } from '@/store/settingsStore';
import { toDisplayWeight, toKg, trimNumber } from './format';
import { estimate1RM } from './oneRm';
import { barWeight } from './plates';

/** One finished workout's working sets for an exercise (no warm-ups or drops). */
export interface PastSession {
  date: Date;
  sets: { weightKg: number; reps: number; rpe: number | null }[];
}

export interface ExerciseHistory {
  equipment: Equipment;
  category: ExerciseCategory;
  muscleGroup: MuscleGroup;
  /** Newest first. */
  sessions: PastSession[];
}

export interface Suggestion {
  kind: 'raise' | 'reps' | 'repeat' | 'lighter';
  text: string;
  /** What to do for each working set. */
  sets: { weightKg: number; reps: number }[];
}

interface Goal {
  min: number;
  max: number;
  rpe: number | null;
}

/** After this long away, start back lighter. */
const LAYOFF_DAYS = 21;
const STALL_SESSIONS = 3;
const EPS = 0.01;

/** Dumbbells below this usually come in smaller jumps. */
export const LIGHT_DUMBBELL: Record<WeightUnit, number> = { kg: 10, lbs: 20 };

/** A typed step size, or null when it isn't a usable one. */
export function parseWeightStep(text: string): number | null {
  const n = Math.round(parseFloat(text.replace(',', '.')) * 100) / 100;
  return n >= 0.25 && n <= 50 ? n : null;
}

/** Which of the lifter's step sizes applies. */
function stepKey(h: ExerciseHistory, weight: number, unit: WeightUnit): WeightStepKey {
  if (h.equipment === 'dumbbell') {
    return weight < LIGHT_DUMBBELL[unit] ? 'lightDumbbell' : 'dumbbell';
  }
  if (h.muscleGroup === 'legs' && h.category === 'compound') return 'legs';
  return h.equipment === 'cable' || h.equipment === 'machine' ? 'machine' : 'barbell';
}

/** Without a routine, read the rep range off what the lifter has been doing. */
function inferGoal(bestReps: number): Goal | null {
  if (bestReps <= 3) return null; // singles and heavy triples: likely testing
  if (bestReps <= 5) return { min: 5, max: 5, rpe: null };
  if (bestReps <= 8) return { min: 6, max: 8, rpe: null };
  if (bestReps <= 12) return { min: 8, max: 12, rpe: null };
  if (bestReps <= 15) return { min: 10, max: 15, rpe: null };
  return { min: 15, max: 20, rpe: null };
}

function repsText(sets: { reps: number }[]): string {
  const reps = sets.map((s) => s.reps);
  return reps.length > 1 && reps.every((r) => r === reps[0])
    ? `${reps.length} × ${reps[0]}`
    : `${reps.join(', ')} reps`;
}

/**
 * What to lift today, by double progression: add reps until every set reaches
 * the top of its range, then add weight and start again from the bottom.
 * Null when there is nothing useful to say.
 */
export function suggestProgression(
  history: ExerciseHistory,
  targets: RoutineSetTarget[] | null | undefined,
  unit: WeightUnit,
  steps: WeightSteps,
  now = new Date(),
): Suggestion | null {
  const { sessions } = history;
  const last = sessions[0];
  if (!last || last.sets.length === 0) return null;
  if (history.category === 'cardio' || history.muscleGroup === 'cardio') return null;

  const topKg = Math.max(...last.sets.map((s) => s.weightKg));
  // No weight logged says nothing, unless the body is the weight.
  if (topKg <= 0 && history.equipment !== 'bodyweight') return null;

  const planned = (targets ?? []).filter((s) => !s.isWarmup && s.reps > 0);
  // The routine already asks for more than last time: follow the routine.
  if (planned.some((s) => (s.weightKg ?? 0) > topKg + EPS)) return null;

  const inferred = inferGoal(Math.max(...last.sets.map((s) => s.reps)));
  if (planned.length === 0 && !inferred) return null;
  const goalAt = (i: number): Goal => {
    const p = planned[Math.min(i, planned.length - 1)];
    return p
      ? { min: p.reps, max: Math.max(p.reps, p.repsMax ?? 0), rpe: p.rpe }
      : inferred!;
  };
  const lastAt = (i: number) => last.sets[Math.min(i, last.sets.length - 1)]!;
  const count = planned.length || last.sets.length;
  const build = (fn: (i: number) => { weightKg: number; reps: number }) =>
    Array.from({ length: count }, (_, i) => fn(i));

  const top = toDisplayWeight(topKg, unit);
  const step = steps[stepKey(history, top, unit)];
  const label = (weight: number) => `${trimNumber(weight)} ${unit}`;
  // Whole steps away from the last weight, since that one is known to exist.
  const roundDown = (weight: number) => {
    const rounded = top + Math.floor((weight - top) / step + EPS) * step;
    const bar = barWeight('standard', unit);
    return history.equipment === 'barbell' && top >= bar
      ? Math.max(rounded, bar)
      : rounded;
  };
  const lighter = roundDown(top * 0.9);
  const canGoLighter = lighter > 0 && lighter < top - EPS;

  const daysAway = Math.floor((now.getTime() - last.date.getTime()) / 86400000);
  if (daysAway >= LAYOFF_DAYS && canGoLighter) {
    return {
      kind: 'lighter',
      text: `It's been ${Math.floor(daysAway / 7)} weeks. Ease back in at ${label(lighter)}.`,
      sets: build((i) => ({ weightKg: toKg(lighter, unit), reps: goalAt(i).min })),
    };
  }

  // Last time was a different kind of session (5s, and today is 12s): estimate
  // a weight for today's reps, with about one left in the tank.
  const first = goalAt(0);
  const sameGoal = planned.every(
    (_, i) => goalAt(i).min === first.min && goalAt(i).max === first.max,
  );
  if (planned.length > 0 && sameGoal && topKg > 0) {
    const tooHeavy = last.sets.every((s) => s.reps < first.min - 2);
    const tooLight = last.sets.every((s) => s.reps > first.max + 3);
    if (tooHeavy || tooLight) {
      const best = Math.max(...last.sets.map((s) => estimate1RM(s.weightKg, s.reps)));
      const fit = roundDown(
        toDisplayWeight(best / (1 + (first.max + 1) / 30), unit),
      );
      if (fit > 0 && (tooHeavy ? fit < top - EPS : fit > top + EPS)) {
        return {
          kind: tooHeavy ? 'lighter' : 'raise',
          text: `About ${label(fit)} should suit ${first.max} reps, going by your last session.`,
          sets: build(() => ({ weightKg: toKg(fit, unit), reps: first.min })),
        };
      }
    }
  }

  const hit =
    last.sets.length >= count &&
    last.sets.slice(0, count).every((s, i) => s.reps >= goalAt(i).max);
  if (hit) {
    const hard = last.sets
      .slice(0, count)
      .find((s, i) => s.rpe != null && s.rpe > (goalAt(i).rpe ?? 10) + 0.5);
    if (hard) {
      return {
        kind: 'repeat',
        text: `You got the reps, but it was harder than planned (RPE ${hard.rpe}). Repeat ${label(top)}.`,
        sets: build((i) => ({ weightKg: lastAt(i).weightKg, reps: goalAt(i).max })),
      };
    }
    if (topKg <= 0) {
      const sets = build((i) => ({ weightKg: 0, reps: lastAt(i).reps + 1 }));
      return {
        kind: 'reps',
        text: `You hit every rep. Aim for ${repsText(sets)}, or add weight.`,
        sets,
      };
    }
    return {
      kind: 'raise',
      text: `You hit every rep at ${label(top)}. Go up to ${label(top + step)}.`,
      sets: build((i) => {
        const w = lastAt(i).weightKg;
        return {
          weightKg: w > 0 ? toKg(toDisplayWeight(w, unit) + step, unit) : 0,
          reps: goalAt(i).min,
        };
      }),
    };
  }

  const recent = sessions.slice(0, STALL_SESSIONS);
  const totals = recent.map((s) => s.sets.reduce((n, x) => n + x.reps, 0));
  const stalled =
    recent.length === STALL_SESSIONS &&
    recent.every(
      (s) =>
        s.sets.length === last.sets.length &&
        Math.abs(Math.max(...s.sets.map((x) => x.weightKg)) - topKg) < EPS,
    ) &&
    Math.max(...totals.slice(0, -1)) <= totals[totals.length - 1]!;
  if (stalled && canGoLighter) {
    return {
      kind: 'lighter',
      text: `No extra reps at ${label(top)} for ${STALL_SESSIONS} workouts. Drop to ${label(lighter)} and build back up.`,
      sets: build((i) => ({ weightKg: toKg(lighter, unit), reps: goalAt(i).max })),
    };
  }

  const sets = build((i) => ({
    weightKg: lastAt(i).weightKg,
    // A set that wasn't done last time only has to match the one before it.
    reps: Math.min(lastAt(i).reps + (i < last.sets.length ? 1 : 0), goalAt(i).max),
  }));
  const sameWeight = sets.every((s) => Math.abs(s.weightKg - topKg) < EPS);
  const where =
    topKg <= 0 ? '' : sameWeight ? `Stay at ${label(top)}. ` : 'Keep the same weights. ';
  return { kind: 'reps', text: `${where}Aim for ${repsText(sets)}.`, sets };
}
