import { useCallback, useEffect, useRef, useState } from 'react';

import type { LabelPhoto } from '@/components/ui/basket/BarcodeScannerView';
import { prepareLabelImage } from '@/services/device/labelImage';
import { lookUpBarcode, type CatalogSku } from '@/services/domains/catalog';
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
 * The product code printed on the label and the catalog product it names;
 * `sku` is null when the catalog does not know it or could not be asked.
 */
export type PrintedCode = { barcode: string; sku: CatalogSku | null };

/**
 * How a photo ended. `done` carries the code printed on the label when one was
 * read; `cancelled` means the shopper left before it finished.
 */
export type LabelOutcome =
  | {
      status: 'done';
      target: LabelTarget;
      reading: LabelReading;
      printedCode?: PrintedCode;
    }
  | { status: 'failed' }
  | { status: 'cancelled' };

type Dependencies = {
  prepare: typeof prepareLabelImage;
  read: typeof readLabel;
  lookUp: typeof lookUpBarcode;
};

const DEFAULTS: Dependencies = {
  prepare: prepareLabelImage,
  read: readLabel,
  lookUp: lookUpBarcode,
};

/**
 * The catalog product a printed code names. The code the shopper already
 * scanned was looked up then, and a failed lookup only means the reading goes
 * on without it.
 */
async function resolvePrintedCode(
  barcode: string | undefined,
  target: LabelTarget,
  lookUp: Dependencies['lookUp'],
): Promise<PrintedCode | undefined> {
  if (!barcode) return undefined;
  if (barcode === target.barcode) return { barcode, sku: null };

  try {
    return { barcode, sku: await lookUp(barcode) };
  } catch {
    return { barcode, sku: null };
  }
}

/**
 * One shelf-label reading from frame to result: framing the label, cropping
 * and reading its text and printed code on the device, then asking the API.
 * A printed code the catalog knows becomes the product the API checks the
 * label against, unless the reading is already for a scanned one. One photo at a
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
        const { lines, image, barcode } = await dependencies.prepare(photo);

        if (controller.signal.aborted) return { status: 'cancelled' };

        setState({ status: 'reading', target });

        const printedCode = await resolvePrintedCode(
          barcode,
          target,
          dependencies.lookUp,
        );

        if (controller.signal.aborted) return { status: 'cancelled' };

        const skuId = target.skuId ?? printedCode?.sku?.id;
        const request: LabelReadingRequest = {
          kind: 'SHELF_LABEL',
          lines,
          image,
          context: skuId ? { skuId } : undefined,
        };
        const reading = await dependencies.read(request, {
          signal: controller.signal,
        });

        if (controller.signal.aborted) return { status: 'cancelled' };

        attempt.current = null;
        setState({ status: 'idle' });

        return {
          status: 'done',
          target,
          reading,
          ...(printedCode ? { printedCode } : {}),
        };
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
