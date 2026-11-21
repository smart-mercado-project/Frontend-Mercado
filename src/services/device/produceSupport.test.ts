import Constants from 'expo-constants';
import { NativeModules, Platform } from 'react-native';

import {
  produceRecognitionSupport,
  resetProduceRecognitionSupport,
} from '@/services/device/produceSupport';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { executionEnvironment: 'bare' },
  ExecutionEnvironment: { Bare: 'bare', StoreClient: 'storeClient' },
}));

const constants = Constants as { executionEnvironment: string };
const modules = NativeModules as Record<string, unknown>;
const originalOs = Platform.OS;

/** A build on Android with the runtime linked, which each test then breaks. */
beforeEach(() => {
  resetProduceRecognitionSupport();
  Platform.OS = 'android';
  constants.executionEnvironment = 'bare';
  modules.Onnxruntime = {};
  delete process.env.EXPO_PUBLIC_PRODUCE_RECOGNITION;
});

afterAll(() => {
  Platform.OS = originalOs;
  delete modules.Onnxruntime;
});

describe('produceRecognitionSupport', () => {
  it('is available in a build with the runtime', () => {
    expect(produceRecognitionSupport()).toEqual({ available: true });
  });

  it('is off when the flag says so', () => {
    process.env.EXPO_PUBLIC_PRODUCE_RECOGNITION = 'off';

    expect(produceRecognitionSupport()).toEqual({
      available: false,
      reason: 'disabled-by-env',
    });
  });

  it('is off in Expo Go, on the web and without the native module', () => {
    constants.executionEnvironment = 'storeClient';
    expect(produceRecognitionSupport()).toMatchObject({ reason: 'expo-go' });

    resetProduceRecognitionSupport();
    constants.executionEnvironment = 'bare';
    Platform.OS = 'web';
    expect(produceRecognitionSupport()).toMatchObject({ reason: 'web' });

    resetProduceRecognitionSupport();
    Platform.OS = 'android';
    delete modules.Onnxruntime;
    expect(produceRecognitionSupport()).toMatchObject({
      reason: 'native-module-missing',
    });
  });
});
