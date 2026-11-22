import type { Quantity } from '@/services/domains/catalog';
import type {
  BudgetResult,
  PurchaseChecklistItem,
  PurchaseLine,
  PurchaseResponse,
} from '@/services/domains/shopping';
import { api } from '@/services/http/api';

export type { BudgetResult, PurchaseChecklistItem, PurchaseLine };
export type HistoryPurchase = PurchaseResponse;

export type HistoryTopCategory = {
  categoryId?: string;
  categoryName: string;
  categoryPath?: string;
  uncategorized: boolean;
  itemCount: number;
  amount: string;
  /** A share such as '50.00': the API writes every decimal as a string. */
  sharePercent: string;
};

export type HistorySpendingChange = {
  currentTotalSpent: string;
  previousTotalSpent: string;
  differenceAmount: string;
  /** A signed percentage such as '91.80', absent when the previous total is 0. */
  changePercent?: string;
  direction: 'INCREASED' | 'DECREASED' | 'UNCHANGED';
};

export type HistorySummary = {
  period: {
    preset: string;
    from: string;
    to: string;
    previousFrom?: string;
    previousTo?: string;
  };
  currency: string;
  totalSpent: string;
  averagePerPurchase?: string;
  totalItems?: number;
  monthlySeries?: unknown[];
  purchaseCount: number;
  changeFromPreviousPeriod: HistorySpendingChange;
  insights: {
    spendingChange?: HistorySpendingChange;
    topCategories: HistoryTopCategory[];
    largestPriceIncrease?: {
      skuId?: string;
      name: string;
      brand?: string;
      variant?: string;
      packageContent?: Quantity;
      priceUnit: string;
      earlierPriceAmount: string;
      earlierObservedAt: string;
      laterPriceAmount: string;
      laterObservedAt: string;
      increaseAmount: string;
      increasePercent?: string;
    };
  };
};

export type HistoryListResponse = {
  items: HistoryPurchase[];
  page: number;
  size: number;
  total: number;
};

export async function getHistorySummary(
  period = '30D',
): Promise<HistorySummary> {
  const { data } = await api.get<HistorySummary>('/api/purchases/summary', {
    params: { period },
  });

  return data;
}

export async function listPurchases({
  period = '30D',
  page = 0,
  size = 100,
}: {
  period?: string;
  page?: number;
  size?: number;
} = {}): Promise<HistoryListResponse> {
  const { data } = await api.get<HistoryListResponse>('/api/purchases', {
    params: { period, page, size },
  });

  return {
    items: data.items ?? [],
    page: data.page ?? page,
    size: data.size ?? size,
    total: data.total ?? 0,
  };
}

export async function getPurchase(id: string): Promise<HistoryPurchase> {
  const { data } = await api.get<HistoryPurchase>(`/api/purchases/${id}`);

  return {
    ...data,
    budgetResult: data.budgetResult ?? undefined,
    lines: data.lines ?? [],
    checklist: data.checklist ?? undefined,
  };
}
