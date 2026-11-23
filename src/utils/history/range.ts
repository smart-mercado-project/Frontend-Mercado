import { MONTHS } from '@/utils/format/date';

export type HistoryPreset = '7D' | '30D' | '3M' | '6M' | '1Y';

export type HistoryRange =
  | { kind: 'preset'; preset: HistoryPreset }
  | { kind: 'custom'; from: string; to: string };

export type HistoryRangeParams =
  { period: HistoryPreset } | { from: string; to: string };

export type CustomRangeError =
  'INVALID_DATE' | 'START_AFTER_END' | 'END_AFTER_TODAY' | 'RANGE_TOO_LARGE';

export const MAX_SERIES_BUCKETS = 60;

export const DEFAULT_HISTORY_RANGE: HistoryRange = {
  kind: 'preset',
  preset: '30D',
};

const PRESET_LABELS: Record<HistoryPreset, string> = {
  '7D': '7 dias',
  '30D': '30 dias',
  '3M': '3 meses',
  '6M': '6 meses',
  '1Y': '1 ano',
};

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function daysBetweenInclusive(from: string, to: string): number {
  return (
    (new Date(`${to}T00:00:00.000Z`).getTime() -
      new Date(`${from}T00:00:00.000Z`).getTime()) /
      (24 * 60 * 60 * 1000) +
    1
  );
}

export function countRangeBuckets(from: string, to: string): number {
  const days = daysBetweenInclusive(from, to);

  if (days <= 14) return days;
  if (days <= 120) {
    const weekdayOffset =
      (new Date(`${from}T00:00:00.000Z`).getUTCDay() + 6) % 7;

    return Math.ceil((weekdayOffset + days) / 7);
  }

  const [startYear, startMonth] = from.split('-').map(Number);
  const [endYear, endMonth] = to.split('-').map(Number);

  return (endYear - startYear) * 12 + endMonth - startMonth + 1;
}

function formatShortDate(value: string): string {
  const [, month, day] = value.split('-');

  return `${day}/${MONTHS[Number(month) - 1]}`;
}

export function rangeToParams(range: HistoryRange): HistoryRangeParams {
  return range.kind === 'preset'
    ? { period: range.preset }
    : { from: range.from, to: range.to };
}

export function validateCustomRange(
  from: string,
  to: string,
  today: string,
): CustomRangeError | null {
  if (![from, to, today].every(isValidDate)) return 'INVALID_DATE';
  if (from > to) return 'START_AFTER_END';
  if (to > today) return 'END_AFTER_TODAY';
  if (countRangeBuckets(from, to) > MAX_SERIES_BUCKETS) {
    return 'RANGE_TOO_LARGE';
  }

  return null;
}

export function formatRangeChip(range: HistoryRange): string {
  if (range.kind === 'preset') return PRESET_LABELS[range.preset];

  return `${formatShortDate(range.from)} – ${formatShortDate(range.to)}`;
}

export function historyRangeKey(range: HistoryRange): string {
  return range.kind === 'preset'
    ? `preset:${range.preset}`
    : `custom:${range.from}:${range.to}`;
}
