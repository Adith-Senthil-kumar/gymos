import type { Sex } from '@/store/settingsStore';

export const STRENGTH_LEVELS = [
  'Beginner',
  'Novice',
  'Intermediate',
  'Advanced',
  'Elite',
] as const;
export type StrengthLevel = (typeof STRENGTH_LEVELS)[number];

/** Per-level colours (light grey → warm gold), index-aligned with STRENGTH_LEVELS. */
export const LEVEL_COLORS = [
  '#94A3B8',
  '#22C55E',
  '#3B82F6',
  '#A855F7',
  '#F59E0B',
] as const;

/**
 * Approximate 1RM-to-bodyweight ratios at which each level begins, by lift and
 * sex — well-known relative-strength standards (e.g. intermediate male bench ≈
 * 1.0× bodyweight). Keyed by canonical exercise name (matched against
 * exercises.name). Order: [Beginner, Novice, Intermediate, Advanced, Elite].
 */
export const STRENGTH_STANDARDS: Record<string, Record<Sex, number[]>> = {
  Squat: {
    male: [0.75, 1.25, 1.5, 2.0, 2.5],
    female: [0.5, 0.75, 1.25, 1.5, 2.0],
  },
  'Bench Press': {
    male: [0.5, 0.75, 1.0, 1.5, 2.0],
    female: [0.25, 0.5, 0.75, 1.0, 1.5],
  },
  Deadlift: {
    male: [1.0, 1.5, 2.0, 2.5, 3.0],
    female: [0.5, 1.0, 1.25, 1.75, 2.5],
  },
  'Overhead Press': {
    male: [0.35, 0.55, 0.8, 1.1, 1.4],
    female: [0.2, 0.35, 0.5, 0.75, 1.0],
  },
  'Barbell Row': {
    male: [0.5, 0.75, 1.0, 1.5, 1.75],
    female: [0.25, 0.5, 0.75, 1.0, 1.25],
  },
};

/** Thresholds for a lift/sex, or null when the lift isn't one of the big five. */
export function getStrengthStandard(name: string, sex: Sex): number[] | null {
  return STRENGTH_STANDARDS[name]?.[sex] ?? null;
}

export interface StrengthClassification {
  /** 0..4 level index, or -1 when below the beginner threshold. */
  levelIndex: number;
  /** Marker position across the 5-band bar, 0..1. */
  fraction: number;
}

/**
 * Classify a 1RM/bodyweight ratio against the thresholds. Each of the 5 levels
 * is one equal-width band on the bar; the marker interpolates within its band.
 */
export function classifyStrength(
  ratio: number,
  thresholds: number[],
): StrengthClassification {
  const n = thresholds.length; // 5
  const first = thresholds[0] ?? 0;
  if (ratio < first) return { levelIndex: -1, fraction: 0 };

  const lastGap = (thresholds[n - 1] ?? 0) - (thresholds[n - 2] ?? 0) || 1;
  for (let i = 0; i < n; i += 1) {
    const lo = thresholds[i] ?? 0;
    const hi = i < n - 1 ? (thresholds[i + 1] ?? lo) : lo + lastGap;
    if (ratio < hi || i === n - 1) {
      const within = hi > lo ? Math.min(1, Math.max(0, (ratio - lo) / (hi - lo))) : 0;
      return { levelIndex: i, fraction: Math.min(1, (i + within) / n) };
    }
  }
  return { levelIndex: n - 1, fraction: 1 };
}
