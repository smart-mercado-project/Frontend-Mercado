import Ionicons from '@react-native-vector-icons/ionicons';
import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
  type BarcodeType,
} from 'expo-camera';
import * as Haptics from 'expo-haptics';
import {
  memo,
  useCallback,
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

import type { CaptureMode } from '@/components/ui/basket/CaptureDock';
import { captureCopy } from '@/constants/captureCopy';
import type { PhotoSource } from '@/services/device/capturedPhoto';
import { stopwatch } from '@/utils/capture/captureTimings';
import { colors } from '@/theme/colors';
import type { Rect as FrameRect, Size } from '@/utils/capture/cropRect';
import { isProductCode } from '@/utils/capture/photoBarcode';
import { isInReadingArea, readingArea } from '@/utils/capture/readingArea';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

/**
 * The symbologies of a product's global code on Brazilian grocery packaging.
 * A store's own codes (Code 128, ITF-14 on cases) name no product.
 */
export const SUPPORTED_BARCODE_TYPES: BarcodeType[] = [
  'ean13',
  'ean8',
  'upc_a',
];

export type ScannedBarcode = { data: string; type: string };

/**
 * A photo of a label and the part of it that is read: `frame` is the reading
 * box drawn over the preview, in the preview's points, and `cropRect` maps it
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
  /**
   * The first product code the camera reads in the reading box within `ms`,
   * or undefined. Codes are read only while this waits: the shopper's tap on
   * Ler is what says a code is meant.
   */
  listenForCode: (ms: number) => Promise<ScannedBarcode | undefined>;
  /** Whether the shopper turned the torch on. */
  torchOn: () => boolean;
  /** Turns the torch off, as when the screen is left. */
  turnTorchOff: () => void;
};

type BarcodeScannerViewProps = {
  ref?: Ref<BarcodeScannerHandle>;
  /** Always offered, so a denied camera never blocks basket entry. */
  onManualEntry: () => void;
  /**
   * Shows progress over a dimmed reading box while a reading is in flight:
   * the photo is taken, the camera may move.
   */
  busy?: boolean;
  /** A photo is being taken: the camera must stay still. */
  holdStill?: boolean;
  /** `label` frames the shelf label of the product on screen. */
  mode?: CaptureMode;
  /**
   * What the last tap on Ler found wrong ("Nenhum código de barras no
   * quadro..."). It is about the camera, so it is said over the camera.
   */
  message?: string | null;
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

type Listener = {
  resolve: (code: ScannedBarcode | undefined) => void;
  timer: ReturnType<typeof setTimeout>;
};

/**
 * The camera, filling the dashed frame, with the reading box at its centre.
 *
 * Barcodes are read only while the screen asks (`listenForCode`, after a tap
 * on Ler), and only a product's global code in the reading box counts. The
 * camera's barcode reader itself stays on: turning it on and off reconfigures
 * the camera, which made some phones fail the next photo.
 *
 * The camera is memoized: the screen around it re-renders on every step of a
 * reading, and its barcode events share the JavaScript thread.
 */
export const BarcodeScannerView = memo(function BarcodeScannerView({
  ref,
  onManualEntry,
  busy = false,
  holdStill = false,
  mode = 'barcode',
  message = null,
}: BarcodeScannerViewProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [preview, setPreview] = useState<Size | null>(null);
  const previewRef = useRef<Size | null>(null);
  const listener = useRef<Listener | null>(null);
  const [torch, setTorch] = useState(false);
  const labelMode = mode === 'label';

  const stopListening = useCallback((code?: ScannedBarcode) => {
    const current = listener.current;

    if (!current) return;
    listener.current = null;
    clearTimeout(current.timer);
    current.resolve(code);
  }, []);

  useEffect(() => () => stopListening(), [stopListening]);

  const handleBarcodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      if (!listener.current) return;

      const code = { data: result.data.trim(), type: result.type };
      const shown = previewRef.current;

      if (!isProductCode(code)) return;
      if (shown && !isInReadingArea(result, shown)) return;

      stopListening(code);
    },
    [stopListening],
  );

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

      // Without a shutter sound, the touch says the photo is taken.
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
        () => undefined,
      );

      return {
        photo: {
          source: picture,
          width: picture.width,
          height: picture.height,
        },
        frame: readingArea(preview),
        preview,
        shutterMs: shutter(),
      };
    },
    listenForCode: (ms: number) =>
      new Promise<ScannedBarcode | undefined>((resolve) => {
        stopListening();
        listener.current = {
          resolve,
          timer: setTimeout(() => stopListening(), ms),
        };
      }),
    torchOn: () => torch,
    turnTorchOff: () => setTorch(false),
  }));

  if (!isCameraAvailable()) {
    return (
      <ScannerFrame>
        <ScannerMessage
          description="Este ambiente não expõe uma câmera. Use Adicionar manualmente ou abra o app em um celular."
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
            description="O acesso à câmera está bloqueado. Libere nas configurações do sistema ou siga com Adicionar manualmente."
            onManualEntry={onManualEntry}
            title="Câmera bloqueada"
          />
        )}
      </ScannerFrame>
    );
  }

  const area = preview ? readingArea(preview) : null;

  // One camera serves both modes: switching only changes what is drawn over
  // it. Remounting it on each switch made some phones fail to configure the
  // camera and left the shutter dead.
  return (
    <ScannerFrame filled>
      <View
        onLayout={({ nativeEvent }) => {
          const size = {
            width: nativeEvent.layout.width,
            height: nativeEvent.layout.height,
          };

          previewRef.current = size;
          setPreview(size);
        }}
        style={styles.viewport}
        testID="camera-preview"
      >
        <CameraView
          barcodeScannerSettings={{ barcodeTypes: SUPPORTED_BARCODE_TYPES }}
          // The torch is lit without reconfiguring the camera; a camera with
          // no flash ignores it.
          enableTorch={torch}
          facing="back"
          onBarcodeScanned={handleBarcodeScanned}
          // 2.8 MP reads labels as well as the highest size and shoots about
          // 1.3 s faster; a camera without it takes the closest size.
          pictureSize="1920x1440"
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
        />

        {area ? (
          <View
            pointerEvents="none"
            style={[
              styles.readingArea,
              labelMode && styles.labelArea,
              busy && !holdStill && styles.readingAreaBusy,
              {
                left: area.x,
                top: area.y,
                width: area.width,
                height: area.height,
              },
            ]}
            testID="reading-area"
          >
            {busy && !holdStill ? (
              <ActivityIndicator color={colors.gold.highlight} size="large" />
            ) : labelMode ? null : (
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
            )}
          </View>
        ) : null}

        {holdStill || busy || message || labelMode ? (
          <View
            accessibilityLiveRegion="polite"
            pointerEvents="none"
            style={styles.hintBar}
          >
            <Text style={styles.hint}>
              {holdStill
                ? captureCopy.camera.holdStill
                : busy
                  ? captureCopy.camera.reading
                  : (message ?? captureCopy.camera.labelHint)}
            </Text>
          </View>
        ) : null}

        <Pressable
          accessibilityLabel={
            torch ? captureCopy.camera.torchOff : captureCopy.camera.torchOn
          }
          accessibilityRole="button"
          accessibilityState={{ selected: torch }}
          hitSlop={spacing.sm}
          onPress={() => setTorch((on) => !on)}
          style={({ pressed }) => [
            styles.torch,
            torch && styles.torchLit,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons
            color={torch ? colors.gold.highlight : colors.text.inverse}
            name={torch ? 'flashlight' : 'flashlight-outline'}
            size={20}
          />
        </Pressable>
      </View>
    </ScannerFrame>
  );
});

