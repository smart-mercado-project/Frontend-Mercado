import {
  DEFAULT_HISTORY_RANGE,
  formatRangeChip,
  historyRangeKey,
  rangeToParams,
  MAX_SERIES_BUCKETS,
  countRangeBuckets,
  validateCustomRange,
} from '@/utils/history/range';

describe('history ranges', () => {
  it('defaults to the 30-day preset', () => {
    expect(DEFAULT_HISTORY_RANGE).toEqual({ kind: 'preset', preset: '30D' });
  });

  it('maps preset and custom ranges to API params', () => {
    expect(rangeToParams({ kind: 'preset', preset: '3M' })).toEqual({
      period: '3M',
    });
    expect(
      rangeToParams({
        kind: 'custom',
        from: '2026-08-12',
        to: '2026-11-10',
      }),
    ).toEqual({ from: '2026-08-12', to: '2026-11-10' });
  });

  it('validates custom date order and the latest allowed date', () => {
    expect(validateCustomRange('2026-08-12', '2026-11-10', '2026-11-10')).toBe(
      null,
    );
    expect(validateCustomRange('2026-11-11', '2026-11-10', '2026-11-10')).toBe(
      'START_AFTER_END',
    );
    expect(validateCustomRange('2026-11-10', '2026-11-11', '2026-11-10')).toBe(
      'END_AFTER_TODAY',
    );
    expect(validateCustomRange('2026-02-30', '2026-03-01', '2026-03-01')).toBe(
      'INVALID_DATE',
    );
  });

  it('blocks custom ranges that exceed 60 monthly buckets', () => {
    const from = '2020-01-15';
    const to = '2026-11-10';

    expect(countRangeBuckets(from, to)).toBeGreaterThan(MAX_SERIES_BUCKETS);
    expect(validateCustomRange(from, to, '2026-11-10')).toBe('RANGE_TOO_LARGE');
    expect(validateCustomRange('2021-12-01', to, '2026-11-10')).toBeNull();
  });

  it('formats readable chips and stable query keys', () => {
    const preset = { kind: 'preset', preset: '30D' } as const;
    const custom = {
      kind: 'custom',
      from: '2026-08-12',
      to: '2026-11-10',
    } as const;

    expect(formatRangeChip(preset)).toBe('30 dias');
    expect(formatRangeChip(custom)).toBe('12/ago – 10/nov');
    expect(historyRangeKey(preset)).toBe('preset:30D');
    expect(historyRangeKey(custom)).toBe('custom:2026-08-12:2026-11-10');
  });
});
