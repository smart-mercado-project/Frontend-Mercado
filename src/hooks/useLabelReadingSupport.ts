import {
  labelReadingSupport,
  type LabelReadingSupport,
} from '@/services/device/textRecognition';

/**
 * Whether this build can read shelf labels. Without it (Expo Go, the web, or a
 * build without the native module) the screens offer no label reading at all
 * and every other way into the basket stays as it is.
 */
export function useLabelReadingSupport(): LabelReadingSupport {
  return labelReadingSupport();
}
