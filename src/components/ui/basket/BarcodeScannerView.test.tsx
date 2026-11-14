import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import {
  BarcodeScannerView,
  SUPPORTED_BARCODE_TYPES,
} from '@/components/ui/basket/BarcodeScannerView';

const mockCameraView = jest.fn();
const mockUseCameraPermissions = jest.fn();
const mockAccept = jest.fn(() => true);
const mockAiming = jest.fn(() => false);

// When a sighting counts has its own tests; here every sighting does, unless
// a test says otherwise.
jest.mock('@/utils/capture/barcodeGate', () => ({
  createBarcodeGate: () => ({
    arm: jest.fn(),
    accept: mockAccept,
    aiming: mockAiming,
  }),
}));

jest.mock('expo-camera', () => ({
  CameraView: (props: Record<string, unknown>) => {
    mockCameraView(props);

    return null;
  },
  useCameraPermissions: () => mockUseCameraPermissions(),
}));

type Permission = {
  granted: boolean;
  canAskAgain: boolean;
};

const requestPermission = jest.fn();

function givePermission(permission: Permission | null) {
  mockUseCameraPermissions.mockReturnValue([permission, requestPermission]);
}

/** The props the last CameraView render received. */
const cameraProps = () =>
  mockCameraView.mock.calls.at(-1)?.[0] as Record<string, unknown>;

const renderScanner = async (
  overrides: Partial<React.ComponentProps<typeof BarcodeScannerView>> = {},
) => {
  const onDetected = jest.fn();
  const onManualEntry = jest.fn();

  await render(
    <BarcodeScannerView
      onDetected={onDetected}
      onManualEntry={onManualEntry}
      {...overrides}
    />,
  );

  return { onDetected, onManualEntry };
};

beforeEach(() => {
  jest.clearAllMocks();
  givePermission({ granted: true, canAskAgain: true });
});

