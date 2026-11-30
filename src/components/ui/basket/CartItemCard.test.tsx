import { fireEvent, render, screen } from '@testing-library/react-native';

import { CartItemCard } from '@/components/ui/basket/CartItemCard';
import type { MeasurementUnit } from '@/services/domains/referenceData';
import type { CartItem } from '@/services/domains/shopping';

const item: CartItem = {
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
  comparablePrice: { amount: '27.80', unit: 'KG' },
  addedAt: '2026-10-11T10:00:00Z',
  updatedAt: '2026-10-11T10:00:00Z',
};

const UNITS: MeasurementUnit[] = [
  { code: 'G', symbol: 'g', dimension: 'MASS' },
  { code: 'PACKAGE', symbol: 'pacote', dimension: 'PACKAGE_COUNT' },
];

type Overrides = Partial<React.ComponentProps<typeof CartItemCard>>;

async function renderCard(overrides: Overrides = {}) {
  const onEdit = jest.fn();
  const onCompare = jest.fn();
  const onRemove = jest.fn();

  await render(
    <CartItemCard
      item={item}
      onCompare={onCompare}
      onEdit={onEdit}
      onRemove={onRemove}
      units={UNITS}
      {...overrides}
    />,
  );

  return { onEdit, onCompare, onRemove };
}

describe('CartItemCard', () => {
  it('shows the line total the server calculated', async () => {
    await renderCard();

    expect(screen.getByText(/55,60$/)).toBeTruthy();
  });

  it('shows the comparable price the server derived', async () => {
    await renderCard();

    expect(screen.getByText(/27,80 por kg/)).toBeTruthy();
  });

  it('names the comparison unit by its symbol, not its code', async () => {
    await renderCard({
      item: { ...item, comparablePrice: { amount: '1.20', unit: 'UNIT' } },
      units: [...UNITS, { code: 'UNIT', symbol: 'un', dimension: 'COUNT' }],
    });

    expect(screen.getByText(/1,20 por un$/)).toBeTruthy();
  });

  it('omits the comparable price when the server could not derive one', async () => {
    await renderCard({ item: { ...item, comparablePrice: undefined } });

    expect(screen.queryByText(/por kg/)).toBeNull();
  });

  it('summarises brand, variant, and how many packages of what', async () => {
    await renderCard();

    expect(screen.getByText('Pilão • Extraforte • 4 × 500 g')).toBeTruthy();
  });

  it('shows a weight in kilos', async () => {
    await renderCard({
      item: {
        ...item,
        packageContent: undefined,
        quantity: '1.250000',
        unit: 'KG',
      },
    });

    expect(screen.getByText('Pilão • Extraforte • 1,25 kg')).toBeTruthy();
  });

  it('falls back to the stored code of an older unit before the units load', async () => {
    await renderCard({
      units: [],
      item: { ...item, packageContent: undefined, unit: 'WASH' },
    });

    expect(screen.getByText('Pilão • Extraforte • 4 wash')).toBeTruthy();
  });

  it('drops the parts a manual line does not have', async () => {
    await renderCard({
      item: {
        ...item,
        brand: undefined,
        variant: undefined,
        packageContent: undefined,
      },
    });

    expect(screen.getByText('4 un.')).toBeTruthy();
  });

  it.each([
    ['Editar', 'onEdit' as const],
    ['Comparar', 'onCompare' as const],
    ['Remover', 'onRemove' as const],
  ])('reports %s for this line', async (label, handler) => {
    const handlers = await renderCard();

    await fireEvent.press(
      screen.getByLabelText(`${label} Café torrado e moído`),
    );

    expect(handlers[handler]).toHaveBeenCalledTimes(1);
  });

  it('blocks the actions while a change is in flight', async () => {
    const { onRemove } = await renderCard({ busy: true });

    await fireEvent.press(
      screen.getByLabelText('Remover Café torrado e moído'),
    );

    expect(onRemove).not.toHaveBeenCalled();
  });
});

describe('CartItemCard sync marks', () => {
  it('marks a line the server does not have yet', async () => {
    await renderCard({ syncMark: 'pending' });

    expect(screen.getByText('pendente')).toBeTruthy();
  });

  it('marks a line the server refused', async () => {
    await renderCard({ syncMark: 'notSynced', fromList: true });

    expect(screen.getByText('não sincronizado')).toBeTruthy();
    expect(screen.getByText('da lista')).toBeTruthy();
  });

  it('shows no mark on a line the server has', async () => {
    await renderCard();

    expect(screen.queryByText('pendente')).toBeNull();
    expect(screen.queryByText('não sincronizado')).toBeNull();
  });

  // A line the device could not price has no total yet, which is not zero.
  it('says the total is still to come instead of showing zero', async () => {
    await renderCard({ item: { ...item, lineTotal: '' } });

    expect(screen.getByText('a calcular')).toBeTruthy();
    expect(screen.queryByText(/R\$\s?0,00/)).toBeNull();
  });
});
