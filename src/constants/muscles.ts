import type { Equipment, MuscleGroup } from '@/db/schema';
import type { IconName } from '@/types/icons';

export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  legs: 'Legs',
  core: 'Core',
  cardio: 'Cardio',
};

/** Distinct accent color per muscle group (used in badges + muscle map). */
export const MUSCLE_COLORS: Record<MuscleGroup, string> = {
  chest: '#EF4444',
  back: '#3B82F6',
  shoulders: '#F59E0B',
  biceps: '#8B5CF6',
  triceps: '#EC4899',
  legs: '#22C55E',
  core: '#06B6D4',
  cardio: '#F97316',
};

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  cable: 'Cable',
  machine: 'Machine',
  bodyweight: 'Bodyweight',
  other: 'Other',
};

export const EQUIPMENT_ICONS: Record<Equipment, IconName> = {
  barbell: 'weight',
  dumbbell: 'dumbbell',
  cable: 'cable-data',
  machine: 'cog-outline',
  bodyweight: 'human-handsup',
  other: 'help-circle-outline',
};

/** A distinct glyph per muscle group for chips/menus. */
export const MUSCLE_ICONS: Record<MuscleGroup, IconName> = {
  chest: 'weight-lifter',
  back: 'human-handsup',
  shoulders: 'human-male',
  biceps: 'arm-flex',
  triceps: 'arm-flex-outline',
  legs: 'run',
  core: 'yoga',
  cardio: 'heart-pulse',
};

/** Color coding for exercise type (compound / isolation / cardio). */
export const CATEGORY_COLORS: Record<string, string> = {
  compound: '#6C63FF',
  isolation: '#06B6D4',
  cardio: '#F97316',
};

/** Heat ramp for muscle training volume, low → high (used by the muscle map). */
export const MUSCLE_HEAT = ['#4ADE80', '#FACC15', '#FB923C', '#EF4444'] as const;

/** Heat color for a weekly set count; returns `zero` when untrained. */
export function muscleHeatColor(sets: number, zero: string): string {
  if (sets >= 20) return MUSCLE_HEAT[3];
  if (sets >= 13) return MUSCLE_HEAT[2];
  if (sets >= 7) return MUSCLE_HEAT[1];
  if (sets >= 1) return MUSCLE_HEAT[0];
  return zero;
}

/** 8-digit hex helper: a color at the given 0-255 alpha. */
export function withAlpha(hexColor: string, alphaHex: string): string {
  return `${hexColor}${alphaHex}`;
}
