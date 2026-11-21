import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders } from 'axios';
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
import { lookUpBarcode, searchSkus } from '@/services/domains/catalog';
import { listItemHistory } from '@/services/domains/itemHistory';
import {
  addCartItem,
  getActiveSession,
  startSession,
} from '@/services/domains/shopping';
import { listMeasurementUnits } from '@/services/domains/referenceData';

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({}),
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
  // Focused while mounted: leaving the screen is unmounting it.
  useFocusEffect: (effect: () => void | (() => void)) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));

const mockCameraView = jest.fn();

jest.mock('expo-camera', () => ({
  CameraView: (props: Record<string, unknown>) => {
    mockCameraView(props);

    return null;
  },
  useCameraPermissions: () => [{ granted: true, canAskAgain: true }, jest.fn()],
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

jest.mock('@/services/domains/catalog', () => ({
  lookUpBarcode: jest.fn(),
  searchSkus: jest.fn(),
}));

jest.mock('@/services/domains/shopping', () => ({
  addCartItem: jest.fn(),
  getActiveSession: jest.fn(),
  startSession: jest.fn(),
}));

const mockLookUpBarcode = jest.mocked(lookUpBarcode);
const mockSearchSkus = jest.mocked(searchSkus);
const mockListItemHistory = jest.mocked(listItemHistory);
const mockAddCartItem = jest.mocked(addCartItem);
const mockGetActiveSession = jest.mocked(getActiveSession);
const mockStartSession = jest.mocked(startSession);
const mockListMeasurementUnits = jest.mocked(listMeasurementUnits);

const coffee = {
  id: 'sku-cafe',
  name: 'Café torrado e moído',
  brand: 'Pilão',
  packageContent: { quantity: '500', unit: 'G' },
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

/** Feeds a code to the camera the way expo-camera reports a scan. */
/**
 * A tap on Ler while the camera shows a code, the way expo-camera reports it.
 * Label reading is off in these tests, so the tap reads the code only.
 */
async function scan(data: string) {
  await fireEvent.press(screen.getByLabelText('Ler'));

  const props = mockCameraView.mock.calls.at(-1)?.[0] as {
    onBarcodeScanned?: (result: {
      data: string;
      type: string;
      cornerPoints: [];
    }) => void;
  };

  await act(async () =>
    props.onBarcodeScanned?.({ data, type: 'ean13', cornerPoints: [] }),
  );
}

async function renderScreen() {
  await render(<AddCartItemScreen />, { wrapper: createWrapper() });
  // The camera turns on once units and the session have loaded.
  await waitFor(() => expect(mockGetActiveSession).toHaveBeenCalled());
}

beforeEach(() => {
  jest.clearAllMocks();
  mockListMeasurementUnits.mockResolvedValue([
    { code: 'G', symbol: 'g', dimension: 'MASS' },
    { code: 'PACKAGE', symbol: 'pacote', dimension: 'PACKAGE_COUNT' },
  ]);
  mockGetActiveSession.mockResolvedValue({ id: 'session-1' } as Awaited<
    ReturnType<typeof getActiveSession>
  >);
  mockListItemHistory.mockResolvedValue([]);
  mockAddCartItem.mockResolvedValue({
    id: 'session-1',
    items: [],
    summary: { itemCount: 1, totalAmount: '13.90', overBudget: false },
  } as unknown as Awaited<ReturnType<typeof addCartItem>>);
});

describe('AddCartItemScreen with a scanned catalog product', () => {
  it('adds it by SKU alone, since the API refuses a SKU and a barcode together', async () => {
    mockLookUpBarcode.mockResolvedValue(coffee);

    await renderScreen();
    await scan('7896089012019');

    await fireEvent.changeText(
      await screen.findByLabelText('Preço na prateleira'),
      '13,90',
    );
    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    await waitFor(() => expect(mockAddCartItem).toHaveBeenCalledTimes(1));

    const payload = mockAddCartItem.mock.calls[0][1];

    expect(payload.skuId).toBe('sku-cafe');
    expect(payload).not.toHaveProperty('barcode');
    expect(payload.priceAmount).toBe('13.90');
  });
});

/** The payload of the only add the test expects. */
async function addedLine() {
  await waitFor(() => expect(mockAddCartItem).toHaveBeenCalledTimes(1));

  return mockAddCartItem.mock.calls[0][1];
}

async function confirmQuickAdd(price = '13,90') {
  await fireEvent.changeText(
    await screen.findByLabelText('Preço na prateleira'),
    price,
  );
  await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));
}

async function fillManualForm(name = 'Biscoito regional') {
  await fireEvent.changeText(
    await screen.findByLabelText('Nome do produto *'),
    name,
  );
  await fireEvent.changeText(
    screen.getByLabelText('Preço por embalagem (R$) *'),
    '4,79',
  );
  await fireEvent.press(screen.getByLabelText('Adicionar ao carrinho'));
}

describe('AddCartItemScreen records how each line was entered', () => {
  it('a scanned catalog product is BARCODE with a typed price', async () => {
    mockLookUpBarcode.mockResolvedValue(coffee);

    await renderScreen();
    await scan('7896089012019');
    await confirmQuickAdd();

    expect(await addedLine()).toMatchObject({
      entryMethod: 'BARCODE',
      priceSource: 'MANUAL',
    });
  });

  it('a code typed in the search field is BARCODE too', async () => {
    mockLookUpBarcode.mockResolvedValue(coffee);

    await renderScreen();
    await fireEvent.changeText(
      screen.getByLabelText('Nome ou código de barras'),
      '7896089012019',
    );
    // The keyboard's search key runs the search.
    await fireEvent(
      screen.getByLabelText('Nome ou código de barras'),
      'submitEditing',
    );
    await confirmQuickAdd();

    expect((await addedLine()).entryMethod).toBe('BARCODE');
  });

  it('a search result is CATALOG_SEARCH', async () => {
    mockSearchSkus.mockResolvedValue([coffee]);

    await renderScreen();
    await fireEvent.changeText(
      screen.getByLabelText('Nome ou código de barras'),
      'café',
    );
    // The keyboard's search key runs the search.
    await fireEvent(
      screen.getByLabelText('Nome ou código de barras'),
      'submitEditing',
    );
    await fireEvent.press(
      await screen.findByLabelText('Adicionar Café torrado e moído'),
    );
    await confirmQuickAdd();

    expect(await addedLine()).toMatchObject({
      skuId: 'sku-cafe',
      entryMethod: 'CATALOG_SEARCH',
      priceSource: 'MANUAL',
    });
  });

  it('a pick from history is HISTORY', async () => {
    mockListItemHistory.mockResolvedValue([
      {
        skuId: 'sku-cafe',
        name: coffee.name,
        brand: coffee.brand,
        packageContent: coffee.packageContent,
        lastPrice: {
          amount: '12.50',
          unit: 'PACKAGE',
          observedAt: '2026-10-12T10:00:00.000Z',
        },
        timesPurchased: 2,
        lastPurchasedAt: '2026-10-12T10:00:00.000Z',
      },
    ]);

    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Do histórico'));
    await fireEvent.press(
      await screen.findByLabelText('Selecionar Café torrado e moído'),
    );
    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    expect((await addedLine()).entryMethod).toBe('HISTORY');
  });

  it('a product typed from scratch is MANUAL', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Adicionar manualmente'));
    await fillManualForm();

    expect(await addedLine()).toMatchObject({
      entryMethod: 'MANUAL',
      priceSource: 'MANUAL',
    });
  });

  it('an unknown code is MANUAL, keeping the barcode for the API to check', async () => {
    mockLookUpBarcode.mockResolvedValue(null);

    await renderScreen();
    await scan('7896089012019');
    await fillManualForm();

    expect(await addedLine()).toMatchObject({
      barcode: '7896089012019',
      entryMethod: 'MANUAL',
    });
  });

  it('opening more details keeps the way the product arrived', async () => {
    mockSearchSkus.mockResolvedValue([coffee]);

    await renderScreen();
    await fireEvent.changeText(
      screen.getByLabelText('Nome ou código de barras'),
      'café',
    );
    // The keyboard's search key runs the search.
    await fireEvent(
      screen.getByLabelText('Nome ou código de barras'),
      'submitEditing',
    );
    await fireEvent.press(
      await screen.findByLabelText('Adicionar Café torrado e moído'),
    );
    await fireEvent.press(screen.getByLabelText('Preencher mais detalhes'));
    await fireEvent.changeText(
      await screen.findByLabelText('Preço por embalagem (R$) *'),
      '13,90',
    );
    await fireEvent.press(screen.getByLabelText('Adicionar ao carrinho'));

    expect((await addedLine()).entryMethod).toBe('CATALOG_SEARCH');
  });

  it('keeps the SKU of a catalog product opened in more details', async () => {
    mockSearchSkus.mockResolvedValue([coffee]);

    await renderScreen();
    await fireEvent.changeText(
      screen.getByLabelText('Nome ou código de barras'),
      'café',
    );
    // The keyboard's search key runs the search.
    await fireEvent(
      screen.getByLabelText('Nome ou código de barras'),
      'submitEditing',
    );
    await fireEvent.press(
      await screen.findByLabelText('Adicionar Café torrado e moído'),
    );
    await fireEvent.press(screen.getByLabelText('Preencher mais detalhes'));
    await fireEvent.changeText(
      await screen.findByLabelText('Preço por embalagem (R$) *'),
      '13,90',
    );
    await fireEvent.press(screen.getByLabelText('Adicionar ao carrinho'));

    expect(await addedLine()).toMatchObject({
      skuId: 'sku-cafe',
      entryMethod: 'CATALOG_SEARCH',
    });
  });

  it('records a catalog product whose name was rewritten as typed', async () => {
    mockSearchSkus.mockResolvedValue([coffee]);

    await renderScreen();
    await fireEvent.changeText(
      screen.getByLabelText('Nome ou código de barras'),
      'café',
    );
    // The keyboard's search key runs the search.
    await fireEvent(
      screen.getByLabelText('Nome ou código de barras'),
      'submitEditing',
    );
    await fireEvent.press(
      await screen.findByLabelText('Adicionar Café torrado e moído'),
    );
    await fireEvent.press(screen.getByLabelText('Preencher mais detalhes'));
    await fireEvent.changeText(
      await screen.findByLabelText('Nome do produto *'),
      'Café da casa',
    );
    await fireEvent.changeText(
      screen.getByLabelText('Preço por embalagem (R$) *'),
      '13,90',
    );
    await fireEvent.press(screen.getByLabelText('Adicionar ao carrinho'));

    const line = await addedLine();

    expect(line.skuId).toBeUndefined();
    expect(line.entryMethod).toBe('MANUAL');
  });
});

describe('AddCartItemScreen card of ways in', () => {
  async function search(term: string) {
    const field = screen.getByLabelText('Nome ou código de barras');

    await fireEvent.changeText(field, term);
    await fireEvent(field, 'submitEditing');
  }

  it('turns a search with no result into the form, named as searched', async () => {
    mockSearchSkus.mockResolvedValue([]);

    await renderScreen();
    await search('feijão');

    expect(
      await screen.findByText('Nada encontrado para "feijão"'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Adicionar "feijão"'));

    expect(
      (await screen.findByLabelText('Nome do produto *')).props.value,
    ).toBe('feijão');

    await fireEvent.changeText(
      screen.getByLabelText('Preço por embalagem (R$) *'),
      '8,90',
    );
    await fireEvent.press(screen.getByLabelText('Adicionar ao carrinho'));

    expect(await addedLine()).toMatchObject({
      name: 'feijão',
      entryMethod: 'MANUAL',
    });
  });

  it('offers to add the term after the results too', async () => {
    mockSearchSkus.mockResolvedValue([coffee]);

    await renderScreen();
    await search('café');

    expect(
      await screen.findByLabelText('Adicionar Café torrado e moído'),
    ).toBeTruthy();
    expect(screen.getByLabelText('Adicionar "café"')).toBeTruthy();
  });

  it('goes back from the form to the results it came from', async () => {
    mockSearchSkus.mockResolvedValue([coffee]);

    await renderScreen();
    await search('café');
    await fireEvent.press(await screen.findByLabelText('Adicionar "café"'));
    await fireEvent.press(screen.getByLabelText('Voltar. Sem código'));

    expect(
      screen.getByLabelText('Adicionar Café torrado e moído'),
    ).toBeTruthy();
    expect(screen.getByLabelText('Nome ou código de barras').props.value).toBe(
      'café',
    );
  });

  it('goes back to the ways in once the search is emptied', async () => {
    mockSearchSkus.mockResolvedValue([coffee]);

    await renderScreen();
    await search('café');
    await screen.findByLabelText('Adicionar Café torrado e moído');
    await fireEvent.press(screen.getByLabelText('Limpar busca'));

    expect(
      screen.queryByLabelText('Adicionar Café torrado e moído'),
    ).toBeNull();
    expect(screen.getByLabelText('Adicionar manualmente')).toBeTruthy();
  });

  it('never shows the code of a product it does not know', async () => {
    mockLookUpBarcode.mockResolvedValue(null);

    await renderScreen();
    await scan('7896089012019');

    expect(await screen.findByLabelText('Voltar. Sem código')).toBeTruthy();
    expect(screen.queryByText(/7896089012019/)).toBeNull();
  });
});

describe('AddCartItemScreen scrolling', () => {
  const scrollTo = () =>
    jest.mocked(
      (ScrollView as unknown as { prototype: { scrollTo: jest.Mock } })
        .prototype.scrollTo,
    );

  async function layOut() {
    await fireEvent(screen.getByTestId('camera-band'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 360 } },
    });
    await fireEvent(screen.getByTestId('entry-card'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 360, width: 360, height: 400 } },
    });
  }

  async function scrollBy(y: number) {
    await fireEvent.scroll(screen.getByTestId('add-item-scroll'), {
      nativeEvent: { contentOffset: { x: 0, y } },
    });
  }

  beforeEach(() => scrollTo().mockClear());

  it('scrolls the form into sight as it opens', async () => {
    await renderScreen();
    await layOut();
    await fireEvent.press(screen.getByLabelText('Adicionar manualmente'));

    await waitFor(() =>
      expect(scrollTo()).toHaveBeenCalledWith({ y: 360, animated: true }),
    );
  });

  it('keeps Ler in reach while the form is open', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Adicionar manualmente'));

    expect(await screen.findByLabelText('Nome do produto *')).toBeTruthy();
    expect(screen.getByLabelText('Ler')).toBeTruthy();
  });

  it('turns Ler into a way back to the camera once it scrolls away', async () => {
    await renderScreen();
    await layOut();
    await scrollBy(200);

    await fireEvent.press(screen.getByLabelText('Mostrar a câmera'));

    expect(scrollTo()).toHaveBeenCalledWith({ y: 0, animated: true });
    // Nothing was read: the tap only brought the camera back.
    expect(mockLookUpBarcode).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Ler')).toBeNull();

    await scrollBy(0);

    expect(screen.getByLabelText('Ler')).toBeTruthy();
  });

  it('keeps Ler while most of the camera is in sight', async () => {
    await renderScreen();
    await layOut();
    await scrollBy(120);

    expect(screen.getByLabelText('Ler')).toBeTruthy();
  });

  it('scrolls the search up when it takes the cursor', async () => {
    await renderScreen();
    await layOut();
    await fireEvent(screen.getByLabelText('Nome ou código de barras'), 'focus');

    expect(scrollTo()).toHaveBeenCalledWith({ y: 360, animated: true });
  });
});

