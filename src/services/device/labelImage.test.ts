import { File } from 'expo-file-system';

import { prepareLabelImage } from '@/services/device/labelImage';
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
const mockCalls: { crop?: unknown; resize?: unknown; save?: unknown }[] = [];
let mockBase64ForSize: (side: number) => string = () => 'AAAA';

jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: jest.fn(() => {
      const call: Record<string, unknown> = {};
      mockCalls.push(call);
      const context = {
        crop: (rect: unknown) => ((call.crop = rect), context),
        resize: (size: unknown) => ((call.resize = size), context),
        renderAsync: async () => ({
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
  photo: { uri: 'file:///photo.jpg', width: 3000, height: 4000 },
  frame: { x: 30, y: 300, width: 300, height: 120 },
  preview: { width: 360, height: 800 },
};

const line = {
  text: 'R$ 13,90',
  box: { left: 90, top: 40, width: 140, height: 44 },
};

beforeEach(() => {
  mockCalls.length = 0;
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

  it('sends no image when the photo had no text', async () => {
    mockRecognizeLines.mockResolvedValue([]);

    const prepared = await prepareLabelImage(capture);

    expect(prepared).toEqual({ lines: [] });
    expect(mockCalls).toHaveLength(1);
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
    });
  });

  it('deletes the photo and every copy, even when reading fails', async () => {
    mockRecognizeLines.mockRejectedValue(new Error('ocr'));

    await expect(prepareLabelImage(capture)).rejects.toThrow('ocr');

    expect(mockDelete).toHaveBeenCalledWith('file:///photo.jpg');
    expect(mockDelete).toHaveBeenCalledWith('file:///tmp/1.jpg');
  });

  it('deletes everything after a successful reading too', async () => {
    await prepareLabelImage(capture);

    expect(mockDelete.mock.calls.map(([uri]) => uri)).toEqual([
      'file:///photo.jpg',
      'file:///tmp/1.jpg',
      'file:///tmp/2.jpg',
    ]);
    expect(File).toHaveBeenCalledTimes(3);
  });
});
