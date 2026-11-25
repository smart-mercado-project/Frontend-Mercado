import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  QuickAddCard,
  type QuickAddProduct,
} from '@/components/ui/basket/QuickAddCard';
import type { MeasurementUnit } from '@/services/domains/referenceData';

const UNITS: MeasurementUnit[] = [
  { code: 'G', symbol: 'g', dimension: 'MASS' },
  { code: 'PACKAGE', symbol: 'pacote', dimension: 'PACKAGE_COUNT' },
];

const product: QuickAddProduct = {
  name: 'Café torrado e moído',
  brand: 'Pilão',
  variant: 'Extraforte',
  packageContent: { quantity: '500.000000', unit: 'G' },
  unit: 'PACKAGE',
  origin: 'catalog',
};

type Overrides = Partial<React.ComponentProps<typeof QuickAddCard>>;

async function renderCard(overrides: Overrides = {}) {
  const handlers = {
    onAdd: jest.fn(),
    onCancel: jest.fn(),
    onDetails: jest.fn(),
  };

  await render(
    <QuickAddCard
      product={product}
      units={UNITS}
      {...handlers}
      {...overrides}
    />,
  );

  return handlers;
}

const price = () => screen.getByLabelText('Preço na prateleira');
const add = () =>
  fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

const notchedPhone = {
  frame: { x: 0, y: 0, width: 360, height: 800 },
  insets: { top: 30, right: 0, bottom: 24, left: 0 },
};

