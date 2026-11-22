import type {
  HistoryPurchase,
  HistorySummary,
} from '@/services/domains/history';
import { buildHighlights, describeChange } from '@/utils/history/highlights';

const summary = (overrides: Partial<HistorySummary> = {}): HistorySummary => ({
  period: { preset: '30D', from: '', to: '' },
  currency: 'BRL',
  totalSpent: '80.00',
  purchaseCount: 1,
  changeFromPreviousPeriod: {
    currentTotalSpent: '80.00',
    previousTotalSpent: '120.00',
    differenceAmount: '-40.00',
    direction: 'DECREASED',
  },
  insights: {
    topCategories: [
      {
        categoryName: 'Bebidas',
        uncategorized: false,
        itemCount: 2,
        amount: '20.00',
        sharePercent: '25.00',
      },
    ],
  },
  ...overrides,
});

const purchase = (
  overrides: Partial<HistoryPurchase> = {},
): HistoryPurchase => ({
  id: 'purchase-1',
  sessionId: 'session-1',
  completedAt: '2026-10-27T15:00:00Z',
  currency: 'BRL',
  budgetAmount: '80.00',
  totalAmount: '84.00',
  remainingAmount: '-4.00',
  lineCount: 2,
  budgetResult: {
    status: 'OVER_BUDGET',
    overBudget: true,
    amount: '4.00',
  },
  ...overrides,
});

const increase = (
  overrides: Partial<
    NonNullable<HistorySummary['insights']['largestPriceIncrease']>
  > = {},
) => ({
  skuId: 'sku-1',
  name: 'Café Pilão',
  brand: 'Pilão',
  packageContent: { quantity: '500', unit: 'g' },
  priceUnit: 'UN',
  earlierPriceAmount: '15.00',
  earlierObservedAt: '2026-10-12T15:00:00Z',
  laterPriceAmount: '16.90',
  laterObservedAt: '2026-10-26T15:00:00Z',
  increaseAmount: '1.90',
  increasePercent: '12',
  ...overrides,
});

