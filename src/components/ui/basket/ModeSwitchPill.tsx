import { Pressable, StyleSheet, Text, View } from 'react-native';

import BarcodeIcon from '@assets/svg/basket/barcode.svg';
import KeyboardIcon from '@assets/svg/basket/keyboard.svg';
import { colors } from '@/theme/colors';
import {
  borderWidths,
  radii,
  shadows,
  spacing,
  typography,
} from '@/theme/tokens';

export type EntryMode = 'scanner' | 'manual';

type ModeSwitchPillProps = {
  /** The mode the pill switches to, which also picks its styling. */
  target: EntryMode;
  onPress: () => void;
};

/**
 * Floating shortcut between the two entry surfaces. Gold over the dark capture
 * screen, wine with a gold rim over the light form, as the design specifies.
 */
export function ModeSwitchPill({ target, onPress }: ModeSwitchPillProps) {
  const toManual = target === 'manual';

  return (
    <View style={styles.anchor}>
      <Pressable
        accessibilityLabel={
          toManual
            ? 'Preencher o produto manualmente'
            : 'Ler o código de barras com a câmera'
        }
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [
          styles.pill,
          toManual ? styles.manualPill : styles.scannerPill,
          pressed && styles.pressed,
        ]}
      >
        {toManual ? <KeyboardIcon /> : <BarcodeIcon width={16} height={16} />}
        <Text
          style={[
            styles.label,
            toManual ? styles.manualLabel : styles.scannerLabel,
          ]}
        >
          {toManual ? 'Inserção manual' : 'Leitor'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    alignItems: 'flex-end',
    bottom: spacing.xl,
    paddingHorizontal: spacing.lg,
    position: 'absolute',
    right: 0,
  },
  pill: {
    alignItems: 'center',
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.sm,
    height: 44,
    paddingHorizontal: spacing.lg,
    ...shadows.floating,
  },
  manualPill: {
    backgroundColor: colors.gold.action,
    borderColor: colors.gold.rim,
  },
  scannerPill: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.border.inverseAccent,
  },
  label: {
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.tight,
  },
  manualLabel: { color: colors.text.primary },
  scannerLabel: { color: colors.text.inverse },
  pressed: { opacity: 0.85 },
});
