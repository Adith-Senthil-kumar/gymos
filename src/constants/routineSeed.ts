export interface SeedRoutineExercise {
  /** Must match a `name` in EXERCISE_SEED. */
  exercise: string;
  sets: number;
  reps: number;
  restSeconds: number;
  /** Training day this exercise belongs to. Omit for single-day routines. */
  dayLabel?: string;
}

export interface SeedRoutine {
  name: string;
  description: string;
  daysPerWeek: number;
  exercises: SeedRoutineExercise[];
}

/**
 * Starter routines seeded on first launch. Split programs ship as true
 * multi-day templates (each `dayLabel` becomes its own day in the builder /
 * day picker); single-day programs omit `dayLabel`.
 */
export const ROUTINE_SEED: SeedRoutine[] = [
  {
    name: 'Push Pull Legs (6-day)',
    description: 'Classic 3-way split run twice a week — Push, Pull and Legs.',
    daysPerWeek: 6,
    exercises: [
      // Push
      { exercise: 'Bench Press', sets: 4, reps: 8, restSeconds: 150, dayLabel: 'Push' },
      { exercise: 'Overhead Press', sets: 3, reps: 8, restSeconds: 120, dayLabel: 'Push' },
      { exercise: 'Incline DB Press', sets: 3, reps: 10, restSeconds: 90, dayLabel: 'Push' },
      { exercise: 'Cable Fly', sets: 3, reps: 12, restSeconds: 60, dayLabel: 'Push' },
      { exercise: 'DB Lateral Raise', sets: 3, reps: 15, restSeconds: 60, dayLabel: 'Push' },
      { exercise: 'Tricep Pushdown', sets: 3, reps: 12, restSeconds: 60, dayLabel: 'Push' },
      // Pull
      { exercise: 'Deadlift', sets: 3, reps: 5, restSeconds: 180, dayLabel: 'Pull' },
      { exercise: 'Pull-up', sets: 3, reps: 8, restSeconds: 120, dayLabel: 'Pull' },
      { exercise: 'Barbell Row', sets: 3, reps: 10, restSeconds: 90, dayLabel: 'Pull' },
      { exercise: 'Lat Pulldown', sets: 3, reps: 12, restSeconds: 90, dayLabel: 'Pull' },
      { exercise: 'Face Pull', sets: 3, reps: 15, restSeconds: 60, dayLabel: 'Pull' },
      { exercise: 'Barbell Curl', sets: 3, reps: 12, restSeconds: 60, dayLabel: 'Pull' },
      // Legs
      { exercise: 'Back Squat', sets: 4, reps: 6, restSeconds: 180, dayLabel: 'Legs' },
      { exercise: 'Romanian Deadlift', sets: 3, reps: 10, restSeconds: 120, dayLabel: 'Legs' },
      { exercise: 'Leg Press', sets: 3, reps: 12, restSeconds: 90, dayLabel: 'Legs' },
      { exercise: 'Leg Curl', sets: 3, reps: 12, restSeconds: 60, dayLabel: 'Legs' },
      { exercise: 'Calf Raise', sets: 4, reps: 15, restSeconds: 60, dayLabel: 'Legs' },
      { exercise: 'Plank', sets: 3, reps: 1, restSeconds: 60, dayLabel: 'Legs' },
    ],
  },
  {
    name: 'Upper Lower (4-day)',
    description: 'Four sessions a week alternating upper- and lower-body days.',
    daysPerWeek: 4,
    exercises: [
      // Upper
      { exercise: 'Bench Press', sets: 4, reps: 6, restSeconds: 150, dayLabel: 'Upper' },
      { exercise: 'Barbell Row', sets: 4, reps: 8, restSeconds: 120, dayLabel: 'Upper' },
      { exercise: 'Overhead Press', sets: 3, reps: 10, restSeconds: 90, dayLabel: 'Upper' },
      { exercise: 'Lat Pulldown', sets: 3, reps: 12, restSeconds: 90, dayLabel: 'Upper' },
      { exercise: 'DB Curl', sets: 3, reps: 12, restSeconds: 60, dayLabel: 'Upper' },
      { exercise: 'Tricep Pushdown', sets: 3, reps: 12, restSeconds: 60, dayLabel: 'Upper' },
      // Lower
      { exercise: 'Back Squat', sets: 4, reps: 6, restSeconds: 180, dayLabel: 'Lower' },
      { exercise: 'Romanian Deadlift', sets: 3, reps: 8, restSeconds: 120, dayLabel: 'Lower' },
      { exercise: 'Leg Press', sets: 3, reps: 12, restSeconds: 90, dayLabel: 'Lower' },
      { exercise: 'Leg Curl', sets: 3, reps: 12, restSeconds: 60, dayLabel: 'Lower' },
      { exercise: 'Calf Raise', sets: 4, reps: 15, restSeconds: 60, dayLabel: 'Lower' },
      { exercise: 'Hanging Knee Raise', sets: 3, reps: 12, restSeconds: 60, dayLabel: 'Lower' },
    ],
  },
  {
    name: 'Full Body (3-day)',
    description: 'One balanced full-body session repeated three times per week.',
    daysPerWeek: 3,
    exercises: [
      { exercise: 'Back Squat', sets: 3, reps: 8, restSeconds: 150 },
      { exercise: 'Bench Press', sets: 3, reps: 8, restSeconds: 120 },
      { exercise: 'Barbell Row', sets: 3, reps: 8, restSeconds: 120 },
      { exercise: 'Overhead Press', sets: 3, reps: 10, restSeconds: 90 },
      { exercise: 'Romanian Deadlift', sets: 3, reps: 10, restSeconds: 120 },
      { exercise: 'Plank', sets: 3, reps: 1, restSeconds: 60 },
    ],
  },
];
