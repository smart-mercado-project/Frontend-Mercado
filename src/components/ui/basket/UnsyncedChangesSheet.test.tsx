import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { UnsyncedChangesSheet } from '@/components/ui/basket/UnsyncedChangesSheet';

const changes = [
  { opId: 'op-1', description: 'Adicionar Arroz' },
  { opId: 'op-2', description: 'Remover Café' },
];

async function renderSheet() {
  const onRetry = jest.fn();
  const onDiscard = jest.fn();

  await render(
    <UnsyncedChangesSheet
      changes={changes}
      onClose={jest.fn()}
      onDiscard={onDiscard}
      onRetry={onRetry}
      visible
    />,
  );

  return { onRetry, onDiscard };
}

/** Taps the destructive choice of the confirmation the sheet raised. */
function confirm(alert: jest.SpyInstance) {
  const buttons = (alert.mock.calls[0]?.[2] ?? []) as {
    style?: string;
    onPress?: () => void;
  }[];

  buttons.find((button) => button.style === 'destructive')?.onPress?.();
}

describe('UnsyncedChangesSheet', () => {
  it('lists each refused change by what it was about', async () => {
    await renderSheet();

    expect(screen.getByText('Adicionar Arroz')).toBeTruthy();
    expect(screen.getByText('Remover Café')).toBeTruthy();
  });

  it('sends them all again', async () => {
    const { onRetry } = await renderSheet();

    await fireEvent.press(screen.getByLabelText('Tentar enviar de novo'));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  // Discarding cannot be undone, so nothing happens until it is confirmed.
  it('discards one change only after the shopper confirms', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const { onDiscard } = await renderSheet();

    await fireEvent.press(screen.getByLabelText('Descartar: Remover Café'));

    expect(onDiscard).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith(
      'Descartar alteração?',
      'Remover Café',
      expect.any(Array),
    );

    confirm(alert);

    expect(onDiscard).toHaveBeenCalledWith(changes[1]);
    alert.mockRestore();
  });
});
