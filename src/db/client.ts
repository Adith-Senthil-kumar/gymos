import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';
import { schema } from './schema';

export const DB_NAME = 'gymos.db';

/**
 * Single shared SQLite connection (offline, on-device). `enableChangeListener`
 * powers Drizzle's `useLiveQuery` reactive hook used across the screens.
 */
export const expoDb = openDatabaseSync(DB_NAME, { enableChangeListener: true });

// SQLite disables foreign-key enforcement by default; enable it so cascade /
// set-null deletes behave as declared in the schema.
expoDb.execSync('PRAGMA foreign_keys = ON;');

export const db = drizzle(expoDb, { schema });

export type Database = typeof db;
