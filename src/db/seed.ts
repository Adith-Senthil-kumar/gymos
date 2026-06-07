import AsyncStorage from '@react-native-async-storage/async-storage';
import { eq } from 'drizzle-orm';
import { EXERCISE_SEED } from '@/constants/exerciseSeed';
import { ROUTINE_SEED } from '@/constants/routineSeed';
import { db } from './client';
import { exercises, routineExercises, routines } from './schema';

const SEED_FLAG = 'seeded';
/** Bump this when the starter routines change to re-seed them once on launch. */
const STARTER_ROUTINES_FLAG = 'starter_routines_version';
const STARTER_ROUTINES_VERSION = 'v2-multiday';

const STARTER_NAMES = ROUTINE_SEED.map((r) => r.name);

/** Inserts the starter routines (with their per-day exercises). */
async function insertStarterRoutines(setFirstActive: boolean): Promise<void> {
  const all = await db
    .select({ id: exercises.id, name: exercises.name })
    .from(exercises);
  const idByName = new Map(all.map((e) => [e.name, e.id]));

  for (let i = 0; i < ROUTINE_SEED.length; i += 1) {
    const template = ROUTINE_SEED[i];
    const [created] = await db
      .insert(routines)
      .values({
        name: template.name,
        description: template.description,
        daysPerWeek: template.daysPerWeek,
        isActive: setFirstActive && i === 0,
      })
      .returning({ id: routines.id });

    if (!created) continue;

    const rows = template.exercises
      .map((ex, idx) => {
        const exerciseId = idByName.get(ex.exercise);
        if (exerciseId === undefined) return null;
        return {
          routineId: created.id,
          exerciseId,
          sets: ex.sets,
          reps: ex.reps,
          restSeconds: ex.restSeconds,
          orderIndex: idx,
          dayLabel: ex.dayLabel ?? null,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    if (rows.length > 0) {
      await db.insert(routineExercises).values(rows);
    }
  }
}

/**
 * One-time refresh of the starter routines to the multi-day versions. Only the
 * routines that still carry an original starter name are replaced — anything the
 * user created or renamed is left untouched. The new starters are only made
 * active if the user has no other active routine (so a custom pick is kept).
 * Deletes cascade to routine_exercises and null workout_sessions.routineId.
 */
async function reseedStarterRoutines(): Promise<void> {
  const existing = await db
    .select({ id: routines.id, name: routines.name, isActive: routines.isActive })
    .from(routines);

  const otherActiveExists = existing.some(
    (r) => r.isActive && !STARTER_NAMES.includes(r.name),
  );

  for (const r of existing) {
    if (STARTER_NAMES.includes(r.name)) {
      await db.delete(routines).where(eq(routines.id, r.id));
    }
  }

  await insertStarterRoutines(!otherActiveExists);
}

/**
 * Populates the exercise library and starter routines. Idempotent: guarded by
 * row-count checks and AsyncStorage flags, so it is safe to call every startup.
 */
export async function seedDatabase(): Promise<void> {
  // 1. Ensure the exercise library exists (guarded by row count).
  const existingExercise = await db
    .select({ id: exercises.id })
    .from(exercises)
    .limit(1);
  if (existingExercise.length === 0) {
    await db
      .insert(exercises)
      .values(EXERCISE_SEED.map((e) => ({ ...e, isCustom: false })));
  }

  const alreadySeeded = await AsyncStorage.getItem(SEED_FLAG);

  if (alreadySeeded !== 'true') {
    // 2a. Fresh install — seed starter routines if the user has none yet.
    const existingRoutine = await db
      .select({ id: routines.id })
      .from(routines)
      .limit(1);
    if (existingRoutine.length === 0) {
      await insertStarterRoutines(true);
    }
    await AsyncStorage.setItem(SEED_FLAG, 'true');
    await AsyncStorage.setItem(STARTER_ROUTINES_FLAG, STARTER_ROUTINES_VERSION);
    return;
  }

  // 2b. Existing install — one-time upgrade of starter routines to multi-day.
  const starterVersion = await AsyncStorage.getItem(STARTER_ROUTINES_FLAG);
  if (starterVersion !== STARTER_ROUTINES_VERSION) {
    await reseedStarterRoutines();
    await AsyncStorage.setItem(STARTER_ROUTINES_FLAG, STARTER_ROUTINES_VERSION);
    // eslint-disable-next-line no-console
    console.log('[GymOS] Starter routines upgraded to multi-day.');
  }
}
