import { useMigrations as useDrizzleMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { db } from './client';
import migrations from './migrations/migrations';

/**
 * Applies any pending Drizzle migrations on mount.
 * Returns `{ success, error }` so the root can gate rendering on a ready DB.
 */
export function useMigrations() {
  return useDrizzleMigrations(db, migrations);
}
