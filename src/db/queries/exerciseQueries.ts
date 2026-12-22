import { and, asc, eq, inArray, isNull, like, type SQL } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  exercises,
  routineExercises,
  type Equipment,
  type Exercise,
  type MuscleGroup,
  type NewExercise,
} from '@/db/schema';

export async function getAllExercises(): Promise<Exercise[]> {
  return db
    .select()
    .from(exercises)
    .where(isNull(exercises.archivedAt))
    .orderBy(asc(exercises.name));
}

export async function getExerciseById(
  id: number,
): Promise<Exercise | undefined> {
  const [row] = await db
    .select()
    .from(exercises)
    .where(eq(exercises.id, id))
    .limit(1);
  return row;
}

export interface ExerciseFilter {
  search?: string;
  muscleGroup?: MuscleGroup;
  equipment?: Equipment;
}

export async function getExercises(
  filter: ExerciseFilter = {},
): Promise<Exercise[]> {
  const conditions: SQL[] = [isNull(exercises.archivedAt)];
  if (filter.search) {
    conditions.push(like(exercises.name, `%${filter.search}%`));
  }
  if (filter.muscleGroup) {
    conditions.push(eq(exercises.muscleGroup, filter.muscleGroup));
  }
  if (filter.equipment) {
    conditions.push(eq(exercises.equipment, filter.equipment));
  }
  return db
    .select()
    .from(exercises)
    .where(and(...conditions))
    .orderBy(asc(exercises.name));
}

export async function createCustomExercise(
  input: Omit<NewExercise, 'id' | 'createdAt' | 'isCustom'>,
): Promise<Exercise> {
  const [row] = await db
    .insert(exercises)
    .values({ ...input, isCustom: true })
    .returning();
  if (!row) throw new Error('Failed to create exercise');
  return row;
}

export async function updateCustomExercise(
  id: number,
  patch: Partial<Omit<NewExercise, 'id' | 'createdAt' | 'isCustom'>>,
): Promise<void> {
  await db
    .update(exercises)
    .set(patch)
    .where(and(eq(exercises.id, id), eq(exercises.isCustom, true)));
}

/**
 * Take a custom exercise out of the library and every routine. The row stays,
 * archived, because deleting it would cascade to the sets logged with it.
 */
export async function archiveCustomExercise(id: number): Promise<void> {
  await db
    .update(exercises)
    .set({ archivedAt: new Date() })
    .where(and(eq(exercises.id, id), eq(exercises.isCustom, true)));
  const removed = await db
    .delete(routineExercises)
    .where(eq(routineExercises.exerciseId, id))
    .returning({ groupId: routineExercises.groupId });
  const groupIds = removed.flatMap((r) => (r.groupId ? [r.groupId] : []));
  if (groupIds.length === 0) return;
  // A superset needs two exercises; whoever is left alone becomes standalone.
  const left = await db
    .select({ id: routineExercises.id, groupId: routineExercises.groupId })
    .from(routineExercises)
    .where(inArray(routineExercises.groupId, groupIds));
  const alone = left.filter(
    (r) => left.filter((o) => o.groupId === r.groupId).length === 1,
  );
  if (alone.length === 0) return;
  await db
    .update(routineExercises)
    .set({ groupId: null, groupOrder: null, intraGroupRestSeconds: null })
    .where(
      inArray(
        routineExercises.id,
        alone.map((r) => r.id),
      ),
    );
}

export async function getExerciseCount(): Promise<number> {
  const rows = await db.select({ id: exercises.id }).from(exercises);
  return rows.length;
}

export interface SubstituteOption {
  id: number;
  name: string;
  muscleGroup: MuscleGroup;
  equipment: Equipment;
  /**
   * 'pattern' = same equipment (similar movement pattern);
   * 'angle' = same muscle worked a different way.
   */
  reason: 'pattern' | 'angle';
}

/**
 * Up to `limit` alternatives for an exercise: same primary muscle group, with
 * matching-equipment options first (similar movement pattern), then other
 * equipment (same muscle, different angle). Excludes the exercise itself.
 */
export async function getSubstituteExercises(
  exerciseId: number,
  limit = 5,
): Promise<SubstituteOption[]> {
  const current = await getExerciseById(exerciseId);
  if (!current) return [];
  const sameMuscle = await db
    .select({
      id: exercises.id,
      name: exercises.name,
      muscleGroup: exercises.muscleGroup,
      equipment: exercises.equipment,
    })
    .from(exercises)
    .where(
      and(
        eq(exercises.muscleGroup, current.muscleGroup),
        isNull(exercises.archivedAt),
      ),
    )
    .orderBy(asc(exercises.name));
  const others = sameMuscle.filter((c) => c.id !== exerciseId);
  const sameEquip = others.filter((c) => c.equipment === current.equipment);
  const diffEquip = others.filter((c) => c.equipment !== current.equipment);
  return [...sameEquip, ...diffEquip].slice(0, limit).map((c) => ({
    id: c.id,
    name: c.name,
    muscleGroup: c.muscleGroup,
    equipment: c.equipment,
    reason: c.equipment === current.equipment ? 'pattern' : 'angle',
  }));
}