describe('QuickAddCard', () => {
  it('clears the navigation bar in its own colour', async () => {
    await render(
      <SafeAreaProvider initialMetrics={notchedPhone}>
        <QuickAddCard
          onAdd={jest.fn()}
          onCancel={jest.fn()}
          onDetails={jest.fn()}
          product={product}
          units={UNITS}
        />
      </SafeAreaProvider>,
    );

    expect(screen.getByTestId('quick-add-card')).toHaveStyle({
      paddingBottom: 44,
    });
  });

  it('names the product and reads its contents in words', async () => {
    await renderCard();

    expect(screen.getByText('Café torrado e moído')).toBeTruthy();
    expect(screen.getByText('Pilão • Extraforte • 500 g')).toBeTruthy();
  });

  it('never prefills a price the catalog suggested', async () => {
    await renderCard();

    expect(price().props.value).toBe('');
  });

  it('prefills only what this shopper paid before, and says so', async () => {
    await renderCard({
      product: { ...product, origin: 'history', suggestedPrice: '12,50' },
    });

    expect(price().props.value).toBe('12,50');
    expect(screen.getByText('Comprado antes')).toBeTruthy();
    expect(screen.getByText(/Confira na prateleira/)).toBeTruthy();
  });

  it('prices the package by measure while the shopper types', async () => {
    await renderCard();

    await fireEvent.changeText(price(), '13,90');

    expect(screen.getByText(/27,80 por kg/)).toBeTruthy();
  });

  it('tracks the line total across the quantity', async () => {
    await renderCard();

    await fireEvent.changeText(price(), '13,90');
    await fireEvent.press(screen.getByLabelText('Aumentar quantidade'));

    expect(screen.getByText(/27,80$/)).toBeTruthy();
  });

  it('does not show a rounded preview for a price with excess precision', async () => {
    await renderCard();

    await fireEvent.changeText(price(), '1,005');

    expect(screen.getByText(/Total do item/)).toBeTruthy();
    expect(screen.getByText('--')).toBeTruthy();
    expect(screen.queryByText(/por kg/)).toBeNull();
  });

  it('never steps the quantity below one', async () => {
    await renderCard();

    await fireEvent.press(screen.getByLabelText('Diminuir quantidade'));
    await fireEvent.changeText(price(), '10,00');
    await add();

    expect(screen.getByText('1')).toBeTruthy();
  });

  it('hands over the price and the quantity on add', async () => {
    const { onAdd } = await renderCard();

    await fireEvent.changeText(price(), '13,90');
    await fireEvent.press(screen.getByLabelText('Aumentar quantidade'));
    await add();

    expect(onAdd).toHaveBeenCalledWith({
      priceAmount: '13,90',
      quantity: '2',
    });
  });

  it('shows a product the catalog did not know without jargon', async () => {
    await renderCard({
      product: {
        ...product,
        origin: 'unknown',
        brand: undefined,
        variant: undefined,
        packageContent: undefined,
        barcode: '7891234567895',
      },
    });

    // Neither the system's words nor a bare number help to recognise it.
    expect(screen.queryByText('Sem cadastro')).toBeNull();
    expect(screen.queryByText(/7891234567895/)).toBeNull();
  });

  it('keeps what was typed when the request fails', async () => {
    await renderCard({ errorMessage: 'Não foi possível adicionar o item.' });

    expect(screen.getByText(/O que você digitou continua aqui/)).toBeTruthy();
  });

  it('blocks a second add while one is in flight', async () => {
    const { onAdd } = await renderCard({ submitting: true });

    await add();

    expect(onAdd).not.toHaveBeenCalled();
    expect(screen.getByText('Adicionando...')).toBeTruthy();
  });

  it('offers the full form for whoever wants the rest of the fields', async () => {
    const { onDetails } = await renderCard();

    await fireEvent.press(screen.getByLabelText('Preencher mais detalhes'));

    expect(onDetails).toHaveBeenCalledTimes(1);
  });

  describe('produce', () => {
    const tomato: QuickAddProduct = {
      name: 'Tomate',
      unit: 'KG',
      origin: 'produce',
    };
    const pineapple: QuickAddProduct = {
      name: 'Abacaxi',
      unit: 'UNIT',
      origin: 'produce',
    };

    it('asks for the weight of what is sold by the kilo', async () => {
      const { onAdd } = await renderCard({ product: tomato });

      expect(screen.getByLabelText('Preço por kg')).toBeTruthy();
      expect(screen.queryByLabelText('Aumentar quantidade')).toBeNull();

      await fireEvent.changeText(screen.getByLabelText('Preço por kg'), '6,99');
      await add();

      expect(onAdd).not.toHaveBeenCalled();
      expect(screen.getByText('Informe o peso.')).toBeTruthy();

      await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '1,25');
      await add();

      expect(onAdd).toHaveBeenCalledWith({
        priceAmount: '6,99',
        quantity: '1,25',
      });
      expect(screen.getByText(/8,74/)).toBeTruthy();
    });

    it('counts what is sold by the piece, priced per piece', async () => {
      const { onAdd } = await renderCard({ product: pineapple });

      await fireEvent.changeText(screen.getByLabelText('Preço por un'), '7,50');
      await fireEvent.press(screen.getByLabelText('Aumentar quantidade'));
      await add();

      expect(screen.queryByLabelText('Peso (kg)')).toBeNull();
      expect(onAdd).toHaveBeenCalledWith({
        priceAmount: '7,50',
        quantity: '2',
      });
    });

    it('carries the weight to the form', async () => {
      const { onDetails } = await renderCard({
        product: tomato,
        initialWeight: '0,8',
      });

      await fireEvent.press(screen.getByLabelText('Preencher mais detalhes'));

      expect(onDetails).toHaveBeenCalledWith({
        priceAmount: '',
        quantity: '0,8',
      });
    });
  });

  it('puts the product in a comparison with the price as it stands', async () => {
    const onCompare = jest.fn();

    await renderCard({ onCompare });
    await fireEvent.changeText(price(), '13,90');
    await fireEvent.press(screen.getByLabelText('Comparar'));

    expect(onCompare).toHaveBeenCalledWith(
      expect.objectContaining({ priceAmount: '13,90' }),
    );
  });

  it('offers no comparison where none is wired', async () => {
    await renderCard();

    expect(screen.queryByLabelText('Comparar')).toBeNull();
  });
});
