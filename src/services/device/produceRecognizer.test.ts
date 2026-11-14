import { NativeModules, Platform } from 'react-native';

import {
  MODEL_SIDE,
  prepareProduceRecognition,
  recognizeProduce,
  rgbaToRgb,
  topClass,
} from '@/services/device/produceRecognizer';
import { resetProduceRecognitionSupport } from '@/services/device/produceSupport';

const LABELS = ['abacaxi', 'banana', 'other', 'tomate'];

const mockCreate = jest.fn();
const mockRun = jest.fn();
const mockResize = jest.fn();

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { executionEnvironment: 'bare' },
  ExecutionEnvironment: { Bare: 'bare', StoreClient: 'storeClient' },
}));

jest.mock('onnxruntime-react-native', () => ({
  InferenceSession: { create: (...args: unknown[]) => mockCreate(...args) },
  Tensor: jest.fn((type: string, data: Uint8Array, dims: number[]) => ({
    type,
    data,
    dims,
  })),
}));

jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: () => {
      const context = {
        resize: (size: unknown) => {
          mockResize(size);

          return context;
        },
        renderAsync: async () => ({
          saveAsync: async () => ({ uri: 'file:///small.jpg', base64: 'AAAA' }),
        }),
      };

      return context;
    },
  },
}));

jest.mock('jpeg-js', () => ({
  decode: () => ({ data: new Uint8Array(224 * 224 * 4).fill(7) }),
}));

jest.mock('@/services/device/temporaryFiles', () => ({
  deleteQuietly: jest.fn(),
}));

jest.mock('@/services/device/produceModel', () => ({
  modelStore: () => ({ uri: (name: string) => `file:///models/${name}` }),
  onModelInstalled: jest.fn(),
  readInstalledModel: () => ({
    version: 'produce-v1',
    file: 'produce-v1.onnx',
    labels: LABELS,
    notFoundLabel: 'other',
    thresholds: { preselect: 0.2, suggest: 0.2 },
    input: { name: 'image' },
  }),
}));

describe('topClass', () => {
  it('names the top class by its label, wherever "not found" sits', () => {
    expect(topClass([0.1, 0.2, 0.6, 0.1], LABELS)).toEqual({
      label: 'other',
      probability: 0.6,
    });
    expect(topClass([0.05, 0.05, 0.1, 0.8], LABELS)).toEqual({
      label: 'tomate',
      probability: 0.8,
    });
    expect(topClass([], LABELS)).toBeNull();
  });
});

describe('rgbaToRgb', () => {
  it('drops the alpha channel and keeps the order', () => {
    expect(
      Array.from(rgbaToRgb(new Uint8Array([1, 2, 3, 255, 4, 5, 6, 255]))),
    ).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('recognizeProduce', () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    Platform.OS = 'android';
  });

  afterEach(() => {
    Platform.OS = originalOs;
    delete (NativeModules as Record<string, unknown>).Onnxruntime;
    resetProduceRecognitionSupport();
  });

  it('answers nothing where the runtime is missing', async () => {
    resetProduceRecognitionSupport();

    await expect(prepareProduceRecognition()).resolves.toBeNull();
    await expect(recognizeProduce('file:///photo.jpg')).resolves.toBeNull();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('runs the whole photo through the model and returns the top class', async () => {
    (NativeModules as Record<string, unknown>).Onnxruntime = {};
    resetProduceRecognitionSupport();
    mockCreate.mockResolvedValue({ run: mockRun, release: jest.fn() });
    mockRun.mockResolvedValue({
      probabilities: { data: new Float32Array([0.02, 0.01, 0.1, 0.87]) },
    });

    await prepareProduceRecognition();
    const guess = await recognizeProduce('file:///photo.jpg', {
      width: 3000,
      height: 4000,
    });

    expect(mockCreate).toHaveBeenCalledWith('file:///models/produce-v1.onnx');
    // Down to the size the model was trained on, then to its input.
    expect(mockResize.mock.calls).toEqual([
      [{ width: 480, height: 640 }],
      [{ width: MODEL_SIDE, height: MODEL_SIDE }],
    ]);

    const feeds = mockRun.mock.calls[0][0];

    expect(feeds.image.type).toBe('uint8');
    expect(feeds.image.dims).toEqual([1, 224, 224, 3]);
    expect(feeds.image.data).toHaveLength(224 * 224 * 3);
    expect(guess).toEqual({
      label: 'tomate',
      probability: expect.closeTo(0.87, 5),
      modelVersion: 'produce-v1',
    });
  });
});
