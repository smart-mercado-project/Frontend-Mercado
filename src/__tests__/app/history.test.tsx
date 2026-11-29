import { fireEvent, render, screen } from '@testing-library/react-native';
import type { Dispatch, ReactNode, SetStateAction } from 'react';

import HistoryScreen from '@/components/ui/history/HistoryScreen';
import * as historyHighlights from '@/utils/history/highlights';
import {
  useHistoryPurchases,
  useHistorySummary,
  usePurchaseDetail,
  useSpendingSeries,
} from '@/services/domains/historyQueries';
import type {
  HistoryPurchase,
  HistorySummary,
} from '@/services/domains/history';
import type { SpendingSeries } from '@/services/domains/spendingSeries';
import type { HistoryRange } from '@/utils/history/range';

const mockPush = jest.fn();
const mockSetParams = jest.fn();
let mockParams: { purchaseId?: string | string[] } = {};
let mockUpdateParams: Dispatch<SetStateAction<typeof mockParams>> | undefined;

jest.mock('expo-router', () => {
  const React = jest.requireActual<typeof import('react')>('react');

  return {
    useFocusEffect: () => undefined,
    useLocalSearchParams: () => {
      const [params, setParams] = React.useState(mockParams);
      mockUpdateParams = setParams;

      return params;
    },
    useRouter: () => ({
      push: mockPush,
      setParams: (params: typeof mockParams) => {
        mockSetParams(params);
        mockUpdateParams?.(params);
      },
    }),
  };
});

jest.mock('@/components/ui/shared/BottomSheet', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { Pressable, Text, View } =
    jest.requireActual<typeof import('react-native')>('react-native');

  return {
    BottomSheet: ({
      children,
      onClose,
      title,
      visible,
    }: {
      children: ReactNode;
      onClose: () => void;
      title: string;
      visible: boolean;
    }) =>
      visible
        ? React.createElement(
            View,
            null,
            React.createElement(Text, null, title),
            React.createElement(
              Pressable,
              { accessibilityLabel: 'Fechar', onPress: onClose },
              React.createElement(Text, null, 'Fechar'),
            ),
            children,
          )
        : null,
  };
});

jest.mock('@/services/domains/historyQueries', () => ({
  useHistoryPurchases: jest.fn(),
  useHistorySummary: jest.fn(),
  usePurchaseDetail: jest.fn(),
  useSpendingSeries: jest.fn(),
}));

const mockUseHistorySummary = jest.mocked(useHistorySummary);
const mockUseHistoryPurchases = jest.mocked(useHistoryPurchases);
const mockUsePurchaseDetail = jest.mocked(usePurchaseDetail);
const mockUseSpendingSeries = jest.mocked(useSpendingSeries);

const summary: HistorySummary = {
  period: { preset: '30D', from: '2026-10-01', to: '2026-10-31' },
  currency: 'BRL',
  totalSpent: '84.00',
  purchaseCount: 1,
  changeFromPreviousPeriod: {
    currentTotalSpent: '84.00',
    previousTotalSpent: '80.00',
    differenceAmount: '4.00',
    direction: 'INCREASED',
  },
  insights: {
    topCategories: [],
    largestPriceIncrease: {
      skuId: 'sku-coffee',
      name: 'Café',
      brand: 'Pilão',
      packageContent: { quantity: '500', unit: 'g' },
      priceUnit: 'PACKAGE',
      earlierPriceAmount: '15.00',
      earlierObservedAt: '2026-10-12T10:00:00Z',
      laterPriceAmount: '16.90',
      laterObservedAt: '2026-10-26T10:00:00Z',
      increaseAmount: '1.90',
      increasePercent: '12',
    },
  },
};

const purchase: HistoryPurchase = {
  id: 'purchase-1',
  sessionId: 'session-1',
  completedAt: '2026-10-27T15:00:00Z',
  currency: 'BRL',
  shoppingListName: 'Compra semanal',
  budgetAmount: '90.00',
  totalAmount: '84.00',
  remainingAmount: '6.00',
  lineCount: 2,
  budgetResult: {
    status: 'WITHIN_BUDGET',
    overBudget: false,
    amount: '84.00',
  },
};

