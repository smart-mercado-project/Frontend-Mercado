import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';
import { ScrollView } from 'react-native';

import AddCartItemScreen from '@/app/basket/add-item';
import { useLabelReadingSupport } from '@/hooks/useLabelReadingSupport';
import { prepareLabelImage } from '@/services/device/labelImage';
import { lookUpBarcode, searchSkus } from '@/services/domains/catalog';
import { readLabel, type LabelReading } from '@/services/domains/labelReading';
import { addCartItem, getActiveSession } from '@/services/domains/shopping';
import { listItemHistory } from '@/services/domains/itemHistory';
import { listMeasurementUnits } from '@/services/domains/referenceData';

let mockTorchOn = false;
const mockSearchParams = jest.fn(
  (): { mode?: string; listItem?: string } => ({}),
);

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockSearchParams(),
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
  // Focused while mounted: leaving the screen is unmounting it.
  useFocusEffect: (effect: () => void | (() => void)) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));

// The camera itself has its own tests; here it only needs to hand over the
// code a tap on Ler finds (`mockNextCode`) and the photo it takes, the way the
// real view does. The mode switch and the shutter are the screen's own.
let mockNextCode: string | undefined;
let mockPhotoFails = false;

jest.mock('@/components/ui/basket/BarcodeScannerView', () => {
  const { useImperativeHandle } = jest.requireActual('react');
  const { Text } = jest.requireActual('react-native');

  return {
    BarcodeScannerView: ({
      ref,
      mode,
      message,
    }: {
      ref?: unknown;
      mode?: string;
      message?: string | null;
    }) => {
      useImperativeHandle(ref, () => ({
        takeLabelPhoto: async () => {
          if (mockPhotoFails) throw new Error('No photo');

          return {
            photo: { source: 'file:///photo.jpg', width: 3000, height: 4000 },
            frame: { x: 60, y: 50, width: 180, height: 150 },
            preview: { width: 300, height: 250 },
          };
        },
        torchOn: () => mockTorchOn,
        turnTorchOff: () => undefined,
        listenForCode: async () => {
          const data = mockNextCode;

          mockNextCode = undefined;

          return data ? { data, type: 'ean13' } : undefined;
        },
      }));

      // The camera says what the last tap on Ler found wrong over itself.
      return (
        <>
          <Text>{mode === 'label' ? 'camera de etiqueta' : 'camera'}</Text>
          {message ? <Text>{message}</Text> : null}
        </>
      );
    },
  };
});

