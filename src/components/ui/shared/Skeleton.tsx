import { StyleSheet, View, type ViewStyle } from 'react-native';

import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing } from '@/theme/tokens';

type SkeletonProps = {
  /** How many placeholders to draw, one per card that is coming. */
  count?: number;
  /** Height of each one, matching the card it stands in for. */
  height?: number;
  style?: ViewStyle;
};

/**
 * Placeholders shaped like the content that is loading, so the screen does
 * not jump when it arrives. A spinner says "wait"; this says what is coming
 * and where it will be.
 *
 * Deliberately still: a pulse would need an animated value held across
 * renders, and the shape alone already carries the message.
 */
export function Skeleton({ count = 3, height = 118, style }: SkeletonProps) {
  return (
    <View
      accessibilityLabel="Carregando"
      accessibilityRole="progressbar"
      style={style}
    >
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={[styles.block, { height }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    backgroundColor: colors.surface.muted,
    borderColor: colors.border.subtle,
    borderRadius: radii.xl,
    borderWidth: borderWidths.thin,
    marginBottom: spacing.md,
  },
});
