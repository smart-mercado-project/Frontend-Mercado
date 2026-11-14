import { useCallback, useEffect, useRef, useState } from 'react';

import type { LabelPhoto } from '@/components/ui/basket/BarcodeScannerView';
import { prepareLabelImage } from '@/services/device/labelImage';
import type { CatalogSku } from '@/services/domains/catalog';
import {
  readLabel,
  type LabelReading,
  type LabelReadingRequest,
} from '@/services/domains/labelReading';
import type { ProduceGuess } from '@/services/domains/produce';
import { recognizeProduce } from '@/services/device/produceRecognizer';
import { deleteQuietly } from '@/services/device/temporaryFiles';
import { settledByText } from '@/utils/capture/readDecision';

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
 * How a photo ended. `done` carries what was read: the text reading, unless
 * only the produce model answered; the code printed in the photo, when one
 * was read; and the model's answer, when it ran. `cancelled` means the
 * shopper left before it finished.
 */
export type LabelOutcome =
  | {
      status: 'done';
      target: LabelTarget;
      reading?: LabelReading;
      printedCode?: PrintedCode;
      guess?: ProduceGuess;
    }
  | { status: 'failed' }
  | { status: 'cancelled' };

type Dependencies = {
  prepare: typeof prepareLabelImage;
  read: typeof readLabel;
  /** The produce model's answer for a photo; null when it cannot run. */
  recognize: (
    uri: string,
    size: { width: number; height: number },
  ) => Promise<ProduceGuess | null>;
  discard: (uri: string) => void;
};

const DEFAULTS: Dependencies = {
  prepare: prepareLabelImage,
  read: readLabel,
  recognize: recognizeProduce,
  discard: deleteQuietly,
};

/**
 * How long the answer waits for the produce model once the text is read, when
 * the text alone does not decide the photo. A slower model is left out of this
 * photo rather than holding the shopper.
 */
export const RECOGNITION_GRACE_MS = 1_500;

/** The answer, or null once `ms` pass; the timer never outlives the answer. */
function within<T>(answer: Promise<T | null>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });

  return Promise.race([answer, late]).finally(() => clearTimeout(timer));
}

/**
 * The code printed on the label and the product the API found for it. The
 * API looks the code up while it reads the label; a code it does not know, or
 * a reading done on the device, leaves the product out.
 */
function printedCodeOf(
  barcode: string | undefined,
  reading: LabelReading,
): PrintedCode | undefined {
  if (!barcode) return undefined;

  const found = reading.catalogProduct;

  return {
    barcode,
    sku: found?.source === 'PRINTED_CODE' ? found.sku : null,
  };
}

/**
 * One reading from photo to result. The text and the printed code are read on
 * the device, and one request asks the API to interpret the text and name the
 * product the code points to; at the same time, on the same photo, the produce
 * model says what fruit or vegetable it sees. A label framed for a scanned
 * product skips the model. When the text alone decides the photo (a product
 * label), the answer does not wait for the model. One photo at a time;
 * leaving the screen or cancelling drops whatever is still in flight, so a
 * late answer never lands on a different product. The photo is deleted once
 * both are done.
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
      // One photo at a time. Without a product to read the label for, the
      // photo is simply whatever the camera sees; a failed attempt keeps the
      // target, so the next photo is a retry.
      if (state.status === 'processing' || state.status === 'reading') {
        return { status: 'cancelled' };
      }

      const target = state.status === 'idle' ? {} : state.target;
      const controller = new AbortController();

      attempt.current = controller;
      setState({ status: 'processing', target });

      const uri = photo.photo.uri;
      const recognition: Promise<ProduceGuess | null> = target.skuId
        ? Promise.resolve(null)
        : dependencies.recognize(uri, photo.photo).catch(() => null);

      // The model may still be reading the photo after the answer stops
      // waiting for it; the photo goes only when it is done.
      void recognition.finally(() => dependencies.discard(uri));

      const readText = async () => {
        const { lines, image, barcode } = await dependencies.prepare(photo, {
          keepPhoto: true,
        });

        if (controller.signal.aborted) return undefined;

        setState({ status: 'reading', target });

        const request: LabelReadingRequest = {
          // The label of a product on screen is a shelf label; anything else
          // may be a shelf label or a produce sign, and the API tells which.
          kind: target.skuId ? 'SHELF_LABEL' : 'AUTO',
          lines,
          image,
          context: target.skuId ? { skuId: target.skuId } : undefined,
          ...(barcode ? { printedBarcode: barcode } : {}),
        };
        const reading = await dependencies.read(request, {
          signal: controller.signal,
        });

        return { reading, printedCode: printedCodeOf(barcode, reading) };
      };

      const text = await readText().then(
        (value) => ({ ok: true as const, value }),
        () => ({ ok: false as const }),
      );

      if (controller.signal.aborted) return { status: 'cancelled' };

      const decided =
        text.ok &&
        text.value !== undefined &&
        settledByText({
          reading: text.value.reading,
          forProduct: Boolean(target.skuId),
          catalogProduct: Boolean(text.value.reading.catalogProduct),
        });
      const guess = decided
        ? null
        : await within(recognition, RECOGNITION_GRACE_MS);

      if (controller.signal.aborted) return { status: 'cancelled' };

      attempt.current = null;

      if (!text.ok && !guess) {
        setState({ status: 'failed', target });

        return { status: 'failed' };
      }

      setState({ status: 'idle' });

      const read = text.ok ? text.value : undefined;

      return {
        status: 'done',
        target,
        ...(read ? { reading: read.reading } : {}),
        ...(read?.printedCode ? { printedCode: read.printedCode } : {}),
        ...(guess ? { guess } : {}),
      };
    },
    [dependencies, state],
  );

  return { state, start, cancel, capture };
}
