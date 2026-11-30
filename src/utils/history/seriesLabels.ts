import type {
  SpendingSeries,
  SpendingSeriesBucket,
  SpendingSeriesGranularity,
} from '@/services/domains/spendingSeries';
import { formatBRL, toCents } from '@/utils/format/money';
import { MONTHS } from '@/utils/format/date';
import { formatRangeChip } from '@/utils/history/range';

function dateParts(value: string): { day: string; month: string } {
  const [, month, day] = value.split('-');

  return { day, month: MONTHS[Number(month) - 1] };
}

export function formatBucketAxisLabel(
  bucket: Pick<SpendingSeriesBucket, 'start' | 'end'>,
  granularity: SpendingSeriesGranularity,
): string {
  const start = dateParts(bucket.start);
  const end = dateParts(bucket.end);

  if (granularity === 'DAY') {
    return `${start.day}/${bucket.start.slice(5, 7)}`;
  }

  if (granularity === 'WEEK') {
    return start.month === end.month
      ? `${Number(start.day)}–${Number(end.day)}/${start.month}`
      : `${Number(start.day)}/${start.month}–${Number(end.day)}/${end.month}`;
  }

  return `${start.month}/${bucket.start.slice(2, 4)}`;
}

/**
 * The short label under a bar. Weeks show only their first day, since the
 * full range does not fit under a narrow bar; the selection card and the
 * screen reader summary still read the whole interval.
 */
export function formatBucketTick(
  bucket: Pick<SpendingSeriesBucket, 'start' | 'end'>,
  granularity: SpendingSeriesGranularity,
): string {
  if (granularity !== 'WEEK') return formatBucketAxisLabel(bucket, granularity);

  const start = dateParts(bucket.start);

  return `${Number(start.day)}/${start.month}`;
}

function inferredGranularity(
  bucket: SpendingSeriesBucket,
): SpendingSeriesGranularity {
  const duration =
    (new Date(`${bucket.end}T00:00:00.000Z`).getTime() -
      new Date(`${bucket.start}T00:00:00.000Z`).getTime()) /
    (24 * 60 * 60 * 1000);

  return duration === 0 ? 'DAY' : duration <= 7 ? 'WEEK' : 'MONTH';
}

export function bucketSummary(
  bucket: SpendingSeriesBucket,
  granularity = inferredGranularity(bucket),
): string {
  const label = formatBucketAxisLabel(bucket, granularity);

  return `${label}: ${formatBRL(bucket.totalSpent)} em ${bucket.purchaseCount} ${
    bucket.purchaseCount === 1 ? 'compra' : 'compras'
  }`;
}

export function buildChartA11ySummary(series: SpendingSeries): string {
  const range = formatRangeChip({
    kind: 'custom',
    from: series.from,
    to: series.to,
  });
  const peak = series.buckets.reduce<SpendingSeriesBucket | undefined>(
    (highest, bucket) => {
      const amount = toCents(bucket.totalSpent);
      const highestAmount = highest ? toCents(highest.totalSpent) : null;

      return amount !== null &&
        (highestAmount === null || amount > highestAmount)
        ? bucket
        : highest;
    },
    undefined,
  );
  const peakText = peak
    ? bucketSummary(peak, series.granularity)
    : 'sem compras';

  return `Total gasto de ${formatBRL(series.totalSpent)} no período ${range}. Maior gasto: ${peakText}. Média por intervalo: ${formatBRL(series.averagePerBucket)}.`;
}
