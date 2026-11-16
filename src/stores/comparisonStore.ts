import { useSyncExternalStore } from 'react';

import {
  comparisonReducer,
  type Comparison,
  type ComparisonAction,
} from '@/utils/compare/comparisonReducer';

/**
 * The comparison in progress. It lives here rather than in the add screen so
 * the cart can start one for a line before opening that screen; the add
 * screen ends it when it loses focus, and when it is settled (taking one,
 * Sair). Memory only.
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
