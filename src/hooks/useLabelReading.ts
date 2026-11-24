import { useCallback, useEffect, useRef, useState } from 'react';

import type { LabelPhoto } from '@/components/ui/basket/BarcodeScannerView';
import {
  prepareLabelImage,
  type PreparedLabel,
} from '@/services/device/labelImage';
import type { CatalogSku } from '@/services/domains/catalog';
import {
  readLabel,
  type LabelReading,
  type LabelReadingRequest,
} from '@/services/domains/labelReading';
import type { ProduceGuess } from '@/services/domains/produce';
import { recognizeProduce } from '@/services/device/produceRecognizer';
import {
  discardPhoto,
  type PhotoSource,
} from '@/services/device/capturedPhoto';
import {
  parseServerTiming,
  reportCaptureTimings,
  stopwatch,
  type CaptureTimings,
} from '@/utils/capture/captureTimings';
import { parseLabelLocally } from '@/utils/capture/localLabelParser';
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
  /**
   * The photo showed text but no price, as from a slanted label or a shaking
   * hand: another one is being taken, and the camera must stay still.
   */
  | { status: 'retaking'; target: LabelTarget }
  | { status: 'reading'; target: LabelTarget }
  /**
   * The device read the label's price and the screen shows it as provisional;
   * the API is confirming it. The screen treats the reading as over, and the
   * API's answer still arrives through `capture`.
   */
  | { status: 'checking'; target: LabelTarget }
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
    source: PhotoSource,
    size: { width: number; height: number },
  ) => Promise<ProduceGuess | null>;
  discard: (source: PhotoSource) => void;
};

const DEFAULTS: Dependencies = {
  prepare: prepareLabelImage,
  read: readLabel,
  recognize: recognizeProduce,
  discard: discardPhoto,
};

/**
 * How long the answer waits for the produce model once the text is read, when
 * the text alone does not decide the photo. A slower model is left out of this
 * photo rather than holding the shopper.
 */
export const RECOGNITION_GRACE_MS = 1_500;

/** Photos taken after the first, at most, when none shows a price. */
export const MAX_RETAKES = 2;

/** How many money values the text shows, marked per kilo or unit or not. */
function moneyCount(lines: Parameters<typeof parseLabelLocally>[1]): number {
  // Read as a sign, a value per kilo or per unit counts too.
  const read = parseLabelLocally('PRODUCE_SIGN', lines);

  return read.prices.length + (read.unitPrice ? 1 : 0);
}

/** The more money values, then the more lines, the more complete a photo. */
const completeness = (prepared: PreparedLabel) =>
  moneyCount(prepared.lines) * 100 + prepared.lines.length;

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

export type CaptureOptions = {
  /**
   * The prices the device read on the label, before the API answers, with the
   * code printed on it when one was read; called only when the text shows a
   * price. Returns whether the screen shows the reading.
   */
  onProvisional?: (
    reading: LabelReading,
    target: LabelTarget,
    printedBarcode?: string,
  ) => boolean;
  /**
   * Takes another photo of what the camera shows. When the first photo shows
   * text but no money value, up to `MAX_RETAKES` more are taken and the most
   * complete is read. A photo with no text at all is not retaken: it is
   * produce, or too far to read.
   */
  retake?: () => Promise<LabelPhoto>;
  /**
   * What the photo is for, when the screen learned it after the reading was
   * framed: the product a code read with the same tap named, or that code.
   */
  target?: LabelTarget;
  /**
   * The screen already shows the product: the reading runs behind it (state
   * `checking` from the start) and its answer fills that product's price.
   */
  background?: boolean;
};

/**
 * The device's own reading of the label, shown while the API confirms it: a
 * single price comes chosen; several are choices, none chosen, since the
 * device cannot tell which one is the price. Read as a shelf label, a value
 * marked per kilo or per unit is never a price here, so a produce sign, or a
 * photo with no price, gives nothing to show.
 */
