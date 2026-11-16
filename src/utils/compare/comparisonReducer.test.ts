import { comparisonReducer } from '@/utils/compare/comparisonReducer';
import type { CompareEntry } from '@/utils/compare/ranking';

const rice: CompareEntry = {
  id: 'rice',
  name: 'Arroz',
  price: '',
  packageQuantity: '5',
  packageUnit: 'KG',
  origin: 'barcode',
};

const started = comparisonReducer(null, {
  type: 'start',
  sessionId: 'session-1',
  entries: [rice],
});

describe('comparisonReducer', () => {
  it('starts with what it is given, for one purchase', () => {
    expect(started).toEqual({
      sessionId: 'session-1',
      entries: [rice],
      replacingItemId: undefined,
    });
  });

  it('adds, edits and removes products', () => {
    const added = comparisonReducer(started, {
      type: 'add',
      entry: { ...rice, id: 'beans', name: 'Feijão' },
    });
    const edited = comparisonReducer(added, {
      type: 'update',
      id: 'rice',
      patch: { price: '25,90' },
    });
    const removed = comparisonReducer(edited, { type: 'remove', id: 'beans' });

    expect(removed?.entries).toEqual([
      { ...rice, price: '25,90', touched: true },
    ]);
  });

  it('lets a late reading fill a price nobody touched', () => {
    const read = comparisonReducer(started, {
      type: 'update',
      id: 'rice',
      patch: { price: '25,90', readAmount: '25.90' },
      fromReading: true,
    });

    expect(read?.entries[0]).toMatchObject({ price: '25,90', touched: false });
  });

  it('never lets a late reading overwrite what the shopper typed', () => {
    const typed = comparisonReducer(started, {
      type: 'update',
      id: 'rice',
      patch: { price: '24,90' },
    });
    const late = comparisonReducer(typed, {
      type: 'update',
      id: 'rice',
      patch: { price: '25,90' },
      fromReading: true,
    });

    expect(late?.entries[0].price).toBe('24,90');
  });

  it('remembers the planned item the product taken counts for', () => {
    expect(
      comparisonReducer(started, { type: 'setListItem', listItemId: 'plan-1' })
        ?.listItemId,
    ).toBe('plan-1');
  });

  it('ends on clear, and nothing changes what is not there', () => {
    expect(comparisonReducer(started, { type: 'clear' })).toBeNull();
    expect(comparisonReducer(null, { type: 'add', entry: rice })).toBeNull();
  });
});
