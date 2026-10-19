import { render, screen } from '@testing-library/react-native';

import { PurchaseTotalCard } from '@/components/ui/basket/PurchaseTotalCard';
import type { CartSummary } from '@/services/domains/shopping';

const summary = (overrides: Partial<CartSummary> = {}): CartSummary => ({
  itemCount: 9,
  totalAmount: '85.44',
  remainingAmount: '214.56',
  budgetUsedPercent: 28,
  overBudget: false,
  ...overrides,
});

describe('PurchaseTotalCard', () => {
  it('shows the figures the server calculated', async () => {
    await render(
      <PurchaseTotalCard budgetAmount="300.00" summary={summary()} />,
    );

    expect(screen.getByText(/85,44$/)).toBeTruthy();
    expect(screen.getByText(/^9 itens • teto de R\$\s300,00$/)).toBeTruthy();
    expect(screen.getByText(/^Sobrou R\$\s214,56 do teto\.$/)).toBeTruthy();
  });

  it('fills the bar with the percentage the server sent', async () => {
    await render(
      <PurchaseTotalCard budgetAmount="300.00" summary={summary()} />,
    );

    expect(
      screen.getByLabelText('Teto usado: 28%').props.accessibilityValue,
    ).toEqual({ min: 0, max: 100, now: 28 });
  });

  describe('over budget', () => {
    const over = summary({
      totalAmount: '340.00',
      remainingAmount: '-40.00',
      budgetUsedPercent: 113,
      overBudget: true,
    });

    it('says by how much the ceiling was passed', async () => {
      await render(<PurchaseTotalCard budgetAmount="300.00" summary={over} />);

      expect(screen.getByText(/^Passou R\$\s40,00 do teto\.$/)).toBeTruthy();
      expect(screen.queryByText(/Sobrou/)).toBeNull();
    });

    it('caps the bar at full rather than overflowing it', async () => {
      await render(<PurchaseTotalCard budgetAmount="300.00" summary={over} />);

      expect(
        screen.getByLabelText('Teto usado: 113%').props.accessibilityValue,
      ).toEqual({ min: 0, max: 100, now: 100 });
    });
  });

  it('shows no bar and no balance without a budget', async () => {
    await render(
      <PurchaseTotalCard
        summary={summary({
          remainingAmount: undefined,
          budgetUsedPercent: undefined,
        })}
      />,
    );

    expect(screen.getByText('9 itens')).toBeTruthy();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByText(/do teto\.$/)).toBeNull();
  });

  it('names a single item in the singular', async () => {
    await render(
      <PurchaseTotalCard
        summary={summary({
          itemCount: 1,
          remainingAmount: undefined,
          budgetUsedPercent: undefined,
        })}
      />,
    );

    expect(screen.getByText('1 item')).toBeTruthy();
  });
});
