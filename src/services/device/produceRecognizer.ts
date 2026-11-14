import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { decode as decodeJpeg } from 'jpeg-js';
import type { InferenceSession } from 'onnxruntime-react-native';

import {
  modelStore,
  onModelInstalled,
  readInstalledModel,
  type InstalledModel,
} from '@/services/device/produceModel';
import type { PhotoSource } from '@/services/device/capturedPhoto';
import { produceRecognitionSupport } from '@/services/device/produceSupport';
import { deleteQuietly } from '@/services/device/temporaryFiles';
import type { ProduceGuess } from '@/services/domains/produce';

/** The model's input side, in pixels. */
export const MODEL_SIDE = 224;

/**
 * The model was trained on images whose longest side was at most 640 px, and
 * its reference resize filters while it shrinks. Shrinking a 12 MP photo
 * straight to 224 px in one bilinear step skips most pixels and aliases, so
 * the photo comes down to this first, then to the model's size.
 */
export const INTERMEDIATE_SIDE = 640;

type Runtime = typeof import('onnxruntime-react-native');

type Loaded = { model: InstalledModel; session: InferenceSession };

let loaded: Loaded | null = null;
let loading: Promise<Loaded | null> | null = null;

/** Required only once the native module is known to exist. */
function runtime(): Runtime {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('onnxruntime-react-native') as Runtime;
}

/** A base64 string as bytes, for the JPEG decoder. */
function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

  return bytes;
}

/** RGBA pixels as the model's RGB bytes, dropping the alpha channel. */
export function rgbaToRgb(rgba: Uint8Array): Uint8Array {
  const rgb = new Uint8Array((rgba.length / 4) * 3);

  for (let pixel = 0, out = 0; pixel < rgba.length; pixel += 4) {
    rgb[out++] = rgba[pixel];
    rgb[out++] = rgba[pixel + 1];
    rgb[out++] = rgba[pixel + 2];
  }

  return rgb;
}

/** The top class of one output row, by its label. */
export function topClass(
  probabilities: ArrayLike<number>,
  labels: readonly string[],
): { label: string; probability: number } | null {
  let best = -1;

  for (let i = 0; i < labels.length && i < probabilities.length; i++) {
    if (best < 0 || probabilities[i] > probabilities[best]) best = i;
  }

  return best < 0
    ? null
    : { label: labels[best], probability: probabilities[best] };
}

/**
 * The whole photo as the model expects it: 224×224, bilinear, without
 * cropping or keeping the aspect ratio, RGB, one byte per channel. Scaling
 * and normalization are inside the model.
 */
async function preparePixels(
  source: PhotoSource,
  width: number,
  height: number,
) {
  const step = Math.min(1, INTERMEDIATE_SIDE / Math.max(width, height));
  const context = ImageManipulator.manipulate(source);

  if (step < 1) {
    context.resize({
      width: Math.round(width * step),
      height: Math.round(height * step),
    });
  }

  context.resize({ width: MODEL_SIDE, height: MODEL_SIDE });

  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: 1,
    base64: true,
  });

  try {
    if (!saved.base64) throw new Error('The resized photo has no data.');

    const image = decodeJpeg(base64ToBytes(saved.base64), {
      useTArray: true,
      formatAsRGBA: true,
    });

    return rgbaToRgb(image.data);
  } finally {
    deleteQuietly(saved.uri);
  }
}

async function load(): Promise<Loaded | null> {
  const store = modelStore();
  const model = readInstalledModel(store);

  if (!model) return null;

  const { InferenceSession } = runtime();
  const session = await InferenceSession.create(store.uri(model.file));

  return { model, session };
}

/**
 * Starts loading the model into memory, once per app run, so the first photo
 * does not wait for it. A new model replaces the session when it is installed.
 * Does nothing where recognition cannot run.
 */
export function prepareProduceRecognition(): Promise<Loaded | null> {
  if (!produceRecognitionSupport().available) return Promise.resolve(null);
  if (loaded) return Promise.resolve(loaded);

  loading ??= load()
    .then((result) => {
      loaded = result;

      return result;
    })
    .catch(() => null)
    .finally(() => {
      loading = null;
    });

  return loading;
}

onModelInstalled(() => {
  const previous = loaded;

  loaded = null;
  void previous?.session.release().catch(() => undefined);
  void prepareProduceRecognition();
});

/** The model in memory, for the decision's thresholds; null until loaded. */
export function loadedProduceModel(): InstalledModel | null {
  return loaded?.model ?? null;
}

/**
 * What fruit or vegetable the photo shows: the model's top class and its
 * probability. Null when recognition cannot run or the model is not loaded
 * yet: the photo then goes on without it. The photo stays on the device.
 */
export async function recognizeProduce(
  source: PhotoSource,
  size?: { width: number; height: number },
): Promise<ProduceGuess | null> {
  if (!produceRecognitionSupport().available || !loaded) return null;

  const { model, session } = loaded;
  const { Tensor } = runtime();
  const pixels = await preparePixels(
    source,
    size?.width ?? INTERMEDIATE_SIDE,
    size?.height ?? INTERMEDIATE_SIDE,
  );
  const input = new Tensor('uint8', pixels, [1, MODEL_SIDE, MODEL_SIDE, 3]);
  const output = await session.run({ [model.input.name]: input });
  const probabilities = Object.values(output)[0]?.data as
    Float32Array | undefined;
  const top = probabilities ? topClass(probabilities, model.labels) : null;

  return top ? { ...top, modelVersion: model.version } : null;
}
