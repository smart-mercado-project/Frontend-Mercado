import { DatabaseSync } from 'node:sqlite';

import type { SqlDatabase, SqlValue } from '@/services/offline/localStoreTypes';

/** Lets other queued work run first, as the hop to the native thread does. */
const nativeHop = () => new Promise<void>((done) => setImmediate(done));

/**
 * Runs the real SQL on Node's built-in SQLite, behind the same methods
 * expo-sqlite's database has, so tests exercise the queries and not a mock.
 * Each call yields before it runs, and `withTransactionAsync` is a copy of
 * expo-sqlite 58's (`build/SQLiteDatabase.js`), so interleavings the device
 * allows happen here too instead of passing by luck. `path` defaults to an
 * in-memory database; pass a file to reopen the same data.
 */
export function createNodeSqliteDatabase(path = ':memory:'): SqlDatabase & {
  close(): void;
} {
  const db = new DatabaseSync(path);

  const database: SqlDatabase & { close(): void } = {
    async execAsync(source) {
      await nativeHop();
      db.exec(source);
    },

    async runAsync(source, params: SqlValue[]) {
      await nativeHop();

      return db.prepare(source).run(...params);
    },

    async getAllAsync<T>(source: string, params: SqlValue[]) {
      await nativeHop();

      return db.prepare(source).all(...params) as T[];
    },

    async getFirstAsync<T>(source: string, params: SqlValue[]) {
      await nativeHop();

      return (db.prepare(source).get(...params) as T | undefined) ?? null;
    },

    async withTransactionAsync(task) {
      try {
        await database.execAsync('BEGIN');
        await task();
        await database.execAsync('COMMIT');
      } catch (error) {
        try {
          await database.execAsync('ROLLBACK');
        } catch {
          // As expo-sqlite: keep the original error.
        }
        throw error;
      }
    },

    close() {
      db.close();
    },
  };

  return database;
}
