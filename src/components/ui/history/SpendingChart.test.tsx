import { fireEvent, render, screen } from '@testing-library/react-native';

import { SpendingChart } from '@/components/ui/history/SpendingChart';
import type { SpendingSeries } from '@/services/domains/spendingSeries';

const series: SpendingSeries = {
  from: '2026-11-10',
  to: '2026-11-12',
  timeZone: 'America/Sao_Paulo',
  granularity: 'DAY',
  currency: 'BRL',
  totalSpent: '245.50',
  averagePerBucket: '122.75',
  enoughData: true,
  buckets: [
    {
      start: '2026-11-10',
      end: '2026-11-10',
      totalSpent: '100.00',
      purchaseCount: 1,
      partial: false,
    },
    {
      start: '2026-11-11',
      end: '2026-11-11',
      totalSpent: '145.50',
      purchaseCount: 2,
      partial: false,
    },
  ],
};

const baseProps = {
  isError: false,
  isLoading: false,
  onRetry: jest.fn(),
  onViewPurchases: jest.fn(),
};

describe('SpendingChart', () => {
  it('shows a skeleton while loading', async () => {
    await render(<SpendingChart {...baseProps} isLoading />);

    expect(screen.getByLabelText('Carregando')).toBeTruthy();
    expect(screen.queryByText('Total no período')).toBeNull();
  });

  it('shows the insufficient-data message', async () => {
    await render(
      <SpendingChart
        {...baseProps}
        series={{ ...series, enoughData: false }}
      />,
    );

    expect(
      screen.getByText('Faça mais compras para ver a evolução do seu gasto'),
    ).toBeTruthy();
  });

  it('shows the empty state when there are no buckets', async () => {
    await render(
      <SpendingChart {...baseProps} series={{ ...series, buckets: [] }} />,
    );

    expect(screen.getByText('Sem dados para este período')).toBeTruthy();
    expect(screen.queryByText('Total no período')).toBeNull();
  });

  it('hides the chart on error and retries the query', async () => {
    const onRetry = jest.fn();
    await render(<SpendingChart {...baseProps} isError onRetry={onRetry} />);

    expect(screen.queryByText('Total no período')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('explains an invalid server range without rendering the chart', async () => {
    await render(
      <SpendingChart
        {...baseProps}
        errorMessage="Este período é muito longo. Escolha um intervalo menor."
        isError
      />,
    );

    expect(
      screen.getByText(
        'Este período é muito longo. Escolha um intervalo menor.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText('Total no período')).toBeNull();
  });

  it('shows the total and an accessible chart summary', async () => {
    await render(<SpendingChart {...baseProps} series={series} />);

    expect(screen.getByText('R$\u00a0245,50')).toBeTruthy();
    expect(
      screen.getByLabelText(
        'Total gasto de R$\u00a0245,50 no período 10/nov – 12/nov. Maior gasto: 11/11: R$\u00a0145,50 em 2 compras. Média por intervalo: R$\u00a0122,75.',
      ),
    ).toBeTruthy();

    await fireEvent.press(
      screen.getByTestId('spending-chart-bar-0', {
        includeHiddenElements: true,
      }),
    );
    expect(screen.getByText('1 compra')).toBeTruthy();
    await fireEvent.press(
      screen.getByTestId('spending-chart-background', {
        includeHiddenElements: true,
      }),
    );
    expect(screen.queryByText('1 compra')).toBeNull();
    await fireEvent.press(
      screen.getByTestId('spending-chart-bar-0', {
        includeHiddenElements: true,
      }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Ver compras' }));
    expect(baseProps.onViewPurchases).toHaveBeenCalledWith(series.buckets[0]);
  });

  it('moves the selection between bars with screen reader adjust actions', async () => {
    await render(<SpendingChart {...baseProps} series={series} />);
    const chart = screen.getByRole('adjustable');

    await fireEvent(chart, 'accessibilityAction', {
      nativeEvent: { actionName: 'increment' },
    });
    expect(screen.getByText('1 compra')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ver compras' })).toBeTruthy();

    await fireEvent(chart, 'accessibilityAction', {
      nativeEvent: { actionName: 'decrement' },
    });
    expect(screen.queryByText('1 compra')).toBeNull();
  });
});
