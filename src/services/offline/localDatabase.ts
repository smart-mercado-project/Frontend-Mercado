import { openDatabaseAsync } from 'expo-sqlite';

import type { SqlDatabase } from '@/services/offline/localStoreTypes';

export const LOCAL_DATABASE_NAME = 'mercado-local.db';

// Each step upgrades from the version before it, so `user_version` is the
// number of steps already applied. Never edit a shipped step: add a new one.
const MIGRATIONS: string[] = [
  `CREATE TABLE outbox (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    op_id TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL,
    payload TEXT NOT NULL,
    state TEXT NOT NULL,
    attempts INTEGER NOT NULL,
    last_error TEXT,
    created_at INTEGER NOT NULL,
    next_attempt_at INTEGER
  );
  CREATE TABLE snapshots (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    saved_at INTEGER NOT NULL
  );`,
];

/**
 * Brings the database up to the latest schema. Running it again is a no-op.
 * The version bump shares the transaction with its step, so a step that fails
 * leaves the database at the version it started from.
 */
export async function migrateLocalDatabase(db: SqlDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version',
    [],
  );
  const current = row?.user_version ?? 0;

  for (let version = current; version < MIGRATIONS.length; version += 1) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}

let opening: Promise<SqlDatabase> | undefined;

/** Opens and migrates the app's database once; concurrent callers share it. */
export function openLocalDatabase(): Promise<SqlDatabase> {
  if (!opening) {
    opening = (async () => {
      const db = await openDatabaseAsync(LOCAL_DATABASE_NAME);

      await migrateLocalDatabase(db);

      return db;
    })();
    // A failed open is retried by the next caller instead of replayed forever.
    opening.catch(() => {
      opening = undefined;
    });
  }

  return opening;
}

/**
 * Wipes everything stored on the device for the signed-in shopper.
 *
 * Not a `withTransactionAsync`: expo-sqlite's is not exclusive, and when its
 * BEGIN fails because another one is open (two sign-outs at once) its ROLLBACK
 * undoes that other transaction, leaving the previous shopper's queue behind
 * and undoing outbox writes that landed inside it. One native call runs both
 * deletes back to back, the queue first because a surviving change is what
 * would be sent under the next sign-in, and each delete is safe to repeat.
 * The caller still stops the outbox before calling this, or an enqueue that
 * arrives afterwards survives it.
 */
export async function clearLocalData(db: SqlDatabase): Promise<void> {
  await db.execAsync('DELETE FROM outbox; DELETE FROM snapshots;');
}

/** Operations still held in the outbox, whatever their state. */
export async function countPendingOperations(db: SqlDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ total: number }>(
    'SELECT COUNT(*) AS total FROM outbox',
    [],
  );

  return row?.total ?? 0;
}
