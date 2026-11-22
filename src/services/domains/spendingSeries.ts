import { z } from 'zod';

import { env } from '@/config/env';
import { api } from '@/services/http/api';
import { centsToAmount, toCents } from '@/utils/format/money';
import type { HistoryPreset, HistoryRange } from '@/utils/history/range';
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

type MockOptions = { enoughData?: boolean; today?: string };

function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function localToday(): string {
  const date = new Date();

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function fromISODate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function addDays(date: Date, count: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + count);

  return result;
}

function startOfMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function endOfMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0));
}

function monthsBefore(date: Date, months: number): Date {
  const targetMonth = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - months, 1),
  );
  const day = Math.min(date.getUTCDate(), endOfMonth(targetMonth).getUTCDate());

  return new Date(
    Date.UTC(targetMonth.getUTCFullYear(), targetMonth.getUTCMonth(), day),
  );
}

function periodBounds(preset: HistoryPreset, today: string): [string, string] {
  const end = fromISODate(today);

  if (preset === '7D' || preset === '30D') {
    const days = preset === '7D' ? 7 : 30;

    return [toISODate(addDays(end, 1 - days)), today];
  }

  const months = preset === '3M' ? 3 : preset === '6M' ? 6 : 12;
  const start = monthsBefore(end, months);

  return [toISODate(start), today];
}

function daysBetweenInclusive(from: string, to: string): number {
  return (
    (fromISODate(to).getTime() - fromISODate(from).getTime()) /
      (24 * 60 * 60 * 1000) +
    1
  );
}

function granularityForRange(
  from: string,
  to: string,
): SpendingSeriesGranularity {
  const days = daysBetweenInclusive(from, to);

  return days <= 14 ? 'DAY' : days <= 120 ? 'WEEK' : 'MONTH';
}

function bucketRanges(
  from: string,
  to: string,
  granularity: SpendingSeriesGranularity,
): { start: string; end: string; partial: boolean }[] {
  const first = fromISODate(from);
  const last = fromISODate(to);
  const buckets: { start: string; end: string; partial: boolean }[] = [];

  if (granularity === 'DAY') {
    for (let date = first; date <= last; date = addDays(date, 1)) {
      const iso = toISODate(date);
      buckets.push({ start: iso, end: iso, partial: false });
    }

    return buckets;
  }

  if (granularity === 'WEEK') {
    const firstWeekday = (first.getUTCDay() + 6) % 7;
    for (
      let naturalStart = addDays(first, -firstWeekday);
      naturalStart <= last;
      naturalStart = addDays(naturalStart, 7)
    ) {
      const naturalEnd = addDays(naturalStart, 6);
      const start = naturalStart < first ? first : naturalStart;
      const end = naturalEnd > last ? last : naturalEnd;

      buckets.push({
        start: toISODate(start),
        end: toISODate(end),
        partial:
          start.getTime() !== naturalStart.getTime() ||
          end.getTime() !== naturalEnd.getTime(),
      });
    }

    return buckets;
  }

  for (
    let naturalStart = startOfMonth(first);
    naturalStart <= last;
    naturalStart = new Date(
      Date.UTC(
        naturalStart.getUTCFullYear(),
        naturalStart.getUTCMonth() + 1,
        1,
      ),
    )
  ) {
    const naturalEnd = endOfMonth(naturalStart);
    const start = naturalStart < first ? first : naturalStart;
    const end = naturalEnd > last ? last : naturalEnd;

    buckets.push({
      start: toISODate(start),
      end: toISODate(end),
      partial:
        start.getTime() !== naturalStart.getTime() ||
        end.getTime() !== naturalEnd.getTime(),
    });
  }

  return buckets;
}

export function createMockSpendingSeries(
  range: HistoryRange,
  options: MockOptions = {},
): SpendingSeries {
  const [from, to] =
    range.kind === 'custom'
      ? [range.from, range.to]
      : periodBounds(range.preset, options.today ?? localToday());
  const granularity = granularityForRange(from, to);
  const buckets = bucketRanges(from, to, granularity).map((bucket, index) => {
    const cents = 7_500 + ((index * 1_731 + 593) % 9_000);

    return {
      ...bucket,
      totalSpent: centsToAmount(cents),
      purchaseCount: (index % 4) + 1,
    };
  });
  const totalCents = buckets.reduce(
    (sum, bucket) => sum + (toCents(bucket.totalSpent) ?? 0),
    0,
  );
  const averageCents =
    buckets.length === 0
      ? 0
      : Math.floor(
          (totalCents + Math.floor(buckets.length / 2)) / buckets.length,
        );

  return spendingSeriesSchema.parse({
    from,
    to,
    timeZone:
      Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo',
    granularity,
    currency: 'BRL',
    totalSpent: centsToAmount(totalCents),
    averagePerBucket: centsToAmount(averageCents),
    enoughData: options.enoughData ?? true,
    buckets,
  });
}

export async function getSpendingSeries(
  range: HistoryRange,
): Promise<SpendingSeries> {
  if (env.spendingSeriesMock) {
    return createMockSpendingSeries(range);
  }

  const { data } = await api.get<unknown>('/api/purchases/spending-series', {
    params: rangeToParams(range),
  });

  return spendingSeriesSchema.parse(data);
}
