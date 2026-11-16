import { Pressable, StyleSheet, Text, View } from 'react-native';

import BarcodeIcon from '@assets/svg/basket/barcode.svg';
import ChevronRightIcon from '@assets/svg/basket/chevron-right.svg';
import KeyboardIcon from '@assets/svg/basket/keyboard.svg';
import { BottomSheet } from '@/components/ui/shared';
import { captureCopy } from '@/constants/captureCopy';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type ItemAddedSheetProps = {
  /** The line that just entered the cart, or null while the sheet is closed. */
  itemName: string | null;
  onClose: () => void;
  onOpenCart: () => void;
  onScanAnother: () => void;
  onFillAnother: () => void;
};

/**
 * Confirms the line and asks where the shopper goes next, because adding a
 * product leaves two reasonable routes open: back to the cart, or straight to
 * the next product. Closing the sheet keeps them where they already were.
 */
export function ItemAddedSheet({
  itemName,
  onClose,
  onOpenCart,
  onScanAnother,
  onFillAnother,
}: ItemAddedSheetProps) {
  if (itemName === null) return null;

  return (
    <BottomSheet
      description={`${itemName} entrou no carrinho.`}
      onClose={onClose}
      title="Item adicionado"
      visible
    >
      <View style={styles.actions}>
        <Pressable
          accessibilityLabel="Ir para o carrinho"
          accessibilityRole="button"
          onPress={onOpenCart}
          style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
        >
          <Text style={styles.primaryLabel}>Ir para o carrinho</Text>
          <ChevronRightIcon />
        </Pressable>

        <Text style={styles.hint}>Ou continue adicionando produtos:</Text>

        <Pressable
          accessibilityLabel="Ler outro código de barras"
          accessibilityRole="button"
          onPress={onScanAnother}
          style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
        >
          <BarcodeIcon />
          <Text style={styles.secondaryLabel}>Ler outro código de barras</Text>
        </Pressable>

        <Pressable
          accessibilityLabel="Adicionar outro produto manualmente"
          accessibilityRole="button"
          onPress={onFillAnother}
          style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
        >
          <KeyboardIcon />
          <Text style={styles.secondaryLabel}>{captureCopy.entry.manual}</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.md },
  primary: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderRadius: radii.lg,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    minHeight: 52,
  },
  primaryLabel: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.loose,
  },
  hint: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  secondary: {
    alignItems: 'center',
    backgroundColor: colors.surface.canvas,
    borderColor: colors.border.field,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    minHeight: 48,
  },
  secondaryLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  pressed: { opacity: 0.85 },
});