jest.mock('@/hooks/useLabelReadingSupport', () => ({
  useLabelReadingSupport: jest.fn(),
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

const mockSupport = jest.mocked(useLabelReadingSupport);
const mockPrepare = jest.mocked(prepareLabelImage);
const mockReadLabel = jest.mocked(readLabel);
const mockLookUpBarcode = jest.mocked(lookUpBarcode);
const mockSearchSkus = jest.mocked(searchSkus);
const mockAddCartItem = jest.mocked(addCartItem);
const mockGetActiveSession = jest.mocked(getActiveSession);
const mockListMeasurementUnits = jest.mocked(listMeasurementUnits);

const coffee = {
  id: 'sku-cafe',
  name: 'Café torrado e moído',
  brand: 'Pilão',
  packageContent: { quantity: '500', unit: 'G' },
};

const reading = (overrides: Partial<LabelReading> = {}): LabelReading => ({
  kind: 'SHELF_LABEL',
  interpreter: 'LLM',
  interpreterVersion: 'llm-label-1@gemini/model',
  confidence: 'HIGH',
  prices: [{ amount: '13.90', type: 'REGULAR', selected: true }],
  unitPrice: { amount: '27.80', unit: 'KG' },
  priceConsistency: 'MATCHES',
  warnings: [],
  ...overrides,
});

const biscuit = reading({
  prices: [{ amount: '4.79', type: 'REGULAR', selected: true }],
  unitPrice: { amount: '23.95', unit: 'KG' },
  product: {
    name: 'Biscoito Amanteigado Triplo',
    brand: 'Vitarella',
    packageContent: { quantity: '200', unit: 'G' },
  },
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

async function renderScreen() {
  await render(<AddCartItemScreen />, { wrapper: createWrapper() });
  await waitFor(() => expect(mockGetActiveSession).toHaveBeenCalled());
}

async function addedLine() {
  await waitFor(() => expect(mockAddCartItem).toHaveBeenCalledTimes(1));

  return mockAddCartItem.mock.calls[0][1];
}

async function photographLabel() {
  await fireEvent.press(await screen.findByLabelText('Ler'));
}

/**
 * A tap on Ler with a product's barcode in the box, on its package: the code
 * is read, and the photo shows no label to read.
 */
async function scanCode(code = '7896089012019') {
  mockNextCode = code;
  mockPhotoFails = true;
  await fireEvent.press(await screen.findByLabelText('Ler'));
  mockPhotoFails = false;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockNextCode = undefined;
  mockPhotoFails = false;
  mockTorchOn = false;
  mockSearchParams.mockReturnValue({});
  mockSupport.mockReturnValue({ available: true });
  mockPrepare.mockResolvedValue({
    lines: [
      { text: 'R$ 13,90', box: { left: 0, top: 0, width: 100, height: 40 } },
    ],
  });
  mockListMeasurementUnits.mockResolvedValue([
    { code: 'G', symbol: 'g', dimension: 'MASS' },
    { code: 'PACKAGE', symbol: 'pacote', dimension: 'PACKAGE_COUNT' },
  ]);
  mockGetActiveSession.mockResolvedValue({ id: 'session-1' } as Awaited<
    ReturnType<typeof getActiveSession>
  >);
  mockAddCartItem.mockResolvedValue({
    id: 'session-1',
    items: [],
    summary: { itemCount: 1, totalAmount: '13.90', overBudget: false },
  } as unknown as Awaited<ReturnType<typeof addCartItem>>);
});

describe('AddCartItemScreen ways in', () => {
  it('leaves Da minha lista out of a purchase with no list', async () => {
    await renderScreen();

    await screen.findByLabelText('Adicionar manualmente');
    expect(screen.queryByLabelText('Da minha lista')).toBeNull();
  });
});

describe('AddCartItemScreen without label reading (Expo Go, web)', () => {
  it('reads only codes with Ler and keeps every other way in', async () => {
    mockSupport.mockReturnValue({ available: false, reason: 'expo-go' });
    mockLookUpBarcode.mockResolvedValue(coffee);

    await renderScreen();
    mockNextCode = '7896089012019';
    await fireEvent.press(screen.getByLabelText('Ler'));

    expect(await screen.findByText('Café torrado e moído')).toBeTruthy();
    expect(mockLookUpBarcode).toHaveBeenCalledWith('7896089012019');
    expect(mockPrepare).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Nome ou código de barras')).toBeTruthy();
    expect(screen.getByLabelText('Adicionar manualmente')).toBeTruthy();
    expect(
      screen.getByText(/indisponível neste ambiente \(expo-go\)/),
    ).toBeTruthy();
  });
});

describe('AddCartItemScreen reading a shelf label', () => {
  it('fills the price of a scanned product and records it as read', async () => {
    mockLookUpBarcode.mockResolvedValue(coffee);
    mockReadLabel.mockResolvedValue(reading());

    await renderScreen();
    await scanCode();
    await fireEvent.press(
      await screen.findByLabelText('Ler a etiqueta deste produto'),
    );
    await photographLabel();

    expect(mockReadLabel).toHaveBeenCalledWith(
      expect.objectContaining({ context: { skuId: 'sku-cafe' } }),
      expect.anything(),
    );
    expect(
      (await screen.findByLabelText('Preço na prateleira')).props.value,
    ).toBe('13,90');
    // A confident reading fills the price and says nothing more.
    expect(screen.queryByText('Preço lido da etiqueta.')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    expect(await addedLine()).toMatchObject({
      skuId: 'sku-cafe',
      priceAmount: '13.90',
      entryMethod: 'BARCODE',
      priceSource: 'SHELF_LABEL',
    });
  });

  it('records a price the shopper corrected as typed', async () => {
    mockLookUpBarcode.mockResolvedValue(coffee);
    mockReadLabel.mockResolvedValue(reading());

    await renderScreen();
    await scanCode();
    await fireEvent.press(
      await screen.findByLabelText('Ler a etiqueta deste produto'),
    );
    await photographLabel();
    await fireEvent.changeText(
      await screen.findByLabelText('Preço na prateleira'),
      '12,90',
    );
    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    expect(await addedLine()).toMatchObject({
      priceAmount: '12.90',
      priceSource: 'MANUAL',
    });
  });

  it('turns a barcode printed on the label into that catalog product', async () => {
    // The API names the product of the GTIN it read with the reading itself.
    mockReadLabel.mockResolvedValue(
      reading({
        gtin: '7896089012019',
        catalogProduct: {
          barcode: '7896089012019',
          source: 'LABEL_TEXT',
          sku: coffee,
        },
      }),
    );

    await renderScreen();
    await photographLabel();

    expect(mockLookUpBarcode).not.toHaveBeenCalled();

    await fireEvent.press(
      await screen.findByLabelText('Adicionar e continuar lendo'),
    );

    expect(await addedLine()).toMatchObject({
      skuId: 'sku-cafe',
      entryMethod: 'SHELF_LABEL',
      priceSource: 'SHELF_LABEL',
    });
  });

  it('fills the form for a product the catalog does not know', async () => {
    mockReadLabel.mockResolvedValue(biscuit);

    await renderScreen();
    await photographLabel();

    expect(
      (await screen.findByLabelText('Nome do produto *')).props.value,
    ).toBe('Biscoito Amanteigado Triplo');
    expect(screen.getByLabelText('Marca').props.value).toBe('Vitarella');
    expect(screen.getByLabelText('Conteúdo').props.value).toBe('200');
    expect(
      screen.getByLabelText('Preço por embalagem (R$) *').props.value,
    ).toBe('4,79');

    await fireEvent.press(screen.getByLabelText('Adicionar ao carrinho'));

    expect(await addedLine()).toMatchObject({
      name: 'Biscoito Amanteigado Triplo',
      brand: 'Vitarella',
      packageContent: { quantity: '200.000000', unit: 'G' },
      priceAmount: '4.79',
      entryMethod: 'SHELF_LABEL',
      priceSource: 'SHELF_LABEL',
    });
  });

  it('says so when nothing on the photo could be read', async () => {
    mockPrepare.mockResolvedValue({
      lines: [
        {
          text: 'VAL 26/10/26',
          box: { left: 0, top: 0, width: 100, height: 20 },
        },
      ],
    });
    mockReadLabel.mockResolvedValue(
      reading({ confidence: 'NONE', prices: [], unitPrice: undefined }),
    );

    await renderScreen();
    await photographLabel();

    expect(
      await screen.findByText(/Não foi possível ler\. Segure firme/),
    ).toBeTruthy();
    expect(mockAddCartItem).not.toHaveBeenCalled();
  });

  it('suggests the torch when the reading fails with it off, and not with it on', async () => {
    mockPrepare.mockResolvedValue({ lines: [] });
    mockReadLabel.mockResolvedValue(
      reading({ confidence: 'NONE', prices: [], unitPrice: undefined }),
    );

    await renderScreen();
    await photographLabel();

    expect(
      await screen.findByText(/Se estiver escuro, ligue a lanterna\./),
    ).toBeTruthy();

    mockTorchOn = true;
    await photographLabel();

    await waitFor(() =>
      expect(screen.queryByText(/ligue a lanterna/)).toBeNull(),
    );
    expect(
      screen.getByText(/Não foi possível ler\. Segure firme/),
    ).toBeTruthy();
  });

  it('takes another photo by itself when the first shows text but no price', async () => {
    const line = (text: string, height: number, top: number) => ({
      text,
      box: { left: 0, top, width: 200, height },
    });

    mockPrepare
      .mockResolvedValueOnce({ lines: [line('AGUA MINERAL', 18, 0)] })
      .mockResolvedValueOnce({
        lines: [line('AGUA MINERAL', 18, 0), line('R$ 1,39', 40, 30)],
      });

    await renderScreen();
    await photographLabel();

    await waitFor(() => expect(mockReadLabel).toHaveBeenCalled());
    expect(mockPrepare).toHaveBeenCalledTimes(2);
    expect(mockReadLabel.mock.calls[0][0].lines).toHaveLength(2);
  });

  it('waits for a tap before using a label that seems to be of another product', async () => {
    mockLookUpBarcode.mockResolvedValue(coffee);
    mockReadLabel.mockResolvedValue(
      reading({ productMatch: 'MISMATCH', warnings: ['PRODUCT_MISMATCH'] }),
    );

    await renderScreen();
    await scanCode();
    await fireEvent.press(
      await screen.findByLabelText('Ler a etiqueta deste produto'),
    );
    await photographLabel();

    expect(await screen.findByText(/parece ser de outro produto/)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));
    expect(mockAddCartItem).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Usar mesmo assim'));
    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    expect((await addedLine()).priceSource).toBe('SHELF_LABEL');
  });

  it('drops a reading that lands after the shopper picked another product', async () => {
    let answer: (value: LabelReading) => void = () => {};

    mockLookUpBarcode.mockResolvedValue(coffee);
    mockSearchSkus.mockResolvedValue([
      { id: 'sku-acucar', name: 'Açúcar refinado', brand: 'União' },
    ]);
    mockReadLabel.mockImplementationOnce(
      () => new Promise<LabelReading>((resolve) => (answer = resolve)),
    );

    await renderScreen();
    await scanCode();
    await fireEvent.press(
      await screen.findByLabelText('Ler a etiqueta deste produto'),
    );
    await photographLabel();

    // While the label of the coffee is still being read, the shopper moves on.
    await fireEvent.changeText(
      screen.getByLabelText('Nome ou código de barras'),
      'açúcar',
    );
    // The keyboard's search key runs the search.
    await fireEvent(
      screen.getByLabelText('Nome ou código de barras'),
      'submitEditing',
    );
    await fireEvent.press(
      await screen.findByLabelText('Adicionar Açúcar refinado'),
    );
    await act(async () => answer(reading()));

    expect(
      (await screen.findByLabelText('Preço na prateleira')).props.value,
    ).toBe('');
    expect(screen.queryByText('Preço lido da etiqueta.')).toBeNull();
  });

  it('carries the read price and the reading into more details', async () => {
    mockLookUpBarcode.mockResolvedValue(coffee);
    mockReadLabel.mockResolvedValue(reading({ confidence: 'MEDIUM' }));

    await renderScreen();
    await scanCode();
    await fireEvent.press(
      await screen.findByLabelText('Ler a etiqueta deste produto'),
    );
    await photographLabel();
    await fireEvent.press(
      await screen.findByLabelText('Preencher mais detalhes'),
    );

    expect(
      (await screen.findByLabelText('Preço por embalagem (R$) *')).props.value,
    ).toBe('13,90');
    expect(screen.getByText('Confira o preço.')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Adicionar ao carrinho'));

    expect((await addedLine()).priceSource).toBe('SHELF_LABEL');
  });

  it('stops showing a read price as chosen once the shopper types another', async () => {
    mockReadLabel.mockResolvedValue({
      ...biscuit,
      prices: [
        { amount: '4.79', type: 'PROMOTIONAL', selected: true },
        { amount: '5.29', type: 'REGULAR', selected: false },
      ],
    });

    await renderScreen();
    await photographLabel();

    const chosen = () =>
      screen.getByLabelText(/Promoção R\$\s4,79/).props.accessibilityState;

    expect(chosen()).toMatchObject({ selected: true });

    await fireEvent.changeText(
      screen.getByLabelText('Preço por embalagem (R$) *'),
      '5,00',
    );

    expect(chosen()).toMatchObject({ selected: false });
  });

  it('keeps the quantity the shopper chose when the label is read again', async () => {
    mockLookUpBarcode.mockResolvedValue(coffee);
    mockReadLabel.mockResolvedValue(reading());

    await renderScreen();
    await scanCode();
    await fireEvent.press(await screen.findByLabelText('Aumentar quantidade'));
    await fireEvent.press(screen.getByLabelText('Aumentar quantidade'));
    await fireEvent.press(
      screen.getByLabelText('Ler a etiqueta deste produto'),
    );
    await photographLabel();
    await fireEvent.press(
      await screen.findByLabelText('Adicionar e continuar lendo'),
    );

    expect(await addedLine()).toMatchObject({
      quantity: '3.000000',
      priceAmount: '13.90',
    });
  });

  it('opens on the camera, ready to read, whatever Home asked', async () => {
    mockSearchParams.mockReturnValue({ mode: 'label' });

    await renderScreen();

    expect(screen.getByLabelText('Ler')).toBeTruthy();
    // Nothing is framed: one tap reads whatever the camera shows.
    expect(screen.getByText('camera')).toBeTruthy();
  });

  it('brings up the product of the code a tap reads, and fills its price from the label in the photo', async () => {
    mockLookUpBarcode.mockResolvedValue(coffee);
    mockReadLabel.mockResolvedValue(reading());
    mockNextCode = '7896089012019';

    await renderScreen();
    await photographLabel();

    expect(await screen.findByText('Café torrado e moído')).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByLabelText('Preço na prateleira').props.value).toBe(
        '13,90',
      ),
    );
    expect(mockReadLabel).toHaveBeenCalledWith(
      expect.objectContaining({ context: { skuId: 'sku-cafe' } }),
      expect.anything(),
    );

    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    expect(await addedLine()).toMatchObject({
      skuId: 'sku-cafe',
      priceAmount: '13.90',
      entryMethod: 'BARCODE',
      priceSource: 'SHELF_LABEL',
    });
  });

  it('reads the label in the photo for a code the catalog does not know', async () => {
    mockLookUpBarcode.mockResolvedValue(null);
    mockReadLabel.mockResolvedValue(biscuit);
    mockNextCode = '7896089012019';

    await renderScreen();
    await photographLabel();

    expect(
      (await screen.findByLabelText('Nome do produto *')).props.value,
    ).toBe('Biscoito Amanteigado Triplo');
    await fireEvent.press(screen.getByLabelText('Adicionar ao carrinho'));

    expect(await addedLine()).toMatchObject({
      barcode: '7896089012019',
      name: 'Biscoito Amanteigado Triplo',
    });
  });

  it('opens the form with an unknown code when the photo shows no label', async () => {
    mockLookUpBarcode.mockResolvedValue(null);
    mockPrepare.mockResolvedValue({ lines: [] });
    // With no text, the device reads nothing and the API is not asked.
    mockReadLabel.mockResolvedValue(
      reading({ confidence: 'NONE', prices: [], unitPrice: undefined }),
    );
    mockNextCode = '7896089012019';

    await renderScreen();
    await photographLabel();

    expect(
      await screen.findByText('Não encontramos este produto.'),
    ).toBeTruthy();
  });

  it('opens the form with an unknown code even when its label cannot be read', async () => {
    mockLookUpBarcode.mockResolvedValue(null);
    mockPrepare.mockRejectedValue(new Error('No text recognition'));
    mockNextCode = '7896089012019';

    await renderScreen();
    await photographLabel();

    expect(
      await screen.findByText('Não encontramos este produto.'),
    ).toBeTruthy();
  });

  it('offers one button and no mode to choose', async () => {
    await renderScreen();

    expect(screen.getByLabelText('Ler')).toBeTruthy();
    expect(screen.queryByLabelText('Etiqueta')).toBeNull();
    expect(screen.queryByLabelText('Código de barras')).toBeNull();
    expect(screen.queryByLabelText('Ler etiqueta')).toBeNull();
  });

  it('lets the shopper leave the label of a product without reading it', async () => {
    mockLookUpBarcode.mockResolvedValue(coffee);

    await renderScreen();
    await scanCode();
    await fireEvent.press(
      await screen.findByLabelText('Ler a etiqueta deste produto'),
    );
    expect(screen.getByText('camera de etiqueta')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Cancelar'));

    expect(await screen.findByLabelText('Preço na prateleira')).toBeTruthy();
    expect(mockReadLabel).not.toHaveBeenCalled();
  });

  it('reads the label of an unknown code from its notice', async () => {
    mockLookUpBarcode.mockResolvedValue(null);
    mockReadLabel.mockResolvedValue(biscuit);

    await renderScreen();
    await scanCode();
    await fireEvent.press(await screen.findByLabelText('Ler a etiqueta'));
    await photographLabel();
    await fireEvent.press(
      await screen.findByLabelText('Adicionar ao carrinho'),
    );

    expect(await addedLine()).toMatchObject({
      barcode: '7896089012019',
      name: 'Biscoito Amanteigado Triplo',
      entryMethod: 'SHELF_LABEL',
    });
  });

  it('scrolls back to the camera when the label is to be read', async () => {
    const scrollTo = jest.mocked(
      (ScrollView as unknown as { prototype: { scrollTo: jest.Mock } })
        .prototype.scrollTo,
    );

    mockLookUpBarcode.mockResolvedValue(null);

    await renderScreen();
    await scanCode();
    // The unknown code opened the form, scrolled up over the camera.
    await screen.findByLabelText('Ler a etiqueta');
    scrollTo.mockClear();
    await fireEvent.press(screen.getByLabelText('Ler a etiqueta'));

    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: true });
  });
});

describe('AddCartItemScreen showing the price the device read first', () => {
  /** A label read for the scanned coffee whose API answer waits for `answer`. */
  async function readCoffeeLabel() {
    let answer: (value: LabelReading) => void = () => {};

    mockLookUpBarcode.mockResolvedValue(coffee);
    mockReadLabel.mockImplementationOnce(
      () => new Promise<LabelReading>((resolve) => (answer = resolve)),
    );

    await renderScreen();
    await scanCode();
    await fireEvent.press(
      await screen.findByLabelText('Ler a etiqueta deste produto'),
    );
    await photographLabel();

    return (value: LabelReading) => act(async () => answer(value));
  }

  it('fills the price at once and says it is being checked', async () => {
    const confirm = await readCoffeeLabel();

    expect(
      (await screen.findByLabelText('Preço na prateleira')).props.value,
    ).toBe('13,90');
    expect(screen.getByText('Conferindo o preço…')).toBeTruthy();

    await confirm(reading());

    await waitFor(() =>
      expect(screen.queryByText('Conferindo o preço…')).toBeNull(),
    );
    expect(screen.getByLabelText('Preço na prateleira').props.value).toBe(
      '13,90',
    );
  });

  it('takes the price the API read when the shopper has not touched it', async () => {
    const confirm = await readCoffeeLabel();

    await screen.findByText('Conferindo o preço…');
    await confirm(
      reading({
        prices: [{ amount: '12.90', type: 'PROMOTIONAL', selected: true }],
      }),
    );

    await waitFor(() =>
      expect(screen.getByLabelText('Preço na prateleira').props.value).toBe(
        '12,90',
      ),
    );
  });

  it('keeps a price the shopper typed while it was being checked', async () => {
    const confirm = await readCoffeeLabel();

    await fireEvent.changeText(
      await screen.findByLabelText('Preço na prateleira'),
      '11,50',
    );
    await confirm(
      reading({
        prices: [{ amount: '12.90', type: 'PROMOTIONAL', selected: true }],
      }),
    );

    expect(screen.getByLabelText('Preço na prateleira').props.value).toBe(
      '11,50',
    );
  });

  it('adds with the price read on the device and drops the late answer', async () => {
    const confirm = await readCoffeeLabel();

    await screen.findByText('Conferindo o preço…');
    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    expect(await addedLine()).toMatchObject({
      skuId: 'sku-cafe',
      priceAmount: '13.90',
      priceSource: 'SHELF_LABEL',
    });

    await confirm(reading());

    expect(screen.queryByLabelText('Preço na prateleira')).toBeNull();
  });
});

describe('AddCartItemScreen showing a label read first on any photo', () => {
  /** A photo of a label whose API answer waits for the returned function. */
  async function photographWaiting() {
    let answer: (value: LabelReading) => void = () => {};

    mockReadLabel.mockImplementationOnce(
      () => new Promise<LabelReading>((resolve) => (answer = resolve)),
    );

    await renderScreen();
    await photographLabel();

    return (value: LabelReading) => act(async () => answer(value));
  }

  it('opens the form with the price read on the device before the API answers', async () => {
    await photographWaiting();

    expect(
      (await screen.findByLabelText('Preço por embalagem (R$) *')).props.value,
    ).toBe('13,90');
    expect(screen.getByText('Conferindo o preço…')).toBeTruthy();
  });

  it('fills what the shopper left from the answer, keeps what they typed, and says the price changed', async () => {
    const confirm = await photographWaiting();

    await fireEvent.changeText(
      await screen.findByLabelText('Nome do produto *'),
      'Biscoito da casa',
    );
    await confirm(biscuit);

    await waitFor(() =>
      expect(
        screen.getByLabelText('Preço por embalagem (R$) *').props.value,
      ).toBe('4,79'),
    );
    expect(screen.getByLabelText('Nome do produto *').props.value).toBe(
      'Biscoito da casa',
    );
    expect(screen.getByLabelText('Marca').props.value).toBe('Vitarella');
    expect(screen.getByText('Preço corrigido.')).toBeTruthy();
  });

  it('shows the name read on the device before the answer, which then replaces it', async () => {
    mockPrepare.mockResolvedValue({
      lines: [
        {
          text: 'BISC AMANTEIGADO TRIPLO 200G',
          box: { left: 0, top: 0, width: 300, height: 18 },
        },
        { text: 'R$ 13,90', box: { left: 0, top: 30, width: 100, height: 40 } },
      ],
    });
    const confirm = await photographWaiting();

    expect(
      (await screen.findByLabelText('Nome do produto *')).props.value,
    ).toBe('Bisc Amanteigado Triplo');

    await confirm(biscuit);

    await waitFor(() =>
      expect(screen.getByLabelText('Nome do produto *').props.value).toBe(
        'Biscoito Amanteigado Triplo',
      ),
    );
  });

  it('fills the name the answer read into a form the shopper left untouched', async () => {
    const confirm = await photographWaiting();

    await screen.findByLabelText('Nome do produto *');
    await confirm(biscuit);

    await waitFor(() =>
      expect(screen.getByLabelText('Nome do produto *').props.value).toBe(
        'Biscoito Amanteigado Triplo',
      ),
    );
  });

  it('fills the name from an answer with no price and keeps the price read on the device', async () => {
    const confirm = await photographWaiting();

    await screen.findByLabelText('Nome do produto *');
    await confirm(
      reading({
        confidence: 'NONE',
        prices: [],
        unitPrice: undefined,
        product: { name: 'Água Mineral sem Gás' },
      }),
    );

    await waitFor(() =>
      expect(screen.getByLabelText('Nome do produto *').props.value).toBe(
        'Água Mineral sem Gás',
      ),
    );
    expect(
      screen.getByLabelText('Preço por embalagem (R$) *').props.value,
    ).toBe('13,90');
    expect(screen.getByText('Confira o preço.')).toBeTruthy();
  });

  it('drops the answer once the shopper left the form it would fill', async () => {
    const confirm = await photographWaiting();

    await fireEvent.press(
      await screen.findByLabelText('Voltar. Mais detalhes'),
    );
    await confirm(biscuit);

    expect(screen.queryByLabelText('Nome do produto *')).toBeNull();
    expect(screen.queryByLabelText('Preço na prateleira')).toBeNull();
  });

  it('opens the card of the product the printed code names before the API answers', async () => {
    const sugar = { id: 'sku-acucar', name: 'Açúcar refinado', brand: 'União' };

    mockPrepare.mockResolvedValue({
      lines: [
        { text: 'R$ 13,90', box: { left: 0, top: 0, width: 100, height: 40 } },
      ],
      barcode: '7891910000197',
    });
    mockLookUpBarcode.mockResolvedValue(sugar);

    const confirm = await photographWaiting();

    expect(await screen.findByText('Açúcar refinado')).toBeTruthy();
    expect(screen.getByLabelText('Preço na prateleira').props.value).toBe(
      '13,90',
    );
    expect(screen.getByText('Conferindo o preço…')).toBeTruthy();

    await confirm(
      reading({
        prices: [{ amount: '12.90', type: 'PROMOTIONAL', selected: true }],
        catalogProduct: {
          barcode: '7891910000197',
          source: 'PRINTED_CODE',
          sku: sugar,
        },
      }),
    );

    await waitFor(() =>
      expect(screen.getByLabelText('Preço na prateleira').props.value).toBe(
        '12,90',
      ),
    );
    expect(screen.queryByText('Conferindo o preço…')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    expect(await addedLine()).toMatchObject({
      skuId: 'sku-acucar',
      priceAmount: '12.90',
      entryMethod: 'SHELF_LABEL',
      priceSource: 'SHELF_LABEL',
    });
  });
});

describe('AddCartItemScreen with a code printed on the label', () => {
  const sugar = { id: 'sku-acucar', name: 'Açúcar refinado', brand: 'União' };

  beforeEach(() => {
    mockPrepare.mockResolvedValue({
      lines: [
        { text: 'R$ 13,90', box: { left: 0, top: 0, width: 100, height: 40 } },
      ],
      barcode: '7891910000197',
    });
    mockLookUpBarcode.mockImplementation(async (code) =>
      code === '7891910000197' ? sugar : coffee,
    );
  });

  /**
   * The API answers with the product the printed code names, the way it looks
   * codes up: the code read in the photo is in the request.
   */
  const answer = (read: LabelReading) =>
    mockReadLabel.mockImplementation(async (request) => {
      const code = request.printedBarcode;

      return code
        ? {
            ...read,
            catalogProduct: {
              barcode: code,
              source: 'PRINTED_CODE',
              sku: code === '7891910000197' ? sugar : coffee,
            },
          }
        : read;
    });

  it('takes the product from the code and checks the label against it', async () => {
    answer(reading());

    await renderScreen();
    await photographLabel();

    // One request: the API looks the code up and checks the label against it.
    expect(mockReadLabel).toHaveBeenCalledTimes(1);
    expect(mockReadLabel.mock.calls[0][0]).toMatchObject({
      printedBarcode: '7891910000197',
    });
    expect(mockReadLabel.mock.calls[0][0].context).toBeUndefined();

    await fireEvent.press(
      await screen.findByLabelText('Adicionar e continuar lendo'),
    );

    expect(await addedLine()).toMatchObject({
      skuId: 'sku-acucar',
      priceAmount: '13.90',
      entryMethod: 'SHELF_LABEL',
      priceSource: 'SHELF_LABEL',
    });
  });

  it('is certain a label of another product is not the one scanned', async () => {
    answer(reading());

    await renderScreen();
    await scanCode();
    await fireEvent.press(
      await screen.findByLabelText('Ler a etiqueta deste produto'),
    );
    await photographLabel();

    expect(
      await screen.findByText(/O código desta etiqueta é de outro produto/),
    ).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));
    expect(mockAddCartItem).not.toHaveBeenCalled();
  });

  it('trusts the code over a doubt the reading raised', async () => {
    mockPrepare.mockResolvedValue({
      lines: [
        { text: 'R$ 13,90', box: { left: 0, top: 0, width: 100, height: 40 } },
      ],
      barcode: '7896089012019',
    });
    answer(
      reading({ productMatch: 'MISMATCH', warnings: ['PRODUCT_MISMATCH'] }),
    );

    await renderScreen();
    await scanCode();
    await fireEvent.press(
      await screen.findByLabelText('Ler a etiqueta deste produto'),
    );
    await photographLabel();
    await waitFor(() =>
      expect(screen.getByLabelText('Preço na prateleira').props.value).toBe(
        '13,90',
      ),
    );

    expect(screen.queryByText(/outro produto/)).toBeNull();

    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    expect((await addedLine()).skuId).toBe('sku-cafe');
  });

  it('offers the product of the code even when the text was unreadable', async () => {
    answer(reading({ confidence: 'NONE', prices: [], unitPrice: undefined }));

    await renderScreen();
    await photographLabel();

    expect(await screen.findByText('Açúcar refinado')).toBeTruthy();
    expect(
      (await screen.findByLabelText('Preço na prateleira')).props.value,
    ).toBe('');
  });
});

describe('AddCartItemScreen with the list the purchase started from', () => {
  const withList = {
    id: 'session-1',
    shoppingListName: 'Compras da semana',
    items: [],
    checklist: [
      {
        id: 'plan-coffee',
        skuId: 'sku-cafe',
        name: 'Café torrado',
        plannedQuantity: '1.000000',
        plannedUnit: 'PACKAGE',
        status: 'PENDING',
        activeCartItemIds: [],
      },
      {
        id: 'plan-soap',
        name: 'Sabão em pó',
        plannedQuantity: '2.000000',
        plannedUnit: 'KG',
        status: 'PENDING',
        activeCartItemIds: [],
      },
    ],
  } as unknown as Awaited<ReturnType<typeof getActiveSession>>;

  beforeEach(() => {
    mockGetActiveSession.mockResolvedValue(withList);
    mockLookUpBarcode.mockResolvedValue(coffee);
  });

  async function addScannedCoffee() {
    await scanCode();
    await fireEvent.changeText(
      await screen.findByLabelText('Preço na prateleira'),
      '13,90',
    );
    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));
  }

  it('offers Da minha lista with a list behind the purchase', async () => {
    await renderScreen();

    expect(await screen.findByLabelText('Da minha lista')).toBeTruthy();
  });

  it('joins a scanned product to the item it is planned as, unasked', async () => {
    await renderScreen();
    await scanCode();

    expect(
      await screen.findByLabelText('Para a lista: Café torrado'),
    ).toBeTruthy();

    await fireEvent.changeText(
      screen.getByLabelText('Preço na prateleira'),
      '13,90',
    );
    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    expect((await addedLine()).sessionListItemId).toBe('plan-coffee');
  });

  it('opens with the item the checklist was tapped for, ready for its price', async () => {
    mockSearchParams.mockReturnValue({ listItem: 'plan-soap' });

    await renderScreen();

    // Planned by the kilo, with no package: the card asks for the weight.
    expect(await screen.findByLabelText('Peso (kg)')).toBeTruthy();
    expect(screen.getByLabelText('Para a lista: Sabão em pó')).toBeTruthy();
  });

  it('keeps the item the checklist was tapped for when another product is read', async () => {
    mockSearchParams.mockReturnValue({ listItem: 'plan-soap' });
    mockLookUpBarcode.mockResolvedValue({ ...coffee, id: 'sku-other' });

    await renderScreen();
    await screen.findByLabelText('Para a lista: Sabão em pó');
    // The card waits for its price; reading another product means leaving it.
    await fireEvent.press(screen.getByLabelText('Cancelar'));
    await addScannedCoffee();

    expect((await addedLine()).sessionListItemId).toBe('plan-soap');
  });

  it('adds a planned item with what the list planned, and its last price', async () => {
    jest.mocked(listItemHistory).mockImplementation(async ({ q } = {}) =>
      q === 'Café torrado'
        ? [
            {
              skuId: 'sku-cafe',
              name: 'Café torrado',
              lastPrice: {
                amount: '12.50',
                unit: 'PACKAGE',
                observedAt: '2026-11-01T10:00:00.000Z',
              },
              timesPurchased: 3,
              lastPurchasedAt: '2026-11-01T10:00:00.000Z',
            },
          ]
        : [],
    );

    await renderScreen();
    await fireEvent.press(await screen.findByLabelText('Da minha lista'));
    await fireEvent.press(screen.getByLabelText('Adicionar Café torrado'));

    // The last price paid comes as a suggestion to confirm.
    expect(
      (await screen.findByLabelText('Preço na prateleira')).props.value,
    ).toBe('12,50');
    expect(screen.getByText('Comprado antes')).toBeTruthy();
    expect(screen.getByLabelText('Para a lista: Café torrado')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    expect(await addedLine()).toMatchObject({
      skuId: 'sku-cafe',
      priceAmount: '12.50',
      sessionListItemId: 'plan-coffee',
      entryMethod: 'CATALOG_SEARCH',
    });
  });

  it('ties a product typed in to the planned item chosen in the form', async () => {
    await renderScreen();
    await fireEvent.press(
      await screen.findByLabelText('Adicionar manualmente'),
    );
    await fireEvent.changeText(
      await screen.findByLabelText('Nome do produto *'),
      'Sabão líquido',
    );
    await fireEvent.changeText(
      screen.getByLabelText('Preço por embalagem (R$) *'),
      '19,90',
    );
    await fireEvent.press(screen.getByLabelText('Item da lista: nenhum'));
    await fireEvent.press(screen.getByLabelText('Sabão em pó'));
    await fireEvent.press(screen.getByLabelText('Adicionar ao carrinho'));

    expect(await addedLine()).toMatchObject({
      name: 'Sabão líquido',
      sessionListItemId: 'plan-soap',
    });
  });

  it('says what tapping a planned item does', async () => {
    await renderScreen();
    await fireEvent.press(await screen.findByLabelText('Da minha lista'));

    expect(screen.getAllByText('Adicionar').length).toBeGreaterThan(0);
  });

  it('lets the shopper say a product is for no planned item', async () => {
    mockSearchParams.mockReturnValue({ listItem: 'plan-soap' });
    mockLookUpBarcode.mockResolvedValue({ ...coffee, id: 'sku-other' });

    await renderScreen();
    await screen.findByLabelText('Para a lista: Sabão em pó');
    await fireEvent.press(screen.getByLabelText('Cancelar'));
    await scanCode();
    await fireEvent.press(
      await screen.findByLabelText('Para a lista: Sabão em pó'),
    );
    await fireEvent.press(screen.getByLabelText('Nenhum'));

    expect(screen.getByLabelText('Item da lista: nenhum')).toBeTruthy();

    await fireEvent.changeText(
      screen.getByLabelText('Preço na prateleira'),
      '13,90',
    );
    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    expect((await addedLine()).sessionListItemId).toBeUndefined();
  });
});