describe('buildHighlights', () => {
  it('returns no phrases for missing data', () => {
    expect(buildHighlights(undefined)).toEqual([]);
  });

  it('shows the teto highlight only when the full purchases list was received', () => {
    expect(buildHighlights(summary(), [purchase()], 2)).not.toContain(
      'Sua compra passou R$ 4,00 do teto.',
    );
    expect(buildHighlights(summary(), [purchase()], 1)[0]).toBe(
      'Sua compra passou R$ 4,00 do teto.',
    );
  });

  it('uses integer cents when formatting an over-teto amount', () => {
    expect(
      buildHighlights(
        summary({
          changeFromPreviousPeriod: {
            currentTotalSpent: '80.00',
            previousTotalSpent: '0',
            differenceAmount: '0',
            direction: 'UNCHANGED',
          },
          insights: { topCategories: [] },
        }),
        [
          purchase({
            budgetResult: {
              status: 'OVER_BUDGET',
              overBudget: true,
              amount: '4.01',
            },
          }),
        ],
      ),
    ).toContain('Sua compra passou R$ 4,01 do teto.');
  });

  it('shows the within-teto message and pluralizes several budgeted purchases', () => {
    expect(
      buildHighlights(summary(), [
        purchase({
          budgetResult: {
            status: 'WITHIN_BUDGET',
            overBudget: false,
            amount: '80.00',
          },
        }),
      ])[0],
    ).toBe('Sua compra ficou dentro do teto.');

    expect(
      buildHighlights(summary(), [
        purchase({
          budgetResult: {
            status: 'WITHIN_BUDGET',
            overBudget: false,
            amount: '80.00',
          },
        }),
        purchase({ id: 'purchase-2' }),
      ])[0],
    ).toBe('1 das 2 compras com teto ficaram dentro dele.');
  });

  it('omits spending change when the previous total is zero or direction is unchanged', () => {
    const noPreviousSpend = summary({
      changeFromPreviousPeriod: {
        currentTotalSpent: '80.00',
        previousTotalSpent: '0.00',
        differenceAmount: '80.00',
        direction: 'INCREASED',
      },
    });
    const unchanged = summary({
      changeFromPreviousPeriod: {
        currentTotalSpent: '80.00',
        previousTotalSpent: '80.00',
        differenceAmount: '0.00',
        direction: 'UNCHANGED',
      },
    });

    expect(
      buildHighlights(noPreviousSpend, [purchase()]).some((item) =>
        item.startsWith('Você gastou R$'),
      ),
    ).toBe(false);
    expect(
      buildHighlights(unchanged, [purchase()]).some((item) =>
        item.startsWith('Você gastou R$'),
      ),
    ).toBe(false);
  });

  it('describes an increase using the direction and absolute difference', () => {
    expect(
      describeChange({
        currentTotalSpent: '140.00',
        previousTotalSpent: '100.00',
        differenceAmount: '40.00',
        direction: 'INCREASED',
      }),
    ).toEqual({ sign: '+', absolute: 'R$ 40,00', word: 'a mais' });
  });

  it('describes a decrease using the direction and absolute difference', () => {
    expect(
      describeChange({
        currentTotalSpent: '60.00',
        previousTotalSpent: '100.00',
        differenceAmount: '-40.00',
        direction: 'DECREASED',
      }),
    ).toEqual({ sign: '-', absolute: 'R$ 40,00', word: 'a menos' });
  });

  it.each([
    [
      'unchanged',
      {
        currentTotalSpent: '100.00',
        previousTotalSpent: '100.00',
        differenceAmount: '0.00',
        direction: 'UNCHANGED' as const,
      },
    ],
    [
      'zero previous total',
      {
        currentTotalSpent: '40.00',
        previousTotalSpent: '0.00',
        differenceAmount: '40.00',
        direction: 'INCREASED' as const,
      },
    ],
    [
      'unreadable difference',
      {
        currentTotalSpent: '140.00',
        previousTotalSpent: '100.00',
        differenceAmount: 'invalid',
        direction: 'INCREASED' as const,
      },
    ],
  ])('does not describe %s changes', (_case, change) => {
    expect(describeChange(change)).toBeNull();
  });

  it('includes both values and dates for a SKU price increase', () => {
    const result = buildHighlights(
      summary({
        insights: { topCategories: [], largestPriceIncrease: increase() },
      }),
      [],
    );

    expect(result).toContain(
      'Café Pilão Pilão 500 g subiu de R$ 15,00 (12 out) para R$ 16,90 (26 out).',
    );
  });

  it.each([
    ['missing SKU', increase({ skuId: undefined, increasePercent: '12' })],
    ['below 3%', increase({ increasePercent: '2.99' })],
    ['above 100%', increase({ increasePercent: '100.01' })],
  ])('falls back to the first categorized category for %s', (_case, item) => {
    const result = buildHighlights(
      summary({
        insights: {
          topCategories: [
            {
              categoryName: 'Sem categoria',
              uncategorized: true,
              itemCount: 1,
              amount: '5.00',
              sharePercent: '5.00',
            },
            {
              categoryName: 'Bebidas',
              uncategorized: false,
              itemCount: 2,
              amount: '20.00',
              sharePercent: '25.00',
            },
          ],
          largestPriceIncrease: item,
        },
      }),
      [],
    );

    expect(result).toContain('Você gastou mais com Bebidas: 25% do total.');
  });

  /**
   * The API writes the share as '50.00', which printed raw read
   * '50.00% do total', with a point where pt-BR uses a comma.
   */
  it('states the share in whole percent, not as the stored decimal', () => {
    const result = buildHighlights(
      summary({
        changeFromPreviousPeriod: {
          currentTotalSpent: '80.00',
          previousTotalSpent: '0.00',
          differenceAmount: '0.00',
          direction: 'UNCHANGED',
        },
        insights: {
          topCategories: [
            {
              categoryName: 'Bebidas',
              uncategorized: false,
              itemCount: 2,
              amount: '40.00',
              sharePercent: '50.00',
            },
          ],
        },
      }),
      [],
    );

    expect(result).toContain('Você gastou mais com Bebidas: 50% do total.');
    expect(result.join(' ')).not.toContain('50.00%');
  });
  it.each(['99.50', '100.00'])(
    'omits the category highlight when its rounded share is 100%% (%s)',
    (sharePercent) => {
      const result = buildHighlights(
        summary({
          changeFromPreviousPeriod: {
            currentTotalSpent: '80.00',
            previousTotalSpent: '0.00',
            differenceAmount: '0.00',
            direction: 'UNCHANGED',
          },
          insights: {
            topCategories: [
              {
                categoryName: 'Bebidas',
                uncategorized: false,
                itemCount: 2,
                amount: '80.00',
                sharePercent,
              },
              {
                categoryName: 'Mercearia',
                uncategorized: false,
                itemCount: 1,
                amount: '1.00',
                sharePercent: '1.00',
              },
            ],
          },
        }),
        [],
      );

      expect(result).not.toContain(
        `Você gastou mais com Bebidas: ${Math.round(Number(sharePercent))}% do total.`,
      );
    },
  );
});
