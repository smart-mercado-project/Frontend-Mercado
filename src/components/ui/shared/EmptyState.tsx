import { StyleSheet, Text, View, type ViewProps } from 'react-native';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/shared/Button';
import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';

type EmptyStateProps = Omit<ViewProps, 'children'> & {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: ReactNode;
};

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
  style,
  ...viewProps
}: EmptyStateProps) {
  return (
    <View {...viewProps} style={[styles.container, style]}>
      {icon ? <View style={styles.iconContainer}>{icon}</View> : null}
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.description}>{description}</Text>
      {actionLabel && onAction ? (
        <Button onPress={onAction} title={actionLabel} style={styles.action} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: spacing.md, padding: spacing.xl },
  iconContainer: {
    alignItems: 'center',
    backgroundColor: colors.gold.champagne,
    borderRadius: radii.pill,
    height: 64,
    justifyContent: 'center',
    width: 64,
  },
  title: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.bold,
    textAlign: 'center',
  },
  description: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.bodySmall,
    textAlign: 'center',
  },
  action: { alignSelf: 'stretch', marginTop: spacing.xs },
});
