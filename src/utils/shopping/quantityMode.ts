import { UNIT_CODES } from '@/services/domains/referenceData';

/**
 * How a line is counted, read from its unit: packages or loose items counted
 * one by one (`count`), a weight sold by the kilo (`weight`), or another unit
 * an older line was saved in (`other`), kept as it is.
 */
export type QuantityMode = 'count' | 'weight' | 'other';

export function quantityModeOf(unit: string): QuantityMode {
  if (unit === UNIT_CODES.kilogram) return 'weight';
  if (unit === UNIT_CODES.package || unit === UNIT_CODES.unit) return 'count';

  return 'other';
}
