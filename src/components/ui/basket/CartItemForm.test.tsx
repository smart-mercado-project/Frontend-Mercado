import { fireEvent, render, screen } from '@testing-library/react-native';

import {
  CartItemForm,
  EMPTY_DRAFT,
  draftFromCartItem,
  draftFromSku,
} from '@/components/ui/basket/CartItemForm';
import type { CatalogSku } from '@/services/domains/catalog';
import type { MeasurementUnit } from '@/services/domains/referenceData';
import type { CartItem } from '@/services/domains/shopping';

const UNITS: MeasurementUnit[] = [
  { code: 'G', symbol: 'g', dimension: 'MASS' },
  { code: 'KG', symbol: 'kg', dimension: 'MASS' },
  { code: 'L', symbol: 'L', dimension: 'VOLUME' },
  { code: 'UNIT', symbol: 'un', dimension: 'COUNT' },
  { code: 'PACKAGE', symbol: 'pacote', dimension: 'PACKAGE_COUNT' },
];

const cafe: CatalogSku = {
  id: 'sku-cafe',
  name: 'Café torrado e moído',
  brand: 'Pilão',
  variant: 'Extraforte',
  packageContent: { quantity: '500.000000', unit: 'G' },
  sellingMode: 'FIXED_PACKAGE',
};

const cartLine: CartItem = {
  id: 'item-1',
  skuId: 'sku-cafe',
  name: 'Café torrado e moído',
  brand: 'Pilão',
  variant: 'Extraforte',
  packageContent: { quantity: '500.000000', unit: 'G' },
  quantity: '4.000000',
  unit: 'PACKAGE',
  priceAmount: '13.90',
  lineTotal: '55.60',
  addedAt: '2026-10-11T10:00:00Z',
  updatedAt: '2026-10-11T10:00:00Z',
};

type Overrides = Partial<React.ComponentProps<typeof CartItemForm>>;

async function renderForm(overrides: Overrides = {}) {
  const onSubmit = jest.fn();

  await render(
    <CartItemForm
      draft={EMPTY_DRAFT}
      onSubmit={onSubmit}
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
const submit = (label = 'Adicionar ao carrinho') =>
  fireEvent.press(screen.getByLabelText(label));

describe('CartItemForm', () => {
  it('fills identity and contents from a catalog presentation', async () => {
    await fromCatalog();

    expect(screen.getByDisplayValue('Café torrado e moído')).toBeTruthy();
    expect(screen.getByDisplayValue('Pilão')).toBeTruthy();
    expect(screen.getByDisplayValue('Extraforte')).toBeTruthy();
    expect(screen.getByDisplayValue('500')).toBeTruthy();
  });

  it('never prefills the price when adding', async () => {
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

  it('submits the payload the API accepts', async () => {
    const { onSubmit } = await fromCatalog();

    await fireEvent.changeText(screen.getByLabelText('Quantidade *'), '4');
    await typePrice('13,90');
    await submit();

    expect(onSubmit).toHaveBeenCalledTimes(1);
    // handleSubmit also forwards the press event, so only the payload is read.
    expect(onSubmit.mock.calls[0][0]).toEqual({
      name: 'Café torrado e moído',
      brand: 'Pilão',
      variant: 'Extraforte',
      packageQuantity: '500.000000',
      packageUnit: 'G',
      quantity: '4.000000',
      unit: 'PACKAGE',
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

    it('prices the package per kilo', async () => {
      await fromCatalog();

      await typePrice('13,90');

      expect(screen.getByText(/27,80 por kg/)).toBeTruthy();
    });

    it('ranks the two packages in the brief', async () => {
      await fromCatalog();

      await fireEvent.changeText(screen.getByLabelText('Conteúdo'), '50');
      await typePrice('2,00');

      expect(screen.getByText(/40,00 por kg/)).toBeTruthy();
    });

    it('prices the larger package lower per kilo', async () => {
      await fromCatalog();

      await fireEvent.changeText(screen.getByLabelText('Conteúdo'), '300');
      await typePrice('8,00');

      expect(screen.getByText(/26,67 por kg/)).toBeTruthy();
    });
  });

  describe('editing a line already in the cart', () => {
    const renderEdit = () =>
      renderForm({
        draft: draftFromCartItem(cartLine),
        showSummary: false,
        submitLabel: 'Salvar alterações',
      });

    it('prefills every field, price included', async () => {
      await renderEdit();

      expect(screen.getByDisplayValue('Café torrado e moído')).toBeTruthy();
      expect(screen.getByDisplayValue('4')).toBeTruthy();
      expect(priceField().props.value).toBe('13,90');
    });

    it('hides the catalog card, since the line is already identified', async () => {
      await renderEdit();

      expect(screen.queryByText('Encontrado no catálogo')).toBeNull();
      expect(screen.queryByText('Produto sem cadastro')).toBeNull();
    });

    it('submits only what the shopper changed into the same payload', async () => {
      const { onSubmit } = await renderEdit();

      await fireEvent.changeText(screen.getByLabelText('Quantidade *'), '2');
      await submit('Salvar alterações');

      expect(onSubmit.mock.calls[0][0]).toMatchObject({
        quantity: '2.000000',
        priceAmount: '13.90',
      });
    });
  });

  it('tracks the line total across the quantity', async () => {
    await fromCatalog();

    expect(screen.getByText('--')).toBeTruthy();

    await typePrice('13,90');
    await fireEvent.changeText(screen.getByLabelText('Quantidade *'), '4');

    expect(screen.getByText(/55,60$/)).toBeTruthy();
  });

  it('blocks a second submit while one is in flight', async () => {
    const { onSubmit } = await fromCatalog({ submitting: true });

    await typePrice('13,90');
    await submit();

    expect(onSubmit).not.toHaveBeenCalled();
  });
});
