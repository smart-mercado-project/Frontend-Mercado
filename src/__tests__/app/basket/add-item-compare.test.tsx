import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';
import { TextInput } from 'react-native';

import AddCartItemScreen from '@/app/basket/add-item';
import { useLabelReadingSupport } from '@/hooks/useLabelReadingSupport';
import { prepareLabelImage } from '@/services/device/labelImage';
import { lookUpBarcode, searchSkus } from '@/services/domains/catalog';
import { listItemHistory } from '@/services/domains/itemHistory';
import { readLabel, type LabelReading } from '@/services/domains/labelReading';
import { recordPriceObservations } from '@/services/domains/priceObservations';
import { listMeasurementUnits } from '@/services/domains/referenceData';
import {
  addCartItem,
  getActiveSession,
  substituteCartItem,
  type CartItem,
} from '@/services/domains/shopping';
import { comparisonStore } from '@/stores/comparisonStore';
import { entryFromCartItem } from '@/utils/compare/entries';
import { goBack } from '@/utils/navigation/goBack';

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({}),
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
  // Focused while mounted: leaving the screen is unmounting it.
  useFocusEffect: (effect: () => void | (() => void)) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));

jest.mock('@/utils/navigation/goBack', () => ({ goBack: jest.fn() }));

// The camera hands over the code a tap on Ler finds (`mockNextCode`) and a
// photo, the way the real view does.
let mockTorchOn = false;
let mockNextCode: string | undefined;
let mockPhotoFails = false;

