import type { RoutineSetTarget } from '@/db/schema';

/* ----- Per-set scheme helpers --------------------------------------------- */

/** Build one set target, defaulting the optional fields. */
export function makeSetTarget(
  reps: number,
  opts: Partial<Omit<RoutineSetTarget, 'reps'>> = {},
): RoutineSetTarget {
  return {
    reps,
    repsMax: opts.repsMax ?? null,
    weightKg: opts.weightKg ?? null,
    rpe: opts.rpe ?? null,
    isWarmup: opts.isWarmup ?? false,
  };
}

/** Default scheme for a freshly added exercise: three working sets of 10. */
export function defaultSetTargets(): RoutineSetTarget[] {
  return [makeSetTarget(10), makeSetTarget(10), makeSetTarget(10)];
}

/**
 * The per-set scheme for a routine row, falling back to the legacy flat
 * `sets`/`reps` columns when no JSON scheme is stored (older routines).
 */
export function deriveSetTargets(row: {
  setScheme?: RoutineSetTarget[] | null;
  sets: number;
  reps: number;
}): RoutineSetTarget[] {
  if (row.setScheme && row.setScheme.length > 0) return row.setScheme;
  const n = Math.max(1, row.sets);
  return Array.from({ length: n }, () => makeSetTarget(row.reps));
}

/** Representative flat values kept in sync for legacy readers / summaries. */
export function schemeSummaryCounts(targets: RoutineSetTarget[]): {
  sets: number;
  reps: number;
} {
  const working = targets.filter((s) => !s.isWarmup);
  const first = working[0] ?? targets[0];
  return { sets: working.length || targets.length, reps: first?.reps ?? 0 };
}

/** Reps label for one set: "8" or, for a range, "8–12". */
function repsLabel(s: RoutineSetTarget): string {
  return s.repsMax && s.repsMax > s.reps ? `${s.reps}–${s.repsMax}` : `${s.reps}`;
}

/**
 * Human summary of a scheme: "3 × 8–12", "5/5/5/3/1", or
 * "2 warm-up + 3 × 5". Used on the builder's exercise rows.
 */
export function summarizeScheme(targets: RoutineSetTarget[]): string {
  if (targets.length === 0) return 'No sets';
  const warm = targets.filter((s) => s.isWarmup).length;
  const work = targets.filter((s) => !s.isWarmup);
  if (work.length === 0) return `${warm} warm-up`;

  const head = work[0]!;
  const uniform = work.every(
    (s) => s.reps === head.reps && (s.repsMax ?? null) === (head.repsMax ?? null),
  );
  const core = uniform
    ? `${work.length} × ${repsLabel(head)}`
    : work.map(repsLabel).join('/');
  return warm > 0 ? `${warm} warm-up + ${core}` : core;
}

/** A group of routine exercises that share the same training day. */
export interface RoutineDayGroup<T> {
  label: string;
  exercises: T[];
}

/**
 * Groups routine exercises by their `dayLabel`, preserving first-seen day
 * order (sorted by orderIndex). Rows with no day label fall into "Day 1".
 */
export function groupRoutineDays<
  T extends { dayLabel: string | null; orderIndex: number },
>(rows: readonly T[]): RoutineDayGroup<T>[] {
  const order: string[] = [];
  const map = new Map<string, T[]>();
  const sorted = [...rows].sort((a, b) => a.orderIndex - b.orderIndex);
  for (const row of sorted) {
    const label = row.dayLabel?.trim() || 'Day 1';
    let bucket = map.get(label);
    if (!bucket) {
      bucket = [];
      map.set(label, bucket);
      order.push(label);
    }
    bucket.push(row);
  }
  return order.map((label) => ({ label, exercises: map.get(label) ?? [] }));
}
