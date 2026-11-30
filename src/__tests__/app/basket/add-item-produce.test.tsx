import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';

import AddCartItemScreen from '@/app/basket/add-item';
import { useLabelReadingSupport } from '@/hooks/useLabelReadingSupport';
import { useProduceRecognitionSupport } from '@/hooks/useProduceRecognitionSupport';
import { prepareLabelImage } from '@/services/device/labelImage';
import { recognizeProduce } from '@/services/device/produceRecognizer';
import { readLabel, type LabelReading } from '@/services/domains/labelReading';
import type { ProduceItem } from '@/services/domains/produce';
import { addCartItem, getActiveSession } from '@/services/domains/shopping';
import { listMeasurementUnits } from '@/services/domains/referenceData';

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({}),
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
  // Focused while mounted: leaving the screen is unmounting it.
  useFocusEffect: (effect: () => void | (() => void)) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));

// The camera hands over a photo when the screen's Ler asks, as the real view does.
jest.mock('@/components/ui/basket/BarcodeScannerView', () => {
  const { useImperativeHandle } = jest.requireActual('react');
  const { Text } = jest.requireActual('react-native');

  return {
    BarcodeScannerView: ({
      ref,
      message,
    }: {
      ref?: unknown;
      message?: string | null;
    }) => {
      useImperativeHandle(ref, () => ({
        // Produce and signs carry no product code.
        torchOn: () => mockTorchOn,
        turnTorchOff: () => undefined,
        listenForCode: async () => undefined,
        takeLabelPhoto: async () => ({
          photo: { source: 'file:///photo.jpg', width: 3000, height: 4000 },
          frame: { x: 0, y: 0, width: 300, height: 168 },
          preview: { width: 300, height: 168 },
        }),
      }));

      return (
        <>
          <Text>camera</Text>
          {message ? <Text>{message}</Text> : null}
        </>
      );
    },
  };
});

jest.mock('@/hooks/useLabelReadingSupport', () => ({
  useLabelReadingSupport: jest.fn(),
}));
jest.mock('@/hooks/useProduceRecognitionSupport', () => ({
  useProduceRecognitionSupport: jest.fn(),
}));
jest.mock('@/services/device/produceRecognizer', () => ({
  recognizeProduce: jest.fn(),
}));
jest.mock('@/services/device/temporaryFiles', () => ({
  deleteQuietly: jest.fn(),
}));
jest.mock('@/services/device/labelImage', () => ({
  prepareLabelImage: jest.fn(),
}));
jest.mock('@/services/domains/labelReading', () => ({
  readLabel: jest.fn(),
}));
jest.mock('@/services/domains/itemHistory', () => ({
  listItemHistory: jest.fn().mockResolvedValue([]),
}));
jest.mock('@/services/domains/referenceData', () => ({
  listMeasurementUnits: jest.fn(),
  UNIT_CODES: {
    gram: 'G',
    kilogram: 'KG',
    millilitre: 'ML',
    litre: 'L',
    unit: 'UNIT',
    package: 'PACKAGE',
  },
}));
jest.mock('@/services/domains/catalog', () => ({
  lookUpBarcode: jest.fn(),
  searchSkus: jest.fn(),
}));
jest.mock('@/services/domains/shopping', () => ({
  addCartItem: jest.fn(),
  getActiveSession: jest.fn(),
  startSession: jest.fn(),
}));

let mockTorchOn = false;
const mockRecognize = jest.mocked(recognizeProduce);
const mockRecognition = jest.mocked(useProduceRecognitionSupport);
const mockPrepare = jest.mocked(prepareLabelImage);
const mockReadLabel = jest.mocked(readLabel);
const mockAddCartItem = jest.mocked(addCartItem);
const mockGetActiveSession = jest.mocked(getActiveSession);

const item = (
  slug: string,
  name: string,
  species: string,
  defaultUnit = 'KG',
): ProduceItem => ({
  slug,
  name,
  species,
  aliases: [],
  category: {
    slug: 'produce-fruits',
    name: 'Fruits',
    path: 'Produce > Fruits',
  },
  defaultUnit,
});

const PRODUCE = [
  item('tomate', 'Tomate', 'tomate'),
  item('tomate-italiano', 'Tomate italiano', 'tomate'),
  item('abacaxi', 'Abacaxi', 'abacaxi', 'UNIT'),
];

