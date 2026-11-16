import { useEffect, useRef, useState } from 'react';

import type { OfflineStatus } from '@/services/offline/offlineRuntime';
import { subscribeToOfflineStatus } from '@/services/offline/shoppingRepository';

/** How long "Tudo sincronizado" stays after the queue drains. */
export const SYNCED_NOTICE_MS = 3000;

export type OfflineStatusView = {
  /** Null before the first report, and always with the offline queue off. */
  status: OfflineStatus | null;
  /** The queue drained a moment ago, with the device online. */
  justSynced: boolean;
};

/**
 * The connection and the queue as the offline runtime sees them. `onQueueChange`
 * runs when the number of changes waiting moves, which is when a screen built
 * on the device's copy of the cart should read it again.
 */
export function useOfflineStatus(
  onQueueChange?: () => void,
): OfflineStatusView {
  const [view, setView] = useState<OfflineStatusView>({
    status: null,
    justSynced: false,
  });
  const queued = useRef<number | null>(null);
  const onChange = useRef(onQueueChange);

  useEffect(() => {
    onChange.current = onQueueChange;
  }, [onQueueChange]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const unsubscribe = subscribeToOfflineStatus((status) => {
      const before = queued.current;
      const now = status.pending + status.notSynced;
      // "Tudo sincronizado" answers a queue that just drained, not an empty one.
      const drained =
        before !== null &&
        before > 0 &&
        now === 0 &&
        status.connectivity !== 'offline';

      queued.current = now;

      if (drained) {
        clearTimeout(timer);
        timer = setTimeout(
          () => setView((current) => ({ ...current, justSynced: false })),
          SYNCED_NOTICE_MS,
        );
      }

      setView((current) => ({
        status,
        justSynced: drained || (current.justSynced && now === 0),
      }));

      if (before !== null && before !== now) onChange.current?.();
    });

    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  return view;
}