const detail: HistoryPurchase = {
  ...purchase,
  shoppingListName: 'Compra semanal',
  lines: [
    {
      id: 'line-1',
      name: 'Café',
      brand: 'Pilão',
      quantity: '1',
      unit: 'PACKAGE',
      priceAmount: '84.00',
      lineTotal: '84.00',
    },
  ],
  checklist: [
    {
      id: 'check-1',
      name: 'Café',
      plannedQuantity: '1',
      plannedUnit: 'PACKAGE',
      position: 0,
      status: 'CHECKED',
      purchasedLineIds: ['line-1'],
    },
  ],
};

const spendingSeries: SpendingSeries = {
  from: '2026-10-01',
  to: '2026-10-03',
  timeZone: 'America/Sao_Paulo',
  granularity: 'DAY',
  currency: 'BRL',
  totalSpent: '30.00',
  averagePerBucket: '10.00',
  enoughData: true,
  buckets: [
    {
      start: '2026-10-01',
      end: '2026-10-01',
      totalSpent: '8.00',
      purchaseCount: 1,
      partial: false,
    },
    {
      start: '2026-10-02',
      end: '2026-10-02',
      totalSpent: '12.00',
      purchaseCount: 2,
      partial: false,
    },
    {
      start: '2026-10-03',
      end: '2026-10-03',
      totalSpent: '10.00',
      purchaseCount: 1,
      partial: false,
    },
  ],
};

function summaryQuery(overrides: Record<string, unknown> = {}) {
  return {
    data: summary,
    error: null,
    isError: false,
    isPending: false,
    refetch: jest.fn(),
    ...overrides,
  } as unknown as ReturnType<typeof useHistorySummary>;
}

function purchasesQuery(overrides: Record<string, unknown> = {}) {
  return {
    data: { items: [purchase], page: 0, size: 100, total: 1 },
    error: null,
    isError: false,
    isPending: false,
    refetch: jest.fn(),
    ...overrides,
  } as unknown as ReturnType<typeof useHistoryPurchases>;
}

function detailQuery(overrides: Record<string, unknown> = {}) {
  return {
    data: detail,
    error: null,
    isError: false,
    isPending: false,
    refetch: jest.fn(),
    ...overrides,
  } as unknown as ReturnType<typeof usePurchaseDetail>;
}

function spendingSeriesQuery(overrides: Record<string, unknown> = {}) {
  return {
    data: spendingSeries,
    error: null,
    isError: false,
    isPending: false,
    refetch: jest.fn(),
    ...overrides,
  } as unknown as ReturnType<typeof useSpendingSeries>;
}

function setQueries({
  summary: summaryOverrides,
  purchases: purchasesOverrides,
  detail: detailOverrides,
  spendingSeries: spendingSeriesOverrides,
}: {
  summary?: Record<string, unknown>;
  purchases?: Record<string, unknown>;
  detail?: Record<string, unknown>;
  spendingSeries?: Record<string, unknown>;
} = {}) {
  mockUseHistorySummary.mockReturnValue(summaryQuery(summaryOverrides));
  mockUseHistoryPurchases.mockReturnValue(purchasesQuery(purchasesOverrides));
  mockUsePurchaseDetail.mockReturnValue(detailQuery(detailOverrides));
  mockUseSpendingSeries.mockReturnValue(
    spendingSeriesQuery(spendingSeriesOverrides),
  );
}

