import { Directory, File, Paths } from 'expo-file-system';

import type {
  LabelReading,
  LabelReadingRequest,
} from '@/services/domains/labelReading';

/** Inside the app's own files, where `npm run android:pull-labels` reads. */
export const LABEL_EXPORT_DIRECTORY = 'mercado-labels';

/**
 * Saves one reading in the format the backend's label evaluation reads
 * (`./gradlew captureEval`, tests/resources/capture/labels/README.md): the
 * OCR lines, the crop next to it, and an `expected` block prefilled with what
 * the reading found, for the person collecting labels to correct.
 *
 * Development builds only: shoppers never write readings to disk.
 */
export function saveLabelForEvaluation(
  request: LabelReadingRequest,
  reading: LabelReading,
  now: Date = new Date(),
): string {
  const directory = new Directory(Paths.document, LABEL_EXPORT_DIRECTORY);

  if (!directory.exists) directory.create();

  // Renamed to <chain>-<number> when it joins the evaluation set.
  const name = `label-${now.toISOString().replace(/[:.]/g, '-')}`;
  const selected = reading.prices.find((option) => option.selected)?.amount;

  if (request.image) {
    new File(directory, `${name}.jpg`).writeSync(request.image.data, {
      encoding: 'base64',
    });
  }

  const record = {
    kind: request.kind,
    lines: request.lines,
    image: request.image ? `${name}.jpg` : undefined,
    expected: {
      price: selected ?? null,
      unitPrice: reading.unitPrice?.amount,
      name: reading.product?.name,
      brand: reading.product?.brand,
    },
    reading,
  };

  new File(directory, `${name}.json`).writeSync(
    JSON.stringify(record, null, 2),
  );

  return name;
}
