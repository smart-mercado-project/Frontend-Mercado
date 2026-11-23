import {
  getHistorySummary,
  getPurchase,
  listPurchases,
} from '@/services/domains/history';
import { api } from '@/services/http/api';

jest.mock('@/services/http/api', () => ({
  api: { get: jest.fn() },
}));

const mockApi = jest.mocked(api);

beforeEach(() => {
  jest.resetAllMocks();
});

describe('getHistorySummary', () => {
  it('requests the summary for the requested period', async () => {
    const response = {
      period: { preset: '30D', from: '2026-10-01', to: '2026-10-31' },
      currency: 'BRL',
      totalSpent: '832.40',
      purchaseCount: 3,
      changeFromPreviousPeriod: {
        currentTotalSpent: '832.40',
        previousTotalSpent: '900.00',
        differenceAmount: '-67.60',
        direction: 'DECREASED',
      },
      insights: { topCategories: [] },
    };
    mockApi.get.mockResolvedValue({ data: response });

    await expect(getHistorySummary()).resolves.toEqual(response);
    expect(mockApi.get).toHaveBeenCalledWith('/api/purchases/summary', {
      params: { period: '30D' },
    });
  });

  it('requests a summary for a custom range', async () => {
    mockApi.get.mockResolvedValue({ data: {} });

    await getHistorySummary({
      kind: 'custom',
      from: '2026-08-12',
      to: '2026-11-10',
    });

    expect(mockApi.get).toHaveBeenCalledWith('/api/purchases/summary', {
      params: { from: '2026-08-12', to: '2026-11-10' },
    });
  });
});

describe('listPurchases', () => {
  it('requests a period page and maps the complete pagination response', async () => {
    const purchase = {
      id: 'purchase-1',
      totalAmount: '80.00',
      budgetResult: {
        status: 'WITHIN_BUDGET',
        overBudget: false,
        amount: '80.00',
      },
    };
    mockApi.get.mockResolvedValue({
      data: { items: [purchase], page: 0, size: 100, total: 1 },
    });

    await expect(
      listPurchases({
        range: { kind: 'preset', preset: '30D' },
        page: 0,
        size: 100,
      }),
    ).resolves.toEqual({
      items: [purchase],
      page: 0,
      size: 100,
      total: 1,
    });
    expect(mockApi.get).toHaveBeenCalledWith('/api/purchases', {
      params: { period: '30D', page: 0, size: 100 },
    });
  });

  it('requests a custom date range without a period param', async () => {
    mockApi.get.mockResolvedValue({
      data: { items: [], page: 0, size: 100, total: 0 },
    });

    await listPurchases({
      range: { kind: 'custom', from: '2026-08-12', to: '2026-11-10' },
      page: 0,
      size: 100,
    });

    expect(mockApi.get).toHaveBeenCalledWith('/api/purchases', {
      params: { from: '2026-08-12', to: '2026-11-10', page: 0, size: 100 },
    });
  });
});

describe('getPurchase', () => {
  it('requests the receipt by id and maps optional detail fields', async () => {
    const response = {
      id: 'purchase-1',
      sessionId: 'session-1',
      completedAt: '2026-10-27T15:00:00Z',
      currency: 'BRL',
      budgetAmount: null,
      totalAmount: '80.00',
      remainingAmount: null,
      lineCount: 1,
      budgetResult: null,
      shoppingListName: 'Compra semanal',
      lines: [
        {
          id: 'line-1',
          name: 'Arroz',
          quantity: '1',
          unit: 'PACKAGE',
          priceAmount: '80.00',
          lineTotal: '80.00',
        },
      ],
      checklist: null,
    };
    mockApi.get.mockResolvedValue({ data: response });

    await expect(getPurchase('purchase-1')).resolves.toEqual({
      ...response,
      budgetResult: undefined,
      checklist: undefined,
    });
    expect(mockApi.get).toHaveBeenCalledWith('/api/purchases/purchase-1');
  });
});
