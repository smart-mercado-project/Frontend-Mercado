import Ionicons from '@react-native-vector-icons/ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

/**
 * The item of the list the next product is bought for, while the shopper
 * adds it. The cross lets go of it, and the product then joins the cart on
 * its own.
 */
export function ListTarget({
  name,
  onClear,
}: {
  name: string;
  onClear: () => void;
}) {
  return (
    <View accessibilityLiveRegion="polite" style={styles.bar}>
      <Ionicons color={colors.brand.primary} name="list-outline" size={18} />
      <Text numberOfLines={1} style={styles.text}>
        Para a lista: <Text style={styles.name}>{name}</Text>
      </Text>
      <Pressable
        accessibilityLabel={`Não adicionar para ${name}`}
        accessibilityRole="button"
        hitSlop={10}
        onPress={onClear}
        style={({ pressed }) => [styles.clear, pressed && styles.pressed]}
      >
        <Ionicons color={colors.text.subtle} name="close" size={18} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    backgroundColor: colors.surface.accentChip,
    borderColor: colors.border.info,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 44,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
  },
  text: {
    color: colors.text.primary,
    flex: 1,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  name: { fontWeight: typography.weight.heavy },
  clear: {
    alignItems: 'center',
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  pressed: { opacity: 0.7 },
});
