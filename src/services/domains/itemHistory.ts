import type { Quantity } from '@/services/domains/catalog';
import { api } from '@/services/http/api';

export type ItemHistoryParams = {
  q?: string;
  sort?: 'recent' | 'frequent';
  limit?: number;
};

export type ItemHistoryEntry = {
  /** Null for lines that were typed in by hand. */
  skuId: string | null;
  name: string;
  brand?: string;
  variant?: string;
  packageContent?: Quantity;
  /** A dated reference, never a current shelf price. */
  lastPrice: { amount: string; unit: string; observedAt: string };
  timesPurchased: number;
  lastPurchasedAt: string;
};

type ItemHistoryResponse = {
  items: (Omit<ItemHistoryEntry, 'brand' | 'variant' | 'packageContent'> & {
    brand: string | null;
    variant: string | null;
    packageContent: Quantity | null;
  })[];
};

export async function listItemHistory({
  q,
  sort = 'recent',
  limit = 20,
}: ItemHistoryParams = {}): Promise<ItemHistoryEntry[]> {
  const { data } = await api.get<ItemHistoryResponse>('/api/me/item-history', {
    params: { q: q?.trim() || undefined, sort, limit },
  });

  return data.items.map((item) => ({
    ...item,
    brand: item.brand ?? undefined,
    variant: item.variant ?? undefined,
    packageContent: item.packageContent ?? undefined,
  }));
}
