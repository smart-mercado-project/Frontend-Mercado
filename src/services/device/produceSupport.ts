import Constants, { ExecutionEnvironment } from 'expo-constants';
import { NativeModules, Platform } from 'react-native';

/**
 * Why on-device produce recognition is off, for a development hint. Shoppers
 * never see it: without it, Ler still reads codes, labels and signs.
 */
export type ProduceRecognitionUnavailableReason =
  | 'disabled-by-env'
  | 'web'
  | 'expo-go'
  | 'not-android'
  | 'native-module-missing';

export type ProduceRecognitionSupport =
  | { available: true }
  | { available: false; reason: ProduceRecognitionUnavailableReason };

let decided: ProduceRecognitionSupport | undefined;

function decide(): ProduceRecognitionSupport {
  if (process.env.EXPO_PUBLIC_PRODUCE_RECOGNITION === 'off') {
    return { available: false, reason: 'disabled-by-env' };
  }
  if (Platform.OS === 'web') return { available: false, reason: 'web' };
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return { available: false, reason: 'expo-go' };
  }
  if (Platform.OS !== 'android') {
    return { available: false, reason: 'not-android' };
  }
  if (NativeModules.Onnxruntime == null) {
    return { available: false, reason: 'native-module-missing' };
  }

  return { available: true };
}

/**
 * Whether this build can run the produce model: the ONNX Runtime native
 * module exists only in a development or release build, and the flag
 * `EXPO_PUBLIC_PRODUCE_RECOGNITION=off` turns recognition and the model
 * download off. Decided once: native modules do not appear later.
 *
 * Nothing here imports the runtime, so the web and Expo Go bundles never load
 * it; `produceRecognizer.ts` requires it only after this says yes.
 */
export function produceRecognitionSupport(): ProduceRecognitionSupport {
  decided ??= decide();

  return decided;
}

/** Forgets the decision; tests only. */
export function resetProduceRecognitionSupport(): void {
  decided = undefined;
}
