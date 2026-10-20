import { render, screen } from '@testing-library/react-native';

import { ComparisonVerdict } from '@/components/ui/basket/ComparisonVerdict';

describe('ComparisonVerdict', () => {
  it('answers the question before showing the numbers', async () => {
    await render(
      <ComparisonVerdict
        percent={4}
        savingsPerUnit={1.2}
        unitSymbol="kg"
        winnerLabel="Opção A"
        winnerName="Pilão"
      />,
    );

    expect(screen.getByText('Opção A (Pilão) é 4% mais barata')).toBeTruthy();
    expect(screen.getByText(/Economia de.*1,20 por kg/)).toBeTruthy();
  });

  it('speaks in litres when that is the basis', async () => {
    await render(
      <ComparisonVerdict
        percent={12}
        savingsPerUnit={0.85}
        unitSymbol="L"
        winnerLabel="Opção B"
        winnerName="Italac"
      />,
    );

    expect(screen.getByText(/0,85 por L/)).toBeTruthy();
  });
});
