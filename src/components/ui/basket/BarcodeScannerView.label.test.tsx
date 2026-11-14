import { createRef } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import {
  BarcodeScannerView,
  type BarcodeScannerHandle,
} from '@/components/ui/basket/BarcodeScannerView';

const mockTakePicture = jest.fn();
const mockCameraProps = jest.fn();
const mockCameraMounts = jest.fn();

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
  mockCameraProps.mock.calls.at(-1)?.[0] as { onBarcodeScanned?: unknown };

const props = { onDetected: jest.fn(), onManualEntry: jest.fn() };

async function renderLabelMode() {
  const ref = createRef<BarcodeScannerHandle>();

  await render(<BarcodeScannerView {...props} mode="label" ref={ref} />);
  await fireEvent(screen.getByTestId('camera-preview'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 168 } },
  });

  return ref;
}

beforeEach(() => jest.clearAllMocks());

describe('BarcodeScannerView in label mode', () => {
  it('reads no barcodes while framing a label', async () => {
    await renderLabelMode();

    expect(lastCamera().onBarcodeScanned).toBeUndefined();
  });

  it('photographs the label with the frame and the preview it was taken in', async () => {
    mockTakePicture.mockResolvedValue({
      uri: 'file:///photo.jpg',
      width: 3000,
      height: 4000,
    });
    const ref = await renderLabelMode();

    let photo: unknown;

    await act(async () => {
      photo = await ref.current?.takeLabelPhoto();
    });

    expect(mockTakePicture).toHaveBeenCalledWith({
      quality: 1,
      exif: false,
      shutterSound: false,
    });
    expect(photo).toEqual({
      photo: { uri: 'file:///photo.jpg', width: 3000, height: 4000 },
      frame: { x: 0, y: 0, width: 300, height: 168 },
      preview: { width: 300, height: 168 },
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
});
