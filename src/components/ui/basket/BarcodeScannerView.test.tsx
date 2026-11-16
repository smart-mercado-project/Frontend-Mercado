import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { createRef } from 'react';
import { Linking } from 'react-native';

import {
  BarcodeScannerView,
  SUPPORTED_BARCODE_TYPES,
  type BarcodeScannerHandle,
  type ScannedBarcode,
} from '@/components/ui/basket/BarcodeScannerView';

const mockCameraView = jest.fn();
const mockUseCameraPermissions = jest.fn();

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
  const onManualEntry = jest.fn();
  const ref = createRef<BarcodeScannerHandle>();

  await render(
    <BarcodeScannerView
      onManualEntry={onManualEntry}
      ref={ref}
      {...overrides}
    />,
  );

  return { onManualEntry, ref };
};

/** Lays the preview out, as the device does once the camera is on screen. */
async function layOut(width = 300, height = 250) {
  await fireEvent(screen.getByTestId('camera-preview'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width, height } },
  });
}

/** A code the camera reports at a point of the preview. */
async function cameraReads(data: string, at = { x: 150, y: 125 }) {
  const onBarcodeScanned = cameraProps().onBarcodeScanned as (result: {
    data: string;
    type: string;
    cornerPoints: { x: number; y: number }[];
  }) => void;

  await act(async () =>
    onBarcodeScanned({
      data,
      type: 'ean13',
      cornerPoints: [
        { x: at.x - 10, y: at.y - 5 },
        { x: at.x + 10, y: at.y - 5 },
        { x: at.x + 10, y: at.y + 5 },
        { x: at.x - 10, y: at.y + 5 },
      ],
    }),
  );
}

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

      await fireEvent.press(screen.getByText('Adicionar manualmente'));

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

      await fireEvent.press(screen.getByText('Adicionar manualmente'));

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
    it('reads only the symbologies of a product code', async () => {
      await renderScanner();

      expect(SUPPORTED_BARCODE_TYPES).toEqual(['ean13', 'ean8', 'upc_a']);
      expect(cameraProps().barcodeScannerSettings).toEqual({
        barcodeTypes: SUPPORTED_BARCODE_TYPES,
      });
    });

    it('uses the rear camera', async () => {
      await renderScanner();

      expect(cameraProps().facing).toBe('back');
    });

    it('keeps the camera reading in every state, so it is never reconfigured', async () => {
      await renderScanner();
      const reading = cameraProps().onBarcodeScanned;

      await screen.rerender(
        <BarcodeScannerView busy mode="label" onManualEntry={jest.fn()} />,
      );

      expect(reading).toEqual(expect.any(Function));
      expect(cameraProps().onBarcodeScanned).toBe(reading);
    });

    it('reports no code nobody asked for', async () => {
      const { ref } = await renderScanner();

      await layOut();
      await cameraReads('7896213004576');

      let code: ScannedBarcode | undefined = { data: '', type: '' };

      jest.useFakeTimers();
      const asked = ref.current?.listenForCode(800);

      await act(async () => {
        jest.advanceTimersByTime(800);
        code = await asked;
      });
      jest.useRealTimers();

      expect(code).toBeUndefined();
    });

    it('hands over the first product code in the reading box after a tap', async () => {
      const { ref } = await renderScanner();

      await layOut();

      const asked = ref.current?.listenForCode(800);

      await cameraReads('7896213004576');

      await expect(asked).resolves.toEqual({
        data: '7896213004576',
        type: 'ean13',
      });
    });

    it('leaves alone a store code and a code at the edge of the picture', async () => {
      const { ref } = await renderScanner();

      await layOut();

      const asked = ref.current?.listenForCode(800);

      await cameraReads('2000123004501');
      await cameraReads('7891000100103', { x: 10, y: 125 });
      await cameraReads('7896213004576');

      await expect(asked).resolves.toEqual({
        data: '7896213004576',
        type: 'ean13',
      });
    });

    it('draws the reading box in the middle of the picture', async () => {
      await renderScanner();
      await layOut(300, 250);

      expect(screen.getByTestId('reading-area')).toHaveStyle({
        left: 60,
        top: 50,
        width: 180,
        height: 150,
      });
    });

    it('says nothing over the picture while it waits for a tap', async () => {
      await renderScanner();

      expect(screen.queryByText(/Aponte/)).toBeNull();
      expect(screen.queryByText('Lendo...')).toBeNull();
    });

    it('says it is reading while busy', async () => {
      await renderScanner({ busy: true });
      await layOut();

      expect(screen.getByText('Lendo...')).toBeTruthy();
    });

    it('says over the picture what the last tap found wrong', async () => {
      await renderScanner({ message: 'Nenhum código de barras no quadro.' });

      expect(
        screen.getByText('Nenhum código de barras no quadro.'),
      ).toBeTruthy();
    });

    it('lets the reading take the place of the last message', async () => {
      await renderScanner({ busy: true, message: 'Não foi possível ler.' });

      expect(screen.getByText('Lendo...')).toBeTruthy();
      expect(screen.queryByText('Não foi possível ler.')).toBeNull();
    });
  });
});
