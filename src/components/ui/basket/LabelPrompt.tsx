import Ionicons from '@react-native-vector-icons/ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { captureCopy } from '@/constants/captureCopy';
import { colors } from '@/theme/colors';
import {
  borderWidths,
  radii,
  shadows,
  spacing,
  typography,
} from '@/theme/tokens';

type LabelPromptProps = {
  /** Reads the shelf label for the code on screen; absent where it cannot. */
  onReadLabel?: () => void;
};

/**
 * Said when a scanned code is not found. It is not an error to the shopper:
 * the shelf label has what is missing, so the way to it is the one gold thing
 * here, in the brand's colours rather than a warning's.
 */
export function LabelPrompt({ onReadLabel }: LabelPromptProps) {
  return (
    <View accessibilityLiveRegion="polite" style={styles.card}>
      <View accessibilityElementsHidden style={styles.chip}>
        <Ionicons
          color={colors.brand.primary}
          name="pricetag-outline"
          size={18}
        />
      </View>
      <Text style={styles.text}>{captureCopy.lookup.notFound}</Text>
      {onReadLabel ? (
        <Pressable
          accessibilityHint="Abre a câmera para fotografar a etiqueta da prateleira"
          accessibilityLabel={captureCopy.lookup.readLabel}
          accessibilityRole="button"
          hitSlop={4}
          onPress={onReadLabel}
          style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
        >
          <Ionicons color={colors.text.primary} name="camera" size={16} />
          <Text style={styles.pillLabel}>{captureCopy.lookup.readLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderColor: colors.border.inverseAccent,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    paddingVertical: spacing.sm,
    ...shadows.card,
  },
  chip: {
    alignItems: 'center',
    backgroundColor: colors.gold.action,
    borderRadius: radii.pill,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  text: {
    color: colors.text.inverse,
    flex: 1,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
    lineHeight: typography.lineHeight.bodySmall,
  },
  pill: {
    alignItems: 'center',
    backgroundColor: colors.gold.action,
    borderColor: colors.gold.rim,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    ...shadows.navigationAction,
  },
  pillLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  pressed: { opacity: 0.8 },
});
