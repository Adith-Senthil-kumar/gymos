/* eslint-disable @typescript-eslint/no-var-requires */
const { readdirSync, readFileSync } = require('fs');
const { join } = require('path');
const { drizzle } = require('drizzle-orm/sqlite-proxy');
const { schema } = require('../src/db/schema');

/**
 * In-memory stand-in for the on-device database: the app's real migrations on
 * Node's built-in SQLite (Node 22.5+). Use it to mock `@/db/client`.
 */
module.exports = function createTestDb() {
  // Not `require`: Jest 29's resolver doesn't know this module.
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON;');
  const dir = join(__dirname, '../src/db/migrations');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    raw.exec(readFileSync(join(dir, file), 'utf8'));
  }
  const db = drizzle(
    async (sql, params, method) => {
      const stmt = raw.prepare(sql);
      if (method === 'run') {
        stmt.run(...params);
        return { rows: [] };
      }
      stmt.setReturnArrays(true);
      const rows = stmt.all(...params);
      return { rows: method === 'get' ? rows[0] : rows };
    },
    { schema },
  );
  // The slice of expo-sqlite's synchronous API that backups use.
  const expoDb = {
    getAllSync: (sql) => raw.prepare(sql).all(),
    runSync: (sql, params = []) => raw.prepare(sql).run(...params),
    withTransactionSync: (task) => {
      raw.exec('BEGIN');
      try {
        task();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return { db, expoDb };
};
