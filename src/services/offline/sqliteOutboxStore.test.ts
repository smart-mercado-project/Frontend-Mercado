import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { AxiosError, AxiosHeaders } from 'axios';

import { migrateLocalDatabase } from '@/services/offline/localDatabase';
import { createOutbox } from '@/services/offline/outbox';
import type { OutboxOperation } from '@/services/offline/outboxTypes';
import {
  UNREADABLE_PAYLOAD_ERROR,
  createSqliteOutboxStore,
} from '@/services/offline/sqliteOutboxStore';
import { createNodeSqliteDatabase } from '@/services/offline/testing/nodeSqliteDatabase';

function operation(
  opId: string,
  overrides: Partial<OutboxOperation> = {},
): OutboxOperation {
  return {
    opId,
    type: 'ADD_ITEM',
    payload: { id: `line-${opId}`, name: 'Arroz' },
    state: 'PENDING',
    attempts: 0,
    createdAt: Number(opId.replace(/\D/g, '')) || 0,
    ...overrides,
  };
}

async function setup() {
  const db = createNodeSqliteDatabase();

  await migrateLocalDatabase(db);

  return { db, store: createSqliteOutboxStore(db) };
}

describe('createSqliteOutboxStore', () => {
  it('starts empty', async () => {
    const { store } = await setup();

    expect(await store.list()).toEqual([]);
  });

  it('lists in insertion order even when createdAt is out of order', async () => {
    const { store } = await setup();

    await store.add(operation('op-1', { createdAt: 500 }));
    await store.add(operation('op-2', { createdAt: 100 }));
    await store.add(operation('op-3', { createdAt: 300 }));

    expect((await store.list()).map(({ opId }) => opId)).toEqual([
      'op-1',
      'op-2',
      'op-3',
    ]);
  });

  it('round trips every field, leaving absent ones undefined', async () => {
    const { store } = await setup();
    const full = operation('op-1', {
      type: 'UPDATE_ITEM',
      payload: { nested: { quantity: 2 }, tags: ['a'] },
      state: 'NOT_SYNCED',
      attempts: 3,
      lastError: 'HTTP_400',
      nextAttemptAt: 9000,
    });

    await store.add(full);
    await store.add(operation('op-2'));

    const [first, second] = await store.list();

    expect(first).toEqual(full);
    expect(second).toEqual(operation('op-2'));
    expect('lastError' in second).toBe(false);
    expect('nextAttemptAt' in second).toBe(false);
  });

  it('returns copies', async () => {
    const { store } = await setup();

    await store.add(operation('op-1'));

    const [listed] = await store.list();

    listed.attempts = 99;
    listed.payload.name = 'changed';

    expect((await store.list())[0]).toEqual(operation('op-1'));
  });

  it('does not keep a reference to the operation it was given', async () => {
    const { store } = await setup();
    const given = operation('op-1');

    await store.add(given);
    given.payload.name = 'changed';

    expect((await store.list())[0].payload.name).toBe('Arroz');
  });

  it('rejects an operation with an existing opId and keeps one row', async () => {
    const { store } = await setup();

    await store.add(operation('op-1'));

    await expect(
      store.add(operation('op-1', { attempts: 5 })),
    ).rejects.toThrow();
    expect(await store.list()).toEqual([operation('op-1')]);
  });

  it('only changes the fields in the patch', async () => {
    const { store } = await setup();

    await store.add(
      operation('op-1', { lastError: 'old', nextAttemptAt: 5000 }),
    );
    await store.update('op-1', { attempts: 2 });

    expect((await store.list())[0]).toEqual(
      operation('op-1', { attempts: 2, lastError: 'old', nextAttemptAt: 5000 }),
    );
  });

  it('clears a field the patch sets to undefined', async () => {
    const { store } = await setup();

    await store.add(
      operation('op-1', { lastError: 'old', nextAttemptAt: 5000 }),
    );
    await store.update('op-1', { nextAttemptAt: undefined, attempts: 1 });

    const [updated] = await store.list();

    expect(updated.attempts).toBe(1);
    expect(updated.lastError).toBe('old');
    expect('nextAttemptAt' in updated).toBe(false);
  });

  it('updates the payload and the state', async () => {
    const { store } = await setup();

    await store.add(operation('op-1'));
    await store.update('op-1', {
      state: 'NOT_SYNCED',
      payload: { quantity: 4 },
    });

    expect((await store.list())[0]).toEqual(
      operation('op-1', { state: 'NOT_SYNCED', payload: { quantity: 4 } }),
    );
  });

  it('ignores an empty patch and an unknown opId', async () => {
    const { store } = await setup();

    await store.add(operation('op-1'));
    await store.update('op-1', {});
    await store.update('missing', { attempts: 1 });

    expect(await store.list()).toEqual([operation('op-1')]);
  });

  it('removes one operation', async () => {
    const { store } = await setup();

    await store.add(operation('op-1'));
    await store.add(operation('op-2'));
    await store.remove('op-1');
    await store.remove('missing');

    expect((await store.list()).map(({ opId }) => opId)).toEqual(['op-2']);
  });

  it('clears everything', async () => {
    const { store } = await setup();

    await store.add(operation('op-1'));
    await store.add(operation('op-2'));
    await store.clear();

    expect(await store.list()).toEqual([]);
  });
});

