import { fireEvent, render, screen } from '@testing-library/react-native';

import { CaptureDock } from '@/components/ui/basket/CaptureDock';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 24, left: 0 }),
}));

describe('CaptureDock', () => {
  it('offers one button that reads whatever the camera sees', async () => {
    const onRead = jest.fn();

    await render(<CaptureDock onRead={onRead} />);
    await fireEvent.press(screen.getByLabelText('Ler'));

    expect(onRead).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText('Etiqueta')).toBeNull();
    expect(screen.queryByLabelText('Código de barras')).toBeNull();
    expect(screen.queryByLabelText('Cancelar')).toBeNull();
  });

  it('waits while a photo is taken or read', async () => {
    const onRead = jest.fn();

    await render(<CaptureDock onRead={onRead} working />);
    await fireEvent.press(screen.getByLabelText('Ler'));

    expect(onRead).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Ler').props.accessibilityState).toEqual(
      expect.objectContaining({ busy: true, disabled: true }),
    );
  });

  it('lets the shopper leave a label framed for a product', async () => {
    const onCancel = jest.fn();

    await render(<CaptureDock onCancel={onCancel} onRead={jest.fn()} />);
    await fireEvent.press(screen.getByLabelText('Cancelar'));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('clears the navigation bar', async () => {
    await render(<CaptureDock onRead={jest.fn()} />);

    expect(screen.getByTestId('capture-dock')).toHaveStyle({
      paddingBottom: 12 + 24,
    });
  });

  it('takes the shopper back to the camera instead of reading blind', async () => {
    const onRead = jest.fn();
    const onShowCamera = jest.fn();

    await render(
      <CaptureDock
        cameraAway
        onCancel={jest.fn()}
        onRead={onRead}
        onShowCamera={onShowCamera}
      />,
    );
    await fireEvent.press(screen.getByLabelText('Mostrar a câmera'));

    expect(onShowCamera).toHaveBeenCalledTimes(1);
    expect(onRead).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Ler')).toBeNull();
    expect(screen.queryByLabelText('Cancelar')).toBeNull();
  });

  it('takes the cheapest beside Ler while comparing', async () => {
    const onTake = jest.fn();

    await render(
      <CaptureDock
        onRead={jest.fn()}
        take={{ label: 'Levar o 1', onPress: onTake }}
      />,
    );
    await fireEvent.press(screen.getByLabelText('Levar o 1'));

    expect(onTake).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Ler')).toBeTruthy();
  });
});