describe('BarcodeScannerView', () => {
  describe('permission not yet requested', () => {
    beforeEach(() => givePermission({ granted: false, canAskAgain: true }));

    it('explains why the camera is needed before asking', async () => {
      await renderScanner();

      expect(screen.getByText('Liberar a câmera')).toBeTruthy();
      expect(screen.getByText(/apenas durante a captura/)).toBeTruthy();
    });

    it('asks only when the shopper chooses to', async () => {
      await renderScanner();

      expect(requestPermission).not.toHaveBeenCalled();

      await fireEvent.press(screen.getByText('Permitir acesso à câmera'));

      expect(requestPermission).toHaveBeenCalledTimes(1);
    });

    it('still offers manual entry', async () => {
      const { onManualEntry } = await renderScanner();

      await fireEvent.press(screen.getByText('Preencher manualmente'));

      expect(onManualEntry).toHaveBeenCalledTimes(1);
    });
  });

  describe('permission blocked', () => {
    beforeEach(() => givePermission({ granted: false, canAskAgain: false }));

    it('points at the system settings instead of asking again', async () => {
      const openSettings = jest
        .spyOn(Linking, 'openSettings')
        .mockResolvedValue(undefined);

      await renderScanner();

      expect(screen.getByText('Câmera bloqueada')).toBeTruthy();
      await fireEvent.press(screen.getByText('Abrir configurações'));

      expect(openSettings).toHaveBeenCalledTimes(1);
      expect(requestPermission).not.toHaveBeenCalled();
    });

    it('does not block basket entry', async () => {
      const { onManualEntry } = await renderScanner();

      await fireEvent.press(screen.getByText('Preencher manualmente'));

      expect(onManualEntry).toHaveBeenCalledTimes(1);
    });
  });

  it('waits while the permission is still resolving', async () => {
    givePermission(null);
    await renderScanner();

    expect(screen.queryByText('Liberar a câmera')).toBeNull();
    expect(screen.queryByText('Câmera bloqueada')).toBeNull();
  });

  describe('permission granted', () => {
    it('scans the symbologies on grocery packaging', async () => {
      await renderScanner();

      expect(cameraProps().barcodeScannerSettings).toEqual({
        barcodeTypes: SUPPORTED_BARCODE_TYPES,
      });
      expect(SUPPORTED_BARCODE_TYPES).toEqual([
        'ean13',
        'ean8',
        'upc_a',
        'upc_e',
        'itf14',
        'code128',
      ]);
    });

    it('uses the rear camera', async () => {
      await renderScanner();

      expect(cameraProps().facing).toBe('back');
    });

    it('reports a detected code', async () => {
      const { onDetected } = await renderScanner();

      const onBarcodeScanned = cameraProps().onBarcodeScanned as (result: {
        data: string;
        type: string;
      }) => void;
      onBarcodeScanned({ data: '7891234567895', type: 'ean13' });

      expect(onDetected).toHaveBeenCalledWith({
        data: '7891234567895',
        type: 'ean13',
      });
    });

    it('waits until the code counts as the shopper’s choice', async () => {
      mockAccept.mockReturnValueOnce(false);
      const { onDetected } = await renderScanner();

      const onBarcodeScanned = cameraProps().onBarcodeScanned as (result: {
        data: string;
        type: string;
      }) => void;
      onBarcodeScanned({ data: '7891234567895', type: 'ean13' });

      expect(onDetected).not.toHaveBeenCalled();

      onBarcodeScanned({ data: '7891234567895', type: 'ean13' });

      expect(onDetected).toHaveBeenCalledTimes(1);
    });

    it('reports a code seen after aiming that is not yet a choice', async () => {
      mockAccept.mockReturnValueOnce(false);
      const onSighted = jest.fn();
      const { onDetected } = await renderScanner({ onSighted });

      const onBarcodeScanned = cameraProps().onBarcodeScanned as (result: {
        data: string;
        type: string;
      }) => void;
      onBarcodeScanned({ data: '7891234567895', type: 'ean13' });

      expect(onSighted).toHaveBeenCalledWith('7891234567895');
      expect(onDetected).not.toHaveBeenCalled();
    });

    it('reports nothing seen while the shopper is still aiming', async () => {
      mockAccept.mockReturnValueOnce(false);
      mockAiming.mockReturnValueOnce(true);
      const onSighted = jest.fn();
      await renderScanner({ onSighted });

      const onBarcodeScanned = cameraProps().onBarcodeScanned as (result: {
        data: string;
        type: string;
      }) => void;
      onBarcodeScanned({ data: '7891234567895', type: 'ean13' });

      expect(onSighted).not.toHaveBeenCalled();
    });

    it('reads the same code only once while the camera holds steady', async () => {
      const { onDetected } = await renderScanner();

      const onBarcodeScanned = cameraProps().onBarcodeScanned as (result: {
        data: string;
        type: string;
      }) => void;
      onBarcodeScanned({ data: '7891234567895', type: 'ean13' });
      onBarcodeScanned({ data: '7891234567895', type: 'ean13' });
      onBarcodeScanned({ data: '7891234567895', type: 'ean13' });

      expect(onDetected).toHaveBeenCalledTimes(1);
    });

    it('ignores an empty read', async () => {
      const { onDetected } = await renderScanner();

      const onBarcodeScanned = cameraProps().onBarcodeScanned as (result: {
        data: string;
        type: string;
      }) => void;
      onBarcodeScanned({ data: '   ', type: 'ean13' });

      expect(onDetected).not.toHaveBeenCalled();
    });

    it('stops scanning while a lookup is in flight', async () => {
      await renderScanner({ busy: true });

      expect(cameraProps().onBarcodeScanned).toBeUndefined();
    });

    it('stops scanning while paused', async () => {
      await renderScanner({ paused: true });

      expect(cameraProps().onBarcodeScanned).toBeUndefined();
    });

    it('tells the shopper to aim and tap Ler', async () => {
      await renderScanner();

      expect(screen.getByText('Aponte a câmera e toque em Ler')).toBeTruthy();
    });
  });
});