function provisionalReading(
  lines: Parameters<typeof parseLabelLocally>[1],
): LabelReading | null {
  const local = parseLabelLocally('SHELF_LABEL', lines);

  if (local.prices.length === 0) return null;

  return {
    ...local,
    prices:
      local.prices.length === 1
        ? local.prices
        : local.prices.map((option) => ({ ...option, selected: false })),
    provisional: true,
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
 * The prices the device reads on its own are handed to `onProvisional` as soon
 * as the text is read, when it shows any; once the screen shows them, the
 * state becomes `checking` until the API answers. Each capture logs its stage
 * times (`captureTimings`).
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
    async (
      photo: LabelPhoto,
      options: CaptureOptions = {},
    ): Promise<LabelOutcome> => {
      // One photo at a time. Without a product to read the label for, the
      // photo is simply whatever the camera sees; a failed attempt keeps the
      // target, so the next photo is a retry.
      if (
        state.status === 'processing' ||
        state.status === 'retaking' ||
        state.status === 'reading'
      ) {
        return { status: 'cancelled' };
      }

      const target =
        options.target ?? (state.status === 'idle' ? {} : state.target);
      const controller = new AbortController();
      const elapsed = stopwatch();
      const timings: CaptureTimings = {
        forProduct: Boolean(target.skuId),
        ...(photo.shutterMs !== undefined ? { shutter: photo.shutterMs } : {}),
      };
      const finish = (outcome: LabelOutcome): LabelOutcome => {
        reportCaptureTimings('label', {
          ...timings,
          total: elapsed(),
          outcome: outcome.status,
        });

        return outcome;
      };

      // A photo taken while the last one is still being confirmed replaces it.
      attempt.current?.abort();
      attempt.current = controller;
      setState({
        status: options.background ? 'checking' : 'processing',
        target,
      });

      const source = photo.photo.source;
      const recognition: Promise<ProduceGuess | null> = target.skuId
        ? Promise.resolve(null)
        : dependencies.recognize(source, photo.photo).catch(() => null);
      const preparing = dependencies.prepare(photo, { keepPhoto: true });

      // The crop and the model read the same photo, and the model may still be
      // reading it after the answer stops waiting: the photo goes only once
      // both are done with it.
      void Promise.allSettled([recognition, preparing]).then(() =>
        dependencies.discard(source),
      );

      /**
       * The first photo, or a better one when it showed text but no price.
       * Each extra photo is read and let go before the next is taken.
       */
      const bestPrepared = async (): Promise<PreparedLabel | undefined> => {
        let best = await preparing;

        Object.assign(timings, best.timings);

        const needsAnother = (prepared: PreparedLabel) =>
          prepared.lines.length > 0 && moneyCount(prepared.lines) === 0;

        if (!options.retake || !needsAnother(best)) return best;

        const retaking = stopwatch();
        let taken = 0;

        while (taken < MAX_RETAKES && needsAnother(best)) {
          if (controller.signal.aborted) return undefined;
          setState({ status: 'retaking', target });

          const next = await options.retake().catch(() => null);

          if (!next) break;
          taken++;
          if (controller.signal.aborted) {
            dependencies.discard(next.photo.source);

            return undefined;
          }
          if (!options.background) setState({ status: 'processing', target });

          const prepared = await dependencies.prepare(next).catch(() => null);

          if (prepared && completeness(prepared) > completeness(best)) {
            best = prepared;
          }
        }

        timings.retakes = taken;
        timings.retaking = retaking();

        return best;
      };

      const readText = async () => {
        const prepared = await bestPrepared();

        timings.prepared = elapsed();

        if (!prepared || controller.signal.aborted) return undefined;

        const { lines, image, barcode } = prepared;

        const provisional =
          options.onProvisional && lines.length > 0
            ? provisionalReading(lines)
            : null;

        if (
          provisional &&
          options.onProvisional?.(provisional, target, barcode)
        ) {
          setState({ status: 'checking', target });
          timings.provisional = elapsed();
        } else if (!options.background) {
          setState({ status: 'reading', target });
        }

        const request: LabelReadingRequest = {
          // The label of a product on screen is a shelf label; anything else
          // may be a shelf label or a produce sign, and the API tells which.
          kind: target.skuId ? 'SHELF_LABEL' : 'AUTO',
          lines,
          image,
          context: target.skuId ? { skuId: target.skuId } : undefined,
          ...(barcode ? { printedBarcode: barcode } : {}),
        };
        const requested = stopwatch();
        const reading = await dependencies.read(request, {
          signal: controller.signal,
          onServerTiming: (header) =>
            Object.assign(timings, parseServerTiming(header)),
        });

        timings.request = requested();
        timings.interpreter = reading.interpreter;

        return { reading, printedCode: printedCodeOf(barcode, reading) };
      };

      const text = await readText().then(
        (value) => ({ ok: true as const, value }),
        () => ({ ok: false as const }),
      );

      if (controller.signal.aborted) return finish({ status: 'cancelled' });

      const decided =
        text.ok &&
        text.value !== undefined &&
        settledByText({
          reading: text.value.reading,
          forProduct: Boolean(target.skuId),
          catalogProduct: Boolean(text.value.reading.catalogProduct),
        });
      const waited = stopwatch();
      const guess = decided
        ? null
        : await within(recognition, RECOGNITION_GRACE_MS);

      timings.decidedByText = decided;
      if (!decided) timings.modelWait = waited();

      if (controller.signal.aborted) return finish({ status: 'cancelled' });

      attempt.current = null;

      if (!text.ok && !guess) {
        setState({ status: 'failed', target });

        return finish({ status: 'failed' });
      }

      setState({ status: 'idle' });

      const read = text.ok ? text.value : undefined;

      return finish({
        status: 'done',
        target,
        ...(read ? { reading: read.reading } : {}),
        ...(read?.printedCode ? { printedCode: read.printedCode } : {}),
        ...(guess ? { guess } : {}),
      });
    },
    [dependencies, state],
  );

  return { state, start, cancel, capture };
}
