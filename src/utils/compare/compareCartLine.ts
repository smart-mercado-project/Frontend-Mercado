import { Alert } from 'react-native';

import { captureCopy } from '@/constants/captureCopy';
import type { CartItem } from '@/services/domains/shopping';
import { comparisonStore } from '@/stores/comparisonStore';
import { entryFromCartItem } from '@/utils/compare/entries';

/** Starts a comparison with this cart line as its first product. */
export function startFromCartLine(item: CartItem, sessionId: string) {
  comparisonStore.dispatch({
    type: 'start',
    sessionId,
    replacingItemId: item.id,
    entries: [entryFromCartItem(item, comparisonStore.nextId())],
  });
}

/**
 * "Comparar" on a cart line. The comparison for this line reopens as it was;
 * one under way for something else is not dropped without asking.
 */
export function compareCartLine(
  item: CartItem,
  sessionId: string,
  open: () => void,
) {
  const current = comparisonStore.get();

  if (current?.replacingItemId === item.id) {
    open();

    return;
  }

  const start = () => {
    startFromCartLine(item, sessionId);
    open();
  };

  if (current && current.entries.length > 0) {
    const { busy } = captureCopy.compare;

    Alert.alert(busy.title, busy.message, [
      { text: busy.keep, style: 'cancel' },
      { text: busy.restart, onPress: start },
    ]);

    return;
  }

  start();
}