describe('AddCartItemScreen adding from the quick card', () => {
  async function addScannedCoffee(price = '13,90') {
    await scan('7896089012019');
    await fireEvent.changeText(
      await screen.findByLabelText('Preço na prateleira'),
      price,
    );
    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));
  }

  beforeEach(() => {
    mockLookUpBarcode.mockResolvedValue(coffee);
  });

  it('closes the card and says what was added before the API answers', async () => {
    let saved: (
      value: Awaited<ReturnType<typeof addCartItem>>,
    ) => void = () => {};

    mockAddCartItem.mockImplementationOnce(
      () => new Promise((resolve) => (saved = resolve)),
    );

    await renderScreen();
    await addScannedCoffee();

    expect(screen.queryByLabelText('Preço na prateleira')).toBeNull();
    expect(screen.getByText(/Café torrado e moído/)).toBeTruthy();

    await act(async () =>
      saved({ id: 'session-1', items: [] } as unknown as Awaited<
        ReturnType<typeof addCartItem>
      >),
    );
  });

  it('brings the card back with the typed price when adding fails', async () => {
    mockAddCartItem.mockRejectedValueOnce(new Error('network'));

    await renderScreen();
    await addScannedCoffee('12,90');

    expect(
      (await screen.findByLabelText('Preço na prateleira')).props.value,
    ).toBe('12,90');
    expect(
      await screen.findByText(/Não foi possível adicionar o item/),
    ).toBeTruthy();
  });

  it('adds to the open trip it is still loading instead of starting another', async () => {
    let loaded: (
      value: Awaited<ReturnType<typeof getActiveSession>>,
    ) => void = () => {};

    mockGetActiveSession.mockImplementationOnce(
      () => new Promise((resolve) => (loaded = resolve)),
    );

    await renderScreen();
    await addScannedCoffee();
    await act(async () =>
      loaded({ id: 'session-open' } as Awaited<
        ReturnType<typeof getActiveSession>
      >),
    );

    await waitFor(() => expect(mockAddCartItem).toHaveBeenCalledTimes(1));
    expect(mockAddCartItem.mock.calls[0][0]).toBe('session-open');
    expect(mockStartSession).not.toHaveBeenCalled();
  });

  it('adopts a trip opened elsewhere when starting one conflicts', async () => {
    mockGetActiveSession
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'session-elsewhere' } as Awaited<
        ReturnType<typeof getActiveSession>
      >);
    mockStartSession.mockRejectedValueOnce(
      new AxiosError('conflict', undefined, undefined, undefined, {
        status: 409,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { code: 'ACTIVE_SHOPPING_SESSION_EXISTS' },
      }),
    );

    await renderScreen();
    await addScannedCoffee();

    await waitFor(() => expect(mockAddCartItem).toHaveBeenCalledTimes(1));
    expect(mockAddCartItem.mock.calls[0][0]).toBe('session-elsewhere');
  });
});

