import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewProps,
} from 'react-native';

import { colors } from '@/theme/colors';
import { spacing, typography } from '@/theme/tokens';

type SectionHeaderProps = Omit<ViewProps, 'children'> & {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** `small` for a link that sits beside the title without competing with it. */
  actionSize?: 'default' | 'small';
};

export function SectionHeader({
  title,
  description,
  actionLabel,
  onAction,
  actionSize = 'default',
  style,
  ...viewProps
}: SectionHeaderProps) {
  return (
    <View {...viewProps} style={[styles.container, style]}>
      <View style={styles.copy}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {description ? (
          <Text style={styles.description}>{description}</Text>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Text
            style={[
              styles.actionLabel,
              actionSize === 'small' && styles.actionLabelSmall,
            ]}
          >
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  copy: { flex: 1, gap: spacing.xs },
  title: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.bold,
  },
  description: {
    color: colors.text.muted,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.bodySmall,
  },
  action: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  actionLabel: {
    color: colors.brand.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
  },
  actionLabelSmall: { fontSize: typography.size.caption },
  pressed: { opacity: 0.65 },
});