describe('HistoryScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
    mockUpdateParams = undefined;
    setQueries();
  });

  it('shows skeletons while history is loading', async () => {
    setQueries({
      summary: { data: undefined, isPending: true },
      purchases: { data: undefined, isPending: true },
    });

    await render(<HistoryScreen />);

    expect(screen.getAllByLabelText('Carregando').length).toBeGreaterThan(0);
  });

  it('shows an error and retries both history queries', async () => {
    const refetchSummary = jest.fn();
    const refetchPurchases = jest.fn();
    setQueries({
      summary: {
        data: undefined,
        error: new Error('offline'),
        isError: true,
        refetch: refetchSummary,
      },
      purchases: {
        data: undefined,
        error: new Error('offline'),
        isError: true,
        refetch: refetchPurchases,
      },
    });

    await render(<HistoryScreen />);
    expect(
      screen.getByText('Não foi possível carregar o histórico'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Tentar de novo'));

    expect(refetchSummary).toHaveBeenCalled();
    expect(refetchPurchases).toHaveBeenCalled();
  });

  it('keeps the range selector on the error screen', async () => {
    setQueries({
      summary: { data: undefined, error: new Error('offline'), isError: true },
      purchases: {
        data: undefined,
        error: new Error('offline'),
        isError: true,
      },
    });

    await render(<HistoryScreen />);
    await fireEvent.press(
      screen.getByRole('button', { name: 'Últimos 7 dias' }),
    );

    expect(mockUseHistorySummary).toHaveBeenLastCalledWith({
      kind: 'preset',
      preset: '7D',
    });
  });

  it('shows the empty state for a shopper without purchases', async () => {
    setQueries({
      summary: {
        data: {
          ...summary,
          totalSpent: '0.00',
          purchaseCount: 0,
          insights: { topCategories: [] },
        },
      },
      purchases: { data: { items: [], page: 0, size: 100, total: 0 } },
    });

    await render(<HistoryScreen />);

    expect(screen.getByText('Nenhuma compra nos últimos 30 dias')).toBeTruthy();
    expect(screen.getByText('Histórico')).toBeTruthy();
    expect(screen.getByText('suas compras concluídas')).toBeTruthy();
    expect(
      screen.getByText('Quando você concluir uma compra, ela aparece aqui.'),
    ).toBeTruthy();
    expect(screen.getByText('Começar uma compra')).toBeTruthy();
    expect(screen.getByLabelText('Recibo')).toBeTruthy();
    expect(screen.queryByText('R$ 0,00')).toBeNull();
    expect(screen.queryByText('Compras')).toBeNull();
    expect(screen.queryByText('GASTO NOS ÚLTIMOS 30 DIAS')).toBeNull();
    expect(screen.queryByText('Suas compras')).toBeNull();
  });

  it('does not call a range empty while it still shows an empty previous one', async () => {
    setQueries({
      summary: {
        data: { ...summary, purchaseCount: 0 },
        isPlaceholderData: true,
      },
      purchases: {
        data: { items: [], page: 0, size: 100, total: 0 },
        isPlaceholderData: true,
      },
    });

    await render(<HistoryScreen />);

    expect(screen.queryByText('Nenhuma compra nos últimos 30 dias')).toBeNull();
    expect(screen.getAllByLabelText('Carregando').length).toBeGreaterThan(0);
  });

  it('names the empty last year in the singular', async () => {
    setQueries({
      summary: { data: { ...summary, purchaseCount: 0 } },
      purchases: { data: { items: [], page: 0, size: 100, total: 0 } },
    });

    await render(<HistoryScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Último ano' }));

    expect(screen.getByText('Nenhuma compra no último ano')).toBeTruthy();
  });

  it('shows the period total, purchase row, and conditional highlights', async () => {
    await render(<HistoryScreen />);

    expect(screen.getAllByText('R$ 84,00').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('GASTO NOS ÚLTIMOS 30 DIAS')).toBeTruthy();
    expect(screen.getByText('Compras')).toBeTruthy();
    expect(screen.getByText('Contra os 30 dias anteriores')).toBeTruthy();
    expect(screen.getByText('+ R$ 4,00')).toBeTruthy();
    expect(screen.getByText('Sua compra ficou dentro do teto.')).toBeTruthy();
    expect(screen.getByText(/Você gastou R\$/)).toBeTruthy();
    expect(
      screen.getByText(
        'Você gastou R$ 4,00 a mais que nos 30 dias anteriores.',
      ),
    ).toBeTruthy();
    expect(screen.getByText(/Café Pilão 500 g subiu/)).toBeTruthy();
    expect(screen.getByLabelText('Compra de 27 out')).toBeTruthy();
    expect(screen.getByText('Dentro do teto')).toBeTruthy();
    expect(screen.getByText('Compra semanal · 2 itens')).toBeTruthy();
    expect(screen.getByLabelText('Teto usado: 93%')).toBeTruthy();
    expect(screen.getByText('93% do teto').parent?.props.style).toEqual(
      expect.objectContaining({ flexDirection: 'row' }),
    );
  });

  it('filters receipts to a selected chart bucket and clears the filter', async () => {
    await render(<HistoryScreen />);

    await fireEvent.press(
      screen.getByTestId('spending-chart-bar-1', {
        includeHiddenElements: true,
      }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Ver compras' }));

    expect(mockUseHistoryPurchases).toHaveBeenLastCalledWith({
      kind: 'custom',
      from: '2026-10-02',
      to: '2026-10-02',
    });
    expect(screen.getAllByText('02/10').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Limpar filtro' })).toBeTruthy();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Limpar filtro' }),
    );
    expect(mockUseHistoryPurchases).toHaveBeenLastCalledWith({
      kind: 'preset',
      preset: '30D',
    } satisfies HistoryRange);
    expect(screen.queryByRole('button', { name: 'Limpar filtro' })).toBeNull();
  });

  it('passes a selected preset to summary, purchases, and spending series', async () => {
    await render(<HistoryScreen />);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Últimos 7 dias' }),
    );

    const range: HistoryRange = { kind: 'preset', preset: '7D' };
    expect(mockUseHistorySummary).toHaveBeenLastCalledWith(range);
    expect(mockUseHistoryPurchases).toHaveBeenLastCalledWith(range);
    expect(mockUseSpendingSeries).toHaveBeenLastCalledWith(range);
  });

  it('clears a bucket filter when the selected range changes', async () => {
    await render(<HistoryScreen />);

    await fireEvent.press(
      screen.getByTestId('spending-chart-bar-1', {
        includeHiddenElements: true,
      }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Ver compras' }));
    expect(screen.getByRole('button', { name: 'Limpar filtro' })).toBeTruthy();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Últimos 7 dias' }),
    );

    expect(screen.queryByRole('button', { name: 'Limpar filtro' })).toBeNull();
    expect(mockUseHistoryPurchases).toHaveBeenLastCalledWith({
      kind: 'preset',
      preset: '7D',
    });
  });

  it('uses a minus sign when spend decreases', async () => {
    setQueries({
      summary: {
        data: {
          ...summary,
          changeFromPreviousPeriod: {
            currentTotalSpent: '40.00',
            previousTotalSpent: '80.00',
            differenceAmount: '-40.00',
            direction: 'DECREASED',
          },
        },
      },
    });

    await render(<HistoryScreen />);

    expect(screen.getByText('- R$ 40,00')).toBeTruthy();
    expect(
      screen.getByText(
        'Você gastou R$ 40,00 a menos que nos 30 dias anteriores.',
      ),
    ).toBeTruthy();
  });

  it('renders highlight copy unchanged from buildHighlights', async () => {
    const phrase = 'Você gastou R$ 40,00 a mais que nos 30 dias anteriores.';
    jest
      .spyOn(historyHighlights, 'buildHighlights')
      .mockReturnValueOnce([phrase]);
    setQueries({
      summary: {
        data: {
          ...summary,
          changeFromPreviousPeriod: {
            currentTotalSpent: '40.00',
            previousTotalSpent: '80.00',
            differenceAmount: '-40.00',
            direction: 'DECREASED',
          },
        },
      },
    });

    await render(<HistoryScreen />);

    expect(screen.getByText(phrase)).toBeTruthy();
  });

  it('omits the comparison block when no previous spend exists', async () => {
    setQueries({
      summary: {
        data: {
          ...summary,
          changeFromPreviousPeriod: {
            currentTotalSpent: '84.00',
            previousTotalSpent: '0.00',
            differenceAmount: '84.00',
            direction: 'INCREASED',
          },
        },
      },
    });

    await render(<HistoryScreen />);

    expect(screen.queryByText('Contra os 30 dias anteriores')).toBeNull();
    expect(screen.getByText('Compras').parent?.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ flex: 1 })]),
    );
  });

  it('shows the teto bar in danger after the limit is exceeded', async () => {
    setQueries({
      purchases: {
        data: {
          items: [
            {
              ...purchase,
              totalAmount: '90.50',
              budgetResult: {
                status: 'OVER_BUDGET',
                overBudget: true,
                amount: '0.50',
              },
            },
          ],
          page: 0,
          size: 100,
          total: 1,
        },
      },
    });

    await render(<HistoryScreen />);

    expect(screen.getByText('101% do teto')).toBeTruthy();
    expect(
      screen.getByLabelText('Teto usado: 101%').props.accessibilityValue,
    ).toEqual({
      min: 0,
      max: 100,
      now: 100,
    });
  });

  it('shows the item count without an absent shopping list name', async () => {
    setQueries({
      purchases: {
        data: {
          items: [{ ...purchase, shoppingListName: undefined }],
          page: 0,
          size: 100,
          total: 1,
        },
      },
    });

    await render(<HistoryScreen />);

    expect(screen.getByText('2 itens')).toBeTruthy();
    expect(screen.queryByText(' · 2 itens')).toBeNull();
  });

  it('opens and closes a purchase detail from its row', async () => {
    await render(<HistoryScreen />);

    await fireEvent.press(screen.getByLabelText('Compra de 27 out'));
    expect(mockSetParams).toHaveBeenCalledWith({ purchaseId: 'purchase-1' });

    expect(await screen.findByText('Compra semanal')).toBeTruthy();
    expect(screen.getByText('Itens planejados')).toBeTruthy();
    expect(screen.getByText(/^1 un\. × R\$/)).toBeTruthy();
    expect(screen.getByText('Café · 1 pct · Comprado')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Fechar'));
    expect(mockSetParams).toHaveBeenLastCalledWith({ purchaseId: undefined });
    expect(screen.queryByText('Compra semanal')).toBeNull();
  });

  /**
   * The screen refetches on every focus, so walking the store with no
   * signal used to replace a history already on screen with the error card.
   */
  it('holds the history on screen when a refetch fails', async () => {
    setQueries({
      summary: { error: new Error('offline'), isError: true },
      purchases: { error: new Error('offline'), isError: true },
    });

    await render(<HistoryScreen />);

    expect(screen.getByText('GASTO NOS ÚLTIMOS 30 DIAS')).toBeTruthy();
    expect(screen.getByLabelText('Compra de 27 out')).toBeTruthy();
    expect(
      screen.queryByText('Não foi possível carregar o histórico'),
    ).toBeNull();
  });

  /**
   * An empty list and a list that failed to load are different answers,
   * and only one of them means nothing was bought in the period.
   */
  it('says the purchases failed instead of calling the period empty', async () => {
    setQueries({
      purchases: {
        data: undefined,
        error: new Error('offline'),
        isError: true,
      },
    });

    await render(<HistoryScreen />);

    expect(
      screen.getByText('Não foi possível carregar suas compras'),
    ).toBeTruthy();
    expect(screen.queryByText('Sem compras no período')).toBeNull();
  });

  /**
   * The API carries a quantity as a decimal with a point. The cart reads it
   * through formatStoredDecimal, and the receipt has to agree with the cart.
   */
  it('reads a fractional quantity with a comma, as the cart does', async () => {
    mockParams = { purchaseId: 'purchase-1' };
    setQueries({
      detail: {
        data: {
          ...detail,
          lines: [
            {
              id: 'line-1',
              name: 'Arroz',
              quantity: '0.500000',
              unit: 'KG',
              priceAmount: '8.00',
              lineTotal: '4.00',
            },
          ],
        },
      },
    });

    await render(<HistoryScreen />);

    expect(screen.getByText(/0,5 kg × R\$/)).toBeTruthy();
  });

  it('opens the requested receipt from the purchaseId route parameter', async () => {
    mockParams = { purchaseId: 'purchase-1' };
    setQueries({
      summary: {
        data: {
          ...summary,
          purchaseCount: 0,
          totalSpent: '0.00',
        },
      },
      purchases: {
        data: { items: [], page: 0, size: 100, total: 0 },
      },
    });

    await render(<HistoryScreen />);

    expect(mockUsePurchaseDetail).toHaveBeenCalledWith('purchase-1', true);
    expect(screen.getByText('Compra semanal')).toBeTruthy();
    expect(screen.getAllByText('Café').length).toBeGreaterThan(0);
  });

  it('opens a receipt from purchaseId when the whole history errors', async () => {
    mockParams = { purchaseId: 'purchase-1' };
    setQueries({
      summary: {
        data: undefined,
        error: new Error('offline'),
        isError: true,
      },
      purchases: {
        data: undefined,
        error: new Error('offline'),
        isError: true,
      },
    });

    await render(<HistoryScreen />);

    expect(
      screen.getByText('Não foi possível carregar o histórico'),
    ).toBeTruthy();
    expect(screen.getByText('Compra semanal')).toBeTruthy();
  });

  it('opens a receipt from purchaseId when the purchases list is empty', async () => {
    mockParams = { purchaseId: 'purchase-1' };
    setQueries({
      summary: {
        data: {
          ...summary,
          purchaseCount: 0,
          totalSpent: '0.00',
        },
      },
      purchases: {
        data: { items: [], page: 0, size: 100, total: 0 },
      },
    });

    await render(<HistoryScreen />);

    expect(screen.getByText('Compra semanal')).toBeTruthy();
    expect(screen.getByText('Café')).toBeTruthy();
  });
});
