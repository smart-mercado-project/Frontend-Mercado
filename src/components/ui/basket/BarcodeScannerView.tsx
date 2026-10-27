import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
  type BarcodeType,
} from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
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
  photo: { uri: string; width: number; height: number };
  frame: FrameRect;
  preview: Size;
};

type BarcodeScannerViewProps = {
  onDetected: (barcode: ScannedBarcode) => void;
  /** Always offered, so a denied camera never blocks basket entry. */
  onManualEntry: () => void;
  /** Stops scanning while the caller resolves a code or moves to another step. */
  paused?: boolean;
  /** Shows progress over the reticle while a lookup is in flight. */
  busy?: boolean;
  /**
   * `label` stops reading barcodes and frames a shelf label for a photo. The
   * caller offers it only where on-device text recognition exists.
   */
  mode?: 'barcode' | 'label';
  onLabelPhoto?: (capture: LabelPhoto) => void;
  /** Leaves the label mode without a photo. */
  onLeaveLabel?: () => void;
  /** The camera could not take the photo. */
  onLabelPhotoFailed?: () => void;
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

export function BarcodeScannerView({
  onDetected,
  onManualEntry,
  paused = false,
  busy = false,
  mode = 'barcode',
  onLabelPhoto,
  onLeaveLabel,
  onLabelPhotoFailed,
}: BarcodeScannerViewProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const lastDetectionRef = useRef<string | null>(null);
  const cameraRef = useRef<CameraView>(null);
  const [preview, setPreview] = useState<Size | null>(null);
  const [shooting, setShooting] = useState(false);
  // Each mode mounts its own camera; the shutter waits for the label one.
  const [readyMode, setReadyMode] = useState<'barcode' | 'label' | null>(null);
  const labelMode = mode === 'label';
  const cameraReady = labelMode && readyMode === 'label';

  // Allow the same code again once the caller resumes scanning on purpose.
  useEffect(() => {
    if (!paused) lastDetectionRef.current = null;
  }, [paused]);

  const scanningEnabled =
    Boolean(permission?.granted) && !paused && !busy && !labelMode;

  const takeLabelPhoto = async () => {
    const camera = cameraRef.current;

    if (!camera || !preview || !cameraReady || shooting || busy) return;

    setShooting(true);

    try {
      // Processing stays on so the photo comes upright; EXIF and the shutter
      // sound are not needed.
      const photo = await camera.takePictureAsync({
        quality: 1,
        exif: false,
        shutterSound: false,
      });

      onLabelPhoto?.({
        photo: { uri: photo.uri, width: photo.width, height: photo.height },
        frame: { x: 0, y: 0, width: preview.width, height: preview.height },
        preview,
      });
    } catch {
      onLabelPhotoFailed?.();
    } finally {
      setShooting(false);
    }
  };

  const handleBarcodeScanned = ({ data, type }: BarcodeScanningResult) => {
    const code = data.trim();

    if (!code || lastDetectionRef.current === code) return;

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

  if (labelMode) {
    const working = shooting || busy;

    return (
      <ScannerFrame>
        <View
          onLayout={({ nativeEvent }) =>
            setPreview({
              width: nativeEvent.layout.width,
              height: nativeEvent.layout.height,
            })
          }
          style={[styles.viewport, styles.viewportLabel]}
          testID="label-preview"
        >
          <CameraView
            facing="back"
            onCameraReady={() => setReadyMode('label')}
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
          />
          <View pointerEvents="none" style={styles.labelOutline}>
            {working ? (
              <ActivityIndicator color={colors.gold.highlight} size="large" />
            ) : null}
          </View>
        </View>

        <Text style={styles.hint}>
          {working
            ? 'Lendo a etiqueta...'
            : 'Enquadre a etiqueta inteira, com o preço.'}
        </Text>

        <Pressable
          accessibilityLabel="Fotografar a etiqueta"
          accessibilityRole="button"
          accessibilityState={{
            busy: working,
            disabled: working || !preview || !cameraReady,
          }}
          disabled={working || !preview || !cameraReady}
          onPress={() => void takeLabelPhoto()}
          style={({ pressed }) => [
            styles.messageAction,
            styles.shutter,
            (working || !preview || !cameraReady) && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.messageActionLabel}>Fotografar a etiqueta</Text>
        </Pressable>
        <Pressable
          accessibilityLabel="Voltar para o código de barras"
          accessibilityRole="button"
          disabled={working}
          onPress={onLeaveLabel}
          style={({ pressed }) => [
            styles.messageSecondary,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.messageSecondaryLabel}>
            Voltar para o código de barras
          </Text>
        </Pressable>
      </ScannerFrame>
    );
  }

  return (
    <ScannerFrame>
      <View style={styles.viewport}>
        <CameraView
          barcodeScannerSettings={{ barcodeTypes: SUPPORTED_BARCODE_TYPES }}
          facing="back"
          onBarcodeScanned={scanningEnabled ? handleBarcodeScanned : undefined}
          onCameraReady={() => setReadyMode('barcode')}
          style={StyleSheet.absoluteFill}
        />

        <View style={styles.reticle}>
          {busy ? (
            <ActivityIndicator color={colors.gold.highlight} size="large" />
          ) : (
            <BarcodeIcon />
          )}
          <Text style={styles.reticleLabel}>Enquadre as barras</Text>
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
      </View>

      <Text style={styles.hint}>
        Aponte a câmera para a embalagem do produto.
      </Text>
    </ScannerFrame>
  );
}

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
  viewport: {
    alignItems: 'center',
    borderRadius: radii.lg,
    height: 144,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 224,
  },
  viewportLabel: { alignSelf: 'stretch', height: 168, width: 'auto' },
  labelOutline: {
    alignItems: 'center',
    borderColor: colors.gold.action,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thick,
    height: '100%',
    justifyContent: 'center',
    width: '100%',
  },
  shutter: { alignSelf: 'stretch', marginTop: spacing.md },
  disabled: { opacity: 0.6 },
  reticle: {
    alignItems: 'center',
    backgroundColor: colors.surface.scrim,
    borderColor: colors.gold.action,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thick,
    gap: spacing.sm,
    height: '100%',
    justifyContent: 'center',
    width: '100%',
  },
  reticleLabel: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.label,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.wide,
    textTransform: 'uppercase',
  },
  scanLine: {
    left: 0,
    position: 'absolute',
    right: 0,
    top: '50%',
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
