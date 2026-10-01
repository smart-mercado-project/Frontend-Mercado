import {
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { ReactNode } from 'react';

import { colors } from '@/theme/colors';
import { borderWidths, radii, shadows, spacing } from '@/theme/tokens';

type CardProps = Omit<PressableProps, 'children' | 'style' | 'onPress'> & {
  children: ReactNode;
  variant?: 'default' | 'muted' | 'brand';
  padding?: 'none' | 'small' | 'medium' | 'large';
  onPress?: PressableProps['onPress'];
  style?: StyleProp<ViewStyle>;
};

export function Card({
  children,
  variant = 'default',
  padding = 'medium',
  onPress,
  style,
  ...pressableProps
}: CardProps) {
  const cardStyle = [
    styles.card,
    variantStyles[variant],
    paddingStyles[padding],
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        {...pressableProps}
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [cardStyle, pressed && styles.pressed]}
      >
        {children}
      </Pressable>
    );
  }

  return <View style={cardStyle}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { borderRadius: radii.xl, borderWidth: borderWidths.thin },
  defaultCard: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.default,
    ...shadows.card,
  },
  mutedCard: {
    backgroundColor: colors.surface.muted,
    borderColor: colors.border.default,
  },
  brandCard: {
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.deep,
  },
  noPadding: { padding: 0 },
  smallPadding: { padding: spacing.md },
  mediumPadding: { padding: spacing.lg },
  largePadding: { padding: spacing.xl },
  pressed: { opacity: 0.9 },
});

const variantStyles = {
  default: styles.defaultCard,
  muted: styles.mutedCard,
  brand: styles.brandCard,
} as const;

const paddingStyles = {
  none: styles.noPadding,
  small: styles.smallPadding,
  medium: styles.mediumPadding,
  large: styles.largePadding,
} as const;
