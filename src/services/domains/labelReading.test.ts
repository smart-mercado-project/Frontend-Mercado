import { AxiosError, AxiosHeaders, CanceledError } from 'axios';

import {
  LABEL_READING_TIMEOUT_MS,
  prepareLines,
  readLabel,
  type LabelReading,
  type LabelReadingRequest,
} from '@/services/domains/labelReading';
import { api } from '@/services/http/api';

jest.mock('@/services/http/api', () => ({
  api: { post: jest.fn() },
}));

const mockPost = jest.mocked(api.post);

const request: LabelReadingRequest = {
  kind: 'SHELF_LABEL',
  lines: [
    {
      text: 'CAFE PILAO 500G',
      box: { left: 10, top: 0, width: 300, height: 18 },
    },
    { text: 'R$ 13,90', box: { left: 10, top: 40, width: 200, height: 44 } },
  ],
  context: { skuId: 'sku-cafe' },
};

const fromApi: LabelReading = {
  kind: 'SHELF_LABEL',
  interpreter: 'RULES',
  interpreterVersion: 'rules-1',
  confidence: 'HIGH',
  prices: [{ amount: '13.90', type: 'REGULAR', selected: true }],
  priceConsistency: 'MATCHES',
  productMatch: 'MATCHES',
  warnings: [],
};

function httpError(status: number, code?: string) {
  return new AxiosError('failed', undefined, undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: code ? { code } : {},
  });
}

const timeout = () => new AxiosError('timeout', 'ECONNABORTED');
const offline = () => new AxiosError('Network Error', 'ERR_NETWORK');

beforeEach(() => jest.clearAllMocks());

describe('readLabel', () => {
  it('returns what the API read, within its own timeout', async () => {
    mockPost.mockResolvedValue({ data: fromApi });

    await expect(readLabel(request)).resolves.toEqual(fromApi);
    expect(mockPost).toHaveBeenCalledWith(
      '/api/capture/label-readings',
      expect.objectContaining({
        kind: 'SHELF_LABEL',
        context: { skuId: 'sku-cafe' },
      }),
      expect.objectContaining({ timeout: LABEL_READING_TIMEOUT_MS }),
    );
  });

  it.each([
    ['a timeout', timeout, 'timeout'],
    ['no network', offline, 'network'],
    ['a missing endpoint', () => httpError(404), 'unavailable'],
    ['a server error', () => httpError(503), 'unavailable'],
  ])('reads on the device after %s', async (_, failure, localReason) => {
    mockPost.mockRejectedValue(failure());

    const reading = await readLabel(request);

    expect(reading).toMatchObject({
      interpreter: 'LOCAL',
      localReason,
      confidence: 'MEDIUM',
      prices: [{ amount: '13.90', selected: true }],
    });
  });

  it.each([400, 401])(
    'does not hide a %i behind the local reading',
    async (status) => {
      mockPost.mockRejectedValue(httpError(status));

      await expect(readLabel(request)).rejects.toBeInstanceOf(AxiosError);
    },
  );

  it('hands over how long the API took for each stage', async () => {
    mockPost.mockResolvedValue({
      data: fromApi,
      headers: { 'server-timing': 'rules;dur=1.2, total;dur=3.4' },
    });
    const onServerTiming = jest.fn();

    await readLabel(request, { onServerTiming });

    expect(onServerTiming).toHaveBeenCalledWith('rules;dur=1.2, total;dur=3.4');
  });

  it('sends the printed code and gets its product in the same request', async () => {
    const sku = { id: 'sku-cafe', name: 'Café Pilão' };
    const named: LabelReading = {
      ...fromApi,
      catalogProduct: { barcode: '7896089012019', source: 'PRINTED_CODE', sku },
    };
    mockPost.mockResolvedValue({ data: named });

    const reading = await readLabel({
      ...request,
      printedBarcode: '7896089012019',
    });

    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost.mock.calls[0][1]).toMatchObject({
      printedBarcode: '7896089012019',
    });
    expect(reading.catalogProduct?.sku).toEqual(sku);
  });

  it('does not call the API when the photo had no text', async () => {
    const reading = await readLabel({ ...request, lines: [] });

    expect(mockPost).not.toHaveBeenCalled();
    expect(reading.confidence).toBe('NONE');
  });

  it('lets a cancelled reading stay cancelled', async () => {
    mockPost.mockRejectedValue(new CanceledError());

    await expect(readLabel(request)).rejects.toBeInstanceOf(CanceledError);
  });
});

describe('prepareLines', () => {
  it('fits OCR lines into what the API accepts', () => {
    const prepared = prepareLines([
      { text: '  ', box: { left: 0, top: 0, width: 10, height: 10 } },
      {
        text: ` ${'x'.repeat(250)} `,
        box: { left: -3.4, top: 12.6, width: 0, height: 20000 },
      },
    ]);

    expect(prepared).toHaveLength(1);
    expect(prepared[0].text).toHaveLength(200);
    expect(prepared[0].box).toEqual({
      left: 0,
      top: 13,
      width: 1,
      height: 10000,
    });
  });

  it('keeps at most 60 lines', () => {
    const many = Array.from({ length: 70 }, (_, index) => ({
      text: `line ${index}`,
      box: { left: 0, top: index, width: 10, height: 10 },
    }));

    expect(prepareLines(many)).toHaveLength(60);
  });
});
