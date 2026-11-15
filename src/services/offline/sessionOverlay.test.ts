import type {
  AddCartItemInput,
  CartItem,
  ChecklistItem,
  ShoppingSession,
} from '@/services/domains/shopping';
import type { ShoppingList } from '@/services/domains/shoppingLists';
import type { UnitFactorLookup } from '@/services/offline/cartMoney';
import type {
  OutboxOperation,
  OutboxOperationState,
  OutboxOperationType,
} from '@/services/offline/outboxTypes';
import type { ShoppingOperationPayloads } from '@/services/offline/shoppingOperations';
import { applyPendingOperations } from '@/services/offline/sessionOverlay';

const factors: UnitFactorLookup = (code) => {
  if (code === 'G') return { dimension: 'MASS', factorToBase: '1' };
  if (code === 'KG') return { dimension: 'MASS', factorToBase: '1000' };

  return undefined;
};

const NOW = '2026-11-15T10:00:00Z';

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }

  return value;
}

let counter = 0;

function op<T extends OutboxOperationType>(
  type: T,
  payload: ShoppingOperationPayloads[T],
  state: OutboxOperationState = 'PENDING',
): OutboxOperation {
  counter += 1;

  return {
    opId: `op-${counter}`,
    type,
    payload: payload as unknown as Record<string, unknown>,
    state,
    attempts: 0,
    createdAt: counter,
  };
}

