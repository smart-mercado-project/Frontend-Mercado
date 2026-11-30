import type { CatalogSku } from '@/services/domains/catalog';
import { api } from '@/services/http/api';
import { parseLabelLocally } from '@/utils/capture/localLabelParser';
import { classifyRequestError } from '@/utils/errors/classifyRequestError';

export type LabelKind = 'SHELF_LABEL' | 'PRODUCE_SIGN';

/** `AUTO` lets the API tell a shelf label from a produce sign; it answers which. */
export type RequestedLabelKind = LabelKind | 'AUTO';

/** A line's position and size in the pixels of the image that was read. */
export type LabelBox = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type LabelLine = { text: string; box: LabelBox };

export type LabelReadingRequest = {
  kind: RequestedLabelKind;
  lines: LabelLine[];
  /** The crop of the label, base64 JPEG; never the whole photo. */
  image?: { mediaType: 'image/jpeg'; data: string };
  /** The scanned product, so the API can check the label describes it. */
  context?: { skuId?: string };
  /**
   * The barcode read in the photo of the label. The API looks it up as a scan
   * would and answers with the product as `catalogProduct`.
   */
  printedBarcode?: string;
};

export type Confidence = 'HIGH' | 'MEDIUM' | 'LOW' | 'NONE';
export type Check = 'MATCHES' | 'MISMATCH' | 'UNKNOWN';
export type PriceType = 'REGULAR' | 'PROMOTIONAL' | 'MEMBER';
export type LabelWarning =
  | 'PRODUCT_MISMATCH'
  | 'PRICE_INCONSISTENT'
  | 'PRICE_NOT_IN_TEXT'
  | 'MULTIBUY_NOT_APPLIED'
  | 'MEMBER_PRICE_PRESENT';

export type LabelPrice = { amount: string; type: PriceType; selected: boolean };

export type ProduceMatch = { slug: string; name: string; species: string };

/**
 * The catalog product a code on the label names: the barcode read in the
 * photo (`PRINTED_CODE`) or, without it and without a scanned product, the
 * GTIN read in the text (`LABEL_TEXT`).
 */
export type LabelCatalogProduct = {
  barcode: string;
  source: 'PRINTED_CODE' | 'LABEL_TEXT';
  sku: CatalogSku;
};

/**
 * What the API read on a label. `interpreter` is LOCAL only when the device
 * parsed the text itself because the API could not answer; the API never
 * sends it.
 */
export type LabelReading = {
  kind: LabelKind;
  interpreter: 'LLM' | 'RULES' | 'LOCAL';
  interpreterVersion: string;
  confidence: Confidence;
  prices: LabelPrice[];
  unitPrice?: { amount: string; unit: 'KG' | 'L' | 'UNIT' };
  product?: {
    name?: string;
    brand?: string;
    packageContent?: { quantity: string; unit: string };
  };
  gtin?: string;
  /** The produce item a produce sign names, when the API recognized it. */
  produceMatch?: ProduceMatch;
  /** The catalog product the label's code names; absent when unknown. */
  catalogProduct?: LabelCatalogProduct;
  priceConsistency: Check;
  productMatch?: Check;
  warnings: LabelWarning[];
  /**
   * Set by the app on a LOCAL reading: why the API did not read it. It took
   * too long, there was no connection, or the server failed.
   */
  localReason?: LocalReason;
};

export type LocalReason = 'timeout' | 'network' | 'unavailable';

/**
 * The API can be asleep (the free host stops after a while idle and takes tens
 * of seconds to wake): past this, the shopper gets the local reading instead of
 * waiting at the shelf.
 */
export const LABEL_READING_TIMEOUT_MS = 8_000;

const MAX_LINES = 60;
const MAX_TEXT = 200;
const MAX_COORDINATE = 10_000;

const clamp = (value: number, min: number) =>
  Math.min(MAX_COORDINATE, Math.max(min, Math.round(value)));

/** Shapes OCR lines into what the API accepts, dropping blank ones. */
export function prepareLines(lines: readonly LabelLine[]): LabelLine[] {
  return lines
    .map((line) => ({
      text: line.text.trim().slice(0, MAX_TEXT),
      box: {
        left: clamp(line.box.left, 0),
        top: clamp(line.box.top, 0),
        width: clamp(line.box.width, 1),
        height: clamp(line.box.height, 1),
      },
    }))
    .filter((line) => line.text.length > 0)
    .slice(0, MAX_LINES);
}

/**
 * Why the device reads the label itself after this error: a slow API, no
 * network, or a failing API or one without the endpoint yet. Null for an
 * error the shopper must see.
 */
function localReasonOf(error: unknown): LocalReason | null {
  const failure = classifyRequestError(error);

  if (failure.kind === 'timeout' || failure.kind === 'network') {
    return failure.kind;
  }
  if (failure.kind !== 'http') return null;

  return failure.status === 404 || failure.status >= 500 ? 'unavailable' : null;
}

/**
 * Asks the API to read a label, and reads it on the device when the API
 * cannot answer in time. A request the API refuses (400) or a lapsed session
 * (401) is not hidden behind the local reading: those are errors to surface.
 */
export async function readLabel(
  request: LabelReadingRequest,
  options: {
    signal?: AbortSignal;
    /** Receives the API's `Server-Timing` header, for the capture timings. */
    onServerTiming?: (header: string | undefined) => void;
  } = {},
): Promise<LabelReading> {
  const lines = prepareLines(request.lines);
  // Without the API, the device reads what it can as a shelf label.
  const localKind: LabelKind =
    request.kind === 'AUTO' ? 'SHELF_LABEL' : request.kind;

  if (lines.length === 0) return parseLabelLocally(localKind, lines);

  try {
    // A scanned product retired while the shopper held it is ignored by the
    // API: the label is still read, just without checking it.
    const response = await api.post<LabelReading>(
      '/api/capture/label-readings',
      { ...request, lines },
      { timeout: LABEL_READING_TIMEOUT_MS, signal: options.signal },
    );
    const serverTiming: unknown = response.headers?.['server-timing'];

    options.onServerTiming?.(
      typeof serverTiming === 'string' ? serverTiming : undefined,
    );

    return response.data;
  } catch (error) {
    const localReason = localReasonOf(error);

    if (localReason) {
      return { ...parseLabelLocally(localKind, lines), localReason };
    }

    throw error;
  }
}
