import { render, screen } from '@testing-library/react-native';

import { BudgetProgress } from '@/components/ui/shared/BudgetProgress';

/** Intl puts a non-breaking space after R$, which \s matches. */
const money = (digits: string) => new RegExp(`^R\\$\\s${digits}$`);

const bar = (percent: number) =>
  screen.getByLabelText(`Budget used: ${percent}%`);

describe('BudgetProgress', () => {
  it('shows what was spent, the budget and what remains', async () => {
    await render(<BudgetProgress limit={1000} spent={250} />);

    expect(screen.getByText(money('250,00'))).toBeTruthy();
    expect(screen.getByText(money('1\\.000,00'))).toBeTruthy();
    expect(screen.getByText('25% used')).toBeTruthy();
    expect(screen.getByText(/^R\$\s750,00 remaining$/)).toBeTruthy();
  });

  it('exposes the percentage as a progressbar value', async () => {
    await render(<BudgetProgress limit={200} spent={50} />);

    expect(bar(25).props.accessibilityValue).toEqual({
      min: 0,
      max: 100,
      now: 25,
    });
  });

  it('reports the amount over budget and caps the bar at 100', async () => {
    await render(<BudgetProgress limit={1000} spent={1200} />);

    expect(screen.getByText('120% used')).toBeTruthy();
    expect(screen.getByText(/^R\$\s200,00 over budget$/)).toBeTruthy();
    expect(bar(120).props.accessibilityValue.now).toBe(100);
  });

  it('is not over budget when the spend equals the limit', async () => {
    await render(<BudgetProgress limit={500} spent={500} />);

    expect(screen.getByText('100% used')).toBeTruthy();
    expect(screen.getByText(/^R\$\s0,00 remaining$/)).toBeTruthy();
    expect(screen.queryByText(/over budget/)).toBeNull();
  });

  it('says so when there is no limit', async () => {
    await render(<BudgetProgress limit={0} spent={80} />);

    expect(screen.getByText('No budget limit set')).toBeTruthy();
    expect(screen.queryByText(/remaining|over budget/)).toBeNull();
  });

  it.each([
    ['negative', -50],
    ['NaN', Number.NaN],
    ['infinite', Number.POSITIVE_INFINITY],
  ])('treats a %s spend as zero', async (_, spent) => {
    await render(<BudgetProgress limit={100} spent={spent} />);

    expect(screen.getByText('0% used')).toBeTruthy();
  });

  it('uses the currency it is given', async () => {
    await render(<BudgetProgress currency="USD" limit={100} spent={10} />);

    expect(screen.getAllByText(/US\$/).length).toBeGreaterThan(0);
  });
});
