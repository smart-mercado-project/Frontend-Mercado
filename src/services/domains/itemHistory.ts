import { api } from '@/services/http/api';

export interface ItemHistoryParams {
  q?: string;
  sort?: 'recent' | 'frequent';
  limit?: number;
}

export interface ItemHistoryEntry {
  skuId: string;
  name: string;
  brand?: string;
  variant?: string;
  packageContent?: string;
  lastPrice: {
    amount: string;
    unit: string;
    observedAt: string;
  };
  timesPurchased: number;
  lastPurchasedAt: string;
}

export async function listItemHistory(
  params: ItemHistoryParams = {},
): Promise<ItemHistoryEntry[]> {
  const { q = '', sort = 'recent', limit = 20 } = params;

  const response = await api.get('/api/me/item-history', {
    params: { q, sort, limit },
  });

  const rawItems = response.data?.items ?? [];

  return rawItems.map((item: any) => ({
    skuId: item.skuId,
    name: item.name,
    brand: item.brand ?? undefined,
    variant: item.variant ?? undefined,
    packageContent: item.packageContent ?? undefined,
    lastPrice: {
      amount: String(item.lastPrice?.amount ?? '0'),
      unit: item.lastPrice?.unit ?? 'UNIT',
      observedAt: item.lastPrice?.observedAt ?? new Date().toISOString(),
    },
    timesPurchased: item.timesPurchased ?? 1,
    lastPurchasedAt: item.lastPurchasedAt ?? new Date().toISOString(),
  }));
}
