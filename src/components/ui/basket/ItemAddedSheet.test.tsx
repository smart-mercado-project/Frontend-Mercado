import { fireEvent, render, screen } from '@testing-library/react-native';

import { ItemAddedSheet } from '@/components/ui/basket/ItemAddedSheet';

type Overrides = Partial<React.ComponentProps<typeof ItemAddedSheet>>;

async function renderSheet(overrides: Overrides = {}) {
  const handlers = {
    onClose: jest.fn(),
    onOpenCart: jest.fn(),
    onAddAnother: jest.fn(),
    onCompare: jest.fn(),
  };

  await render(
    <ItemAddedSheet
      itemName="Café torrado e moído"
      {...handlers}
      {...overrides}
    />,
  );

  return handlers;
}

describe('ItemAddedSheet', () => {
  it('stays closed until a line is added', async () => {
    await renderSheet({ itemName: null });

    expect(screen.queryByText('Item adicionado')).toBeNull();
  });

  it('names the line that entered the cart', async () => {
    await renderSheet();

    expect(
      screen.getByText('Café torrado e moído entrou no carrinho.'),
    ).toBeTruthy();
  });

  it.each([
    ['Ir para o carrinho', 'onOpenCart' as const],
    ['Adicionar outro produto', 'onAddAnother' as const],
    ['Comparar produtos', 'onCompare' as const],
  ])('offers %s as a way out', async (label, handler) => {
    const handlers = await renderSheet();

    await fireEvent.press(screen.getByLabelText(label));

    expect(handlers[handler]).toHaveBeenCalledTimes(1);
  });
});
