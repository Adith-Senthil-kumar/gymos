import type { ActivityLevel, Sex } from '@/store/settingsStore';

/** Activity multipliers applied to BMR for TDEE. */
export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sedentary',
  light: 'Lightly Active',
  moderate: 'Moderately Active',
  active: 'Very Active',
  very_active: 'Athlete',
};

/** Mifflin-St Jeor basal metabolic rate (kcal/day). */
export function mifflinBMR(input: {
  sex: Sex;
  weightKg: number;
  heightCm: number;
  age: number;
}): number {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age;
  return input.sex === 'male' ? base + 5 : base - 161;
}

export function computeTDEE(input: {
  sex: Sex;
  weightKg: number;
  heightCm: number;
  age: number;
  activity: ActivityLevel;
}): number {
  return Math.round(mifflinBMR(input) * ACTIVITY_MULTIPLIERS[input.activity]);
}

export interface MacroGrams {
  protein: number;
  carbs: number;
  fat: number;
}

/** Gram targets from a calorie goal and macro percentages (4/4/9 kcal/g). */
export function macroGramsFromCalories(
  calories: number,
  proteinPct: number,
  carbsPct: number,
  fatPct: number,
): MacroGrams {
  return {
    protein: Math.round((calories * proteinPct) / 100 / 4),
    carbs: Math.round((calories * carbsPct) / 100 / 4),
    fat: Math.round((calories * fatPct) / 100 / 9),
  };
}

/** Default protein target per kg of bodyweight (moderate, lifter-appropriate). */
export const PROTEIN_G_PER_KG = 1.8;

/**
 * Macro gram targets. When bodyweight is known, protein is set from bodyweight
 * (≈1.8 g/kg) — far more sensible than a flat % of a high calorie goal — and
 * the remaining calories are split between carbs/fat by their ratio. Falls back
 * to the pure percentage split when bodyweight is unknown.
 */
export function computeMacroGoals(opts: {
  calorieGoal: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
  bodyWeightKg?: number | null;
}): MacroGrams {
  const { calorieGoal, proteinPct, carbsPct, fatPct, bodyWeightKg } = opts;
  if (bodyWeightKg && bodyWeightKg > 0) {
    const protein = Math.round(PROTEIN_G_PER_KG * bodyWeightKg);
    const remaining = Math.max(0, calorieGoal - protein * 4);
    const den = carbsPct + fatPct || 1;
    const carbs = Math.round((remaining * (carbsPct / den)) / 4);
    const fat = Math.round((remaining * (fatPct / den)) / 9);
    return { protein, carbs, fat };
  }
  return macroGramsFromCalories(calorieGoal, proteinPct, carbsPct, fatPct);
}

/** Calorie ring color: green under goal, amber within 100, red over. */
export function calorieStatusColor(consumed: number, goal: number): string {
  if (consumed > goal) return '#EF4444';
  if (consumed >= goal - 100) return '#F59E0B';
  return '#22C55E';
}

export const MACRO_COLORS = {
  protein: '#3B82F6',
  carbs: '#F59E0B',
  fat: '#FB7185',
} as const;

/** Calorie ring gradient: green under goal, amber within 100, red over. */
export function calorieStatusGradient(
  consumed: number,
  goal: number,
): readonly [string, string] {
  if (consumed > goal) return ['#F87171', '#EF4444'];
  if (consumed >= goal - 100) return ['#FBBF24', '#F59E0B'];
  return ['#34D399', '#22C55E'];
}
