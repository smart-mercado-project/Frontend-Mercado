import {
  listAlternatives,
  substituteCartItem,
} from '@/services/domains/comparison';
import { api } from '@/services/http/api';
import type { CartItem } from '@/services/domains/shopping';

jest.mock('@/services/http/api', () => ({
  api: { post: jest.fn() },
}));

const mockApi = jest.mocked(api);

const item: CartItem = {
  id: 'item-1',
  skuId: 'sku-cafe',
  name: 'Café torrado e moído',
  brand: 'Pilão',
  variant: 'Extraforte',
  packageContent: { quantity: '500.000000', unit: 'G' },
  quantity: '3.000000',
  unit: 'PACKAGE',
  priceAmount: '13.90',
  lineTotal: '41.70',
  comparablePrice: { amount: '27.80', unit: 'KG' },
  addedAt: '2026-10-18T10:00:00Z',
  updatedAt: '2026-10-18T10:00:00Z',
};

beforeEach(() => {
  jest.resetAllMocks();
});

describe('listAlternatives', () => {
  it('answers with options built around the line being compared', async () => {
    const alternatives = await listAlternatives(item);

    expect(alternatives.length).toBeGreaterThan(1);
    for (const alternative of alternatives) {
      expect(alternative.name).toBe(item.name);
      expect(alternative.unit).toBe(item.unit);
    }
  });

  it('dates every price, since none of them claims stock today', async () => {
    const alternatives = await listAlternatives(item);

    for (const alternative of alternatives) {
      expect(Number.isNaN(Date.parse(alternative.price.observedAt))).toBe(
        false,
      );
    }
  });

  it('varies the package size with the price, so the rate holds up', async () => {
    const alternatives = await listAlternatives(item);

    for (const alternative of alternatives) {
      const quantity = Number(alternative.packageContent?.quantity);
      const rate = (Number(alternative.price.amount) / quantity) * 1000; // 500 g → per kg

      expect(rate).toBeCloseTo(Number(alternative.comparablePrice?.amount), 1);
    }
  });

  it('ranks the cheapest package first', async () => {
    const prices = (await listAlternatives(item)).map((alternative) =>
      Number(alternative.price.amount),
    );

    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
  });

  it('states the difference against the line, negative when it saves', async () => {
    const alternatives = await listAlternatives(item);
    const saving = alternatives.find(
      (alternative) => Number(alternative.comparableDifference?.amount) < 0,
    );

    expect(saving).toBeDefined();
    expect(saving?.comparableDifference?.percent).toBeLessThan(0);
  });

  it('omits the difference when the line has no comparable price', async () => {
    const alternatives = await listAlternatives({
      ...item,
      comparablePrice: undefined,
    });

    for (const alternative of alternatives) {
      expect(alternative.comparableDifference).toBeUndefined();
      expect(alternative.comparablePrice).toBeUndefined();
    }
  });
});

describe('substituteCartItem', () => {
  const alternative = {
    id: 'alt-1',
    name: 'Café torrado e moído',
    brand: 'Marca própria',
    unit: 'PACKAGE',
    price: { amount: '11.40', observedAt: '2026-10-15T10:00:00Z' },
    comparablePrice: { amount: '22.80', unit: 'KG' },
  };

  it('replaces the line through the API the backend already exposes', async () => {
    mockApi.post.mockResolvedValue({ data: { id: 'session-1' } });

    await substituteCartItem('session-1', item, alternative);

    expect(mockApi.post).toHaveBeenCalledWith(
      '/api/shopping-sessions/session-1/cart-items/item-1/substitutions',
      expect.objectContaining({
        replacement: expect.objectContaining({
          name: 'Café torrado e moído',
          brand: 'Marca própria',
          priceAmount: '11.40',
        }),
      }),
    );
  });

  it('records the swap as the shopper choice, with a typed price', async () => {
    mockApi.post.mockResolvedValue({ data: { id: 'session-1' } });

    await substituteCartItem('session-1', item, alternative);

    const sent = mockApi.post.mock.calls[0][1] as {
      replacement: { entryMethod: string; priceSource: string };
    };

    expect(sent.replacement.entryMethod).toBe('MANUAL');
    expect(sent.replacement.priceSource).toBe('MANUAL');
  });

  it('keeps how much the shopper is buying: only the product changes', async () => {
    mockApi.post.mockResolvedValue({ data: { id: 'session-1' } });

    await substituteCartItem('session-1', item, alternative);

    const sent = mockApi.post.mock.calls[0][1] as {
      replacement: { quantity: string; unit: string };
    };

    expect(sent.replacement.quantity).toBe('3.000000');
    expect(sent.replacement.unit).toBe('PACKAGE');
  });

  it('returns the session the API answered, totals included', async () => {
    const session = { id: 'session-1', summary: { totalAmount: '34.20' } };
    mockApi.post.mockResolvedValue({ data: session });

    await expect(
      substituteCartItem('session-1', item, alternative),
    ).resolves.toBe(session);
  });
});
