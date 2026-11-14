import {
  ImageManipulator,
  SaveFormat,
  type ImageRef,
} from 'expo-image-manipulator';

import type { LabelPhoto } from '@/components/ui/basket/BarcodeScannerView';
import { readLabelBarcode } from '@/services/device/photoBarcode';
import { discardPhoto } from '@/services/device/capturedPhoto';
import { deleteQuietly } from '@/services/device/temporaryFiles';
import { recognizeLines } from '@/services/device/textRecognition';
import type {
  LabelLine,
  LabelReadingRequest,
} from '@/services/domains/labelReading';
import { stopwatch, type CaptureTimings } from '@/utils/capture/captureTimings';
import { cropRect, type Rect } from '@/utils/capture/cropRect';

/** The API accepts up to 400 KB of decoded image. */
const MAX_IMAGE_BYTES = 400 * 1024;
/** Longest side of the copy sent to the API, then a smaller try if too big. */
const UPLOAD_SIDES = [1024, 768];
const UPLOAD_QUALITY = 0.7;
/**
 * The crop the device reads is saved near the top of JPEG quality: smaller and
 * quicker to write than quality 1, with no visible loss in the print.
 */
const CROP_QUALITY = 0.95;
/**
 * How long the reading waits for the printed code once the text is read. The
 * code is a bonus: one that comes later is left out rather than holding the
 * shopper. A photo without text waits for the code in full, since then it is
 * all there is.
 */
export const PRINTED_CODE_GRACE_MS = 150;

export type PreparedLabel = {
  lines: LabelLine[];
  image?: LabelReadingRequest['image'];
  /** The product code printed on the label, when the frame holds exactly one. */
  barcode?: string;
  /** How long each step took, in milliseconds, for the capture timings. */
  timings?: CaptureTimings;
};

/** The answer, or undefined once `ms` pass; the timer never outlives it. */
function within<T>(answer: Promise<T>, ms: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), ms);
  });

  return Promise.race([answer, late]).finally(() => clearTimeout(timer));
}

/** Bytes a base64 string decodes to. */
function decodedBytes(base64: string): number {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;

  return (base64.length * 3) / 4 - padding;
}

/**
 * The copy that leaves the phone, made from the crop already in memory, so the
 * photo is not decoded again.
 */
async function uploadCopy(
  crop: ImageRef,
  size: Rect,
  temporary: string[],
): Promise<PreparedLabel['image']> {
  for (const side of UPLOAD_SIDES) {
    const scale = Math.min(1, side / Math.max(size.width, size.height));
    const context = ImageManipulator.manipulate(crop);

    if (scale < 1) {
      context.resize({
        width: Math.round(size.width * scale),
        height: Math.round(size.height * scale),
      });
    }

    const rendered = await context.renderAsync();
    const saved = await rendered.saveAsync({
      format: SaveFormat.JPEG,
      compress: UPLOAD_QUALITY,
      base64: true,
    });

    rendered.release();
    temporary.push(saved.uri);

    if (saved.base64 && decodedBytes(saved.base64) <= MAX_IMAGE_BYTES) {
      return { mediaType: 'image/jpeg', data: saved.base64 };
    }
  }

  // The text alone still gets a reading; the image only helps.
  return undefined;
}

/**
 * From a photo of a label to what the API needs: the text of the framed part,
 * read on the device, a small copy of that part, and the product code printed
 * on it, if any.
 *
 * The text and the code are read from the crop at full resolution, since label
 * print is small and suffers from being scaled down first; only the copy that
 * leaves the phone is reduced. The text, the code and that copy are made at the
 * same time; a copy made for a photo without text is thrown away. The code
 * counts only if it is read by the time the text is, give or take
 * `PRINTED_CODE_GRACE_MS`. Re-encoding
 * drops EXIF and location. Every file made here is deleted before returning,
 * whatever happens; so is the photo, unless `keepPhoto` leaves it to a caller
 * that still reads it.
 */
export async function prepareLabelImage(
  capture: LabelPhoto,
  options: { keepPhoto?: boolean } = {},
): Promise<PreparedLabel> {
  const temporary: string[] = [];
  let cropped: ImageRef | undefined;
  let copy: Promise<PreparedLabel['image']> | undefined;

  try {
    const elapsed = stopwatch();
    const rect = cropRect(capture.frame, capture.preview, capture.photo);

    cropped = await ImageManipulator.manipulate(capture.photo.source)
      .crop({
        originX: rect.x,
        originY: rect.y,
        width: rect.width,
        height: rect.height,
      })
      .renderAsync();

    const full = await cropped.saveAsync({
      format: SaveFormat.JPEG,
      compress: CROP_QUALITY,
    });

    temporary.push(full.uri);

    const timings: CaptureTimings = { crop: elapsed() };
    const done = (stage: string) => () => {
      timings[stage] = elapsed();
    };

    copy = uploadCopy(cropped, rect, temporary);
    void copy.then(done('copy'), () => undefined);

    const printedCode = readLabelBarcode(full.uri);

    void printedCode.then(done('code'));

    const lines = await recognizeLines(full.uri);

    timings.ocr = elapsed();

    // A photo without text has only its code to give, so it waits for it.
    const barcode =
      lines.length === 0
        ? await printedCode
        : await within(printedCode, PRINTED_CODE_GRACE_MS);

    timings.codeFound = barcode !== undefined;

    const code = barcode ? { barcode } : {};

    if (lines.length === 0) return { lines, ...code, timings };

    const image = await copy;

    timings.prepared = elapsed();

    return { lines, image, ...code, timings };
  } finally {
    // The copy may still be writing its file; it is deleted with the rest.
    await copy?.catch(() => undefined);
    cropped?.release();
    for (const uri of temporary) deleteQuietly(uri);
    if (!options.keepPhoto) discardPhoto(capture.photo.source);
  }
}
