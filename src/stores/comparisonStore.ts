import { useSyncExternalStore } from 'react';

import {
  comparisonReducer,
  type Comparison,
  type ComparisonAction,
} from '@/utils/compare/comparisonReducer';

/**
 * The comparison in progress, kept outside any screen: the shopper may go to
 * the cart or home and come back to the products as they left them. It lives
 * in memory only, so closing the app ends it, and it is cleared when it is
 * settled (taking one, leaving it), when the purchase ends and on sign-out.
 */
let state: Comparison | null = null;
const listeners = new Set<() => void>();

let lastId = 0;

export const comparisonStore = {
  get: () => state,
  dispatch(action: ComparisonAction) {
    const next = comparisonReducer(state, action);

    if (next === state) return;
    state = next;
    listeners.forEach((listener) => listener());
  },
  clear() {
    comparisonStore.dispatch({ type: 'clear' });
  },
  subscribe(listener: () => void) {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  },
  /** A local id for a product put in the comparison. */
  nextId: () => `compare-${Date.now()}-${++lastId}`,
};

export function useComparison(): Comparison | null {
  return useSyncExternalStore(comparisonStore.subscribe, comparisonStore.get);
}