describe('createSqliteOutboxStore with the outbox', () => {
  const config = { headers: new AxiosHeaders() };

  function refusal(): AxiosError {
    const error = new AxiosError('failed', 'ERR_BAD_REQUEST', config);

    error.response = {
      status: 400,
      statusText: '',
      data: {},
      headers: {},
      config,
    } as AxiosError['response'];

    return error;
  }

  function engine(store: ReturnType<typeof createSqliteOutboxStore>) {
    const send = jest.fn<Promise<unknown>, [OutboxOperation]>();
    let counter = 0;

    send.mockResolvedValue(undefined);

    const outbox = createOutbox({
      store,
      send,
      generateId: () => `new-${++counter}`,
      now: () => 1_000_000,
    });

    return { outbox, send };
  }

  it('delivers in the order the operations were enqueued', async () => {
    const { store } = await setup();
    const { outbox, send } = engine(store);

    await outbox.enqueue('START_SESSION', { id: 's1' });
    await outbox.enqueue('ADD_ITEM', { id: 'a' });
    await outbox.enqueue('ADD_ITEM', { id: 'b' });

    const result = await outbox.flush();

    expect(result.delivered).toEqual(['new-1', 'new-2', 'new-3']);
    expect(send.mock.calls.map(([sent]) => sent.payload.id)).toEqual([
      's1',
      'a',
      'b',
    ]);
    expect(await store.list()).toEqual([]);
  });

  it('shows an unreadable row as refused without blocking the rest', async () => {
    const { db, store } = await setup();
    const { outbox, send } = engine(store);

    await store.add(operation('op-1'));
    await store.add(operation('op-2'));
    await db.runAsync("UPDATE outbox SET payload = '{broken' WHERE op_id = ?", [
      'op-1',
    ]);

    await outbox.flush();

    expect(send.mock.calls.map(([op]) => op.opId)).toEqual(['op-2']);
    expect(await store.list()).toEqual([
      expect.objectContaining({
        opId: 'op-1',
        state: 'NOT_SYNCED',
        lastError: UNREADABLE_PAYLOAD_ERROR,
      }),
    ]);
  });

  it('keeps a NOT_SYNCED operation after the app closes and reopens the file', async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'outbox-')), 'local.db');
    const db = createNodeSqliteDatabase(file);

    await migrateLocalDatabase(db);

    const first = engine(createSqliteOutboxStore(db));

    first.send.mockRejectedValueOnce(refusal());
    await first.outbox.enqueue('ADD_ITEM', { id: 'a' });
    await first.outbox.enqueue('ADD_ITEM', { id: 'b' });

    const result = await first.outbox.flush();

    expect(result.notSynced).toEqual(['new-1']);
    expect(result.delivered).toEqual(['new-2']);

    db.close();

    const again = createNodeSqliteDatabase(file);

    await migrateLocalDatabase(again);

    const reopened = createSqliteOutboxStore(again);
    const [kept] = await reopened.list();

    expect(kept).toMatchObject({
      opId: 'new-1',
      state: 'NOT_SYNCED',
      attempts: 1,
      payload: { id: 'a' },
    });
    expect(kept.lastError).toBeDefined();
    expect('nextAttemptAt' in kept).toBe(false);
    expect(await reopened.list()).toHaveLength(1);
    again.close();
  });
});
