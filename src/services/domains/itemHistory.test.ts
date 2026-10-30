import { listItemHistory } from '@/services/domains/itemHistory';
import { api } from '@/services/http/api';

jest.mock('@/services/http/api', () => ({
  api: {
    get: jest.fn(),
  },
}));

const mockApi = jest.mocked(api);
const observedAt = '2026-10-12T10:00:00.000Z';

beforeEach(() => {
  jest.resetAllMocks();
});

describe('listItemHistory', () => {
  it('trims and sends the search, ordering, and limit', async () => {
    mockApi.get.mockResolvedValue({ data: { items: [] } });

    await listItemHistory({ q: ' cafe ', sort: 'frequent', limit: 12 });

    expect(mockApi.get).toHaveBeenCalledWith('/api/me/item-history', {
      params: { q: 'cafe', sort: 'frequent', limit: 12 },
    });
  });

  it('sends undefined search and the endpoint defaults when omitted', async () => {
    mockApi.get.mockResolvedValue({ data: { items: [] } });

    await listItemHistory();

    expect(mockApi.get).toHaveBeenCalledWith('/api/me/item-history', {
      params: { q: undefined, sort: 'recent', limit: 20 },
    });
  });

  it('normalizes nullable identity fields and preserves the server history data', async () => {
    mockApi.get.mockResolvedValue({
      data: {
        items: [
          {
            skuId: null,
            name: 'Café',
            brand: null,
            variant: null,
            packageContent: null,
            lastPrice: {
              amount: '12.50',
              unit: 'PACKAGE',
              observedAt,
            },
            timesPurchased: 2,
            lastPurchasedAt: observedAt,
          },
        ],
      },
    });

    const [item] = await listItemHistory();

    expect(item).toEqual({
      skuId: null,
      name: 'Café',
      brand: undefined,
      variant: undefined,
      packageContent: undefined,
      lastPrice: {
        amount: '12.50',
        unit: 'PACKAGE',
        observedAt,
      },
      timesPurchased: 2,
      lastPurchasedAt: observedAt,
    });
  });

  it('preserves package contents and the last-price observation date', async () => {
    mockApi.get.mockResolvedValue({
      data: {
        items: [
          {
            skuId: 'sku-cafe',
            name: 'Café',
            brand: 'Pilão',
            variant: 'Extraforte',
            packageContent: { quantity: '500', unit: 'G' },
            lastPrice: {
              amount: '12.50',
              unit: 'PACKAGE',
              observedAt,
            },
            timesPurchased: 2,
            lastPurchasedAt: observedAt,
          },
        ],
      },
    });

    const [item] = await listItemHistory();

    expect(item.skuId).toBe('sku-cafe');
    expect(item.packageContent).toEqual({ quantity: '500', unit: 'G' });
    expect(item.lastPrice.observedAt).toBe(observedAt);
  });
});
