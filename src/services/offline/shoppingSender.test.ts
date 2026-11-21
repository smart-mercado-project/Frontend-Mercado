import { AxiosError, AxiosHeaders } from 'axios';

import type { ShoppingSession } from '@/services/domains/shopping';
import { classifyOutboxFailure } from '@/services/offline/outbox';
import type {
  OutboxOperation,
  OutboxOperationType,
} from '@/services/offline/outboxTypes';
import {
  createShoppingSender,
  UnsendableOperationError,
  type ShoppingApi,
} from '@/services/offline/shoppingSender';

const config = { headers: new AxiosHeaders() };

function httpError(status: number, data: unknown = {}): AxiosError {
  const error = new AxiosError('failed', 'ERR_BAD_RESPONSE', config);

  error.response = {
    status,
    statusText: '',
    data,
    headers: {},
    config,
  } as AxiosError['response'];

  return error;
}

function session(overrides: Partial<ShoppingSession> = {}): ShoppingSession {
  return {
    id: 'session-1',
    status: 'ACTIVE',
    currency: 'BRL',
    startedAt: '2026-11-15T10:00:00Z',
    items: [],
    summary: { itemCount: 0, totalAmount: '0.00', overBudget: false },
    ...overrides,
  };
}

function withChecklist(sessionId = 'session-1'): ShoppingSession {
  return session({
    id: sessionId,
    checklist: [
      {
        id: 'server-entry-1',
        sourceListItemId: 'source-1',
        name: 'Arroz',
        plannedQuantity: '1',
        plannedUnit: 'UNIT',
        status: 'PENDING',
        activeCartItemIds: [],
      },
    ],
  });
}

function operation(
  type: OutboxOperationType,
  payload: Record<string, unknown>,
): OutboxOperation {
  return {
    opId: 'op-1',
    type,
    payload,
    state: 'PENDING',
    attempts: 0,
    createdAt: 1,
  };
}

const item = {
  id: 'line-1',
  name: 'Arroz',
  quantity: '1',
  unit: 'UNIT',
  priceAmount: '5.00',
  entryMethod: 'MANUAL',
  priceSource: 'MANUAL',
} as const;

function setup(snapshot: ShoppingSession | null = null) {
  const answer = session({ id: 'answer' });
  const api = {
    startSession: jest.fn().mockResolvedValue(answer),
    addCartItem: jest.fn().mockResolvedValue(answer),
    updateCartItem: jest.fn().mockResolvedValue(answer),
    removeCartItem: jest.fn().mockResolvedValue(undefined),
    updateChecklistStatus: jest.fn().mockResolvedValue(answer),
    updateBudget: jest.fn().mockResolvedValue(answer),
    getActiveSession: jest.fn().mockResolvedValue(null),
  } satisfies Record<keyof ShoppingApi, jest.Mock>;
  const latestServerSession = jest.fn().mockResolvedValue(snapshot);
  const send = createShoppingSender({ api, latestServerSession });

  return { api, answer, latestServerSession, send };
}

describe('createShoppingSender, a line for a skipped entry', () => {
  it('sends the same line again unlinked when the API refuses the link', async () => {
    const { api, answer, send } = setup(withChecklist());

    api.addCartItem
      .mockRejectedValueOnce(httpError(409, { code: 'CHECKLIST_ITEM_SKIPPED' }))
      .mockResolvedValueOnce(answer);

    const result = await send(
      operation('ADD_ITEM', {
        sessionId: 'session-1',
        item,
        checklist: { checklistItemId: 'server-entry-1' },
        addedAt: '2026-11-15T10:00:00Z',
      }),
    );

    expect(result).toBe(answer);
    expect(api.addCartItem.mock.calls).toEqual([
      ['session-1', { ...item, sessionListItemId: 'server-entry-1' }],
      ['session-1', item],
    ]);
  });

  it('lets any other refusal through untouched', async () => {
    const { api, send } = setup(withChecklist());
    const refusal = httpError(409, { code: 'SHOPPING_SESSION_NOT_ACTIVE' });

    api.addCartItem.mockRejectedValueOnce(refusal);

    await expect(
      send(
        operation('ADD_ITEM', {
          sessionId: 'session-1',
          item,
          checklist: { checklistItemId: 'server-entry-1' },
          addedAt: '2026-11-15T10:00:00Z',
        }),
      ),
    ).rejects.toBe(refusal);
    expect(api.addCartItem).toHaveBeenCalledTimes(1);
  });
});

