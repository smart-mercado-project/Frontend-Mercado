import { scanFromURLAsync } from 'expo-camera';

import { readLabelBarcode } from '@/services/device/photoBarcode';

jest.mock('expo-camera', () => ({ scanFromURLAsync: jest.fn() }));
jest.mock('@/components/ui/basket/BarcodeScannerView', () => ({
  SUPPORTED_BARCODE_TYPES: ['ean13', 'ean8', 'upc_a'],
}));

const mockScan = jest.mocked(scanFromURLAsync);

const result = (data: string, type = 'ean13') =>
  ({ data, type, cornerPoints: [], bounds: {} }) as unknown as Awaited<
    ReturnType<typeof scanFromURLAsync>
  >[number];

beforeEach(() => jest.clearAllMocks());

describe('readLabelBarcode', () => {
  it('reads the code in the crop with the supported symbologies', async () => {
    mockScan.mockResolvedValue([result('7896213004576')]);

    await expect(readLabelBarcode('file:///crop.jpg')).resolves.toBe(
      '7896213004576',
    );
    expect(mockScan).toHaveBeenCalledWith('file:///crop.jpg', [
      'ean13',
      'ean8',
      'upc_a',
    ]);
  });

  it('reads no code when the module fails', async () => {
    mockScan.mockRejectedValue(new Error('ML Kit unavailable'));

    await expect(readLabelBarcode('file:///crop.jpg')).resolves.toBeUndefined();
  });

  it('gives up on a code that takes too long', async () => {
    mockScan.mockReturnValue(new Promise(() => {}));

    await expect(
      readLabelBarcode('file:///crop.jpg', 10),
    ).resolves.toBeUndefined();
  });

  it('trusts no code when two different ones are in the frame', async () => {
    mockScan.mockResolvedValue([
      result('7896213004576'),
      result('7891000100103'),
    ]);

    await expect(readLabelBarcode('file:///crop.jpg')).resolves.toBeUndefined();
  });
});
