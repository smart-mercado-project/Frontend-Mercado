import { createRef } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import * as Haptics from 'expo-haptics';

import {
  BarcodeScannerView,
  type BarcodeScannerHandle,
} from '@/components/ui/basket/BarcodeScannerView';

const mockTakePicture = jest.fn();
const mockCameraProps = jest.fn();
const mockCameraMounts = jest.fn();

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('expo-camera', () => {
  const { forwardRef, useEffect, useImperativeHandle } =
    jest.requireActual('react');

  return {
    CameraView: forwardRef((props: Record<string, unknown>, ref: unknown) => {
      useImperativeHandle(ref, () => ({ takePictureAsync: mockTakePicture }));
      useEffect(() => mockCameraMounts(), []);
      mockCameraProps(props);

      return null;
    }),
    useCameraPermissions: () => [
      { granted: true, canAskAgain: true },
      jest.fn(),
    ],
  };
});

const lastCamera = () =>
  mockCameraProps.mock.calls.at(-1)?.[0] as {
    onBarcodeScanned?: unknown;
    enableTorch?: boolean;
  };

const props = { onManualEntry: jest.fn() };

async function renderLabelMode() {
  const ref = createRef<BarcodeScannerHandle>();

  await render(<BarcodeScannerView {...props} mode="label" ref={ref} />);
  await fireEvent(screen.getByTestId('camera-preview'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 250 } },
  });

  return ref;
}

beforeEach(() => jest.clearAllMocks());

describe('BarcodeScannerView in label mode', () => {
  it('keeps the camera reading while framing, so it is never reconfigured', async () => {
    await renderLabelMode();

    expect(lastCamera().onBarcodeScanned).toEqual(expect.any(Function));
  });

  it('asks to frame the label in the box', async () => {
    await renderLabelMode();

    expect(
      screen.getByText('Enquadre a etiqueta no quadro, com o preço.'),
    ).toBeTruthy();
  });

  it('photographs the label as an image in memory, with the frame and the preview', async () => {
    const picture = { width: 3000, height: 4000, release: jest.fn() };

    mockTakePicture.mockResolvedValue(picture);
    const ref = await renderLabelMode();

    let photo: unknown;

    await act(async () => {
      photo = await ref.current?.takeLabelPhoto();
    });

    expect(mockTakePicture).toHaveBeenCalledWith({
      pictureRef: true,
      shutterSound: false,
    });
    expect(photo).toEqual({
      photo: { source: picture, width: 3000, height: 4000 },
      // The label is read in the box at the centre of the picture.
      frame: { x: 60, y: 50, width: 180, height: 150 },
      preview: { width: 300, height: 250 },
      shutterMs: expect.any(Number),
    });
  });

  it('rejects when the camera cannot take the photo', async () => {
    mockTakePicture.mockRejectedValue(new Error('Camera is not running'));
    const ref = await renderLabelMode();

    await expect(ref.current?.takeLabelPhoto()).rejects.toThrow(
      'Camera is not running',
    );
  });

  it('rejects before the preview is shown', async () => {
    const ref = createRef<BarcodeScannerHandle>();

    await render(<BarcodeScannerView {...props} mode="label" ref={ref} />);

    await expect(ref.current?.takeLabelPhoto()).rejects.toThrow();
    expect(mockTakePicture).not.toHaveBeenCalled();
  });

  it('keeps the same camera when switching between the modes', async () => {
    const view = await render(<BarcodeScannerView {...props} mode="barcode" />);

    await view.rerender(<BarcodeScannerView {...props} mode="label" />);
    await view.rerender(<BarcodeScannerView {...props} mode="barcode" />);

    expect(mockCameraMounts).toHaveBeenCalledTimes(1);
    expect(lastCamera().onBarcodeScanned).toEqual(expect.any(Function));
  });

  it('draws no controls over the camera', async () => {
    await renderLabelMode();

    expect(screen.queryByLabelText('Fotografar a etiqueta')).toBeNull();
    expect(screen.queryByLabelText('Etiqueta')).toBeNull();
  });

  it('lights the torch with its button, and turns it off when asked', async () => {
    const ref = await renderLabelMode();

    expect(lastCamera().enableTorch).toBe(false);

    await fireEvent.press(screen.getByLabelText('Ligar lanterna'));

    expect(lastCamera().enableTorch).toBe(true);
    expect(ref.current?.torchOn()).toBe(true);

    await act(async () => ref.current?.turnTorchOff());

    expect(lastCamera().enableTorch).toBe(false);
    expect(screen.getByLabelText('Ligar lanterna')).toBeTruthy();
  });

  it('asks to hold still while a photo is taken, and touches when it is', async () => {
    mockTakePicture.mockResolvedValue({ width: 3000, height: 4000 });
    const ref = await renderLabelMode();

    await screen.rerender(
      <BarcodeScannerView {...props} holdStill mode="label" ref={ref} />,
    );
    expect(screen.getByText('Segure firme…')).toBeTruthy();

    await act(async () => {
      await ref.current?.takeLabelPhoto();
    });

    expect(Haptics.impactAsync).toHaveBeenCalled();
  });
});
