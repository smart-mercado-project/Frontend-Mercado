import { fireEvent, render, screen } from '@testing-library/react-native';

import { BudgetSheet } from '@/components/ui/basket/BudgetSheet';

type Overrides = Partial<React.ComponentProps<typeof BudgetSheet>>;

async function renderSheet(overrides: Overrides = {}) {
  const onSave = jest.fn();
  const onClose = jest.fn();

  await render(
    <BudgetSheet onClose={onClose} onSave={onSave} visible {...overrides} />,
  );

  return { onSave, onClose };
}

const field = () => screen.getByLabelText('Teto da compra (R$) *');
const save = () => fireEvent.press(screen.getByLabelText('Salvar teto'));

describe('BudgetSheet', () => {
  it('sends the ceiling as the decimal string the API carries', async () => {
    const { onSave } = await renderSheet();

    await fireEvent.changeText(field(), '250,90');
    await save();

    expect(onSave).toHaveBeenCalledWith('250.90');
  });

  it('prefills the ceiling already set, with both decimals', async () => {
    await renderSheet({ budgetAmount: '200.00' });

    expect(field().props.value).toBe('200,00');
  });

  it('refuses an empty ceiling', async () => {
    const { onSave } = await renderSheet();

    await save();

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText('Informe o valor do teto.')).toBeTruthy();
  });

  it('refuses a ceiling outside the range the API accepts', async () => {
    const { onSave } = await renderSheet();

    await fireEvent.changeText(field(), '0,50');
    await save();

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText(/entre R\$ 1,00 e R\$ 999\.999,00/)).toBeTruthy();
  });

  it('rejects a pasted negative ceiling instead of reading it as positive', async () => {
    const { onSave } = await renderSheet();

    await fireEvent.changeText(field(), '-50,00');
    await save();

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText(/entre R\$ 1,00 e R\$ 999\.999,00/)).toBeTruthy();
  });

  it('rejects a ceiling with more than two meaningful decimal places', async () => {
    const { onSave } = await renderSheet();

    await fireEvent.changeText(field(), '50,005');
    await save();

    expect(onSave).not.toHaveBeenCalled();
    expect(
      screen.getByText('O teto deve ter no máximo 2 casas decimais.'),
    ).toBeTruthy();
  });

  it('clears the ceiling, which only an existing one can do', async () => {
    const { onSave } = await renderSheet({ budgetAmount: '200.00' });

    await fireEvent.press(screen.getByLabelText('Remover teto'));

    expect(onSave).toHaveBeenCalledWith(null);
  });

  it('offers no way to clear a ceiling nobody set', async () => {
    await renderSheet();

    expect(screen.queryByLabelText('Remover teto')).toBeNull();
  });

  it('blocks a second save while one is in flight', async () => {
    const { onSave } = await renderSheet({ saving: true });

    await fireEvent.changeText(field(), '250,00');
    await save();

    expect(onSave).not.toHaveBeenCalled();
  });
});
