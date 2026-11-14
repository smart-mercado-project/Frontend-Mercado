type LookUp<T> = (code: string) => Promise<T>;

export type LookupPrefetchOptions = {
  /** How long a lookup started early may still be used. */
  freshMs?: number;
  /** How many codes are kept at once; the oldest goes first. */
  max?: number;
  now?: () => number;
};

/** A code as the scanner or a keypad may write it, digits only. */
const keyOf = (code: string) => code.replace(/\D/g, '');

/** A lookup started early is worth reusing only for a moment. */
export const PREFETCH_FRESH_MS = 5_000;
export const PREFETCH_MAX = 3;

/**
 * Lookups started while the scanner waits to confirm a code. A code the camera
 * sees after the aiming time is looked up at once; when the scanner confirms
 * it, the answer is already on its way. A code that is never confirmed costs
 * one lookup and is dropped.
 */
export function createLookupPrefetch<T>(
  lookUp: LookUp<T>,
  {
    freshMs = PREFETCH_FRESH_MS,
    max = PREFETCH_MAX,
    now = Date.now,
  }: LookupPrefetchOptions = {},
) {
  const started = new Map<string, { answer: Promise<T>; at: number }>();

  const fresh = (key: string) => {
    const entry = started.get(key);

    if (entry && now() - entry.at <= freshMs) return entry;
    started.delete(key);

    return undefined;
  };

  return {
    /** Starts looking up a code, unless a fresh lookup for it is under way. */
    prefetch(code: string) {
      const key = keyOf(code);

      if (!key || fresh(key)) return;

      const answer = lookUp(code);

      // Nobody may ever wait for it; a failure is seen by whoever takes it.
      answer.catch(() => undefined);
      started.set(key, { answer, at: now() });

      while (started.size > max) {
        const oldest = started.keys().next().value;

        if (oldest === undefined) break;
        started.delete(oldest);
      }
    },

    /** The lookup started for this code, if still fresh; it is used once. */
    take(code: string): Promise<T> | undefined {
      const key = keyOf(code);
      const entry = fresh(key);

      started.delete(key);

      return entry?.answer;
    },
  };
}

export type LookupPrefetch<T> = ReturnType<typeof createLookupPrefetch<T>>;