const sign = (overrides: Partial<LabelReading> = {}): LabelReading => ({
  kind: 'PRODUCE_SIGN',
  interpreter: 'RULES',
  interpreterVersion: 'rules-1',
  confidence: 'HIGH',
  prices: [{ amount: '6.99', type: 'REGULAR', selected: true }],
  unitPrice: { amount: '6.99', unit: 'KG' },
  product: { name: 'Tomate italiano' },
  produceMatch: {
    slug: 'tomate-italiano',
    name: 'Tomate italiano',
    species: 'tomate',
  },
  priceConsistency: 'UNKNOWN',
  warnings: [],
  ...overrides,
});

const unreadable: LabelReading = {
  kind: 'SHELF_LABEL',
  interpreter: 'LOCAL',
  interpreterVersion: 'local-1',
  confidence: 'NONE',
  prices: [],
  priceConsistency: 'UNKNOWN',
  warnings: [],
};

const guess = (label: string, probability: number) => ({
  label,
  probability,
  modelVersion: 'produce-v1',
});

function createWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity, retry: false } },
  });

  return function Wrapper({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };
}

async function read() {
  await render(<AddCartItemScreen />, { wrapper: createWrapper() });
  await waitFor(() => expect(mockGetActiveSession).toHaveBeenCalled());
  await fireEvent.press(await screen.findByLabelText('Ler'));
}

async function addedLine() {
  await waitFor(() => expect(mockAddCartItem).toHaveBeenCalledTimes(1));

  return mockAddCartItem.mock.calls[0][1];
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useLabelReadingSupport).mockReturnValue({ available: true });
  mockRecognition.mockReturnValue({
    support: { available: true },
    ready: true,
    notFoundLabel: 'other',
    preselect: 0.2,
    produceItems: PRODUCE,
  });
  mockRecognize.mockResolvedValue(null);
  mockPrepare.mockResolvedValue({
    lines: [
      { text: 'R$ 6,99 kg', box: { left: 0, top: 0, width: 100, height: 40 } },
    ],
  });
  mockReadLabel.mockResolvedValue(unreadable);
  jest.mocked(listMeasurementUnits).mockResolvedValue([
    { code: 'KG', symbol: 'kg', dimension: 'MASS' },
    { code: 'UNIT', symbol: 'un', dimension: 'COUNT' },
    { code: 'PACKAGE', symbol: 'pacote', dimension: 'PACKAGE_COUNT' },
  ]);
  mockGetActiveSession.mockResolvedValue({ id: 'session-1' } as Awaited<
    ReturnType<typeof getActiveSession>
  >);
  mockAddCartItem.mockResolvedValue({
    id: 'session-1',
    items: [],
    summary: { itemCount: 1, totalAmount: '8.74', overBudget: false },
  } as unknown as Awaited<ReturnType<typeof addCartItem>>);
});

