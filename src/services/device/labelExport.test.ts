import { saveLabelForEvaluation } from '@/services/device/labelExport';
import type {
  LabelReading,
  LabelReadingRequest,
} from '@/services/domains/labelReading';

const mockWrites: { path: string; content: string; options?: unknown }[] = [];

jest.mock('expo-file-system', () => {
  class Directory {
    path: string;
    exists = false;
    constructor(parent: { path?: string } | string, name: string) {
      this.path = `${typeof parent === 'string' ? parent : parent.path}/${name}`;
    }
    create() {
      this.exists = true;
    }
  }
  class File {
    path: string;
    constructor(directory: { path: string }, name: string) {
      this.path = `${directory.path}/${name}`;
    }
    writeSync(content: string, options?: unknown) {
      mockWrites.push({ path: this.path, content, options });
    }
  }

  return { Directory, File, Paths: { document: { path: 'docs' } } };
});

const request: LabelReadingRequest = {
  kind: 'SHELF_LABEL',
  lines: [
    { text: 'R$ 4,79', box: { left: 90, top: 40, width: 140, height: 44 } },
  ],
  image: { mediaType: 'image/jpeg', data: 'BASE64' },
};

const reading: LabelReading = {
  kind: 'SHELF_LABEL',
  interpreter: 'LLM',
  interpreterVersion: 'llm-label-1@gemini/model',
  confidence: 'HIGH',
  prices: [{ amount: '4.79', type: 'REGULAR', selected: true }],
  unitPrice: { amount: '23.95', unit: 'KG' },
  product: { name: 'Biscoito Amanteigado Triplo', brand: 'Vitarella' },
  priceConsistency: 'MATCHES',
  warnings: [],
};

beforeEach(() => {
  mockWrites.length = 0;
});

describe('saveLabelForEvaluation', () => {
  it('writes the crop and the record the backend evaluation reads', () => {
    const name = saveLabelForEvaluation(
      request,
      reading,
      new Date('2026-10-27T03:00:00.000Z'),
    );

    expect(name).toBe('label-2026-10-27T03-00-00-000Z');
    expect(mockWrites[0]).toEqual({
      path: `docs/mercado-labels/${name}.jpg`,
      content: 'BASE64',
      options: { encoding: 'base64' },
    });

    const record = JSON.parse(mockWrites[1].content);

    expect(mockWrites[1].path).toBe(`docs/mercado-labels/${name}.json`);
    expect(record).toMatchObject({
      kind: 'SHELF_LABEL',
      lines: request.lines,
      image: `${name}.jpg`,
      expected: {
        price: '4.79',
        unitPrice: '23.95',
        name: 'Biscoito Amanteigado Triplo',
        brand: 'Vitarella',
      },
    });
  });

  it('leaves the price null for a label with no readable price', () => {
    saveLabelForEvaluation(
      { ...request, image: undefined },
      { ...reading, prices: [], unitPrice: undefined },
    );

    expect(mockWrites).toHaveLength(1);
    expect(JSON.parse(mockWrites[0].content)).toMatchObject({
      expected: { price: null },
    });
    expect(JSON.parse(mockWrites[0].content).image).toBeUndefined();
  });
});
