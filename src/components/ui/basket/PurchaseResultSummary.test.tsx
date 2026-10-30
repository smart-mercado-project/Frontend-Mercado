import { render, screen } from '@testing-library/react-native';

import { PurchaseResultSummary } from '@/components/ui/basket/PurchaseResultSummary';

describe('PurchaseResultSummary', () => {
  it('lists the recorded purchase', async () => {
    await render(
      <PurchaseResultSummary
        budgetAmount={300}
        lineCount={9}
        remainingAmount={214.56}
        totalAmount={85.44}
      />,
    );

    expect(screen.getByText('Total gasto')).toBeTruthy();
    expect(screen.getByText(/85,44$/)).toBeTruthy();
    expect(screen.getByText('Teto definido')).toBeTruthy();
    expect(screen.getByText(/300,00$/)).toBeTruthy();
    expect(screen.getByText('Sobrou do teto')).toBeTruthy();
    expect(screen.getByText(/214,56$/)).toBeTruthy();
    expect(screen.getByText('Itens')).toBeTruthy();
    expect(screen.getByText('9')).toBeTruthy();
  });

  it('never calls what is left of the ceiling a saving', async () => {
    await render(
      <PurchaseResultSummary
        budgetAmount={300}
        lineCount={9}
        remainingAmount={214.56}
        totalAmount={85.44}
      />,
    );

    expect(screen.queryByText(/Economia/)).toBeNull();
  });

  it('shows how much the ceiling was passed, without the sign', async () => {
    await render(
      <PurchaseResultSummary
        budgetAmount={300}
        lineCount={12}
        remainingAmount={-40}
        totalAmount={340}
      />,
    );

    expect(screen.getByText('Passou do teto')).toBeTruthy();
    expect(screen.getByText(/^R\$\s40,00$/)).toBeTruthy();
    expect(screen.queryByText('Sobrou do teto')).toBeNull();
  });

  it('hides the ceiling rows when the trip had none', async () => {
    await render(<PurchaseResultSummary lineCount={3} totalAmount={42.5} />);

    expect(screen.getByText('Total gasto')).toBeTruthy();
    expect(screen.getByText('Itens')).toBeTruthy();
    expect(screen.queryByText('Teto definido')).toBeNull();
    expect(screen.queryByText(/do teto$/)).toBeNull();
  });
});
