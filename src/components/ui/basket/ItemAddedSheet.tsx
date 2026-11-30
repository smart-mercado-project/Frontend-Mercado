import { Pressable, StyleSheet, Text, View } from 'react-native';

import ChevronRightIcon from '@assets/svg/basket/chevron-right.svg';
import PlusIcon from '@assets/svg/basket/plus-on-light.svg';
import ScaleIcon from '@assets/svg/basket/scale-small.svg';
import { BottomSheet } from '@/components/ui/shared';
import { captureCopy } from '@/constants/captureCopy';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type ItemAddedSheetProps = {
  /** The line that just entered the cart, or null while the sheet is closed. */
  itemName: string | null;
  onClose: () => void;
  onOpenCart: () => void;
  /** Back to the camera, where every way to add is. */
  onAddAnother: () => void;
  onCompare: () => void;
};

/**
 * Confirms the line and asks where the shopper goes next: the cart, another
 * product, or a comparison. "Adicionar outro produto" does not ask how the
 * next one comes in; the screen behind offers every way, from the camera to
 * typing it.
 */
export function ItemAddedSheet({
  itemName,
  onClose,
  onOpenCart,
  onAddAnother,
  onCompare,
}: ItemAddedSheetProps) {
  if (itemName === null) return null;

  return (
    // The actions go in the footer, which never scrolls: the sheet grows to
    // show all of them.
    <BottomSheet
      description={`${itemName} entrou no carrinho.`}
      footer={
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

          <Pressable
            accessibilityLabel={captureCopy.entry.addAnother}
            accessibilityRole="button"
            onPress={onAddAnother}
            style={({ pressed }) => [
              styles.secondary,
              pressed && styles.pressed,
            ]}
          >
            <PlusIcon />
            <Text style={styles.secondaryLabel}>
              {captureCopy.entry.addAnother}
            </Text>
          </Pressable>

          <Pressable
            accessibilityLabel={captureCopy.compare.row}
            accessibilityRole="button"
            onPress={onCompare}
            style={({ pressed }) => [
              styles.secondary,
              pressed && styles.pressed,
            ]}
          >
            <ScaleIcon />
            <Text style={styles.secondaryLabel}>{captureCopy.compare.row}</Text>
          </Pressable>
        </View>
      }
      onClose={onClose}
      title="Item adicionado"
      visible
    >
      {null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.md, paddingBottom: spacing.sm },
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
