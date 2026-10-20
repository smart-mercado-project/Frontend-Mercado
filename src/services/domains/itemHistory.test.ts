import { listItemHistory } from '@/services/domains/itemHistory';
import { api } from '@/services/http/api';

jest.mock('@/services/http/api', () => ({
  api: {
    get: jest.fn(),
  },
}));

const mockApi = jest.mocked(api);

beforeEach(() => {
  jest.resetAllMocks();
});

describe('listItemHistory', () => {
  it('sends the search, ordering, and limit to the history endpoint', async () => {
    mockApi.get.mockResolvedValue({ data: { items: [] } });

    await listItemHistory({ q: 'cafe', sort: 'frequent', limit: 12 });

    expect(mockApi.get).toHaveBeenCalledWith('/api/me/item-history', {
      params: { q: 'cafe', sort: 'frequent', limit: 12 },
    });
  });

  it('uses endpoint defaults and normalizes nullable fields', async () => {
    mockApi.get.mockResolvedValue({
      data: {
        items: [
          {
            skuId: 'sku-cafe',
            name: 'Café',
            brand: null,
            variant: null,
            packageContent: null,
            lastPrice: {
              amount: '12.50',
              unit: 'PACKAGE',
              observedAt: '2026-10-12T10:00:00.000Z',
            },
            timesPurchased: 2,
            lastPurchasedAt: '2026-10-12T10:00:00.000Z',
          },
        ],
      },
    });

    const [item] = await listItemHistory();

    expect(mockApi.get).toHaveBeenCalledWith('/api/me/item-history', {
      params: { q: '', sort: 'recent', limit: 20 },
    });
    expect(item).toMatchObject({
      skuId: 'sku-cafe',
      name: 'Café',
      brand: undefined,
      variant: undefined,
      packageContent: undefined,
    });
  });
});