/**
 * The dashed gold capture area the design frames every scanner state in. With
 * the camera on, the picture fills it.
 */
function ScannerFrame({
  children,
  filled = false,
}: {
  children: React.ReactNode;
  filled?: boolean;
}) {
  return (
    <View style={styles.section}>
      <View style={[styles.frame, filled && styles.frameFilled]}>
        {children}
      </View>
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
        <Text style={styles.messageSecondaryLabel}>
          {captureCopy.entry.manual}
        </Text>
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
  // The camera fills the dashed frame; the frame keeps one size in every mode,
  // so switching never resizes the camera.
  frameFilled: {
    alignItems: 'stretch',
    height: 272,
    justifyContent: 'flex-start',
    minHeight: undefined,
    overflow: 'hidden',
    padding: 0,
  },
  viewport: {
    borderRadius: radii.lg,
    flex: 1,
    overflow: 'hidden',
  },
  // The box at the centre of the picture: the only part that is read.
  readingArea: {
    alignItems: 'center',
    borderColor: colors.gold.action,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thick,
    justifyContent: 'center',
    position: 'absolute',
  },
  labelArea: {
    borderColor: colors.gold.highlight,
  },
  // The photo is taken: the box dims while it is read.
  readingAreaBusy: {
    backgroundColor: colors.surface.scrim,
  },
  torch: {
    alignItems: 'center',
    backgroundColor: colors.surface.scrim,
    borderRadius: radii.pill,
    height: 40,
    justifyContent: 'center',
    position: 'absolute',
    right: spacing.sm,
    top: spacing.sm,
    width: 40,
  },
  torchLit: {
    borderColor: colors.gold.highlight,
    borderWidth: borderWidths.thin,
  },
  scanLine: {
    width: '100%',
  },
  hintBar: {
    alignItems: 'center',
    bottom: spacing.sm,
    left: spacing.sm,
    position: 'absolute',
    right: spacing.sm,
  },
  hint: {
    backgroundColor: colors.surface.scrim,
    borderRadius: radii.pill,
    color: colors.text.inverse,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
    overflow: 'hidden',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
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
