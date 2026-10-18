import { fireEvent, render, screen } from '@testing-library/react-native';

import { CompareSheet } from '@/components/ui/basket/CompareSheet';
import type { ComparisonAlternative } from '@/services/domains/comparison';
import type { CartItem } from '@/services/domains/shopping';

const item: CartItem = {
  id: 'item-1',
  name: 'Café torrado e moído',
  brand: 'Pilão',
  packageContent: { quantity: '500.000000', unit: 'G' },
  quantity: '3.000000',
  unit: 'PACKAGE',
  priceAmount: '13.90',
  lineTotal: '41.70',
  comparablePrice: { amount: '27.80', unit: 'KG' },
  addedAt: '2026-10-18T10:00:00Z',
  updatedAt: '2026-10-18T10:00:00Z',
};

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString();

const cheaper: ComparisonAlternative = {
  id: 'alt-cheap',
  name: 'Café torrado e moído',
  brand: 'Marca própria',
  packageContent: { quantity: '500.000000', unit: 'G' },
  unit: 'PACKAGE',
  price: { amount: '11.40', observedAt: daysAgo(3) },
  comparablePrice: { amount: '22.80', unit: 'KG' },
  comparableDifference: { amount: '-5.00', percent: -18 },
};

const pricier: ComparisonAlternative = {
  id: 'alt-pricey',
  name: 'Café torrado e moído',
  brand: 'Embalagem menor',
  packageContent: { quantity: '250.000000', unit: 'G' },
  unit: 'PACKAGE',
  price: { amount: '8.50', observedAt: daysAgo(1) },
  comparablePrice: { amount: '34.00', unit: 'KG' },
  comparableDifference: { amount: '6.20', percent: 22 },
};

type Overrides = Partial<React.ComponentProps<typeof CompareSheet>>;

async function renderSheet(overrides: Overrides = {}) {
  const handlers = {
    onClose: jest.fn(),
    onRetry: jest.fn(),
    onSubstitute: jest.fn(),
  };

  await render(
    <CompareSheet
      alternatives={[cheaper, pricier]}
      item={item}
      {...handlers}
      {...overrides}
    />,
  );

  return handlers;
}

describe('CompareSheet', () => {
  it('stays closed until a line is chosen', async () => {
    await renderSheet({ item: null });

    expect(screen.queryByText('Comparar alternativas')).toBeNull();
  });

  it('shows the line being compared with its own rate', async () => {
    await renderSheet();

    expect(screen.getByText('No carrinho')).toBeTruthy();
    expect(screen.getByText(/13,90.*27,80 por kg/)).toBeTruthy();
  });

  it('renders every alternative the backend returned', async () => {
    await renderSheet();

    expect(screen.getByText('Marca própria • 500 g')).toBeTruthy();
    expect(screen.getByText('Embalagem menor • 250 g')).toBeTruthy();
  });

  it('shows each normalized price, which is what makes sizes comparable', async () => {
    await renderSheet();

    expect(screen.getByText(/22,80 por kg/)).toBeTruthy();
    expect(screen.getByText(/34,00 por kg/)).toBeTruthy();
  });

  it('dates every observation instead of claiming stock', async () => {
    await renderSheet();

    expect(screen.getByText('preço visto há 3 dias')).toBeTruthy();
    expect(screen.getByText('preço visto ontem')).toBeTruthy();
    expect(screen.getByText(/não garantem estoque/)).toBeTruthy();
  });

  it('separates what saves from what costs more', async () => {
    await renderSheet();

    expect(
      screen.getByText(/Economiza.*5,00 por medida \(18% a menos\)/),
    ).toBeTruthy();
    expect(
      screen.getByText(/Custa.*6,20 por medida \(22% a mais\)/),
    ).toBeTruthy();
  });

  it('marks the cheapest by measure, not the cheapest package', async () => {
    await renderSheet();

    // The 250 g pack costs less at the till and more per kilo.
    expect(screen.getByText('Melhor preço por medida')).toBeTruthy();
    expect(
      screen.getByLabelText(
        'Substituir por Café torrado e moído de Marca própria',
      ),
    ).toBeTruthy();
  });

  it('substitutes in one tap', async () => {
    const { onSubstitute } = await renderSheet();

    await fireEvent.press(
      screen.getByLabelText(
        'Substituir por Café torrado e moído de Marca própria',
      ),
    );

    expect(onSubstitute).toHaveBeenCalledWith(cheaper);
  });

  it('promises the quantity is kept', async () => {
    await renderSheet();

    expect(
      screen.getByText('A quantidade do carrinho é mantida na troca.'),
    ).toBeTruthy();
  });

  describe('states the story requires', () => {
    it('announces the search while it runs', async () => {
      await renderSheet({ loading: true, alternatives: [] });

      expect(screen.getByText('Buscando alternativas...')).toBeTruthy();
    });

    it('offers a retry when the comparison fails', async () => {
      const { onRetry } = await renderSheet({
        alternatives: [],
        loadError: 'Não foi possível comparar agora.',
      });

      await fireEvent.press(screen.getByLabelText('Tentar comparar de novo'));

      expect(onRetry).toHaveBeenCalledTimes(1);
    });

    it('says plainly when there is nothing to compare', async () => {
      await renderSheet({ alternatives: [] });

      expect(screen.getByText('Sem alternativas para comparar')).toBeTruthy();
    });

    it('keeps the options on screen when the substitution fails', async () => {
      await renderSheet({ substituteError: 'Não foi possível trocar o item.' });

      expect(screen.getByText('Não foi possível trocar o item.')).toBeTruthy();
      expect(screen.getByText('Marca própria • 500 g')).toBeTruthy();
    });

    it('blocks a second tap while one substitution is in flight', async () => {
      const { onSubstitute } = await renderSheet({
        substitutingId: 'alt-cheap',
      });

      expect(screen.getByText('Substituindo...')).toBeTruthy();

      await fireEvent.press(
        screen.getByLabelText(
          'Substituir por Café torrado e moído de Embalagem menor',
        ),
      );

      expect(onSubstitute).not.toHaveBeenCalled();
    });
  });
});
