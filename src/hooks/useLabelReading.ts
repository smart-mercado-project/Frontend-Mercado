import { useCallback, useEffect, useRef, useState } from 'react';

import type { LabelPhoto } from '@/components/ui/basket/BarcodeScannerView';
import { prepareLabelImage } from '@/services/device/labelImage';
import {
  readLabel,
  type LabelReading,
  type LabelReadingRequest,
} from '@/services/domains/labelReading';

/**
 * What the reading is for: the scanned product, when there is one, or the
 * unknown code the shopper scanned before reading the label.
 */
export type LabelTarget = { skuId?: string; barcode?: string };

export type LabelReadingState =
  | { status: 'idle' }
  | { status: 'framing'; target: LabelTarget }
  | { status: 'processing'; target: LabelTarget }
  | { status: 'reading'; target: LabelTarget }
  | { status: 'failed'; target: LabelTarget };

/**
 * How a photo ended. `done` carries the request too, which the evaluation
 * export needs; `cancelled` means the shopper left before it finished.
 */
export type LabelOutcome =
  | {
      status: 'done';
      target: LabelTarget;
      reading: LabelReading;
      request: LabelReadingRequest;
    }
  | { status: 'failed' }
  | { status: 'cancelled' };

type Dependencies = {
  prepare: typeof prepareLabelImage;
  read: typeof readLabel;
};

const DEFAULTS: Dependencies = {
  prepare: prepareLabelImage,
  read: readLabel,
};

/**
 * One shelf-label reading from frame to result: framing the label, cropping
 * and reading its text on the device, then asking the API. One photo at a
 * time; leaving the screen or cancelling drops whatever is still in flight,
 * so a late answer never lands on a different product.
 *
 * `capture` resolves with the outcome, so the screen acts on it in the same
 * handler that took the photo.
 */
export function useLabelReading(dependencies: Dependencies = DEFAULTS) {
  const [state, setState] = useState<LabelReadingState>({ status: 'idle' });
  const attempt = useRef<AbortController | null>(null);

  const drop = useCallback(() => {
    attempt.current?.abort();
    attempt.current = null;
  }, []);

  useEffect(() => drop, [drop]);

  const start = useCallback(
    (target: LabelTarget = {}) => {
      drop();
      setState({ status: 'framing', target });
    },
    [drop],
  );

  const cancel = useCallback(() => {
    drop();
    setState({ status: 'idle' });
  }, [drop]);

  const capture = useCallback(
    async (photo: LabelPhoto): Promise<LabelOutcome> => {
      // A failed attempt keeps the camera framed, so the next photo is a retry.
      if (state.status !== 'framing' && state.status !== 'failed') {
        return { status: 'cancelled' };
      }

      const { target } = state;
      const controller = new AbortController();

      attempt.current = controller;
      setState({ status: 'processing', target });

      try {
        const { lines, image } = await dependencies.prepare(photo);

        if (controller.signal.aborted) return { status: 'cancelled' };

        setState({ status: 'reading', target });

        const request: LabelReadingRequest = {
          kind: 'SHELF_LABEL',
          lines,
          image,
          context: target.skuId ? { skuId: target.skuId } : undefined,
        };
        const reading = await dependencies.read(request, {
          signal: controller.signal,
        });

        if (controller.signal.aborted) return { status: 'cancelled' };

        attempt.current = null;
        setState({ status: 'idle' });

        return { status: 'done', target, reading, request };
      } catch {
        if (controller.signal.aborted) return { status: 'cancelled' };

        attempt.current = null;
        setState({ status: 'failed', target });

        return { status: 'failed' };
      }
    },
    [dependencies, state],
  );

  return { state, start, cancel, capture };
}
