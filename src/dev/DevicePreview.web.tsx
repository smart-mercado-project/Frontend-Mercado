import { useState, type PropsWithChildren } from 'react';
import {
  Pressable,
  Text,
  View,
  useWindowDimensions,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

const sizes = {
  '360x800': { width: 360, height: 800 },
  '390x844': { width: 390, height: 844 },
  '430x932': { width: 430, height: 932 },
} as const;

type Viewport = keyof typeof sizes;

function getInitialViewport(): Viewport {
  if (typeof window === 'undefined') {
    return '390x844';
  }

  const params = new URLSearchParams(window.location.search);
  const requested = params.get('viewport');

  return requested && requested in sizes ? (requested as Viewport) : '390x844';
}

export function DevicePreview({ children }: PropsWithChildren) {
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const [viewport, setViewport] = useState(getInitialViewport);

  if (!__DEV__) return <>{children}</>;

  const size = sizes[viewport];
  const frameWidth = size.width + 20;
  const frameHeight = size.height + 62;
  const scale = Math.min(
    1,
    Math.max(0.1, (windowWidth - 48) / frameWidth),
    Math.max(0.1, (windowHeight - 112) / frameHeight),
  );

  return (
    <View style={[styles.stage, { minHeight: windowHeight }]}>
      <View style={styles.toolbar}>
        <Text style={styles.toolbarLabel}>Web preview</Text>
        <View accessibilityRole="toolbar" style={styles.controls}>
          {Object.keys(sizes).map((sizeName) => (
            <Pressable
              key={sizeName}
              accessibilityRole="button"
              accessibilityState={{ selected: viewport === sizeName }}
              onPress={() => setViewport(sizeName as Viewport)}
              style={[
                styles.control,
                viewport === sizeName && styles.selectedControl,
              ]}
            >
              <Text
                style={[
                  styles.controlText,
                  viewport === sizeName && styles.selectedControlText,
                ]}
              >
                {sizeName}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.phoneStage}>
        <View
          style={{
            height: frameHeight * scale,
            width: frameWidth * scale,
          }}
        >
          <View
            style={[
              styles.phoneFrame,
              {
                height: frameHeight,
                transform: [{ scale }],
                transformOrigin: 'top left',
                width: frameWidth,
              },
            ]}
          >
            <View style={styles.topBezel}>
              <View style={styles.speaker} />
              <View style={styles.camera} />
            </View>
            <View style={{ height: size.height, width: size.width }}>
              {children}
            </View>
            <View style={styles.bottomBezel}>
              <View style={styles.homeIndicator} />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = {
  stage: {
    backgroundColor: '#e9edf3',
    flex: 1,
    overflow: 'visible',
  } satisfies ViewStyle,
  toolbar: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  } satisfies ViewStyle,
  toolbarLabel: {
    color: '#344054',
    fontSize: 13,
    fontWeight: '600',
  } satisfies TextStyle,
  controls: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  } satisfies ViewStyle,
  control: {
    alignItems: 'center',
    borderRadius: 7,
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: 10,
  } satisfies ViewStyle,
  selectedControl: {
    backgroundColor: '#fff',
    shadowColor: '#101828',
    shadowOpacity: 0.1,
    shadowRadius: 3,
  } satisfies ViewStyle,
  controlText: {
    color: '#475467',
    fontSize: 12,
  } satisfies TextStyle,
  selectedControlText: {
    color: '#101828',
    fontWeight: '600',
  } satisfies TextStyle,
  phoneStage: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    minHeight: 0,
    padding: 16,
  } satisfies ViewStyle,
  phoneFrame: {
    alignItems: 'center',
    backgroundColor: '#121722',
    borderColor: '#293241',
    borderRadius: 40,
    borderWidth: 10,
    overflow: 'hidden',
  } satisfies ViewStyle,
  topBezel: {
    alignItems: 'center',
    backgroundColor: '#fff',
    flexDirection: 'row',
    height: 20,
    justifyContent: 'center',
    width: '100%',
  } satisfies ViewStyle,
  speaker: {
    backgroundColor: '#202938',
    borderRadius: 4,
    height: 5,
    width: 38,
  } satisfies ViewStyle,
  camera: {
    backgroundColor: '#344054',
    borderRadius: 5,
    height: 7,
    marginLeft: 8,
    width: 7,
  } satisfies ViewStyle,
  bottomBezel: {
    alignItems: 'center',
    backgroundColor: '#fff',
    height: 22,
    justifyContent: 'center',
    width: '100%',
  } satisfies ViewStyle,
  homeIndicator: {
    backgroundColor: '#202938',
    borderRadius: 3,
    height: 4,
    width: 48,
  } satisfies ViewStyle,
};
