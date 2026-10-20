import { fireEvent, render, screen } from '@testing-library/react-native';

import {
  ComparisonCard,
  type ComparisonOption,
} from '@/components/ui/basket/ComparisonCard';

const option: ComparisonOption = {
  id: 'alt-1',
  label: 'Opção A',
  name: 'Café torrado e moído',
  variant: 'Pilão',
  price: '13,90',
  packageQuantity: '500',
  packageUnitSymbol: 'g',
  observedLabel: 'visto há 3 dias',
};

type Overrides = Partial<React.ComponentProps<typeof ComparisonCard>>;

async function renderCard(overrides: Overrides = {}) {
  const handlers = {
    onChangePrice: jest.fn(),
    onChangeQuantity: jest.fn(),
    onChoose: jest.fn(),
  };

  await render(
    <ComparisonCard
      option={option}
      unitPrice={{ amount: 27.8, unitSymbol: 'kg' }}
      winner={false}
      {...handlers}
      {...overrides}
    />,
  );

  return handlers;
}

describe('ComparisonCard', () => {
  it('prices the package by measure, which is what ranks sizes', async () => {
    await renderCard();

    expect(screen.getByText('Preço por kg')).toBeTruthy();
    expect(screen.getByText(/27,80/)).toBeTruthy();
  });

  it('dates the price instead of claiming the product is on the shelf', async () => {
    await renderCard();

    expect(screen.getByText('visto há 3 dias')).toBeTruthy();
  });

  it('lets the shopper correct the shelf price', async () => {
    const { onChangePrice } = await renderCard();

    await fireEvent.changeText(
      screen.getByLabelText('Preço do pacote — Opção A'),
      '12,50',
    );

    expect(onChangePrice).toHaveBeenCalledWith('12,50');
  });

  it('lets the shopper correct the package contents', async () => {
    const { onChangeQuantity } = await renderCard();

    await fireEvent.changeText(
      screen.getByLabelText('Peso ou volume — Opção A'),
      '250',
    );

    expect(onChangeQuantity).toHaveBeenCalledWith('250');
  });

  it('marks the winner and chooses it in one tap', async () => {
    const { onChoose } = await renderCard({ winner: true });

    expect(screen.getByText('✓ Vence')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Escolher Opção A'));

    expect(onChoose).toHaveBeenCalledTimes(1);
  });

  it('offers no swap for the line already in the basket', async () => {
    await renderCard({
      option: { ...option, inBasket: true, label: 'No carrinho' },
    });

    expect(screen.getByText('Já no carrinho')).toBeTruthy();
    expect(screen.queryByLabelText('Escolher No carrinho')).toBeNull();
  });

  it('shows no rate when the contents cannot produce one', async () => {
    await renderCard({ unitPrice: null });

    expect(screen.getByText('--')).toBeTruthy();
    expect(screen.getByText('Preço por medida')).toBeTruthy();
  });

  it('blocks a second tap while a swap is in flight', async () => {
    const { onChoose } = await renderCard({ busy: true, choosing: true });

    expect(screen.getByText('Trocando...')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Escolher Opção A'));

    expect(onChoose).not.toHaveBeenCalled();
  });
});
