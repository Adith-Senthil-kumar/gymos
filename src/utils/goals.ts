import type { Goal } from '@/db/schema';
import type { WeightUnit } from '@/store/settingsStore';
import { toDisplayWeight } from './format';

/**
 * Progress 0–1 from the starting value towards the target, in either direction
 * (losing weight counts down). Without a start value: "reach at least" goals use
 * current/target, and a value still above the target counts as no progress when
 * the goal is one people usually bring down (weight, body fat).
 */
export function goalProgress(
  goal: Pick<Goal, 'type' | 'targetValue' | 'currentValue' | 'startValue'>,
): number {
  const { type, targetValue: target, currentValue: current, startValue: start } =
    goal;
  // No reading yet: 0 is a placeholder, not a body weight.
  const measured = type === 'weight' || type === 'body_fat';
  if (measured && current <= 0) return 0;
  if (start != null && (!measured || start > 0)) {
    if (start === target) return current === target ? 1 : 0;
    return clamp01((current - start) / (target - start));
  }
  if (measured && current > target) return 0;
  return target > 0 ? clamp01(current / target) : 0;
}

/** Latest logged value for a goal that body measurements can fill in. */
export function measuredGoalValue(
  goal: Pick<Goal, 'type' | 'unit'>,
  stats: { weightKg: number | null; bodyFatPct: number | null },
): number | null {
  if (goal.type === 'weight' && stats.weightKg != null) {
    // Each goal keeps the unit it was created in.
    const unit: WeightUnit = goal.unit === 'lbs' ? 'lbs' : 'kg';
    return Math.round(toDisplayWeight(stats.weightKg, unit) * 10) / 10;
  }
  if (goal.type === 'body_fat') return stats.bodyFatPct;
  return null;
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}
