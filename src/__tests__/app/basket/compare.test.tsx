import { render, waitFor } from '@testing-library/react-native';

import CompareScreen from '@/app/basket/compare';
import { getActiveSession, type CartItem } from '@/services/domains/shopping';
import { comparisonStore } from '@/stores/comparisonStore';

const mockReplace = jest.fn();
let mockItemId: string | undefined = 'line-1';

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ itemId: mockItemId }),
  useRouter: () => ({ replace: mockReplace }),
}));

jest.mock('@/services/domains/shopping', () => ({
  getActiveSession: jest.fn(),
}));

const mockGetActiveSession = jest.mocked(getActiveSession);

const line: CartItem = {
  id: 'line-1',
  skuId: 'sku-cafe',
  name: 'Café 500 g',
  packageContent: { quantity: '500.000000', unit: 'G' },
  quantity: '1.000000',
  unit: 'PACKAGE',
  priceAmount: '13.90',
  priceUnit: 'PACKAGE',
  lineTotal: '13.90',
  addedAt: '2026-11-15T10:00:00Z',
  updatedAt: '2026-11-15T10:00:00Z',
};

beforeEach(() => {
  jest.clearAllMocks();
  comparisonStore.clear();
  mockItemId = 'line-1';
  mockGetActiveSession.mockResolvedValue({
    id: 'session-1',
    items: [line],
  } as unknown as Awaited<ReturnType<typeof getActiveSession>>);
});

afterAll(() => comparisonStore.clear());

describe('CompareScreen, the old address of the comparison', () => {
  it('opens the comparison for the line it names, in the add screen', async () => {
    await render(<CompareScreen />);

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith('/basket/add-item'),
    );
    expect(comparisonStore.get()).toMatchObject({
      sessionId: 'session-1',
      replacingItemId: 'line-1',
      entries: [expect.objectContaining({ name: 'Café 500 g', inCart: true })],
    });
  });

  it('still opens the add screen when the line is gone', async () => {
    mockItemId = 'line-gone';

    await render(<CompareScreen />);

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith('/basket/add-item'),
    );
    expect(comparisonStore.get()).toBeNull();
  });
});
