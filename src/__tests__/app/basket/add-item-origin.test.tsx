import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';

import AddCartItemScreen from '@/app/basket/add-item';
import { lookUpBarcode } from '@/services/domains/catalog';
import { addCartItem, getActiveSession } from '@/services/domains/shopping';
import { listMeasurementUnits } from '@/services/domains/referenceData';

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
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

const mockLookUpBarcode = jest.mocked(lookUpBarcode);
const mockAddCartItem = jest.mocked(addCartItem);
const mockGetActiveSession = jest.mocked(getActiveSession);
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
async function scan(data: string) {
  const props = mockCameraView.mock.calls.at(-1)?.[0] as {
    onBarcodeScanned?: (result: { data: string; type: string }) => void;
  };

  await act(async () => props.onBarcodeScanned?.({ data, type: 'ean13' }));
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
