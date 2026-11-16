import type { CartItem } from '@/services/domains/shopping';
import { comparisonStore } from '@/stores/comparisonStore';
import { entryFromCartItem } from '@/utils/compare/entries';

/**
 * Starts a comparison with this cart line as its first product, for the add
 * screen to pick up as it opens.
 */
export function startFromCartLine(item: CartItem, sessionId: string) {
  comparisonStore.dispatch({
    type: 'start',
    sessionId,
    replacingItemId: item.id,
    entries: [entryFromCartItem(item, comparisonStore.nextId())],
  });
}

/** "Comparar" on a cart line: the add screen opens comparing that line. */
export function compareCartLine(
  item: CartItem,
  sessionId: string,
  open: () => void,
) {
  startFromCartLine(item, sessionId);
  open();
}
