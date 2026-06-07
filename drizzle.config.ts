import type { Config } from 'drizzle-kit';

/**
 * Drizzle Kit config for the Expo SQLite (offline) driver.
 * Run `npm run db:generate` to produce SQL migrations in src/db/migrations.
 */
export default {
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
  dialect: 'sqlite',
  driver: 'expo',
} satisfies Config;
