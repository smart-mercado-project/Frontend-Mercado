import { File } from 'expo-file-system';

import {
  PRINTED_CODE_GRACE_MS,
  prepareLabelImage,
} from '@/services/device/labelImage';
import { readLabelBarcode } from '@/services/device/photoBarcode';
import { recognizeLines } from '@/services/device/textRecognition';

jest.mock('@/services/device/textRecognition', () => ({
  recognizeLines: jest.fn(),
}));
jest.mock('@/services/device/photoBarcode', () => ({
  readLabelBarcode: jest.fn(),
}));

const mockDelete = jest.fn();

jest.mock('expo-file-system', () => ({
  File: jest.fn().mockImplementation((uri: string) => ({
    uri,
    exists: true,
    delete: () => mockDelete(uri),
  })),
}));

/** Every manipulation and save, in order, with the URIs each one produced. */
const mockCalls: {
  source?: unknown;
  crop?: unknown;
  resize?: unknown;
  save?: unknown;
}[] = [];
/** The native images released, by the order they were rendered in. */
const mockReleased: string[] = [];
let mockBase64ForSize: (side: number) => string = () => 'AAAA';

jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: jest.fn((source: unknown) => {
      const call: Record<string, unknown> = { source };
      mockCalls.push(call);
      const context = {
        crop: (rect: unknown) => ((call.crop = rect), context),
        resize: (size: unknown) => ((call.resize = size), context),
        renderAsync: async () => ({
          ref: `rendered-${mockCalls.indexOf(call) + 1}`,
          release: () =>
            mockReleased.push(`rendered-${mockCalls.indexOf(call) + 1}`),
          saveAsync: async (options: { base64?: boolean }) => {
            call.save = options;
            const index = mockCalls.length;
            const side =
              (call.resize as { width?: number } | undefined)?.width ?? 0;
            return {
              uri: `file:///tmp/${index}.jpg`,
              base64: options.base64 ? mockBase64ForSize(side) : undefined,
            };
          },
        }),
      };
      return context;
    }),
  },
}));

const mockRecognizeLines = jest.mocked(recognizeLines);
const mockReadLabelBarcode = jest.mocked(readLabelBarcode);

const capture = {
  photo: { source: 'file:///photo.jpg', width: 3000, height: 4000 },
  frame: { x: 30, y: 300, width: 300, height: 120 },
  preview: { width: 360, height: 800 },
};

const line = {
  text: 'R$ 13,90',
  box: { left: 90, top: 40, width: 140, height: 44 },
};

beforeEach(() => {
  mockCalls.length = 0;
  mockReleased.length = 0;
  mockBase64ForSize = () => 'AAAA';
  jest.clearAllMocks();
  mockRecognizeLines.mockResolvedValue([line]);
  mockReadLabelBarcode.mockResolvedValue(undefined);
});