describe('AddCartItemScreen recognizing produce from a photo', () => {
  it('fills the species from the photo and the price from the sign', async () => {
    mockRecognize.mockResolvedValue(guess('tomate', 0.87316));
    mockReadLabel.mockResolvedValue(sign());

    await read();

    expect(await screen.findByText('Tomate italiano')).toBeTruthy();
    expect(screen.getByLabelText('Preço por kg').props.value).toBe('6,99');

    await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '1,25');
    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    const line = await addedLine();

    expect(line).toEqual(
      expect.objectContaining({
        produceSlug: 'tomate-italiano',
        quantity: '1.250000',
        unit: 'KG',
        priceAmount: '6.99',
        priceUnit: 'KG',
        entryMethod: 'PRODUCE_CAMERA',
        priceSource: 'PRODUCE_SIGN',
        captureFeedback: {
          modelVersion: 'produce-v1',
          suggestedLabel: 'tomate',
          confidence: '0.8732',
        },
      }),
    );
    // The server names the line after the produce item.
    expect(line).not.toHaveProperty('name');
  });

  it('trusts the photo over a sign of another species', async () => {
    mockRecognize.mockResolvedValue(guess('abacaxi', 0.7));
    mockReadLabel.mockResolvedValue(sign());

    await read();

    expect(await screen.findByText('Abacaxi')).toBeTruthy();
    expect(screen.queryByText('Tomate italiano')).toBeNull();
  });

  it('asks for the price when the photo has no sign', async () => {
    mockRecognize.mockResolvedValue(guess('abacaxi', 0.6));
    mockPrepare.mockResolvedValue({ lines: [] });

    await read();

    expect(await screen.findByText('Abacaxi')).toBeTruthy();

    const price = screen.getByLabelText('Preço por un');

    expect(price.props.value).toBe('');
    await fireEvent.changeText(price, '7,50');
    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    expect(await addedLine()).toMatchObject({
      produceSlug: 'abacaxi',
      quantity: '1.000000',
      unit: 'UNIT',
      priceAmount: '7.50',
      entryMethod: 'PRODUCE_CAMERA',
      priceSource: 'MANUAL',
      captureFeedback: { suggestedLabel: 'abacaxi', confidence: '0.6000' },
    });
  });

  it('records a renamed item as a rejected suggestion', async () => {
    mockRecognize.mockResolvedValue(guess('tomate', 0.41));
    mockReadLabel.mockResolvedValue(sign({ produceMatch: undefined }));

    await read();
    await fireEvent.changeText(
      await screen.findByLabelText('Peso (kg)'),
      '0,8',
    );
    await fireEvent.press(screen.getByLabelText('Preencher mais detalhes'));

    const name = await screen.findByLabelText('Nome do produto *');

    expect(name.props.value).toBe('Tomate');
    await fireEvent.changeText(name, 'Caqui');
    await fireEvent.press(screen.getByLabelText('Adicionar ao carrinho'));

    const line = await addedLine();

    expect(line).toMatchObject({
      name: 'Caqui',
      unit: 'KG',
      entryMethod: 'PRODUCE_CAMERA',
      captureFeedback: { suggestedLabel: 'tomate', confidence: '0.4100' },
    });
    expect(line.produceSlug).toBeUndefined();
  });

  it('keeps the produce item when the form keeps its name', async () => {
    mockRecognize.mockResolvedValue(guess('tomate', 0.9));
    mockPrepare.mockResolvedValue({ lines: [] });

    await read();
    await fireEvent.changeText(
      await screen.findByLabelText('Preço por kg'),
      '5,99',
    );
    await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '2');
    await fireEvent.press(screen.getByLabelText('Preencher mais detalhes'));
    await fireEvent.press(
      await screen.findByLabelText('Adicionar ao carrinho'),
    );

    expect(await addedLine()).toMatchObject({
      name: 'Tomate',
      produceSlug: 'tomate',
      entryMethod: 'PRODUCE_CAMERA',
      captureFeedback: { suggestedLabel: 'tomate' },
    });
  });

  it('says nothing was read when the model sees no produce and there is no text', async () => {
    mockRecognize.mockResolvedValue(guess('other', 0.95));
    mockPrepare.mockResolvedValue({ lines: [] });

    await read();

    expect(
      await screen.findByText(/Não foi possível ler\. Segure firme/),
    ).toBeTruthy();
    expect(screen.queryByTestId('quick-add-card')).toBeNull();
  });
});

describe('AddCartItemScreen reading a produce sign alone', () => {
  it('fills the item the sign names, with its price', async () => {
    mockReadLabel.mockResolvedValue(sign());

    await read();

    expect(await screen.findByText('Tomate italiano')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '0,5');
    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    const line = await addedLine();

    expect(line).toMatchObject({
      produceSlug: 'tomate-italiano',
      entryMethod: 'PRODUCE_SIGN',
      priceSource: 'PRODUCE_SIGN',
    });
    expect(line.captureFeedback).toBeUndefined();
  });

  it('keeps a name the API did not match as the shopper line', async () => {
    mockReadLabel.mockResolvedValue(
      sign({ produceMatch: undefined, product: { name: 'Caqui rama forte' } }),
    );

    await read();

    expect(await screen.findByText('Caqui rama forte')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '1');
    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    const line = await addedLine();

    expect(line).toMatchObject({
      name: 'Caqui rama forte',
      entryMethod: 'PRODUCE_SIGN',
      priceSource: 'PRODUCE_SIGN',
    });
    expect(line.produceSlug).toBeUndefined();
  });

  it('fills the form sold by the kilo with the price of a sign without a name', async () => {
    mockReadLabel.mockResolvedValue(
      sign({ produceMatch: undefined, product: undefined }),
    );

    await read();

    expect(
      (await screen.findByLabelText('Nome do produto *')).props.value,
    ).toBe('');
    expect(screen.getByLabelText('Preço por kg (R$) *').props.value).toBe(
      '6,99',
    );
    expect(screen.getByLabelText('Peso (kg) *')).toBeTruthy();
    expect(screen.queryByLabelText('Conteúdo')).toBeNull();
  });
});

describe('AddCartItemScreen without produce recognition', () => {
  it('reads signs and labels only, with no model answer sent', async () => {
    mockRecognition.mockReturnValue({
      support: { available: false, reason: 'disabled-by-env' },
      ready: false,
      produceItems: [],
    });
    mockRecognize.mockResolvedValue(guess('tomate', 0.99));
    mockPrepare.mockResolvedValue({ lines: [] });

    await read();

    // Without the model's thresholds no answer is ever preselected.
    expect(
      await screen.findByText(/Não foi possível ler\. Segure firme/),
    ).toBeTruthy();
  });
});
