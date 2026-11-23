import { keepPreviousData, useQuery } from '@tanstack/react-query';

import {
  getHistorySummary,
  getPurchase,
  listPurchases,
  type HistoryPurchase,
  type HistorySummary,
  type HistoryListResponse,
} from '@/services/domains/history';
import {
  getSpendingSeries,
  type SpendingSeries,
} from '@/services/domains/spendingSeries';
import type { HistoryRange } from '@/utils/history/range';
import { DEFAULT_HISTORY_RANGE, historyRangeKey } from '@/utils/history/range';

export const historySummaryKey = (
  range: HistoryRange = DEFAULT_HISTORY_RANGE,
) => ['history', 'summary', historyRangeKey(range)] as const;
export const historyPurchasesKey = (
  range: HistoryRange = DEFAULT_HISTORY_RANGE,
) => ['history', 'purchases', historyRangeKey(range)] as const;
export const historySpendingSeriesKey = (
  range: HistoryRange = DEFAULT_HISTORY_RANGE,
) => ['history', 'spending-series', historyRangeKey(range)] as const;
export const historyPurchaseKey = (id: string) =>
  ['history', 'purchase', id] as const;

export function useHistorySummary(range: HistoryRange = DEFAULT_HISTORY_RANGE) {
  return useQuery<HistorySummary>({
    queryKey: historySummaryKey(range),
    queryFn: () => getHistorySummary(range),
    placeholderData: keepPreviousData,
    retry: 1,
  });
}

export function useHistoryPurchases(
  range: HistoryRange = DEFAULT_HISTORY_RANGE,
) {
  return useQuery<HistoryListResponse>({
    queryKey: historyPurchasesKey(range),
    queryFn: () => listPurchases({ range, page: 0, size: 100 }),
    placeholderData: keepPreviousData,
    retry: 1,
  });
}

export function useSpendingSeries(range: HistoryRange) {
  return useQuery<SpendingSeries>({
    queryKey: historySpendingSeriesKey(range),
    queryFn: () => getSpendingSeries(range),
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
