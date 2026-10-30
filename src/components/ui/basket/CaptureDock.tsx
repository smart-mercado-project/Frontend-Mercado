import { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

export type CaptureMode = 'barcode' | 'label';

/**
 * A second tap this soon after the first, on the same spot, is a double tap,
 * not a decision to shoot a label that is not framed yet.
 */
export const SHOOT_GUARD_MS = 500;

type CaptureDockProps = {
  mode: CaptureMode;
  onModeChange: (mode: CaptureMode) => void;
  onShoot: () => void;
  /** A photo is being taken or read: both buttons wait. */
  working?: boolean;
};

/**
 * The camera's controls, at the bottom of the screen where the thumb is: the
 * camera sits at the top, out of reach of the hand holding the phone.
 *
 * Two buttons in one row, like a phone's camera app: barcodes are read as
 * they come into view and need no tap, so the right button is **Etiqueta**,
 * and once the label is framed it turns into **Fotografar** in the same place.
 * The dock never changes size, so the second tap lands where the first did.
 */
export function CaptureDock({
  mode,
  onModeChange,
  onShoot,
  working = false,
}: CaptureDockProps) {
  const insets = useSafeAreaInsets();
  const framingSince = useRef(0);
  const labelMode = mode === 'label';

  useEffect(() => {
    if (labelMode) framingSince.current = Date.now();
  }, [labelMode]);

  return (
    <View
      style={[styles.dock, { paddingBottom: spacing.md + insets.bottom }]}
      testID="capture-dock"
    >
      <Pressable
        accessibilityLabel="Código de barras"
        accessibilityRole="button"
        accessibilityState={{ selected: !labelMode, disabled: working }}
        disabled={working}
        onPress={() => {
          if (labelMode) onModeChange('barcode');
        }}
        style={({ pressed }) => [
          styles.button,
          !labelMode && styles.current,
          working && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        <Text style={[styles.label, !labelMode && styles.currentLabel]}>
          Código
        </Text>
      </Pressable>

      {labelMode ? (
        <Pressable
          accessibilityLabel="Fotografar a etiqueta"
          accessibilityRole="button"
          accessibilityState={{ busy: working, disabled: working }}
          disabled={working}
          onPress={() => {
            if (Date.now() - framingSince.current < SHOOT_GUARD_MS) return;
            onShoot();
          }}
          style={({ pressed }) => [
            styles.button,
            styles.shutter,
            working && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          {working ? (
            <ActivityIndicator color={colors.text.primary} />
          ) : (
            <Text style={styles.shutterLabel}>Fotografar</Text>
          )}
        </Pressable>
      ) : (
        <Pressable
          accessibilityLabel="Etiqueta"
          accessibilityRole="button"
          accessibilityState={{ selected: false }}
          onPress={() => onModeChange('label')}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Text style={styles.label}>Etiqueta</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    backgroundColor: colors.brand.deep,
    borderTopColor: colors.border.inverseAccent,
    borderTopWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  // Both buttons keep this height in every state, so nothing moves on a tap.
  button: {
    alignItems: 'center',
    backgroundColor: colors.inverse.raised,
    borderColor: colors.border.inverse,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    flex: 1,
    height: 52,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  current: { borderColor: colors.gold.action },
  shutter: {
    backgroundColor: colors.gold.action,
    borderColor: colors.gold.rim,
  },
  label: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.bold,
  },
  currentLabel: { color: colors.gold.action },
  shutterLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
  },
  disabled: { opacity: 0.6 },
  pressed: { opacity: 0.7 },
});
