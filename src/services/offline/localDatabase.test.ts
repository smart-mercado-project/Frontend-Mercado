import {
  clearLocalData,
  countPendingOperations,
  migrateLocalDatabase,
} from '@/services/offline/localDatabase';
import { createLocalSnapshots } from '@/services/offline/localSnapshots';
import { createSqliteOutboxStore } from '@/services/offline/sqliteOutboxStore';
import { createNodeSqliteDatabase } from '@/services/offline/testing/nodeSqliteDatabase';
import type { OutboxOperation } from '@/services/offline/outboxTypes';

function operation(opId: string): OutboxOperation {
  return {
    opId,
    type: 'ADD_ITEM',
    payload: { name: 'Arroz' },
    state: 'PENDING',
    attempts: 0,
    createdAt: 1,
  };
}

async function setup() {
  const db = createNodeSqliteDatabase();

  await migrateLocalDatabase(db);

  return db;
}

async function tableNames(db: Awaited<ReturnType<typeof setup>>) {
  const rows = await db.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    [],
  );

  return rows.map(({ name }) => name);
}

async function userVersion(db: Awaited<ReturnType<typeof setup>>) {
  const row = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version',
    [],
  );

  return row?.user_version;
}

describe('migrateLocalDatabase', () => {
  it('creates the outbox and snapshots tables at version 1', async () => {
    const db = await setup();

    expect(await tableNames(db)).toEqual(['outbox', 'snapshots']);
    expect(await userVersion(db)).toBe(1);
  });

  it('is a no-op when run again', async () => {
    const db = await setup();

    await createSqliteOutboxStore(db).add(operation('op-1'));
    await migrateLocalDatabase(db);

    expect(await userVersion(db)).toBe(1);
    expect(await tableNames(db)).toEqual(['outbox', 'snapshots']);
    expect(await countPendingOperations(db)).toBe(1);
  });
});

describe('clearLocalData under concurrency', () => {
  // Signing out from the button while a 401 also signs out runs two clears
  // at once. Nothing of the previous shopper may survive either way.
  it('leaves nothing behind when two clears overlap', async () => {
    const db = await setup();

    await createSqliteOutboxStore(db).add(operation('op-1'));
    await createLocalSnapshots(db).save('itemHistory', []);

    const results = await Promise.allSettled([
      clearLocalData(db),
      clearLocalData(db),
    ]);

    expect(results.map(({ status }) => status)).toEqual([
      'fulfilled',
      'fulfilled',
    ]);
    expect(await countPendingOperations(db)).toBe(0);
    expect(await db.getAllAsync('SELECT * FROM snapshots', [])).toEqual([]);
  });

  it('does not undo an outbox write that lands while it runs', async () => {
    const db = await setup();
    const store = createSqliteOutboxStore(db);

    await store.add(operation('op-1'));
    await store.add(operation('op-2'));

    await Promise.all([clearLocalData(db), store.remove('op-1')]);

    expect(await countPendingOperations(db)).toBe(0);
  });
});

describe('transactions', () => {
  it('leave nothing written when the task throws', async () => {
    const db = await setup();

    await expect(
      db.withTransactionAsync(async () => {
        await db.runAsync(
          'INSERT INTO snapshots (key, value, saved_at) VALUES (?, ?, ?)',
          ['itemHistory', '[]', 1],
        );
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');

    expect(await db.getAllAsync('SELECT * FROM snapshots', [])).toEqual([]);
  });
});

describe('countPendingOperations', () => {
  it('counts operations in any state', async () => {
    const db = await setup();
    const store = createSqliteOutboxStore(db);

    expect(await countPendingOperations(db)).toBe(0);

    await store.add(operation('op-1'));
    await store.add({ ...operation('op-2'), state: 'NOT_SYNCED' });

    expect(await countPendingOperations(db)).toBe(2);
  });
});

describe('clearLocalData', () => {
  it('empties the outbox and the snapshots', async () => {
    const db = await setup();
    const store = createSqliteOutboxStore(db);
    const snapshots = createLocalSnapshots(db);

    await store.add(operation('op-1'));
    await snapshots.save('activeSession', null);
    await snapshots.save('itemHistory', []);

    await clearLocalData(db);

    expect(await store.list()).toEqual([]);
    expect(await snapshots.read('activeSession')).toBeUndefined();
    expect(await snapshots.read('itemHistory')).toBeUndefined();
    expect(await countPendingOperations(db)).toBe(0);
  });

  it('keeps the schema, so the stores work afterwards', async () => {
    const db = await setup();
    const store = createSqliteOutboxStore(db);

    await clearLocalData(db);
    await store.add(operation('op-1'));

    expect(await store.list()).toHaveLength(1);
  });
});
