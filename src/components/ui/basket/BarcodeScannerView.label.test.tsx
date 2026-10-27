import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { BarcodeScannerView } from '@/components/ui/basket/BarcodeScannerView';

const mockTakePicture = jest.fn();
const mockCameraProps = jest.fn();

jest.mock('expo-camera', () => {
  const { forwardRef, useImperativeHandle } = jest.requireActual('react');

  return {
    CameraView: forwardRef((props: Record<string, unknown>, ref: unknown) => {
      useImperativeHandle(ref, () => ({ takePictureAsync: mockTakePicture }));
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
    onCameraReady?: () => void;
    onBarcodeScanned?: unknown;
  };

async function renderLabelMode() {
  const onLabelPhoto = jest.fn();
  const onLabelPhotoFailed = jest.fn();

  await render(
    <BarcodeScannerView
      mode="label"
      onDetected={jest.fn()}
      onLabelPhoto={onLabelPhoto}
      onLabelPhotoFailed={onLabelPhotoFailed}
      onManualEntry={jest.fn()}
    />,
  );

  // The preview is measured, then the camera reports that it runs.
  await fireEvent(screen.getByTestId('label-preview'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 168 } },
  });

  return { onLabelPhoto, onLabelPhotoFailed };
}

const shutter = () => screen.getByLabelText('Fotografar a etiqueta');

beforeEach(() => jest.clearAllMocks());

describe('BarcodeScannerView in label mode', () => {
  it('reads no barcodes while framing a label', async () => {
    await renderLabelMode();

    expect(lastCamera().onBarcodeScanned).toBeUndefined();
  });

  it('waits for the camera to run before offering the shutter', async () => {
    await renderLabelMode();

    expect(shutter().props.accessibilityState).toMatchObject({
      disabled: true,
    });

    await act(async () => lastCamera().onCameraReady?.());

    expect(shutter().props.accessibilityState).toMatchObject({
      disabled: false,
    });
  });

  it('reports the photo with the frame and the preview it was taken in', async () => {
    mockTakePicture.mockResolvedValue({
      uri: 'file:///photo.jpg',
      width: 3000,
      height: 4000,
    });
    const { onLabelPhoto } = await renderLabelMode();

    await act(async () => lastCamera().onCameraReady?.());
    await fireEvent.press(shutter());

    expect(mockTakePicture).toHaveBeenCalledWith({
      quality: 1,
      exif: false,
      shutterSound: false,
    });
    expect(onLabelPhoto).toHaveBeenCalledWith({
      photo: { uri: 'file:///photo.jpg', width: 3000, height: 4000 },
      frame: { x: 0, y: 0, width: 300, height: 168 },
      preview: { width: 300, height: 168 },
    });
  });

  it('says so when the camera cannot take the photo', async () => {
    mockTakePicture.mockRejectedValue(new Error('Camera is not running'));
    const { onLabelPhoto, onLabelPhotoFailed } = await renderLabelMode();

    await act(async () => lastCamera().onCameraReady?.());
    await fireEvent.press(shutter());

    expect(onLabelPhotoFailed).toHaveBeenCalled();
    expect(onLabelPhoto).not.toHaveBeenCalled();
  });
});
