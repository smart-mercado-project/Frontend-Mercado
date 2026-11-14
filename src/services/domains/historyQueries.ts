import { useQuery } from '@tanstack/react-query';

import {
  getHistorySummary,
  getPurchase,
  listPurchases,
  type HistoryPurchase,
  type HistorySummary,
  type HistoryListResponse,
} from '@/services/domains/history';

export const historySummaryKey = (period = '30D') =>
  ['history', 'summary', period] as const;
export const historyPurchasesKey = (period = '30D') =>
  ['history', 'purchases', period] as const;
export const historyPurchaseKey = (id: string) =>
  ['history', 'purchase', id] as const;

export function useHistorySummary(period = '30D') {
  return useQuery<HistorySummary>({
    queryKey: historySummaryKey(period),
    queryFn: () => getHistorySummary(period),
    retry: 1,
  });
}

export function useHistoryPurchases(period = '30D') {
  return useQuery<HistoryListResponse>({
    queryKey: historyPurchasesKey(period),
    queryFn: () => listPurchases({ period, page: 0, size: 100 }),
    retry: 1,
  });
}

export function usePurchaseDetail(id: string | undefined, enabled = true) {
  return useQuery<HistoryPurchase>({
    queryKey: historyPurchaseKey(id ?? 'missing'),
    queryFn: () => {
      if (!id) throw new Error('Purchase id is required');

      return getPurchase(id);
    },
    enabled: enabled && Boolean(id),
    retry: 1,
  });
}

export function invalidateHistory(queryClient: {
  invalidateQueries: (input: {
    queryKey: readonly unknown[];
  }) => Promise<unknown>;
}) {
  return queryClient.invalidateQueries({ queryKey: ['history'] });
}
