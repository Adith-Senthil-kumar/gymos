/**
 * Database entry point: the SQLite connection is opened in `client.ts`
 * (imported here), migrations run via `useMigrations`, and first-launch seeding
 * via `seedDatabase`. All query helpers are re-exported for `@/db` imports.
 */
export { db, expoDb, DB_NAME, type Database } from './client';
export { schema } from './schema';
export { useMigrations } from './migrate';
export { purgeSoftDeleted } from './maintenance';
export { seedDatabase } from './seed';
export * from './queries';