function line(id: string, overrides: Partial<CartItem> = {}): CartItem {
  return {
    id,
    name: 'Arroz',
    quantity: '1',
    unit: 'UN',
    priceAmount: '10.00',
    lineTotal: '10.00',
    comparablePrice: { amount: '10.00', unit: 'UN' },
    addedAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function entry(id: string, overrides: Partial<ChecklistItem> = {}) {
  return {
    id,
    sourceListItemId: `src-${id}`,
    name: 'Leite',
    plannedQuantity: '1',
    plannedUnit: 'UN',
    status: 'PENDING' as const,
    activeCartItemIds: [],
    ...overrides,
  };
}

function session(overrides: Partial<ShoppingSession> = {}): ShoppingSession {
  return {
    id: 's1',
    status: 'ACTIVE',
    currency: 'BRL',
    startedAt: NOW,
    items: [],
    summary: { itemCount: 0, totalAmount: '0.00', overBudget: false },
    ...overrides,
  };
}

const newItem = {
  id: 'l1',
  name: 'Arroz',
  quantity: '1',
  unit: 'UN',
  priceAmount: '10.00',
  entryMethod: 'MANUAL' as const,
  priceSource: 'MANUAL' as const,
};

function add(
  id: string,
  extra: Partial<ShoppingOperationPayloads['ADD_ITEM']> = {},
  item: Partial<AddCartItemInput> = {},
  state: OutboxOperationState = 'PENDING',
) {
  return op(
    'ADD_ITEM',
    {
      sessionId: 's1',
      item: { ...newItem, id, ...item },
      addedAt: NOW,
      ...extra,
    },
    state,
  );
}

const list: ShoppingList = {
  id: 'list-1',
  name: 'Semana',
  createdAt: NOW,
  updatedAt: NOW,
  lastUsedAt: null,
  items: [
    { id: 'b', name: 'Feijao', quantity: '2', unit: 'KG', position: 1 },
    {
      id: 'a',
      skuId: 'sku-1',
      name: 'Leite',
      brand: 'Integral',
      quantity: '1',
      unit: 'L',
      position: 0,
    },
  ],
};

describe('applyPendingOperations', () => {
  it('returns the snapshot untouched when there is nothing to apply', () => {
    const snapshot = deepFreeze(
      session({
        items: [line('l1')],
        summary: { itemCount: 1, totalAmount: '10.00', overBudget: false },
      }),
    );

    const result = applyPendingOperations(snapshot, [], factors);

    expect(result.session).toBe(snapshot);
    expect(result.changed).toBe(false);
    expect(result.totalsExact).toBe(true);
    expect(result.items).toEqual({});
  });

  it('does not change the snapshot or the operations', () => {
    const snapshot = deepFreeze(
      session({
        items: [line('l1')],
        checklist: [entry('c1', { activeCartItemIds: ['l1'] })],
      }),
    );
    const operations = deepFreeze([
      add('l2', { checklist: { checklistItemId: 'c1' } }),
      op('UPDATE_ITEM', {
        sessionId: 's1',
        itemId: 'l1',
        patch: { priceAmount: '12.00' },
        updatedAt: NOW,
      }),
      op('REMOVE_ITEM', { sessionId: 's1', itemId: 'l2' }),
      op('CHECKLIST', {
        sessionId: 's1',
        checklist: { checklistItemId: 'c1' },
        status: 'CHECKED',
      }),
      op('BUDGET', { sessionId: 's1', budgetAmount: '50.00' }),
    ]);

    expect(() =>
      applyPendingOperations(snapshot, operations, factors),
    ).not.toThrow();
  });

  describe('marks', () => {
    it('marks pending and not synced operations, and applies both', () => {
      const result = applyPendingOperations(
        session(),
        [add('l1'), add('l2', {}, {}, 'NOT_SYNCED')],
        factors,
      );

      expect(result.session?.items.map((l) => l.id)).toEqual(['l1', 'l2']);
      expect(result.items).toEqual({ l1: 'pending', l2: 'notSynced' });
    });

    it('keeps a refusal visible over any later pending change to the same id', () => {
      const snapshot = session({ items: [line('l1')] });
      const update = (state: OutboxOperationState) =>
        op(
          'UPDATE_ITEM',
          {
            sessionId: 's1',
            itemId: 'l1',
            patch: { quantity: '2' },
            updatedAt: NOW,
          },
          state,
        );

      expect(
        applyPendingOperations(
          snapshot,
          [update('NOT_SYNCED'), update('PENDING')],
          factors,
        ).items,
      ).toEqual({ l1: 'notSynced' });
      expect(
        applyPendingOperations(
          snapshot,
          [update('PENDING'), update('NOT_SYNCED')],
          factors,
        ).items,
      ).toEqual({ l1: 'notSynced' });
    });

    it('marks a checklist entry and the budget', () => {
      const result = applyPendingOperations(
        session({ checklist: [entry('c1')] }),
        [
          op(
            'CHECKLIST',
            {
              sessionId: 's1',
              checklist: { checklistItemId: 'c1' },
              status: 'CHECKED',
            },
            'NOT_SYNCED',
          ),
          op('BUDGET', { sessionId: 's1', budgetAmount: '80.00' }),
        ],
        factors,
      );

      expect(result.checklist).toEqual({ c1: 'notSynced' });
      expect(result.budget).toBe('pending');
    });
  });

  describe('sessions', () => {
    it('ignores an operation of another session', () => {
      const snapshot = session();
      const result = applyPendingOperations(
        snapshot,
        [
          op('ADD_ITEM', {
            sessionId: 'other',
            item: { ...newItem, id: 'x' },
            addedAt: NOW,
          }),
          op('BUDGET', { sessionId: 'other', budgetAmount: '9.00' }),
        ],
        factors,
      );

      expect(result.changed).toBe(false);
      expect(result.session).toBe(snapshot);
      expect(result.budget).toBeUndefined();
    });

    it('ignores operations when there is no session', () => {
      const result = applyPendingOperations(null, [add('l1')], factors);

      expect(result.session).toBeNull();
      expect(result.changed).toBe(false);
    });

    it('builds the session a trip started offline, with its checklist in order', () => {
      const result = applyPendingOperations(
        null,
        [
          op('START_SESSION', {
            sessionId: 's1',
            budgetAmount: '100.00',
            shoppingListId: 'list-1',
            list,
            currency: 'BRL',
            startedAt: NOW,
          }),
        ],
        factors,
      );

      expect(result.changed).toBe(true);
      expect(result.session).toEqual({
        id: 's1',
        status: 'ACTIVE',
        currency: 'BRL',
        budgetAmount: '100.00',
        startedAt: NOW,
        shoppingListId: 'list-1',
        shoppingListName: 'Semana',
        items: [],
        checklist: [
          {
            id: 'a',
            sourceListItemId: 'a',
            skuId: 'sku-1',
            name: 'Leite',
            brand: 'Integral',
            plannedQuantity: '1',
            plannedUnit: 'L',
            status: 'PENDING',
            activeCartItemIds: [],
          },
          {
            id: 'b',
            sourceListItemId: 'b',
            name: 'Feijao',
            plannedQuantity: '2',
            plannedUnit: 'KG',
            status: 'PENDING',
            activeCartItemIds: [],
          },
        ],
        summary: {
          itemCount: 0,
          totalAmount: '0.00',
          remainingAmount: '100.00',
          budgetUsedPercent: 0,
          overBudget: false,
        },
      });
    });

    it('builds a session without a checklist when no list is given', () => {
      const result = applyPendingOperations(
        null,
        [
          op('START_SESSION', {
            sessionId: 's1',
            currency: 'BRL',
            startedAt: NOW,
          }),
        ],
        factors,
      );

      expect(result.session).not.toHaveProperty('checklist');
      expect(result.session).not.toHaveProperty('budgetAmount');
    });

    it('applies later operations on the session it built', () => {
      const result = applyPendingOperations(
        null,
        [
          op('START_SESSION', {
            sessionId: 's1',
            currency: 'BRL',
            startedAt: NOW,
            list,
          }),
          add('l1', { checklist: { sourceListItemId: 'a' } }),
        ],
        factors,
      );

      expect(result.session?.items).toHaveLength(1);
      expect(result.session?.checklist?.[0].activeCartItemIds).toEqual(['l1']);
    });

    it('changes nothing when the snapshot already is that session', () => {
      const snapshot = session();
      const result = applyPendingOperations(
        snapshot,
        [
          op('START_SESSION', {
            sessionId: 's1',
            currency: 'BRL',
            startedAt: NOW,
          }),
        ],
        factors,
      );

      expect(result.changed).toBe(false);
      expect(result.session).toBe(snapshot);
    });

    it('replaces a finished snapshot with the session being started', () => {
      const result = applyPendingOperations(
        session({ id: 'old', status: 'COMPLETED' }),
        [
          op('START_SESSION', {
            sessionId: 's2',
            currency: 'BRL',
            startedAt: NOW,
          }),
        ],
        factors,
      );

      expect(result.session?.id).toBe('s2');
      expect(result.session?.status).toBe('ACTIVE');
    });

    it('lets the open trip on the server win over a start', () => {
      const snapshot = session({ id: 'open' });
      const result = applyPendingOperations(
        snapshot,
        [
          op('START_SESSION', {
            sessionId: 's2',
            currency: 'BRL',
            startedAt: NOW,
          }),
        ],
        factors,
      );

      expect(result.session).toBe(snapshot);
      expect(result.changed).toBe(false);
    });
  });

  describe('ADD_ITEM', () => {
    it('adds a line priced in its own unit by default', () => {
      const result = applyPendingOperations(
        session(),
        [add('l1', {}, { quantity: '3', priceAmount: '4.50' })],
        factors,
      );

      expect(result.session?.items[0]).toEqual({
        id: 'l1',
        name: 'Arroz',
        quantity: '3',
        unit: 'UN',
        priceAmount: '4.50',
        priceUnit: 'UN',
        entryMethod: 'MANUAL',
        priceSource: 'MANUAL',
        lineTotal: '13.50',
        addedAt: NOW,
        updatedAt: NOW,
      });
    });

    it('links the line to the checklist entry without checking it', () => {
      const result = applyPendingOperations(
        session({ checklist: [entry('c1'), entry('c2')] }),
        [add('l1', { checklist: { sourceListItemId: 'src-c2' } })],
        factors,
      );

      expect(result.session?.items[0].sessionListItemId).toBe('c2');
      expect(result.session?.checklist?.[1]).toMatchObject({
        status: 'PENDING',
        activeCartItemIds: ['l1'],
      });
      expect(result.session?.checklist?.[0].activeCartItemIds).toEqual([]);
    });

    it('still adds the line when the checklist reference does not resolve', () => {
      const result = applyPendingOperations(
        session({ checklist: [entry('c1')] }),
        [add('l1', { checklist: { checklistItemId: 'missing' } })],
        factors,
      );

      expect(result.session?.items).toHaveLength(1);
      expect(result.session?.items[0]).not.toHaveProperty('sessionListItemId');
      expect(result.session?.checklist?.[0].activeCartItemIds).toEqual([]);
    });

    it('does nothing when the line already exists', () => {
      const snapshot = session({ items: [line('l1')] });
      const result = applyPendingOperations(snapshot, [add('l1')], factors);

      expect(result.changed).toBe(false);
      expect(result.session).toBe(snapshot);
      expect(result.items).toEqual({});
    });

    it('leaves a line it cannot price out of the total and says so', () => {
      const result = applyPendingOperations(
        session({ items: [line('l1')] }),
        [add('l2', {}, { unit: 'UN', priceUnit: 'KG', priceAmount: '9.00' })],
        factors,
      );

      expect(result.session?.items[1].lineTotal).toBe('');
      expect(result.totalsExact).toBe(false);
      expect(result.session?.summary).toMatchObject({
        itemCount: 2,
        totalAmount: '10.00',
      });
    });
  });

  describe('UPDATE_ITEM', () => {
    it('patches only the fields it carries and recalculates the line', () => {
      const result = applyPendingOperations(
        session({
          items: [
            line('l1', { brand: 'Tio Joao', priceSource: 'SHELF_LABEL' }),
          ],
        }),
        [
          op('UPDATE_ITEM', {
            sessionId: 's1',
            itemId: 'l1',
            patch: { quantity: '3' },
            updatedAt: '2026-11-15T11:00:00Z',
          }),
        ],
        factors,
      );

      expect(result.session?.items[0]).toEqual({
        id: 'l1',
        name: 'Arroz',
        brand: 'Tio Joao',
        quantity: '3',
        unit: 'UN',
        priceAmount: '10.00',
        priceSource: 'SHELF_LABEL',
        lineTotal: '30.00',
        addedAt: NOW,
        updatedAt: '2026-11-15T11:00:00Z',
      });
      expect(result.session?.summary.totalAmount).toBe('30.00');
    });

    it('records a new price without a source as the shopper correcting it', () => {
      const result = applyPendingOperations(
        session({ items: [line('l1', { priceSource: 'SHELF_LABEL' })] }),
        [
          op('UPDATE_ITEM', {
            sessionId: 's1',
            itemId: 'l1',
            patch: { priceAmount: '11.00' },
            updatedAt: NOW,
          }),
        ],
        factors,
      );

      expect(result.session?.items[0].priceSource).toBe('MANUAL');
    });

    it('keeps the source it was given with the new price', () => {
      const result = applyPendingOperations(
        session({ items: [line('l1')] }),
        [
          op('UPDATE_ITEM', {
            sessionId: 's1',
            itemId: 'l1',
            patch: { priceAmount: '11.00', priceSource: 'PRODUCE_SIGN' },
            updatedAt: NOW,
          }),
        ],
        factors,
      );

      expect(result.session?.items[0].priceSource).toBe('PRODUCE_SIGN');
    });

    it('ignores a line that is not in the cart', () => {
      const snapshot = session({ items: [line('l1')] });
      const result = applyPendingOperations(
        snapshot,
        [
          op('UPDATE_ITEM', {
            sessionId: 's1',
            itemId: 'gone',
            patch: { quantity: '2' },
            updatedAt: NOW,
          }),
        ],
        factors,
      );

      expect(result.changed).toBe(false);
      expect(result.items).toEqual({});
    });

    it('marks the total as inexact when the edit cannot be priced', () => {
      const result = applyPendingOperations(
        session({ items: [line('l1')] }),
        [
          op('UPDATE_ITEM', {
            sessionId: 's1',
            itemId: 'l1',
            patch: { priceUnit: 'L' },
            updatedAt: NOW,
          }),
        ],
        factors,
      );

      expect(result.session?.items[0].lineTotal).toBe('');
      expect(result.totalsExact).toBe(false);
    });
  });

  describe('REMOVE_ITEM', () => {
    it('drops the line and unlinks it from the checklist', () => {
      const result = applyPendingOperations(
        session({
          items: [line('l1'), line('l2')],
          checklist: [entry('c1', { activeCartItemIds: ['l1', 'l2'] })],
        }),
        [op('REMOVE_ITEM', { sessionId: 's1', itemId: 'l1' })],
        factors,
      );

      expect(result.session?.items.map((l) => l.id)).toEqual(['l2']);
      expect(result.session?.checklist?.[0].activeCartItemIds).toEqual(['l2']);
      expect(result.items).toEqual({ l1: 'pending' });
      expect(result.session?.summary).toMatchObject({
        itemCount: 1,
        totalAmount: '10.00',
      });
    });
  });

  describe('CHECKLIST', () => {
    it('sets the status of the entry the id points at', () => {
      const result = applyPendingOperations(
        session({ checklist: [entry('c1'), entry('c2')] }),
        [
          op('CHECKLIST', {
            sessionId: 's1',
            checklist: { checklistItemId: 'c2' },
            status: 'SKIPPED',
          }),
        ],
        factors,
      );

      expect(result.session?.checklist?.map((e) => e.status)).toEqual([
        'PENDING',
        'SKIPPED',
      ]);
      expect(result.checklist).toEqual({ c2: 'pending' });
    });

    it('ignores a reference that does not resolve', () => {
      const snapshot = session({ checklist: [entry('c1')] });
      const result = applyPendingOperations(
        snapshot,
        [
          op('CHECKLIST', {
            sessionId: 's1',
            checklist: { sourceListItemId: 'nope' },
            status: 'CHECKED',
          }),
        ],
        factors,
      );

      expect(result.changed).toBe(false);
      expect(result.checklist).toEqual({});
    });
  });

  describe("the server's checklist rules", () => {
    it('shows a line for a skipped entry unlinked, as it will be sent', () => {
      const result = applyPendingOperations(
        session({ checklist: [entry('c1', { status: 'SKIPPED' })] }),
        [add('l1', { checklist: { checklistItemId: 'c1' } })],
        factors,
      );

      expect(result.session?.items[0].sessionListItemId).toBeUndefined();
      expect(result.session?.checklist?.[0].activeCartItemIds).toEqual([]);
      expect(result.session?.summary.totalAmount).toBe('10.00');
    });

    it('does not show skipping an entry that still has lines, and flags it', () => {
      const result = applyPendingOperations(
        session({
          items: [line('l1', { sessionListItemId: 'c1' })],
          checklist: [entry('c1', { activeCartItemIds: ['l1'] })],
        }),
        [
          op('CHECKLIST', {
            sessionId: 's1',
            checklist: { checklistItemId: 'c1' },
            status: 'SKIPPED',
          }),
        ],
        factors,
      );

      expect(result.session?.checklist?.[0].status).toBe('PENDING');
      expect(result.checklist).toEqual({ c1: 'notSynced' });
    });
  });

  describe('BUDGET and totals', () => {
    it('sets and removes the budget', () => {
      const snapshot = session({ budgetAmount: '50.00' });
      const removed = applyPendingOperations(
        snapshot,
        [op('BUDGET', { sessionId: 's1', budgetAmount: null })],
        factors,
      );

      expect(removed.session).not.toHaveProperty('budgetAmount');
      expect(removed.session?.summary).toEqual({
        itemCount: 0,
        totalAmount: '0.00',
        overBudget: false,
      });

      const set = applyPendingOperations(
        snapshot,
        [op('BUDGET', { sessionId: 's1', budgetAmount: '70.00' })],
        factors,
      );

      expect(set.session?.budgetAmount).toBe('70.00');
      expect(set.session?.summary.remainingAmount).toBe('70.00');
    });

    it('prices 500 G at 27.80 per KG as the backend does', () => {
      const result = applyPendingOperations(
        session(),
        [
          add(
            'l1',
            {},
            {
              quantity: '500',
              unit: 'G',
              priceAmount: '27.80',
              priceUnit: 'KG',
            },
          ),
        ],
        factors,
      );

      expect(result.session?.items[0].lineTotal).toBe('13.90');
      expect(result.totalsExact).toBe(true);
    });

    it('summarizes a budget of 200.50 with two lines of 55.60', () => {
      const result = applyPendingOperations(
        session({ budgetAmount: '200.50' }),
        [
          add('l1', {}, { priceAmount: '55.60' }),
          add('l2', {}, { priceAmount: '55.60' }),
        ],
        factors,
      );

      expect(result.session?.summary).toEqual({
        itemCount: 2,
        totalAmount: '111.20',
        remainingAmount: '89.30',
        budgetUsedPercent: 55,
        overBudget: false,
      });
    });

    it('keeps the server total for lines it already priced', () => {
      const result = applyPendingOperations(
        session({ items: [line('l1', { lineTotal: '7.77' })] }),
        [add('l2', {}, { priceAmount: '1.00' })],
        factors,
      );

      expect(result.session?.summary.totalAmount).toBe('8.77');
    });

    it('keeps the count and the snapshot summary when the budget is unreadable', () => {
      const snapshot = session({
        budgetAmount: 'abc',
        items: [line('l1')],
        summary: {
          itemCount: 1,
          totalAmount: '10.00',
          remainingAmount: '5.00',
          budgetUsedPercent: 50,
          overBudget: false,
        },
      });
      const result = applyPendingOperations(snapshot, [add('l2')], factors);

      expect(result.session?.summary).toEqual({
        itemCount: 2,
        totalAmount: '10.00',
        remainingAmount: '5.00',
        budgetUsedPercent: 50,
        overBudget: false,
      });
      expect(result.totalsExact).toBe(false);
    });
  });
});
