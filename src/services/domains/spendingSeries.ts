import { z } from 'zod';

import { api } from '@/services/http/api';
import type { HistoryRange } from '@/utils/history/range';
import { rangeToParams } from '@/utils/history/range';

const amountSchema = z.string().regex(/^\d+(?:\.\d{1,2})?$/);
const isoDateSchema = z.iso.date();

export const spendingSeriesSchema = z.object({
  from: isoDateSchema,
  to: isoDateSchema,
  timeZone: z.string().min(1),
  granularity: z.enum(['DAY', 'WEEK', 'MONTH']),
  currency: z.literal('BRL'),
  totalSpent: amountSchema,
  averagePerBucket: amountSchema,
  enoughData: z.boolean(),
  buckets: z.array(
    z.object({
      start: isoDateSchema,
      end: isoDateSchema,
      partial: z.boolean(),
      totalSpent: amountSchema,
      purchaseCount: z.number().int().nonnegative(),
    }),
  ),
});

export type SpendingSeries = z.infer<typeof spendingSeriesSchema>;
export type SpendingSeriesBucket = SpendingSeries['buckets'][number];
export type SpendingSeriesGranularity = SpendingSeries['granularity'];

export async function getSpendingSeries(
  range: HistoryRange,
): Promise<SpendingSeries> {
  const { data } = await api.get<unknown>('/api/purchases/spending-series', {
    params: rangeToParams(range),
  });

  return spendingSeriesSchema.parse(data);
}