describe('AddCartItemScreen without a connection', () => {
  const offline = () =>
    new AxiosError('offline', 'ERR_NETWORK', { headers: new AxiosHeaders() });

  async function searchFor(term: string) {
    await fireEvent.changeText(
      screen.getByLabelText('Nome ou código de barras'),
      term,
    );
    // The keyboard's search key runs the search.
    await fireEvent(
      screen.getByLabelText('Nome ou código de barras'),
      'submitEditing',
    );
  }

  // A search that failed found nothing out, so the shopper is told why and
  // can still add the line by its name.
  it('says a search needs the connection, and keeps adding the term in reach', async () => {
    mockSearchSkus.mockRejectedValue(offline());

    await renderScreen();
    await searchFor('café');

    expect(
      await screen.findByText(
        'Sem conexão com o servidor. Verifique sua internet e tente novamente.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText('Nenhum produto encontrado')).toBeNull();
    expect(screen.getByText('Adicionar "café"')).toBeTruthy();
  });

  it('says a code could not be looked up because of the connection', async () => {
    mockLookUpBarcode.mockRejectedValue(offline());

    await renderScreen();
    await searchFor('7896089012019');

    expect(
      await screen.findByText(
        'Sem conexão: não deu para buscar este produto. Preencha os dados para continuar.',
      ),
    ).toBeTruthy();
  });
});
