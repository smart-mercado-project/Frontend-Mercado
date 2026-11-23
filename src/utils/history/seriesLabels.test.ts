import type { SpendingSeriesBucket } from '@/services/domains/spendingSeries';
import {
  bucketSummary,
  buildChartA11ySummary,
  formatBucketAxisLabel,
  formatBucketTick,
} from '@/utils/history/seriesLabels';

const bucket = (start: string, end = start): SpendingSeriesBucket => ({
  start,
  end,
  totalSpent: '125.50',
  purchaseCount: 2,
  partial: false,
});

describe('formatBucketAxisLabel', () => {
  it('formats daily labels', () => {
    expect(formatBucketAxisLabel(bucket('2026-11-12'), 'DAY')).toBe('12/11');
  });

  it('formats weekly labels within and across months', () => {
    expect(
      formatBucketAxisLabel(bucket('2026-11-12', '2026-11-18'), 'WEEK'),
    ).toBe('12–18/nov');
    expect(
      formatBucketAxisLabel(bucket('2026-10-28', '2026-11-03'), 'WEEK'),
    ).toBe('28/out–3/nov');
  });

  it('formats monthly labels with the year, so 1Y tells two Novembers apart', () => {
    expect(
      formatBucketAxisLabel(bucket('2025-11-01', '2025-11-30'), 'MONTH'),
    ).toBe('nov/25');
    expect(
      formatBucketAxisLabel(bucket('2026-11-01', '2026-11-30'), 'MONTH'),
    ).toBe('nov/26');
  });
});

describe('formatBucketTick', () => {
  it('labels a week under its bar by its first day only', () => {
    expect(formatBucketTick(bucket('2026-10-28', '2026-11-03'), 'WEEK')).toBe(
      '28/out',
    );
    expect(formatBucketTick(bucket('2026-11-01', '2026-11-30'), 'MONTH')).toBe(
      'nov/26',
    );
  });
});

describe('series summaries', () => {
  it('formats a tapped bucket summary', () => {
    expect(bucketSummary(bucket('2026-11-12'))).toBe(
      '12/11: R$\u00a0125,50 em 2 compras',
    );
  });

  it('builds a Portuguese accessibility summary with total, range, peak, and average', () => {
    const series = {
      from: '2026-08-12',
      to: '2026-11-10',
      timeZone: 'America/Sao_Paulo',
      granularity: 'WEEK' as const,
      currency: 'BRL' as const,
      totalSpent: '300.00',
      averagePerBucket: '100.00',
      enoughData: true,
      buckets: [
        {
          start: '2026-08-12',
          end: '2026-08-16',
          totalSpent: '80.00',
          purchaseCount: 2,
          partial: true,
        },
        {
          start: '2026-08-17',
          end: '2026-08-23',
          totalSpent: '220.00',
          purchaseCount: 4,
          partial: false,
        },
      ],
    };

    expect(buildChartA11ySummary(series)).toBe(
      'Total gasto de R$\u00a0300,00 no período 12/ago – 10/nov. Maior gasto: 17–23/ago: R$\u00a0220,00 em 4 compras. Média por intervalo: R$\u00a0100,00.',
    );
  });
});
