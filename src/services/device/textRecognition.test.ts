import TextRecognition from '@react-native-ml-kit/text-recognition';
import Constants from 'expo-constants';
import { NativeModules, Platform } from 'react-native';

import {
  labelReadingSupport,
  recognizeLines,
  resetLabelReadingSupport,
} from '@/services/device/textRecognition';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { executionEnvironment: 'bare' },
  ExecutionEnvironment: {
    Bare: 'bare',
    Standalone: 'standalone',
    StoreClient: 'storeClient',
  },
}));

const mockRecognize = jest.mocked(TextRecognition.recognize);
const constants = Constants as { executionEnvironment: string };
const originalOs = Platform.OS;

/** A build on Android with the module linked, which each test then breaks. */
function supported() {
  Platform.OS = 'android';
  constants.executionEnvironment = 'bare';
  NativeModules.TextRecognition = {};
  delete process.env.EXPO_PUBLIC_LABEL_READING;
}

beforeEach(() => {
  jest.clearAllMocks();
  resetLabelReadingSupport();
  supported();
});

afterAll(() => {
  Platform.OS = originalOs;
  delete NativeModules.TextRecognition;
});

describe('labelReadingSupport', () => {
  it('is available in an Android build that links the module', () => {
    expect(labelReadingSupport()).toEqual({ available: true });
  });

  it.each([
    ['disabled-by-env', () => (process.env.EXPO_PUBLIC_LABEL_READING = 'off')],
    ['web', () => (Platform.OS = 'web')],
    ['expo-go', () => (constants.executionEnvironment = 'storeClient')],
    ['not-android', () => (Platform.OS = 'ios')],
    ['native-module-missing', () => delete NativeModules.TextRecognition],
  ])('is off with the reason %s', (reason, breakSupport) => {
    breakSupport();

    expect(labelReadingSupport()).toEqual({ available: false, reason });
  });

  it('decides once per launch', () => {
    expect(labelReadingSupport().available).toBe(true);

    delete NativeModules.TextRecognition;

    expect(labelReadingSupport().available).toBe(true);
  });
});

describe('recognizeLines', () => {
  it('returns each line with its box, dropping lines without one', async () => {
    mockRecognize.mockResolvedValueOnce({
      text: '',
      blocks: [
        {
          text: '',
          recognizedLanguages: [],
          lines: [
            {
              text: 'R$ 13,90',
              frame: { left: 90, top: 40, width: 140, height: 44 },
              elements: [],
              recognizedLanguages: [],
            },
            { text: 'no box', elements: [], recognizedLanguages: [] },
            {
              text: '  ',
              frame: { left: 0, top: 0, width: 1, height: 1 },
              elements: [],
              recognizedLanguages: [],
            },
          ],
        },
      ],
    });

    await expect(recognizeLines('file:///crop.jpg')).resolves.toEqual([
      {
        text: 'R$ 13,90',
        box: { left: 90, top: 40, width: 140, height: 44 },
      },
    ]);
  });

  it('refuses to call the library without support', async () => {
    constants.executionEnvironment = 'storeClient';

    await expect(recognizeLines('file:///crop.jpg')).rejects.toThrow(
      /unavailable \(expo-go\)/,
    );
    expect(mockRecognize).not.toHaveBeenCalled();
  });
});