jest.mock('@/components/ui/basket/BarcodeScannerView', () => {
  const { useImperativeHandle } = jest.requireActual('react');
  const { Text } = jest.requireActual('react-native');

  return {
    BarcodeScannerView: ({ ref }: { ref?: unknown }) => {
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

      return <Text>camera</Text>;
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
  listItemHistory: jest.fn(),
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
jest.mock('@/services/domains/priceObservations', () => ({
  recordPriceObservations: jest.fn(),
}));
jest.mock('@/services/domains/catalog', () => ({
  lookUpBarcode: jest.fn(),
  searchSkus: jest.fn(),
}));
jest.mock('@/services/domains/shopping', () => ({
  addCartItem: jest.fn(),
  getActiveSession: jest.fn(),
  startSession: jest.fn(),
  substituteCartItem: jest.fn(),
}));

const mockSupport = jest.mocked(useLabelReadingSupport);
const mockPrepare = jest.mocked(prepareLabelImage);
const mockReadLabel = jest.mocked(readLabel);
const mockLookUpBarcode = jest.mocked(lookUpBarcode);
const mockSearchSkus = jest.mocked(searchSkus);
const mockListItemHistory = jest.mocked(listItemHistory);
const mockAddCartItem = jest.mocked(addCartItem);
const mockSubstitute = jest.mocked(substituteCartItem);
const mockGetActiveSession = jest.mocked(getActiveSession);
const mockListMeasurementUnits = jest.mocked(listMeasurementUnits);
const mockRecordObservations = jest.mocked(recordPriceObservations);

const small = {
  id: 'sku-500g',
  name: 'Café 500 g',
  packageContent: { quantity: '500', unit: 'G' },
};
const large = {
  id: 'sku-1kg',
  name: 'Café 1 kg',
  packageContent: { quantity: '1', unit: 'KG' },
};

const priced = (amount: string): LabelReading => ({
  kind: 'SHELF_LABEL',
  interpreter: 'LLM',
  interpreterVersion: 'llm-label-1@gemini/model',
  confidence: 'HIGH',
  prices: [{ amount, type: 'REGULAR', selected: true }],
  priceConsistency: 'MATCHES',
  warnings: [],
});

const biscuitLine: CartItem = {
  id: 'line-biscuit',
  name: 'Biscoito',
  packageContent: { quantity: '200.000000', unit: 'G' },
  quantity: '1.000000',
  unit: 'PACKAGE',
  priceAmount: '4.79',
  priceUnit: 'PACKAGE',
  lineTotal: '4.79',
  addedAt: '2026-11-15T10:05:00Z',
  updatedAt: '2026-11-15T10:05:00Z',
};

const cartLine: CartItem = {
  id: 'line-1',
  skuId: 'sku-500g',
  name: 'Café 500 g',
  packageContent: { quantity: '500.000000', unit: 'G' },
  quantity: '2.000000',
  unit: 'PACKAGE',
  priceAmount: '13.90',
  priceUnit: 'PACKAGE',
  lineTotal: '27.80',
  addedAt: '2026-11-15T10:00:00Z',
  updatedAt: '2026-11-15T10:00:00Z',
};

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
  const view = await render(<AddCartItemScreen />, {
    wrapper: createWrapper(),
  });

  await waitFor(() => expect(mockGetActiveSession).toHaveBeenCalled());

  return view;
}

/** A tap on Ler on a package whose shelf label reads `price`. */
async function read(code: string, price?: string) {
  mockNextCode = code;
  mockPhotoFails = price === undefined;
  if (price) mockReadLabel.mockResolvedValueOnce(priced(price));
  await fireEvent.press(await screen.findByLabelText('Ler'));
  mockPhotoFails = false;
}

/**
 * The field that took the cursor last. The TextInput mock shares one `focus`
 * across instances, so the instance it was called on tells the field.
 */
const focusMock = () =>
  (TextInput as unknown as { prototype: { focus: jest.Mock } }).prototype.focus;
const lastFocused = () =>
  (
    focusMock().mock.contexts.at(-1) as
      { props: { accessibilityLabel?: string } } | undefined
  )?.props.accessibilityLabel;

/**
 * The ranked rows, by the position each says first. The cards keep the order
 * they came in and are only moved on screen, so the position is the order.
 */
const rankedNames = () =>
  screen
    .getAllByLabelText(/^\dº, /)
    .map((row) => String(row.props.accessibilityLabel).split(', '))
    .sort(([a], [b]) => parseInt(a, 10) - parseInt(b, 10))
    .map(([, name]) => name);

beforeEach(() => {
  jest.clearAllMocks();
  focusMock().mockClear();
  comparisonStore.clear();
  mockNextCode = undefined;
  mockPhotoFails = false;
  mockSupport.mockReturnValue({ available: true });
  mockPrepare.mockResolvedValue({
    lines: [{ text: 'R$', box: { left: 0, top: 0, width: 100, height: 40 } }],
  });
  mockListItemHistory.mockResolvedValue([]);
  mockRecordObservations.mockResolvedValue();
  mockListMeasurementUnits.mockResolvedValue([
    { code: 'G', symbol: 'g', dimension: 'MASS' },
    { code: 'KG', symbol: 'kg', dimension: 'MASS' },
    { code: 'PACKAGE', symbol: 'pacote', dimension: 'PACKAGE_COUNT' },
  ]);
  mockLookUpBarcode.mockImplementation(async (code) =>
    code === '1000' ? large : code === '500' ? small : null,
  );
  mockGetActiveSession.mockResolvedValue({
    id: 'session-1',
    items: [cartLine],
  } as unknown as Awaited<ReturnType<typeof getActiveSession>>);
  mockAddCartItem.mockResolvedValue({
    id: 'session-1',
    items: [],
  } as unknown as Awaited<ReturnType<typeof addCartItem>>);
  mockSubstitute.mockResolvedValue({
    id: 'session-1',
    items: [],
  } as unknown as Awaited<ReturnType<typeof substituteCartItem>>);
});

afterAll(() => comparisonStore.clear());

describe('AddCartItemScreen comparing products', () => {
  it('starts empty from the card, waiting for the first product', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Comparar produtos'));

    expect(screen.getByText('Comparando 0')).toBeTruthy();
    expect(screen.getByText('Leia o primeiro produto.')).toBeTruthy();
  });

  it('puts what Ler reads in the list, cheapest by measure first', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Comparar produtos'));

    await read('500', '13.90');
    await read('1000', '24.90');

    await waitFor(() =>
      expect(rankedNames()).toEqual(['Café 1 kg', 'Café 500 g']),
    );
    expect(screen.getByText('Comparando 2')).toBeTruthy();
    expect(screen.getByText('+12%')).toBeTruthy();
    // The card a read brings up stays out of sight while comparing.
    expect(screen.queryByLabelText('Adicionar e continuar lendo')).toBeNull();
  });

  it('waits for a price the label did not give', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Comparar produtos'));
    await read('500');

    // What is missing is said on the card, as the thing to do; the card
    // opens at that field.
    expect(await screen.findByText('Toque para informar o preço')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Café 500 g'));

    await waitFor(() => expect(lastFocused()).toBe('Preço — Café 500 g'));
  });

  it('starts from the product on the card, with its price', async () => {
    await renderScreen();
    await read('500');
    await fireEvent.changeText(
      await screen.findByLabelText('Preço na prateleira'),
      '13,90',
    );
    await fireEvent.press(screen.getByLabelText('Comparar'));

    expect(screen.getByText('Comparando 1')).toBeTruthy();
    expect(rankedNames()).toEqual(['Café 500 g']);
    expect(screen.queryByLabelText('Adicionar e continuar lendo')).toBeNull();
  });

  it('re-ranks a corrected price once the typing pauses, not at each digit', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Comparar produtos'));
    await read('500', '13.90');
    await read('1000', '24.90');
    await waitFor(() => expect(rankedNames()[0]).toBe('Café 1 kg'));

    await fireEvent.press(screen.getAllByLabelText(/^\dº, Café 500 g/)[0]);
    await fireEvent.changeText(
      screen.getByLabelText('Preço — Café 500 g'),
      '9,90',
    );

    // Right after the digit, the cards and their positions hold still.
    expect(rankedNames()).toEqual(['Café 1 kg', 'Café 500 g']);
    expect(screen.getByLabelText(/^2º, Café 500 g/)).toBeTruthy();

    // Once the typing pauses they move, with the product still open.
    await waitFor(() =>
      expect(rankedNames()).toEqual(['Café 500 g', 'Café 1 kg']),
    );
    expect(screen.getByLabelText(/^1º, Café 500 g/)).toBeTruthy();
    expect(screen.getByLabelText('Preço — Café 500 g')).toBeTruthy();
  });

  it('takes the cheapest as a new line and ends the comparison', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Comparar produtos'));
    await read('500', '13.90');
    await read('1000', '24.90');
    await waitFor(() => expect(rankedNames()[0]).toBe('Café 1 kg'));

    await fireEvent.press(screen.getByLabelText('Levar o 1'));

    await waitFor(() => expect(mockAddCartItem).toHaveBeenCalledTimes(1));
    expect(mockAddCartItem.mock.calls[0][1]).toMatchObject({
      skuId: 'sku-1kg',
      quantity: '1.000000',
      unit: 'PACKAGE',
      priceAmount: '24.90',
      entryMethod: 'BARCODE',
      priceSource: 'SHELF_LABEL',
    });
    expect(
      await screen.findByText('Café 1 kg entrou no carrinho'),
    ).toBeTruthy();
    expect(screen.queryByText(/^Comparando/)).toBeNull();
    expect(comparisonStore.get()).toBeNull();
    expect(mockRecordObservations).toHaveBeenCalledWith([
      { skuId: 'sku-500g', amount: '13.90', unit: undefined },
      { skuId: 'sku-1kg', amount: '24.90', unit: undefined },
    ]);
  });

  it('leaves without taking anything', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Comparar produtos'));
    await read('500', '13.90');
    await fireEvent.press(screen.getByLabelText('Sair'));

    expect(screen.queryByText(/^Comparando/)).toBeNull();
    expect(mockAddCartItem).not.toHaveBeenCalled();
    // The prices seen are kept for next time, even with nothing taken.
    expect(mockRecordObservations).toHaveBeenCalledWith([
      { skuId: 'sku-500g', amount: '13.90', unit: undefined },
    ]);
  });

  it('asks for the name of a code nobody knows, and never shows the code', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Comparar produtos'));
    await read('7891234567895');

    // Nothing else is coming for it: it opens with the cursor on the name.
    expect(await screen.findByText('Produto sem nome')).toBeTruthy();
    expect(screen.getByLabelText('Nome do produto')).toBeTruthy();
    await waitFor(() => expect(lastFocused()).toBe('Nome do produto'));
    expect(screen.queryByText(/7891234567895/)).toBeNull();
  });

  it('ends when the shopper leaves the screen, keeping the prices seen', async () => {
    const first = await renderScreen();

    await fireEvent.press(screen.getByLabelText('Comparar produtos'));
    await read('500', '13.90');
    await waitFor(() => expect(rankedNames()).toEqual(['Café 500 g']));
    await first.unmount();

    expect(comparisonStore.get()).toBeNull();
    expect(mockRecordObservations).toHaveBeenCalledWith([
      { skuId: 'sku-500g', amount: '13.90', unit: undefined },
    ]);

    await renderScreen();

    expect(screen.queryByText(/^Comparando/)).toBeNull();
  });

  it('swaps the cart line it was opened for, keeping the amount', async () => {
    comparisonStore.dispatch({
      type: 'start',
      sessionId: 'session-1',
      replacingItemId: 'line-1',
      entries: [entryFromCartItem(cartLine, 'in-cart')],
    });

    await renderScreen();
    expect(screen.getByText(/^No carrinho · /)).toBeTruthy();

    await read('1000', '24.90');
    await waitFor(() => expect(rankedNames()[0]).toBe('Café 1 kg'));
    await fireEvent.press(screen.getByLabelText('Levar o 1'));

    await waitFor(() => expect(mockSubstitute).toHaveBeenCalledTimes(1));
    expect(mockSubstitute).toHaveBeenCalledWith(
      'session-1',
      'line-1',
      expect.objectContaining({
        skuId: 'sku-1kg',
        quantity: '2.000000',
        priceAmount: '24.90',
      }),
    );
    expect(mockAddCartItem).not.toHaveBeenCalled();
  });

  it('pulls a product from history only when chosen, as a suggestion', async () => {
    mockListItemHistory.mockResolvedValue([
      {
        skuId: 'sku-500g',
        name: 'Café 500 g',
        packageContent: { quantity: '500', unit: 'G' },
        lastPrice: {
          amount: '12.50',
          unit: 'PACKAGE',
          observedAt: new Date().toISOString(),
        },
        timesPurchased: 1,
        lastPurchasedAt: new Date().toISOString(),
      },
    ]);

    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Comparar produtos'));

    expect(screen.queryAllByLabelText(/^\dº, /)).toHaveLength(0);

    await fireEvent.press(await screen.findByLabelText('Do histórico'));
    await fireEvent.press(
      await screen.findByLabelText('Selecionar Café 500 g'),
    );

    expect(rankedNames()).toEqual(['Café 500 g']);
    expect(screen.getByText('visto hoje, confira')).toBeTruthy();
  });

  it('counts the product taken for the planned item it was linked to', async () => {
    mockGetActiveSession.mockResolvedValue({
      id: 'session-1',
      items: [],
      checklist: [
        {
          id: 'plan-coffee',
          name: 'Café',
          plannedQuantity: '1.000000',
          plannedUnit: 'PACKAGE',
          status: 'PENDING',
          activeCartItemIds: [],
        },
      ],
    } as unknown as Awaited<ReturnType<typeof getActiveSession>>);

    await renderScreen();
    await fireEvent.press(await screen.findByLabelText('Comparar produtos'));
    await fireEvent.press(await screen.findByLabelText('Da minha lista'));
    // In a comparison, the planned item goes in as a card to price.
    await fireEvent.press(screen.getByLabelText('Comparar Café'));

    expect(await screen.findByLabelText('Preço — Café')).toBeTruthy();
    expect(screen.getByLabelText('Para a lista: Café')).toBeTruthy();

    await read('1000', '24.90');
    await waitFor(() => expect(rankedNames()).toEqual(['Café 1 kg']));
    await fireEvent.press(screen.getByLabelText('Levar o 1'));

    await waitFor(() => expect(mockAddCartItem).toHaveBeenCalledTimes(1));
    expect(mockAddCartItem.mock.calls[0][1].sessionListItemId).toBe(
      'plan-coffee',
    );
  });

  it('leaves without a word when keeping the prices fails', async () => {
    mockRecordObservations.mockRejectedValue(new Error('offline'));

    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Comparar produtos'));
    await read('500', '13.90');
    await fireEvent.press(screen.getByLabelText('Sair'));

    expect(screen.queryByText(/^Comparando/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  /** Adds a typed biscuit from the form; the cart answers with its line. */
  async function addBiscuit() {
    mockAddCartItem.mockResolvedValueOnce({
      id: 'session-1',
      items: [cartLine, biscuitLine],
    } as unknown as Awaited<ReturnType<typeof addCartItem>>);
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Adicionar manualmente'));
    await fireEvent.changeText(
      await screen.findByLabelText('Nome do produto *'),
      'Biscoito',
    );
    await fireEvent.changeText(
      screen.getByLabelText('Preço por embalagem (R$) *'),
      '4,79',
    );
    await fireEvent.press(screen.getByLabelText('Adicionar ao carrinho'));
    await screen.findByText('Item adicionado');
    // The sheet's button comes after the card's row of the same name.
    await fireEvent.press(
      screen.getAllByLabelText('Comparar produtos').at(-1)!,
    );
  }

  it('compares from the sheet starting with the item just added', async () => {
    await addBiscuit();

    expect(screen.queryByText('Item adicionado')).toBeNull();
    expect(screen.getByText('Comparando 1')).toBeTruthy();
    expect(screen.getByText(/^No carrinho · /)).toBeTruthy();
    expect(rankedNames()).toEqual(['Biscoito']);
  });

  it('swaps the item just added for the one taken, staying on the screen', async () => {
    await addBiscuit();
    // R$ 19,90 the kilo, against the biscuit's R$ 23,95.
    await read('1000', '19.90');
    await waitFor(() => expect(rankedNames()[0]).toBe('Café 1 kg'));
    await fireEvent.press(screen.getByLabelText('Levar o 1'));

    await waitFor(() => expect(mockSubstitute).toHaveBeenCalledTimes(1));
    expect(mockSubstitute).toHaveBeenCalledWith(
      'session-1',
      'line-biscuit',
      expect.objectContaining({ skuId: 'sku-1kg' }),
    );
    expect(goBack).not.toHaveBeenCalled();
    expect(screen.queryByText(/^Comparando/)).toBeNull();
  });

  it('compares from the form without adding the product', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Adicionar manualmente'));
    await fireEvent.changeText(
      await screen.findByLabelText('Nome do produto *'),
      'Biscoito',
    );
    await fireEvent.changeText(
      screen.getByLabelText('Preço por embalagem (R$) *'),
      '4,79',
    );
    await fireEvent.press(screen.getByLabelText('Comparar'));

    expect(mockAddCartItem).not.toHaveBeenCalled();
    expect(screen.getByText('Comparando 1')).toBeTruthy();
    // Without contents it is not ranked yet; the comparison asks for them.
    expect(screen.getByText('Biscoito')).toBeTruthy();
    expect(screen.getByText('Toque para informar o conteúdo')).toBeTruthy();
  });

  it('searches the catalog as the name is typed, with no key to press', async () => {
    mockSearchSkus.mockImplementation(async (term) =>
      term === 'yoPro' ? [{ id: 'sku-yopro', name: 'YoPro' }] : [],
    );
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Comparar produtos'));
    await fireEvent.press(screen.getByText('Buscar ou digitar'));

    const field = screen.getByPlaceholderText('Nome ou código de barras');

    await fireEvent.changeText(field, 'y');
    // One letter is not searched, but can already go in by its name.
    expect(screen.getByText('Adicionar "y"')).toBeTruthy();

    await fireEvent.changeText(field, 'yoPro');
    await fireEvent.press(await screen.findByLabelText('Adicionar YoPro'));

    expect(mockSearchSkus).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Comparando 1')).toBeTruthy();
    expect(screen.getByText('YoPro')).toBeTruthy();
  });

  it('opens and closes a card from the card itself', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Comparar produtos'));
    await read('500', '13.90');

    const card = await screen.findByLabelText(/^1º, Café 500 g/);

    expect(card.props.accessibilityState).toMatchObject({ expanded: false });
    await fireEvent.press(card);

    expect(screen.getByLabelText('Preço — Café 500 g')).toBeTruthy();
    expect(screen.getByLabelText('Levar este: Café 500 g')).toBeTruthy();
    expect(
      screen.getByLabelText(/^1º, Café 500 g/).props.accessibilityState,
    ).toMatchObject({ expanded: true });

    await fireEvent.press(screen.getByLabelText(/^1º, Café 500 g/));

    expect(screen.queryByLabelText('Preço — Café 500 g')).toBeNull();
  });

  it('marks the cheapest and draws the eye to what just came in', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Comparar produtos'));
    await read('500', '13.90');
    await read('1000', '24.90');
    await waitFor(() => expect(rankedNames()[0]).toBe('Café 1 kg'));

    expect(screen.getByText('Mais barato')).toBeTruthy();
    expect(screen.getByText('+12%')).toBeTruthy();
    // Only the product just read is highlighted.
    expect(screen.getAllByTestId('comparison-highlight')).toHaveLength(1);
  });
});
