import { fireEvent, render, screen } from '@testing-library/react-native';

import { CaptureDock } from '@/components/ui/basket/CaptureDock';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 24, left: 0 }),
}));

let now = 0;

beforeEach(() => {
  now = 10_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
});

afterEach(() => jest.restoreAllMocks());

describe('CaptureDock', () => {
  it('reads barcodes without a tap and offers the label', async () => {
    const onModeChange = jest.fn();

    await render(
      <CaptureDock
        mode="barcode"
        onModeChange={onModeChange}
        onShoot={jest.fn()}
      />,
    );

    expect(
      screen.getByLabelText('Código de barras').props.accessibilityState,
    ).toMatchObject({ selected: true });
    expect(screen.queryByLabelText('Fotografar a etiqueta')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Etiqueta'));

    expect(onModeChange).toHaveBeenCalledWith('label');
  });

  it('turns the label button into the shutter, in the same place', async () => {
    const onShoot = jest.fn();
    const view = await render(
      <CaptureDock mode="barcode" onModeChange={jest.fn()} onShoot={onShoot} />,
    );
    const slot = () => view.toJSON() as { children: unknown[] };

    expect(slot().children).toHaveLength(2);

    await view.rerender(
      <CaptureDock mode="label" onModeChange={jest.fn()} onShoot={onShoot} />,
    );
    now += 1_000;

    expect(slot().children).toHaveLength(2);
    expect(screen.queryByLabelText('Etiqueta')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Fotografar a etiqueta'));

    expect(onShoot).toHaveBeenCalled();
  });

  it('ignores a double tap that would shoot before the label is framed', async () => {
    const onShoot = jest.fn();
    const view = await render(
      <CaptureDock mode="barcode" onModeChange={jest.fn()} onShoot={onShoot} />,
    );

    await view.rerender(
      <CaptureDock mode="label" onModeChange={jest.fn()} onShoot={onShoot} />,
    );
    now += 100;
    await fireEvent.press(screen.getByLabelText('Fotografar a etiqueta'));

    expect(onShoot).not.toHaveBeenCalled();
  });

  it('goes back to barcodes from the label', async () => {
    const onModeChange = jest.fn();

    await render(
      <CaptureDock
        mode="label"
        onModeChange={onModeChange}
        onShoot={jest.fn()}
      />,
    );
    await fireEvent.press(screen.getByLabelText('Código de barras'));

    expect(onModeChange).toHaveBeenCalledWith('barcode');
  });

  it('holds both buttons while a photo is read', async () => {
    await render(
      <CaptureDock
        mode="label"
        onModeChange={jest.fn()}
        onShoot={jest.fn()}
        working
      />,
    );

    expect(
      screen.getByLabelText('Fotografar a etiqueta').props.accessibilityState,
    ).toMatchObject({ busy: true, disabled: true });
    expect(
      screen.getByLabelText('Código de barras').props.accessibilityState,
    ).toMatchObject({ disabled: true });
  });

  it('clears the phone navigation bar', async () => {
    await render(
      <CaptureDock
        mode="barcode"
        onModeChange={jest.fn()}
        onShoot={jest.fn()}
      />,
    );

    expect(screen.getByTestId('capture-dock')).toHaveStyle({
      paddingBottom: 36,
    });
  });
});
