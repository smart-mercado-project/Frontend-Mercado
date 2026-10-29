import { fireEvent, render, screen } from '@testing-library/react-native';

import { BudgetHeader } from '@/components/ui/basket/BudgetHeader';
import type { CartSummary } from '@/services/domains/shopping';

const summary = (overrides: Partial<CartSummary> = {}): CartSummary => ({
  itemCount: 2,
  totalAmount: '111.20',
  remainingAmount: '89.30',
  budgetUsedPercent: 55,
  overBudget: false,
  ...overrides,
});

describe('BudgetHeader', () => {
  it('shows the figures the server calculated', async () => {
    await render(<BudgetHeader budgetAmount="200.50" summary={summary()} />);

    expect(screen.getByText(/111,20$/)).toBeTruthy();
    expect(screen.getByText(/89,30$/)).toBeTruthy();
    expect(screen.getByText('Restante')).toBeTruthy();
  });

  it('reports the percentage the server sent, not one it computed', async () => {
    // 55 is the server's answer; the component must not recompute from amounts.
    await render(
      <BudgetHeader
        budgetAmount="200.50"
        summary={summary({ budgetUsedPercent: 55 })}
      />,
    );

    expect(screen.getByText('55% usado.')).toBeTruthy();
  });

  it('states that the ceiling does not block the trip', async () => {
    await render(<BudgetHeader budgetAmount="200.50" summary={summary()} />);

    expect(screen.getByText(/não bloqueia a compra/)).toBeTruthy();
  });

  describe('over budget', () => {
    const over = summary({
      totalAmount: '240.00',
      remainingAmount: '-39.50',
      budgetUsedPercent: 120,
      overBudget: true,
    });

    it('labels the balance as exceeded and shows its size', async () => {
      await render(<BudgetHeader budgetAmount="200.50" summary={over} />);

      expect(screen.getByText('Excedido')).toBeTruthy();
      expect(screen.getByText(/39,50$/)).toBeTruthy();
    });

    it('still says the shopper may continue', async () => {
      await render(<BudgetHeader budgetAmount="200.50" summary={over} />);

      expect(screen.getByText(/pode continuar/)).toBeTruthy();
    });

    it('caps the bar at full rather than overflowing it', async () => {
      await render(<BudgetHeader budgetAmount="200.50" summary={over} />);

      const bar = screen.getByLabelText('Teto usado: 120%');

      expect(bar.props.accessibilityValue).toEqual({
        min: 0,
        max: 100,
        now: 100,
      });
    });
  });

  it('shows no bar and no balance without a budget', async () => {
    await render(
      <BudgetHeader
        summary={summary({
          remainingAmount: undefined,
          budgetUsedPercent: undefined,
        })}
      />,
    );

    expect(
      screen.getByText('Sem teto definido para esta compra.'),
    ).toBeTruthy();
    expect(screen.queryByText('Restante')).toBeNull();
  });

  describe('setting the ceiling', () => {
    it('invites the shopper to name one when the trip has none', async () => {
      const onEditBudget = jest.fn();

      await render(
        <BudgetHeader onEditBudget={onEditBudget} summary={summary()} />,
      );

      await fireEvent.press(screen.getByLabelText('Definir teto'));

      expect(onEditBudget).toHaveBeenCalledTimes(1);
    });

    it('offers to change the one already set', async () => {
      const onEditBudget = jest.fn();

      await render(
        <BudgetHeader
          budgetAmount="200.50"
          onEditBudget={onEditBudget}
          summary={summary()}
        />,
      );

      await fireEvent.press(screen.getByLabelText('Editar teto'));

      expect(onEditBudget).toHaveBeenCalledTimes(1);
    });

    it('stays out of the way where the trip cannot be changed', async () => {
      await render(<BudgetHeader summary={summary()} />);

      expect(screen.queryByLabelText('Definir teto')).toBeNull();
    });
  });

  it('never invents a near-budget state between the two', async () => {
    // The story rules out a threshold nobody approved, so 84% and 86% read the
    // same: under the ceiling.
    for (const percent of [84, 86]) {
      const view = await render(
        <BudgetHeader
          budgetAmount="200.50"
          summary={summary({ budgetUsedPercent: percent })}
        />,
      );

      expect(screen.getByText(/não bloqueia a compra/)).toBeTruthy();
      view.unmount();
    }
  });
});
