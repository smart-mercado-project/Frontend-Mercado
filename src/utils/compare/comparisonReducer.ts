import type { CompareEntry } from '@/utils/compare/ranking';

/**
 * A comparison in progress: what the shopper put side by side, for which
 * purchase, and, when it started from the cart, the line it may replace.
 */
export type Comparison = {
  sessionId: string | null;
  entries: CompareEntry[];
  /** The cart line this comparison may swap out; set when opened from it. */
  replacingItemId?: string;
  /** The planned list item the product taken counts for. */
  listItemId?: string;
};

export type ComparisonAction =
  | {
      type: 'start';
      sessionId: string | null;
      entries?: CompareEntry[];
      replacingItemId?: string;
    }
  | { type: 'add'; entry: CompareEntry }
  /**
   * A change to one product. `fromReading` is a price that landed on its own,
   * which never overwrites what the shopper edited.
   */
  | {
      type: 'update';
      id: string;
      patch: Partial<CompareEntry>;
      fromReading?: boolean;
    }
  | { type: 'remove'; id: string }
  | { type: 'setListItem'; listItemId: string | undefined }
  | { type: 'clear' };

/** No comparison is `null`: there is nothing in progress to show. */
export function comparisonReducer(
  state: Comparison | null,
  action: ComparisonAction,
): Comparison | null {
  switch (action.type) {
    case 'start':
      return {
        sessionId: action.sessionId,
        entries: action.entries ?? [],
        replacingItemId: action.replacingItemId,
      };
    case 'clear':
      return null;
  }

  if (!state) return state;

  switch (action.type) {
    case 'add':
      return { ...state, entries: [...state.entries, action.entry] };
    case 'update':
      return {
        ...state,
        entries: state.entries.map((entry) => {
          if (entry.id !== action.id) return entry;
          if (action.fromReading && entry.touched) return entry;

          return {
            ...entry,
            ...action.patch,
            touched: entry.touched || !action.fromReading,
          };
        }),
      };
    case 'remove':
      return {
        ...state,
        entries: state.entries.filter((entry) => entry.id !== action.id),
      };
    case 'setListItem':
      return { ...state, listItemId: action.listItemId };
  }
}
