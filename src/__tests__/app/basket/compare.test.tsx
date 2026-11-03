import { render, screen } from '@testing-library/react-native';

import CompareScreen from '@/app/basket/compare';
import { listAlternatives } from '@/services/domains/comparison';
import { getActiveSession } from '@/services/domains/shopping';
import { listMeasurementUnits } from '@/services/domains/referenceData';

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ itemId: 'item-1' }),
  useFocusEffect: (callback: () => void) => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react');

    useEffect(callback, [callback]);
  },
}));

jest.mock('@/services/domains/comparison', () => ({
  listAlternatives: jest.fn(),
  substituteCartItem: jest.fn(),
}));

jest.mock('@/services/domains/shopping', () => ({
  getActiveSession: jest.fn(),
}));

jest.mock('@/services/domains/referenceData', () => ({
  listMeasurementUnits: jest.fn(),
  UNIT_CODES: { gram: 'G', kilogram: 'KG', package: 'PACKAGE' },
}));

const mockListAlternatives = jest.mocked(listAlternatives);
const mockGetActiveSession = jest.mocked(getActiveSession);
const mockListMeasurementUnits = jest.mocked(listMeasurementUnits);

/** 1 kg of rice at R$ 7,49, so R$ 7,49 per kilogram. */
const item = {
  id: 'item-1',
  skuId: 'sku-camil',
  name: 'Arroz Integral',
  brand: 'Camil',
  packageContent: { quantity: '1000', unit: 'G' },
  quantity: '1.000000',
  unit: 'PACKAGE',
  priceAmount: '7.49',
  lineTotal: '7.49',
  addedAt: '2026-10-30T10:00:00Z',
  updatedAt: '2026-10-30T10:00:00Z',
};

const alternative = (
  id: string,
  name: string,
  price: string,
  grams: string,
) => ({
  id,
  skuId: id,
  name,
  unit: 'PACKAGE',
  packageContent: { quantity: grams, unit: 'G' },
  price: { amount: price, observedAt: '2026-10-30T09:00:00Z' },
});

beforeEach(() => {
  jest.clearAllMocks();
  mockListMeasurementUnits.mockResolvedValue([
    { code: 'G', symbol: 'g', dimension: 'MASS' },
    { code: 'KG', symbol: 'kg', dimension: 'MASS' },
    { code: 'PACKAGE', symbol: 'pacote', dimension: 'PACKAGE_COUNT' },
  ]);
  mockGetActiveSession.mockResolvedValue({
    id: 'session-1',
    items: [item],
    summary: { itemCount: 1, totalAmount: '7.49', overBudget: false },
  } as unknown as Awaited<ReturnType<typeof getActiveSession>>);
});

describe('CompareScreen verdict', () => {
  /**
   * The decision here is whether to swap, so the headline has to measure the
   * best option against the line in the cart. Measuring it against the second
   * best answers a question nobody on this screen is asking, and understates
   * what the shopper would actually save.
   */
  it('measures the winner against the line in the cart', async () => {
    mockListAlternatives.mockResolvedValue([
      // 5 kg at R$ 24,90 is R$ 4,98 per kilogram: the cheapest by measure.
      alternative('sku-solito', 'Arroz Polido Solito', '24.90', '5000'),
      // 1 kg at R$ 6,99 is cheaper than the cart line, dearer than the winner.
      alternative('sku-biju', 'Arroz Meu Biju', '6.99', '1000'),
    ]);

    await render(<CompareScreen />);

    // 7,49 → 4,98 is R$ 2,51 per kilo, a third off. Against the runner-up it
    // would read R$ 2,01 and 29%, which is not what swapping would save.
    expect(await screen.findByText(/34% mais barata/)).toBeTruthy();
    expect(screen.getByText(/R\$ 2,51 por kg/)).toBeTruthy();
  });

  it('falls back to the next best when the cart already holds the winner', async () => {
    mockListAlternatives.mockResolvedValue([
      alternative('sku-caro', 'Arroz Caro', '12.00', '1000'),
      alternative('sku-mais-caro', 'Arroz Mais Caro', '15.00', '1000'),
    ]);

    await render(<CompareScreen />);

    // The cart line wins at R$ 7,49; the next best is R$ 12,00.
    expect(await screen.findByText(/38% mais barata/)).toBeTruthy();
  });

  it('says plainly when there is nothing to compare against', async () => {
    mockListAlternatives.mockResolvedValue([]);

    await render(<CompareScreen />);

    expect(
      await screen.findByText('Sem alternativas para comparar'),
    ).toBeTruthy();
  });
});
