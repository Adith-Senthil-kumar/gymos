import type { WeightUnit } from '@/store/settingsStore';

export type BarType = 'standard' | 'ez';

interface BarSpec {
  label: string;
  kg: number;
  lb: number;
}

/** Bar weights per type, in each unit. */
export const BARS: Record<BarType, BarSpec> = {
  standard: { label: 'Standard', kg: 20, lb: 45 },
  ez: { label: 'EZ Bar', kg: 10, lb: 25 },
};

const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25];
const PLATES_LB = [45, 35, 25, 10, 5, 2.5];

// Plate-face colours (physical plate convention), keyed by denomination.
const PLATE_COLORS_KG: Record<number, string> = {
  25: '#DC2626',
  20: '#2563EB',
  15: '#CA8A04',
  10: '#16A34A',
  5: '#64748B',
  2.5: '#0EA5E9',
  1.25: '#A855F7',
};
const PLATE_COLORS_LB: Record<number, string> = {
  45: '#2563EB',
  35: '#CA8A04',
  25: '#16A34A',
  10: '#64748B',
  5: '#DC2626',
  2.5: '#A855F7',
};

/** Bar weight for the given type in the user's unit. */
export function barWeight(bar: BarType, unit: WeightUnit): number {
  return unit === 'lbs' ? BARS[bar].lb : BARS[bar].kg;
}

/** Available plate denominations for the unit, heaviest first. */
export function platesForUnit(unit: WeightUnit): number[] {
  return unit === 'lbs' ? PLATES_LB : PLATES_KG;
}

/** Colour for a plate badge of the given value in the given unit. */
export function plateColor(value: number, unit: WeightUnit): string {
  const map = unit === 'lbs' ? PLATE_COLORS_LB : PLATE_COLORS_KG;
  return map[value] ?? '#64748B';
}

export interface PlateLoad {
  /** Plates to load on EACH side, heaviest first. */
  perSide: number[];
  /** Weight per side (display unit). */
  perSideWeight: number;
  /** Remainder per side that can't be made from available plates (0 if exact). */
  leftover: number;
}

/**
 * Greedy (heaviest-first) per-side plate breakdown for a target total weight,
 * expressed in the user's display unit. Returns `null` when the weight is below
 * the bar (nothing to load). Rounds to 2dp first to absorb kg↔lb float drift.
 */
export function computePlateLoad(
  totalWeight: number,
  bar: BarType,
  unit: WeightUnit,
): PlateLoad | null {
  const bw = barWeight(bar, unit);
  const total = Math.round(totalWeight * 100) / 100;
  if (total < bw) return null;

  const perSideWeight = (total - bw) / 2;
  const plates = platesForUnit(unit);
  const perSide: number[] = [];
  let remaining = perSideWeight;
  const EPS = 0.02;
  for (const plate of plates) {
    while (remaining >= plate - EPS) {
      perSide.push(plate);
      remaining -= plate;
    }
  }
  return {
    perSide,
    perSideWeight,
    leftover: remaining > EPS ? Math.round(remaining * 100) / 100 : 0,
  };
}
