import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ChevronIcon from '@assets/svg/basket/chevron-right.svg';

import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

/**
 * What the camera is doing: reading whatever a tap on Ler finds (a code, a
 * label, produce), or framing the label of the product on screen.
 */
export type CaptureMode = 'barcode' | 'label';

type CaptureDockProps = {
  /** Photographs what the camera sees and reads it. */
  onRead: () => void;
  /** A photo is being taken or read: the button waits. */
  working?: boolean;
  /**
   * Offered while the label of a product on screen is framed, to go back to
   * that product without reading it.
   */
  onCancel?: () => void;
  /**
   * The camera has scrolled out of sight. Ler would read what nobody is
   * framing, so the button takes the shopper back to the camera instead.
   */
  cameraAway?: boolean;
  onShowCamera?: () => void;
  /**
   * While comparing: takes the cheapest product ("Levar o 1"), beside Ler, so
   * reading the next one and deciding stay one thumb apart.
   */
  take?: { label: string; onPress: () => void };
};

/**
 * The camera's controls, at the bottom of the screen where the thumb is: the
 * camera sits at the top, out of reach of the hand holding the phone.
 *
 * One button, **Ler**, for everything the camera reads. The shopper never
 * says what it shows: the app tells a barcode, a shelf label, a produce sign
 * and the produce itself apart. Nothing is read without the tap, so a code
 * crossing the camera on the way to a label never counts. The dock never
 * changes size, so a second tap lands where the first did.
 */
export function CaptureDock({
  onRead,
  working = false,
  onCancel,
  cameraAway = false,
  onShowCamera,
  take,
}: CaptureDockProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[styles.dock, { paddingBottom: spacing.md + insets.bottom }]}
      testID="capture-dock"
    >
      {onCancel && !cameraAway ? (
        <Pressable
          accessibilityLabel="Cancelar"
          accessibilityRole="button"
          accessibilityState={{ disabled: working }}
          disabled={working}
          onPress={onCancel}
          style={({ pressed }) => [
            styles.button,
            working && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.label}>Cancelar</Text>
        </Pressable>
      ) : null}

      {cameraAway ? (
        <Pressable
          accessibilityLabel="Mostrar a câmera"
          accessibilityRole="button"
          onPress={onShowCamera}
          style={({ pressed }) => [
            styles.button,
            styles.shutter,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.away}>
            <View style={styles.upChevron}>
              <ChevronIcon height={16} width={16} />
            </View>
            <Text style={styles.shutterLabel}>Câmera</Text>
          </View>
        </Pressable>
      ) : (
        <Pressable
          accessibilityLabel="Ler"
          accessibilityRole="button"
          accessibilityState={{ busy: working, disabled: working }}
          disabled={working}
          onPress={onRead}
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
            <Text style={styles.shutterLabel}>Ler</Text>
          )}
        </Pressable>
      )}

      {take ? (
        <Pressable
          accessibilityLabel={take.label}
          accessibilityRole="button"
          disabled={working}
          onPress={take.onPress}
          style={({ pressed }) => [
            styles.button,
            styles.take,
            working && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.takeLabel}>{take.label}</Text>
        </Pressable>
      ) : null}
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
  // Every button keeps this height in every state, so nothing moves on a tap.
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
  shutterLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
  },
  away: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  take: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.surface.raised,
  },
  takeLabel: {
    color: colors.brand.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
  },
  upChevron: { transform: [{ rotate: '-90deg' }] },
  disabled: { opacity: 0.6 },
  pressed: { opacity: 0.7 },
});
