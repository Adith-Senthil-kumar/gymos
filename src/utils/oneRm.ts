/**
 * Estimated 1-rep max using the Epley formula: weight × (1 + reps / 30).
 * A single rep returns the weight itself; non-positive inputs return 0.
 */
export function estimate1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return weightKg * (1 + reps / 30);
}

/** Rounded estimated 1RM for display. */
export function estimate1RMRounded(weightKg: number, reps: number): number {
  return Math.round(estimate1RM(weightKg, reps) * 10) / 10;
}
