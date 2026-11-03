import type { CartItem, ChecklistItem } from '@/services/domains/shopping';
import {
  badgeFor,
  boughtFor,
  checklistItemForSku,
  checklistProgress,
  leftOut,
} from '@/utils/shopping/checklist';

const planned = (overrides: Partial<ChecklistItem> = {}): ChecklistItem => ({
  id: 'rice',
  name: 'Arroz agulhinha',
  plannedQuantity: '2.000000',
  plannedUnit: 'KG',
  status: 'PENDING',
  activeCartItemIds: [],
  ...overrides,
});

const line = (overrides: Partial<CartItem> = {}): CartItem =>
  ({
    id: 'line-1',
    name: 'Arroz',
    quantity: '1.000000',
    unit: 'KG',
    priceAmount: '5.00',
    lineTotal: '5.00',
    addedAt: '',
    updatedAt: '',
    sessionListItemId: 'rice',
    ...overrides,
  }) as CartItem;

describe('boughtFor', () => {
  it('adds up the lines in the planned unit', () => {
    expect(
      boughtFor(planned(), [line(), line({ id: 'line-2', quantity: '0.5' })]),
    ).toEqual({ kind: 'quantity', amount: 1.5 });
  });

  it('counts lines bought in another unit', () => {
    expect(boughtFor(planned(), [line({ unit: 'PACKAGE' })])).toEqual({
      kind: 'lines',
      count: 1,
    });
  });

  it('ignores lines bought for something else', () => {
    expect(
      boughtFor(planned(), [line({ sessionListItemId: 'coffee' })]),
    ).toEqual({ kind: 'quantity', amount: 0 });
  });
});

describe('badgeFor', () => {
  it('puts the shopper’s mark first', () => {
    expect(badgeFor(planned({ status: 'CHECKED' }), [])).toEqual({
      kind: 'checked',
    });
    expect(badgeFor(planned({ status: 'SKIPPED' }), [])).toEqual({
      kind: 'skipped',
    });
  });

  it('reads nothing in the cart as pending', () => {
    expect(badgeFor(planned(), [])).toEqual({ kind: 'pending' });
  });

  it('shows how much of the planned quantity is in', () => {
    expect(badgeFor(planned(), [line()])).toEqual({
      kind: 'partial',
      bought: 1,
      planned: 2,
    });
  });

  it('says it is in the cart once the plan is met, still unmarked', () => {
    expect(badgeFor(planned(), [line({ quantity: '2' })])).toEqual({
      kind: 'inCart',
    });
    expect(badgeFor(planned(), [line({ unit: 'PACKAGE' })])).toEqual({
      kind: 'inCart',
    });
  });
});

describe('checklistProgress', () => {
  it('is null for a purchase without a list', () => {
    expect(checklistProgress({ items: [], checklist: [] })).toBeNull();
    expect(checklistProgress({ items: [] })).toBeNull();
  });

  it('counts marked items and items in the cart, leaving skipped ones out', () => {
    expect(
      checklistProgress({
        items: [line()],
        checklist: [
          planned(),
          planned({ id: 'coffee', status: 'CHECKED' }),
          planned({ id: 'soap', status: 'SKIPPED' }),
          planned({ id: 'milk' }),
        ],
      }),
    ).toEqual({ total: 3, checked: 1, inCart: 1 });
  });
});

describe('leftOut', () => {
  it('lists what is neither in the cart, marked nor skipped', () => {
    const left = leftOut({
      items: [line()],
      checklist: [
        planned(),
        planned({ id: 'coffee', status: 'CHECKED' }),
        planned({ id: 'soap', status: 'SKIPPED' }),
        planned({ id: 'milk', name: 'Leite' }),
      ],
    });

    expect(left.map((item) => item.id)).toEqual(['milk']);
  });
});

describe('checklistItemForSku', () => {
  const checklist = [
    planned({ id: 'old', skuId: 'sku-1', status: 'CHECKED' }),
    planned({ id: 'new', skuId: 'sku-1' }),
    planned({ id: 'gone', skuId: 'sku-2', status: 'SKIPPED' }),
  ];

  it('joins a scanned product to the pending item it is planned as', () => {
    expect(checklistItemForSku(checklist, 'sku-1')?.id).toBe('new');
  });

  it('never joins a skipped item, nor a product off the list', () => {
    expect(checklistItemForSku(checklist, 'sku-2')).toBeUndefined();
    expect(checklistItemForSku(checklist, 'sku-9')).toBeUndefined();
    expect(checklistItemForSku(checklist, undefined)).toBeUndefined();
  });
});
