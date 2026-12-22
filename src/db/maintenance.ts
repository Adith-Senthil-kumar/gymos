import { isNotNull } from 'drizzle-orm';
import { db } from './client';
import { mealEntries, waterEntries, workoutSets } from './schema';

/**
 * Hard-deletes rows left soft-deleted because the app was closed during an undo
 * window. Run once at launch, before any screen can start a new undo.
 */
export async function purgeSoftDeleted(): Promise<void> {
  await db.delete(workoutSets).where(isNotNull(workoutSets.deletedAt));
  await db.delete(mealEntries).where(isNotNull(mealEntries.deletedAt));
  await db.delete(waterEntries).where(isNotNull(waterEntries.deletedAt));
}
