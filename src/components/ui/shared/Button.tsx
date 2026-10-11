import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { ReactNode } from 'react';

import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'subtle' | 'danger';
type ButtonSize = 'small' | 'medium' | 'large';

type ButtonProps = Omit<PressableProps, 'children' | 'style' | 'onPress'> & {
  title: string;
  onPress: NonNullable<PressableProps['onPress']>;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'medium',
  loading = false,
  disabled = false,
  fullWidth = false,
  leading,
  trailing,
  style,
  ...pressableProps
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const palette = variantStyles[variant];

  return (
    <Pressable
      {...pressableProps}
      accessibilityLabel={pressableProps.accessibilityLabel ?? title}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        sizeStyles[size],
        palette.container,
        fullWidth && styles.fullWidth,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={
            variant === 'accent' ||
            variant === 'secondary' ||
            variant === 'subtle'
              ? colors.brand.primary
              : colors.surface.raised
          }
        />
      ) : (
        <View style={styles.content}>
          {leading}
          <Text style={[styles.title, palette.title]}>{title}</Text>
          {trailing}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    justifyContent: 'center',
  },
  small: { minHeight: 40, paddingHorizontal: spacing.md },
  medium: { minHeight: 48, paddingHorizontal: spacing.lg },
  large: { minHeight: 56, paddingHorizontal: spacing.xl },
  fullWidth: { alignSelf: 'stretch' },
  content: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  primary: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  accent: {
    backgroundColor: colors.gold.action,
    borderColor: colors.gold.action,
  },
  secondary: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.default,
  },
  subtle: {
    backgroundColor: colors.surface.muted,
    borderColor: colors.surface.muted,
  },
  danger: {
    backgroundColor: colors.status.danger,
    borderColor: colors.status.danger,
  },
  title: {
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
  },
  primaryTitle: { color: colors.text.inverse },
  accentTitle: { color: colors.brand.primary },
  secondaryTitle: { color: colors.brand.primary },
  subtleTitle: { color: colors.text.secondary },
  dangerTitle: { color: colors.surface.raised },
  pressed: { opacity: 0.84, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.5 },
});

const variantStyles = {
  primary: { container: styles.primary, title: styles.primaryTitle },
  accent: { container: styles.accent, title: styles.accentTitle },
  secondary: { container: styles.secondary, title: styles.secondaryTitle },
  subtle: { container: styles.subtle, title: styles.subtleTitle },
  danger: { container: styles.danger, title: styles.dangerTitle },
} as const;

const sizeStyles = {
  small: styles.small,
  medium: styles.medium,
  large: styles.large,
} as const;
