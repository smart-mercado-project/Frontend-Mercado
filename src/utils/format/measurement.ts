import type { Quantity } from '@/services/domains/catalog';
import type { MeasurementUnit } from '@/services/domains/referenceData';
import { formatStoredDecimal } from '@/utils/format/number';

/**
 * The API identifies a unit by code, so 'PACKAGE' is what a line carries and
 * 'pacote' is what a shopper reads. Without the reference list the code is
 * all there is to show, lowercased so it never shouts.
 */
export function unitSymbol(code: string, units: MeasurementUnit[]): string {
  return units.find((unit) => unit.code === code)?.symbol ?? code.toLowerCase();
}

/**
 * Units written as words agree in number; the abbreviations do not, since
 * nobody writes '2 kgs'. Only the codes spelled out need an entry here.
 */
const PLURALS: Record<string, string> = {
  PACKAGE: 'pacotes',
};

/** A stored amount as the shopper reads it: '500.000000' and 'G' is '500 g'. */
export function describeQuantity(
  quantity: string,
  unitCode: string,
  units: MeasurementUnit[],
): string {
  const amount = formatStoredDecimal(quantity);
  const plural = Number(quantity) !== 1 ? PLURALS[unitCode] : undefined;

  return `${amount} ${plural ?? unitSymbol(unitCode, units)}`;
}

/** The same for package contents, which a product may simply not have. */
export function describePackage(
  content: Quantity | undefined,
  units: MeasurementUnit[],
): string | null {
  return content
    ? describeQuantity(content.quantity, content.unit, units)
    : null;
}