describe('prepareLabelImage', () => {
  it('reads the text from the full-resolution crop of the frame', async () => {
    const prepared = await prepareLabelImage(capture);

    expect(mockCalls[0].crop).toEqual({
      originX: 750,
      originY: 1500,
      width: 1500,
      height: 600,
    });
    expect(mockRecognizeLines).toHaveBeenCalledWith('file:///tmp/1.jpg');
    expect(prepared.lines).toEqual([line]);
  });

  it('saves the crop it reads below full JPEG quality', async () => {
    await prepareLabelImage(capture);

    expect(mockCalls[0].save).toEqual({ format: 'jpeg', compress: 0.95 });
  });

  it('makes the copy from the crop in memory, while the text is read', async () => {
    let finishReading: (value: (typeof line)[]) => void = () => {};

    mockRecognizeLines.mockImplementation(
      () => new Promise((resolve) => (finishReading = resolve)),
    );

    const preparing = prepareLabelImage(capture);

    await new Promise((resolve) => setTimeout(resolve, 0));
    // The copy started before the text came back.
    expect(mockCalls[1]?.source).toMatchObject({ ref: 'rendered-1' });

    finishReading([line]);
    await preparing;

    expect(mockReleased).toEqual(['rendered-2', 'rendered-1']);
  });

  it('sends a copy at most 1024 px wide as JPEG', async () => {
    const prepared = await prepareLabelImage(capture);

    expect(mockCalls[1].resize).toEqual({ width: 1024, height: 410 });
    expect(mockCalls[1].save).toMatchObject({ format: 'jpeg', base64: true });
    expect(prepared.image).toEqual({ mediaType: 'image/jpeg', data: 'AAAA' });
  });

  it('tries a smaller copy, then none, when the copy is too big', async () => {
    const tooBig = 'A'.repeat(600 * 1024);

    mockBase64ForSize = () => tooBig;

    const prepared = await prepareLabelImage(capture);

    expect(mockCalls[2].resize).toEqual({ width: 768, height: 307 });
    expect(prepared.image).toBeUndefined();
    expect(prepared.lines).toEqual([line]);
  });

  it('sends no image when the photo had no text, and deletes the copy', async () => {
    mockRecognizeLines.mockResolvedValue([]);

    const prepared = await prepareLabelImage(capture);

    expect(prepared).toEqual({ lines: [], timings: expect.any(Object) });
    expect(mockDelete).toHaveBeenCalledWith('file:///tmp/2.jpg');
  });

  it('reads the printed code from the same crop as the text', async () => {
    mockReadLabelBarcode.mockResolvedValue('7896213004576');

    const prepared = await prepareLabelImage(capture);

    expect(mockReadLabelBarcode).toHaveBeenCalledWith('file:///tmp/1.jpg');
    expect(prepared.barcode).toBe('7896213004576');
  });

  it('keeps the code of a label whose text could not be read', async () => {
    mockRecognizeLines.mockResolvedValue([]);
    mockReadLabelBarcode.mockResolvedValue('7896213004576');

    await expect(prepareLabelImage(capture)).resolves.toEqual({
      lines: [],
      barcode: '7896213004576',
      timings: expect.any(Object),
    });
  });

  it('does not hold the text for a code that comes late', async () => {
    jest.useFakeTimers();
    mockReadLabelBarcode.mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve('7896213004576'), 1_000),
        ),
    );

    const preparing = prepareLabelImage(capture);

    await jest.advanceTimersByTimeAsync(PRINTED_CODE_GRACE_MS);
    const prepared = await preparing;

    expect(prepared.lines).toEqual([line]);
    expect(prepared.barcode).toBeUndefined();
    expect(prepared.timings).toMatchObject({ codeFound: false });
    jest.useRealTimers();
  });

  it('waits for the code of a photo without text, since it is all there is', async () => {
    jest.useFakeTimers();
    mockRecognizeLines.mockResolvedValue([]);
    mockReadLabelBarcode.mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve('7896213004576'), 1_000),
        ),
    );

    const preparing = prepareLabelImage(capture);

    await jest.advanceTimersByTimeAsync(1_000);

    await expect(preparing).resolves.toMatchObject({
      lines: [],
      barcode: '7896213004576',
    });
    jest.useRealTimers();
  });

  it('reports how long each step took', async () => {
    const prepared = await prepareLabelImage(capture);

    expect(prepared.timings).toEqual({
      crop: expect.any(Number),
      ocr: expect.any(Number),
      code: expect.any(Number),
      copy: expect.any(Number),
      codeFound: false,
      prepared: expect.any(Number),
    });
  });

  it('deletes the photo and every copy, even when reading fails', async () => {
    mockRecognizeLines.mockRejectedValue(new Error('ocr'));

    await expect(prepareLabelImage(capture)).rejects.toThrow('ocr');

    expect(mockDelete).toHaveBeenCalledWith('file:///photo.jpg');
    expect(mockDelete).toHaveBeenCalledWith('file:///tmp/1.jpg');
    expect(mockDelete).toHaveBeenCalledWith('file:///tmp/2.jpg');
  });

  it('deletes everything after a successful reading too', async () => {
    await prepareLabelImage(capture);

    expect(mockDelete.mock.calls.map(([uri]) => uri)).toEqual([
      'file:///tmp/1.jpg',
      'file:///tmp/2.jpg',
      'file:///photo.jpg',
    ]);
    expect(File).toHaveBeenCalledTimes(3);
  });

  it('crops a photo held in memory without decoding a file, and releases it', async () => {
    const picture = { release: jest.fn() };

    await prepareLabelImage({
      ...capture,
      photo: { ...capture.photo, source: picture as never },
    });

    expect(mockCalls[0].source).toBe(picture);
    expect(picture.release).toHaveBeenCalledTimes(1);
  });

  it('leaves a photo held in memory to a caller that still reads it', async () => {
    const picture = { release: jest.fn() };

    await prepareLabelImage(
      { ...capture, photo: { ...capture.photo, source: picture as never } },
      { keepPhoto: true },
    );

    expect(picture.release).not.toHaveBeenCalled();
  });
});
