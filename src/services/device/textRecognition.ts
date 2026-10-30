import TextRecognition from '@react-native-ml-kit/text-recognition';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { NativeModules, Platform } from 'react-native';

import type { LabelLine } from '@/services/domains/labelReading';

/**
 * Why on-device text recognition is off, for a development hint. Shoppers
 * never see it: without support the app simply offers no label reading.
 */
export type LabelReadingUnavailableReason =
  | 'disabled-by-env'
  | 'web'
  | 'expo-go'
  | 'not-android'
  | 'native-module-missing';

export type LabelReadingSupport =
  | { available: true }
  | { available: false; reason: LabelReadingUnavailableReason };

let decided: LabelReadingSupport | undefined;

function decide(): LabelReadingSupport {
  if (process.env.EXPO_PUBLIC_LABEL_READING === 'off') {
    return { available: false, reason: 'disabled-by-env' };
  }
  if (Platform.OS === 'web') return { available: false, reason: 'web' };
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return { available: false, reason: 'expo-go' };
  }
  if (Platform.OS !== 'android') {
    return { available: false, reason: 'not-android' };
  }
  if (NativeModules.TextRecognition == null) {
    return { available: false, reason: 'native-module-missing' };
  }

  return { available: true };
}

/**
 * Whether this build can read text on the device. Expo Go and the web do not
 * carry the native module, so the app keeps every other way into the basket
 * and hides label reading. Decided once: native modules do not appear later.
 *
 * This file is the only one that imports the recognition library (an ESLint
 * rule enforces it); importing it is safe without the module, calling it is
 * not, which is why every call goes through here.
 */
export function labelReadingSupport(): LabelReadingSupport {
  decided ??= decide();

  return decided;
}

/** Forgets the decision; tests only. */
export function resetLabelReadingSupport(): void {
  decided = undefined;
}

/**
 * Reads the text of an image file, line by line, with each line's box in the
 * image's pixels. Lines the recognizer returns without a box are dropped: the
 * API needs the box to tell the price from the small print.
 */
export async function recognizeLines(uri: string): Promise<LabelLine[]> {
  const support = labelReadingSupport();

  if (!support.available) {
    throw new Error(`Text recognition is unavailable (${support.reason}).`);
  }

  const result = await TextRecognition.recognize(uri);

  return result.blocks.flatMap((block) =>
    block.lines.flatMap((line) =>
      line.frame && line.text.trim()
        ? [
            {
              text: line.text,
              box: {
                left: line.frame.left,
                top: line.frame.top,
                width: line.frame.width,
                height: line.frame.height,
              },
            },
          ]
        : [],
    ),
  );
}
