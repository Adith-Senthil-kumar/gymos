import { and, asc, eq, like, type SQL } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  exercises,
  type Equipment,
  type Exercise,
  type MuscleGroup,
  type NewExercise,
} from '@/db/schema';

export async function getAllExercises(): Promise<Exercise[]> {
  return db.select().from(exercises).orderBy(asc(exercises.name));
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
  const conditions: SQL[] = [];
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
    .where(conditions.length ? and(...conditions) : undefined)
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

export async function getExerciseCount(): Promise<number> {
  const rows = await db.select({ id: exercises.id }).from(exercises);
  return rows.length;
}