describe('createShoppingSender', () => {
  it('starts a session with the device id and only the fields the API takes', async () => {
    const { api, answer, send } = setup();

    const result = await send(
      operation('START_SESSION', {
        sessionId: 'session-1',
        budgetAmount: '100.00',
        shoppingListId: 'list-1',
        list: { id: 'list-1' },
        currency: 'BRL',
        startedAt: '2026-11-15T10:00:00Z',
      }),
    );

    expect(result).toBe(answer);
    expect(api.startSession).toHaveBeenCalledTimes(1);
    expect(api.startSession.mock.calls[0][0]).toEqual({
      id: 'session-1',
      budgetAmount: '100.00',
      shoppingListId: 'list-1',
    });
    expect(Object.keys(api.startSession.mock.calls[0][0])).not.toEqual(
      expect.arrayContaining(['list', 'currency', 'startedAt']),
    );
  });

  it('adds an item with its own id and the checklist id it was given', async () => {
    const { api, answer, latestServerSession, send } = setup();

    const result = await send(
      operation('ADD_ITEM', {
        sessionId: 'session-1',
        item,
        checklist: { checklistItemId: 'server-entry-9' },
        addedAt: '2026-11-15T10:01:00Z',
      }),
    );

    expect(result).toBe(answer);
    expect(api.addCartItem).toHaveBeenCalledWith('session-1', {
      ...item,
      sessionListItemId: 'server-entry-9',
    });
    expect(latestServerSession).not.toHaveBeenCalled();
    expect(api.getActiveSession).not.toHaveBeenCalled();
  });

  it('adds an item without a checklist link when it has none', async () => {
    const { api, send } = setup();

    await send(
      operation('ADD_ITEM', {
        sessionId: 'session-1',
        item,
        addedAt: '2026-11-15T10:01:00Z',
      }),
    );

    expect(api.addCartItem).toHaveBeenCalledWith('session-1', item);
    expect(api.addCartItem.mock.calls[0][1]).not.toHaveProperty(
      'sessionListItemId',
    );
  });

  it('resolves a source ref from the snapshot without asking the server', async () => {
    const { api, send } = setup(withChecklist());

    await send(
      operation('ADD_ITEM', {
        sessionId: 'session-1',
        item,
        checklist: { sourceListItemId: 'source-1' },
        addedAt: '2026-11-15T10:01:00Z',
      }),
    );

    expect(api.addCartItem).toHaveBeenCalledWith('session-1', {
      ...item,
      sessionListItemId: 'server-entry-1',
    });
    expect(api.getActiveSession).not.toHaveBeenCalled();
  });

  it('asks the server once when the snapshot is another session', async () => {
    const { api, send } = setup(withChecklist('other-session'));

    api.getActiveSession.mockResolvedValue(withChecklist('session-1'));

    await send(
      operation('ADD_ITEM', {
        sessionId: 'session-1',
        item,
        checklist: { sourceListItemId: 'source-1' },
        addedAt: '2026-11-15T10:01:00Z',
      }),
    );

    expect(api.getActiveSession).toHaveBeenCalledTimes(1);
    expect(api.addCartItem).toHaveBeenCalledWith('session-1', {
      ...item,
      sessionListItemId: 'server-entry-1',
    });
  });

  it('asks the server once when the snapshot is missing', async () => {
    const { api, send } = setup(null);

    api.getActiveSession.mockResolvedValue(withChecklist());

    await send(
      operation('CHECKLIST', {
        sessionId: 'session-1',
        checklist: { sourceListItemId: 'source-1' },
        status: 'CHECKED',
      }),
    );

    expect(api.getActiveSession).toHaveBeenCalledTimes(1);
    expect(api.updateChecklistStatus).toHaveBeenCalledWith(
      'session-1',
      'server-entry-1',
      'CHECKED',
    );
  });

  it('sends the line without a link when the source ref cannot be resolved', async () => {
    const { api, send } = setup(withChecklist());

    api.getActiveSession.mockResolvedValue(withChecklist());

    await send(
      operation('ADD_ITEM', {
        sessionId: 'session-1',
        item,
        checklist: { sourceListItemId: 'unknown-source' },
        addedAt: '2026-11-15T10:01:00Z',
      }),
    );

    expect(api.getActiveSession).toHaveBeenCalledTimes(1);
    expect(api.addCartItem).toHaveBeenCalledWith('session-1', item);
    expect(api.addCartItem.mock.calls[0][1]).not.toHaveProperty(
      'sessionListItemId',
    );
  });

  it('never takes a source id for a checklist id', async () => {
    const { api, send } = setup(null);

    await expect(
      send(
        operation('CHECKLIST', {
          sessionId: 'session-1',
          checklist: { sourceListItemId: 'source-1' },
          status: 'SKIPPED',
        }),
      ),
    ).rejects.toMatchObject({ reason: 'CHECKLIST_ENTRY_NOT_FOUND' });
    expect(api.updateChecklistStatus).not.toHaveBeenCalled();
  });

  it('updates a line with the patch and the route ids', async () => {
    const { api, answer, send } = setup();

    const result = await send(
      operation('UPDATE_ITEM', {
        sessionId: 'session-1',
        itemId: 'line-1',
        patch: { quantity: '2' },
        updatedAt: '2026-11-15T10:02:00Z',
      }),
    );

    expect(result).toBe(answer);
    expect(api.updateCartItem).toHaveBeenCalledWith('session-1', 'line-1', {
      quantity: '2',
    });
  });

  it('removes a line, then answers with the session the server has', async () => {
    const { api, send } = setup();
    const active = session({ id: 'session-1' });

    api.getActiveSession.mockResolvedValue(active);

    const result = await send(
      operation('REMOVE_ITEM', { sessionId: 'session-1', itemId: 'line-1' }),
    );

    expect(api.removeCartItem).toHaveBeenCalledWith('session-1', 'line-1');
    expect(result).toBe(active);
    expect(api.removeCartItem.mock.invocationCallOrder[0]).toBeLessThan(
      api.getActiveSession.mock.invocationCallOrder[0],
    );
  });

  it('answers null when no session is active after a removal', async () => {
    const { send } = setup();

    await expect(
      send(
        operation('REMOVE_ITEM', { sessionId: 'session-1', itemId: 'line-1' }),
      ),
    ).resolves.toBeNull();
  });

  it('sets a checklist status with an id used as is', async () => {
    const { api, answer, send } = setup();

    const result = await send(
      operation('CHECKLIST', {
        sessionId: 'session-1',
        checklist: { checklistItemId: 'server-entry-9' },
        status: 'CHECKED',
      }),
    );

    expect(result).toBe(answer);
    expect(api.updateChecklistStatus).toHaveBeenCalledWith(
      'session-1',
      'server-entry-9',
      'CHECKED',
    );
  });

  it('refuses a checklist change whose entry is nowhere on the server', async () => {
    const { api, send } = setup(withChecklist());

    api.getActiveSession.mockResolvedValue(withChecklist());

    const failure = send(
      operation('CHECKLIST', {
        sessionId: 'session-1',
        checklist: { sourceListItemId: 'unknown-source' },
        status: 'CHECKED',
      }),
    );

    await expect(failure).rejects.toBeInstanceOf(UnsendableOperationError);
    await expect(failure).rejects.toMatchObject({
      reason: 'CHECKLIST_ENTRY_NOT_FOUND',
    });
    expect(api.updateChecklistStatus).not.toHaveBeenCalled();
  });

  it('sets and removes the budget', async () => {
    const { api, answer, send } = setup();

    await expect(
      send(
        operation('BUDGET', { sessionId: 'session-1', budgetAmount: '80.00' }),
      ),
    ).resolves.toBe(answer);
    await send(
      operation('BUDGET', { sessionId: 'session-1', budgetAmount: null }),
    );

    expect(api.updateBudget).toHaveBeenNthCalledWith(1, 'session-1', '80.00');
    expect(api.updateBudget).toHaveBeenNthCalledWith(2, 'session-1', null);
  });

  it('refuses an operation type it does not know', async () => {
    const { send } = setup();

    const failure = send(
      operation('SOMETHING_ELSE' as OutboxOperationType, {}),
    );

    await expect(failure).rejects.toBeInstanceOf(UnsendableOperationError);
    await expect(failure).rejects.toMatchObject({
      reason: 'UNKNOWN_OPERATION',
    });
  });

  it('lets an API error through untouched for the outbox to classify', async () => {
    const { api, send } = setup();
    const conflict = httpError(409, { code: 'ACTIVE_SHOPPING_SESSION_EXISTS' });

    api.startSession.mockRejectedValue(conflict);

    await expect(
      send(operation('START_SESSION', { sessionId: 'session-1' })),
    ).rejects.toBe(conflict);
    expect(classifyOutboxFailure(conflict)).toBe('definitive');
  });

  it('classifies an unsendable operation as definitive', () => {
    expect(
      classifyOutboxFailure(
        new UnsendableOperationError('CHECKLIST_ENTRY_NOT_FOUND'),
      ),
    ).toBe('definitive');
  });
});
