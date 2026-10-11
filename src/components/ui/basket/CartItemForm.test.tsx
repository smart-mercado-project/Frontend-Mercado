import { fireEvent, render, screen } from '@testing-library/react-native';

import {
  CartItemForm,
  EMPTY_DRAFT,
  draftFromSku,
} from '@/components/ui/basket/CartItemForm';
import type { Sku } from '@/services/domains/catalog';
import {
  UNIT_IDS,
  type MeasurementUnit,
} from '@/services/domains/referenceData';

const UNITS: MeasurementUnit[] = [
  {
    id: UNIT_IDS.gram,
    dimension: 'MASS',
    code: 'G',
    symbol: 'g',
    factorToBase: '1',
    isBase: true,
  },
  {
    id: UNIT_IDS.kilogram,
    dimension: 'MASS',
    code: 'KG',
    symbol: 'kg',
    factorToBase: '1000',
    isBase: false,
  },
  {
    id: UNIT_IDS.litre,
    dimension: 'VOLUME',
    code: 'L',
    symbol: 'L',
    factorToBase: '1000',
    isBase: false,
  },
  {
    id: UNIT_IDS.package,
    dimension: 'PACKAGE_COUNT',
    code: 'PACKAGE',
    symbol: 'pacote',
    factorToBase: '1',
    isBase: true,
  },
];

const cafe: Sku = {
  id: '20000000-0000-0000-0000-000000000001',
  productId: '30000000-0000-0000-0000-000000000001',
  productName: 'Café torrado e moído',
  brand: 'Pilão',
  variant: 'Extraforte',
  packageQuantity: '500',
  packageUnitId: UNIT_IDS.gram,
  sellingMode: 'FIXED_PACKAGE',
  catalogStatus: 'CANONICAL',
  identifiers: [
    {
      type: 'GTIN_13',
      value: '7891234567895',
      normalizedValue: '07891234567895',
    },
  ],
};

type Overrides = Partial<React.ComponentProps<typeof CartItemForm>>;

async function renderForm(overrides: Overrides = {}) {
  const onSubmit = jest.fn();

  await render(
    <CartItemForm
      draft={EMPTY_DRAFT}
      onSubmit={onSubmit}
      scannedCode={null}
      sku={null}
      units={UNITS}
      {...overrides}
    />,
  );

  return { onSubmit };
}

const fromCatalog = (overrides: Overrides = {}) =>
  renderForm({
    draft: draftFromSku(cafe),
    sku: cafe,
    scannedCode: '7891234567895',
    ...overrides,
  });

const priceField = () => screen.getByLabelText('Preço por embalagem (R$) *');
const typePrice = (text: string) => fireEvent.changeText(priceField(), text);
const submit = () =>
  fireEvent.press(screen.getByLabelText('Adicionar ao carrinho'));

describe('CartItemForm', () => {
  it('fills identity and package contents from a resolved presentation', async () => {
    await fromCatalog();

    expect(screen.getByDisplayValue('Café torrado e moído')).toBeTruthy();
    expect(screen.getByDisplayValue('Pilão')).toBeTruthy();
    expect(screen.getByDisplayValue('Extraforte')).toBeTruthy();
    expect(screen.getByDisplayValue('500')).toBeTruthy();
  });

  it('shows what the catalog knows as read-only context', async () => {
    await fromCatalog();

    expect(screen.getByText('Encontrado no catálogo')).toBeTruthy();
    expect(screen.getByText('Código 7891234567895')).toBeTruthy();
  });

  it('says so when nothing resolved the code', async () => {
    await renderForm({ scannedCode: '0000000000001' });

    expect(screen.getByText('Produto sem cadastro')).toBeTruthy();
    expect(screen.getByText('Código 0000000000001')).toBeTruthy();
  });

  it('never prefills the price, even for a known presentation', async () => {
    await fromCatalog();

    expect(priceField().props.value).toBe('');
  });

  it('refuses to submit without a name and a price', async () => {
    const { onSubmit } = await renderForm();

    await submit();

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Informe o nome do produto.')).toBeTruthy();
    expect(screen.getByText('Informe o preço da prateleira.')).toBeTruthy();
  });

  it('submits the snapshot payload the API expects', async () => {
    const { onSubmit } = await fromCatalog();

    await fireEvent.changeText(screen.getByLabelText('Quantidade *'), '4');
    await typePrice('13,90');
    await submit();

    expect(onSubmit).toHaveBeenCalledTimes(1);
    // handleSubmit also forwards the press event, so only the payload is read.
    expect(onSubmit.mock.calls[0][0]).toEqual({
      nameSnapshot: 'Café torrado e moído',
      brandSnapshot: 'Pilão',
      variantSnapshot: 'Extraforte',
      packageQuantitySnapshot: '500.000000',
      packageUnitIdSnapshot: UNIT_IDS.gram,
      quantity: '4.000000',
      quantityUnitId: UNIT_IDS.package,
      priceAmount: '13.90',
    });
  });

  describe('shelf comparison', () => {
    it('asks for the price first on an empty form', async () => {
      await renderForm();

      expect(screen.getByText('Informe o preço')).toBeTruthy();
    });

    it('asks for the contents once the price is known', async () => {
      await renderForm();

      await typePrice('9,90');

      expect(screen.getByText('Informe o conteúdo')).toBeTruthy();
    });

    it('prices the package per kilo once contents and price are known', async () => {
      await fromCatalog();

      await typePrice('13,90');

      expect(screen.getByText(/27,80 por kg/)).toBeTruthy();
    });

    it('ranks the two packages in the brief', async () => {
      // 50 g for R$ 2,00 is R$ 40,00/kg.
      await fromCatalog();

      await fireEvent.changeText(screen.getByLabelText('Conteúdo'), '50');
      await typePrice('2,00');

      expect(screen.getByText(/40,00 por kg/)).toBeTruthy();
    });

    it('prices the larger package lower per kilo', async () => {
      // 300 g for R$ 8,00 is R$ 26,67/kg, so it beats the 50 g one.
      await fromCatalog();

      await fireEvent.changeText(screen.getByLabelText('Conteúdo'), '300');
      await typePrice('8,00');

      expect(screen.getByText(/26,67 por kg/)).toBeTruthy();
    });
  });

  it('tracks the line total across the quantity', async () => {
    await fromCatalog();

    expect(screen.getByText('--')).toBeTruthy();

    await typePrice('13,90');
    await fireEvent.changeText(screen.getByLabelText('Quantidade *'), '4');

    expect(screen.getByText(/55,60$/)).toBeTruthy();
  });

  it('reports the line total on the add action', async () => {
    await fromCatalog();

    expect(screen.getByText('Adicionar ao carrinho')).toBeTruthy();

    await typePrice('13,90');

    expect(
      screen.getByText(/Adicionar ao carrinho \(R\$.13,90\)/),
    ).toBeTruthy();
  });

  it('blocks a second submit while one is in flight', async () => {
    const { onSubmit } = await fromCatalog({ submitting: true });

    await typePrice('13,90');
    await submit();

    expect(onSubmit).not.toHaveBeenCalled();
  });
});
