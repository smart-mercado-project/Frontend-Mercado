import { formatStoredDecimal } from '@/utils/format/number';
import { quantityModeOf } from '@/utils/shopping/quantityMode';

type Amount = { quantity: string; unit: string };

/**
 * How much of a product a line holds, in words: packages as a count of what
 * each holds ("2 × 200 ml", or "2 un." without contents), a weight in kilos
 * ("1,25 kg"), and an older line in the unit it was saved in.
 */
export function formatLineAmount(
  line: Amount & { packageContent?: Amount | null },
  symbolOf: (code: string) => string,
): string {
  const quantity = formatStoredDecimal(line.quantity);

  switch (quantityModeOf(line.unit)) {
    case 'weight':
      return `${quantity} kg`;
    case 'count':
      return line.packageContent
        ? `${quantity} × ${formatStoredDecimal(line.packageContent.quantity)} ${symbolOf(line.packageContent.unit)}`
        : `${quantity} un.`;
    default:
      return `${quantity} ${symbolOf(line.unit)}`;
  }
}
