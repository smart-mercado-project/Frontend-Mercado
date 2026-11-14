import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
  type BarcodeType,
} from 'expo-camera';
import {
  memo,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import BarcodeIcon from '@assets/svg/basket/barcode.svg';
import type { CaptureMode } from '@/components/ui/basket/CaptureDock';
import { captureCopy } from '@/constants/captureCopy';
import type { PhotoSource } from '@/services/device/capturedPhoto';
import { createBarcodeGate } from '@/utils/capture/barcodeGate';
import { stopwatch } from '@/utils/capture/captureTimings';
import { colors } from '@/theme/colors';
import type { Rect as FrameRect, Size } from '@/utils/capture/cropRect';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

/** Symbologies printed on Brazilian grocery packaging. */
export const SUPPORTED_BARCODE_TYPES: BarcodeType[] = [
  'ean13',
  'ean8',
  'upc_a',
  'upc_e',
  'itf14',
  'code128',
];

export type ScannedBarcode = { data: string; type: string };

/**
 * A photo of a label and where the frame was: the frame is the whole preview,
 * so `frame` and `preview` are in the same view points and `cropRect` maps them
 * onto the photo's pixels.
 */
export type LabelPhoto = {
  /** The photo, upright; `source` is the image in memory or a file. */
  photo: { source: PhotoSource; width: number; height: number };
  frame: FrameRect;
  preview: Size;
  /** How long the camera took to take the photo, for the capture timings. */
  shutterMs?: number;
};

/** What the screen asks of the camera; the shutter lives with the screen's controls. */
export type BarcodeScannerHandle = {
  /** Photographs what the preview shows; rejects when the camera cannot. */
  takeLabelPhoto: () => Promise<LabelPhoto>;
};

type BarcodeScannerViewProps = {
  ref?: Ref<BarcodeScannerHandle>;
  onDetected: (barcode: ScannedBarcode) => void;
  /**
   * A code in view after the aiming time that is not yet a choice: the caller
   * may start looking it up, so the answer is ready if the code is confirmed.
   */
  onSighted?: (code: string) => void;
  /** Always offered, so a denied camera never blocks basket entry. */
  onManualEntry: () => void;
  /** Stops scanning while the caller resolves a code or moves to another step. */
  paused?: boolean;
  /** Shows progress over the reticle while a lookup is in flight. */
  busy?: boolean;
  /**
   * `label` stops reading barcodes and frames the shelf label of the product
   * on screen. Any other photo is taken in `barcode` mode, where codes are
   * still read as they come into view.
   */
  mode?: CaptureMode;
};

/**
 * Web builds only expose a camera over a secure context with getUserMedia, and
 * the browser preview is a layout aid, so the unsupported path is explicit.
 *
 * Checked during render rather than at module scope, so a web bundle evaluated
 * outside a browser does not cache a false result past hydration.
 */
function isCameraAvailable(): boolean {
  if (Platform.OS !== 'web') return true;

  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

/**
 * The camera is memoized: the screen around it re-renders on every step of a
 * reading, and the camera, whose barcode events share the JavaScript thread,
 * should re-render only when one of its own props changes. Callers pass stable
 * callbacks.
 */
export const BarcodeScannerView = memo(function BarcodeScannerView({
  ref,
  onDetected,
  onSighted,
  onManualEntry,
  paused = false,
  busy = false,
  mode = 'barcode',
}: BarcodeScannerViewProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const lastDetectionRef = useRef<string | null>(null);
  const gateRef = useRef(createBarcodeGate());
  const cameraRef = useRef<CameraView>(null);
  const [preview, setPreview] = useState<Size | null>(null);
  const labelMode = mode === 'label';

  // Allow the same code again once the caller resumes scanning on purpose.
  useEffect(() => {
    if (!paused) lastDetectionRef.current = null;
  }, [paused]);

  const scanningEnabled =
    Boolean(permission?.granted) && !paused && !busy && !labelMode;

  // Each time scanning starts or resumes, the shopper gets a moment to aim.
  useEffect(() => {
    if (scanningEnabled) gateRef.current.arm();
  }, [scanningEnabled]);

  useImperativeHandle(ref, () => ({
    takeLabelPhoto: async () => {
      const camera = cameraRef.current;

      if (!camera || !preview) throw new Error('The camera is not shown yet.');

      // No wait for onCameraReady, which proved unreliable right after the
      // camera changed configuration: a camera that is not running yet
      // rejects, and the shopper is told to try again. The photo comes back
      // as the upright image in memory: the camera neither encodes it to JPEG
      // nor writes it, and the crop reads it without decoding it again. Who
      // reads it releases it (`discardPhoto`).
      const shutter = stopwatch();
      const picture = await camera.takePictureAsync({
        pictureRef: true,
        shutterSound: false,
      });

      return {
        photo: {
          source: picture,
          width: picture.width,
          height: picture.height,
        },
        frame: { x: 0, y: 0, width: preview.width, height: preview.height },
        preview,
        shutterMs: shutter(),
      };
    },
  }));

  const handleBarcodeScanned = ({ data, type }: BarcodeScanningResult) => {
    const code = data.trim();

    if (!code || lastDetectionRef.current === code) return;
    if (!gateRef.current.accept(code)) {
      if (!gateRef.current.aiming()) onSighted?.(code);

      return;
    }

    lastDetectionRef.current = code;
    onDetected({ data: code, type });
  };

  if (!isCameraAvailable()) {
    return (
      <ScannerFrame>
        <ScannerMessage
          description="Este ambiente não expõe uma câmera. Use a inserção manual ou abra o app em um celular."
          onManualEntry={onManualEntry}
          title="Câmera indisponível"
        />
      </ScannerFrame>
    );
  }

  if (!permission) {
    return (
      <ScannerFrame>
        <ActivityIndicator color={colors.gold.champagne} />
      </ScannerFrame>
    );
  }

  if (!permission.granted) {
    return (
      <ScannerFrame>
        {permission.canAskAgain ? (
          <ScannerMessage
            action={{
              label: 'Permitir acesso à câmera',
              onPress: requestPermission,
            }}
            description="A leitura do código de barras evita digitar cada produto. A câmera é usada apenas durante a captura."
            onManualEntry={onManualEntry}
            title="Liberar a câmera"
          />
        ) : (
          <ScannerMessage
            action={
              Platform.OS === 'web'
                ? undefined
                : {
                    label: 'Abrir configurações',
                    onPress: () => Linking.openSettings(),
                  }
            }
            description="O acesso à câmera está bloqueado. Libere nas configurações do sistema ou siga com a inserção manual."
            onManualEntry={onManualEntry}
            title="Câmera bloqueada"
          />
        )}
      </ScannerFrame>
    );
  }

  // One camera serves both modes: switching only changes what is drawn over
  // it and whether it reads barcodes. Remounting it on each switch made some
  // phones fail to configure the camera and left the shutter dead.
  return (
    <ScannerFrame>
      <View
        onLayout={({ nativeEvent }) =>
          setPreview({
            width: nativeEvent.layout.width,
            height: nativeEvent.layout.height,
          })
        }
        style={styles.viewport}
        testID="camera-preview"
      >
        <CameraView
          barcodeScannerSettings={{ barcodeTypes: SUPPORTED_BARCODE_TYPES }}
          facing="back"
          onBarcodeScanned={scanningEnabled ? handleBarcodeScanned : undefined}
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
        />

        {labelMode ? (
          <View pointerEvents="none" style={styles.labelOutline}>
            {busy ? (
              <ActivityIndicator color={colors.gold.highlight} size="large" />
            ) : null}
          </View>
        ) : (
          <>
            <View style={styles.reticle}>
              {busy ? (
                <ActivityIndicator color={colors.gold.highlight} size="large" />
              ) : (
                <BarcodeIcon />
              )}
            </View>

            <View pointerEvents="none" style={styles.scanLine}>
              <Svg height="6" width="100%">
                <Defs>
                  <LinearGradient id="scanLine" x1="0" x2="1" y1="0" y2="0">
                    <Stop
                      offset="0"
                      stopColor={colors.gold.highlight}
                      stopOpacity="0"
                    />
                    <Stop
                      offset="0.5"
                      stopColor={colors.gold.highlight}
                      stopOpacity="1"
                    />
                    <Stop
                      offset="1"
                      stopColor={colors.gold.highlight}
                      stopOpacity="0"
                    />
                  </LinearGradient>
                </Defs>
                <Rect fill="url(#scanLine)" height="6" width="100%" />
              </Svg>
            </View>
          </>
        )}
      </View>

      <Text style={styles.hint}>
        {busy
          ? captureCopy.camera.reading
          : labelMode
            ? captureCopy.camera.labelHint
            : captureCopy.camera.readHint}
      </Text>
    </ScannerFrame>
  );
});

/** The dashed gold capture area the design frames every scanner state in. */
function ScannerFrame({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.frame}>{children}</View>
    </View>
  );
}

type ScannerMessageProps = {
  title: string;
  description: string;
  action?: { label: string; onPress: () => void };
  onManualEntry: () => void;
};

function ScannerMessage({
  title,
  description,
  action,
  onManualEntry,
}: ScannerMessageProps) {
  return (
    <View style={styles.message}>
      <Text accessibilityRole="header" style={styles.messageTitle}>
        {title}
      </Text>
      <Text style={styles.messageDescription}>{description}</Text>
      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          style={({ pressed }) => [
            styles.messageAction,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.messageActionLabel}>{action.label}</Text>
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={onManualEntry}
        style={({ pressed }) => [
          styles.messageSecondary,
          pressed && styles.pressed,
        ]}
      >
        <Text style={styles.messageSecondaryLabel}>Preencher manualmente</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    alignItems: 'center',
    backgroundColor: colors.brand.deep,
    borderBottomColor: colors.border.inverseAccent,
    borderBottomWidth: borderWidths.thin,
    paddingBottom: spacing['2xl'],
    paddingHorizontal: spacing.xl,
    paddingTop: 28,
  },
  frame: {
    alignItems: 'center',
    alignSelf: 'stretch',
    backgroundColor: colors.surface.inverseDeep,
    borderColor: colors.border.captureFrame,
    borderRadius: radii.lg,
    borderStyle: 'dashed',
    borderWidth: borderWidths.thick,
    justifyContent: 'center',
    minHeight: 272,
    padding: spacing.xl,
  },
  // The same size in both modes, so switching never resizes the camera.
  viewport: {
    alignItems: 'center',
    alignSelf: 'stretch',
    borderRadius: radii.lg,
    height: 168,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  labelOutline: {
    alignItems: 'center',
    borderColor: colors.gold.action,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thick,
    height: '100%',
    justifyContent: 'center',
    width: '100%',
  },
  reticle: {
    alignItems: 'center',
    backgroundColor: colors.surface.scrim,
    borderColor: colors.gold.action,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thick,
    gap: spacing.sm,
    height: 144,
    justifyContent: 'center',
    width: 224,
  },
  scanLine: {
    position: 'absolute',
    top: '50%',
    width: 224,
  },
  hint: {
    color: colors.text.inverseMuted,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
    paddingTop: spacing.md,
    textAlign: 'center',
  },
  message: { alignItems: 'center', gap: spacing.sm },
  messageTitle: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.heavy,
    textAlign: 'center',
  },
  messageDescription: {
    color: colors.text.inverseMuted,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.meta,
    textAlign: 'center',
  },
  messageAction: {
    alignItems: 'center',
    backgroundColor: colors.gold.action,
    borderColor: colors.gold.rim,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    justifyContent: 'center',
    marginTop: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.xl,
  },
  messageActionLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
  },
  messageSecondary: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: spacing.lg,
  },
  messageSecondaryLabel: {
    color: colors.gold.champagne,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    textDecorationLine: 'underline',
  },
  pressed: { opacity: 0.7 },
});
