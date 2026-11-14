import type { ImageManipulator } from 'expo-image-manipulator';

import { deleteQuietly } from '@/services/device/temporaryFiles';

/**
 * A photo taken for reading: the image itself, held in memory by the camera
 * (no JPEG written and read back), or a file. Either way, what the image
 * manipulator reads.
 */
export type PhotoSource = Parameters<typeof ImageManipulator.manipulate>[0];

/**
 * Lets go of a photo once nothing reads it any more: a file is deleted, an
 * image in memory is released (a full photo holds tens of megabytes).
 */
export function discardPhoto(source: PhotoSource): void {
  if (typeof source === 'string') {
    deleteQuietly(source);

    return;
  }

  try {
    source.release();
  } catch {
    // Already released.
  }
}
