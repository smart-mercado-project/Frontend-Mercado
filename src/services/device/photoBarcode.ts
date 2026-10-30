import { scanFromURLAsync } from 'expo-camera';

import { SUPPORTED_BARCODE_TYPES } from '@/components/ui/basket/BarcodeScannerView';
import { pickLabelBarcode } from '@/utils/capture/photoBarcode';

/**
 * Past this the label is read without its code: the text is read at the same
 * time, so a code found in time costs nothing, and one that is not found must
 * not hold the shopper at the shelf.
 */
export const PHOTO_BARCODE_TIMEOUT_MS = 1_500;

/**
 * The product code printed on a photographed label, read from the crop of the
 * frame, so a code outside it (the neighbouring label) is never seen.
 *
 * Reading a code is a bonus to reading the text: any failure, a timeout
 * included, is no code rather than a failed reading.
 */
export async function readLabelBarcode(
  uri: string,
  timeoutMs = PHOTO_BARCODE_TIMEOUT_MS,
): Promise<string | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const found = await Promise.race([
      scanFromURLAsync(uri, SUPPORTED_BARCODE_TYPES),
      new Promise<[]>((resolve) => {
        timer = setTimeout(() => resolve([]), timeoutMs);
      }),
    ]);

    return pickLabelBarcode(found);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}
