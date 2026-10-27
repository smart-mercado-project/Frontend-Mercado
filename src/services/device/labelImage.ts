import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import type { LabelPhoto } from '@/components/ui/basket/BarcodeScannerView';
import { readLabelBarcode } from '@/services/device/photoBarcode';
import { recognizeLines } from '@/services/device/textRecognition';
import type {
  LabelLine,
  LabelReadingRequest,
} from '@/services/domains/labelReading';
import { cropRect, type Rect } from '@/utils/capture/cropRect';

/** The API accepts up to 400 KB of decoded image. */
const MAX_IMAGE_BYTES = 400 * 1024;
/** Longest side of the copy sent to the API, then a smaller try if too big. */
const UPLOAD_SIDES = [1024, 768];
const UPLOAD_QUALITY = 0.7;

export type PreparedLabel = {
  lines: LabelLine[];
  image?: LabelReadingRequest['image'];
  /** The product code printed on the label, when the frame holds exactly one. */
  barcode?: string;
};

/** Bytes a base64 string decodes to. */
function decodedBytes(base64: string): number {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;

  return (base64.length * 3) / 4 - padding;
}

function deleteQuietly(uri: string): void {
  try {
    const file = new File(uri);

    if (file.exists) file.delete();
  } catch {
    // A file the system already removed is as good as deleted.
  }
}

async function uploadCopy(
  uri: string,
  size: Rect,
  temporary: string[],
): Promise<PreparedLabel['image']> {
  for (const side of UPLOAD_SIDES) {
    const scale = Math.min(1, side / Math.max(size.width, size.height));
    const context = ImageManipulator.manipulate(uri);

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
 * The text and the code are read from the crop at full resolution, at the same
 * time, since label print is small and suffers from being scaled down first;
 * only the copy that leaves the phone is reduced. Re-encoding drops EXIF and location. Every file made
 * here, the photo included, is deleted before returning, whatever happens.
 */
export async function prepareLabelImage(
  capture: LabelPhoto,
): Promise<PreparedLabel> {
  const temporary = [capture.photo.uri];

  try {
    const rect = cropRect(capture.frame, capture.preview, capture.photo);
    const cropped = await ImageManipulator.manipulate(capture.photo.uri)
      .crop({
        originX: rect.x,
        originY: rect.y,
        width: rect.width,
        height: rect.height,
      })
      .renderAsync();
    const full = await cropped.saveAsync({
      format: SaveFormat.JPEG,
      compress: 1,
    });

    temporary.push(full.uri);

    const [lines, barcode] = await Promise.all([
      recognizeLines(full.uri),
      readLabelBarcode(full.uri),
    ]);
    const code = barcode ? { barcode } : {};

    if (lines.length === 0) return { lines, ...code };

    return {
      lines,
      image: await uploadCopy(full.uri, rect, temporary),
      ...code,
    };
  } finally {
    for (const uri of temporary) deleteQuietly(uri);
  }
}
