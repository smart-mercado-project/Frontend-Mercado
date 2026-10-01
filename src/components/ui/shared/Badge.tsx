import { StyleSheet, Text, View, type ViewProps } from 'react-native';

import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';

type BadgeTone =
  'brand' | 'accent' | 'neutral' | 'success' | 'warning' | 'danger';

type BadgeProps = Omit<ViewProps, 'children'> & {
  label: string;
  tone?: BadgeTone;
};

export function Badge({
  label,
  tone = 'neutral',
  style,
  ...viewProps
}: BadgeProps) {
  const toneStyle = toneStyles[tone];

  return (
    <View {...viewProps} style={[styles.badge, toneStyle.container, style]}>
      <Text style={[styles.label, toneStyle.label]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  label: {
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  brand: { backgroundColor: colors.brand.secondary },
  brandLabel: { color: colors.text.inverse },
  accent: { backgroundColor: colors.gold.champagne },
  accentLabel: { color: colors.brand.primary },
  neutral: { backgroundColor: colors.surface.muted },
  neutralLabel: { color: colors.text.secondary },
  success: { backgroundColor: colors.statusSurface.success },
  successLabel: { color: colors.status.success },
  warning: { backgroundColor: colors.statusSurface.warning },
  warningLabel: { color: colors.status.warning },
  danger: { backgroundColor: colors.statusSurface.danger },
  dangerLabel: { color: colors.status.danger },
});

const toneStyles = {
  brand: { container: styles.brand, label: styles.brandLabel },
  accent: { container: styles.accent, label: styles.accentLabel },
  neutral: { container: styles.neutral, label: styles.neutralLabel },
  success: { container: styles.success, label: styles.successLabel },
  warning: { container: styles.warning, label: styles.warningLabel },
  danger: { container: styles.danger, label: styles.dangerLabel },
} as const;
