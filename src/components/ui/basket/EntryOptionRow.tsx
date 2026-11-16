import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import ChevronRightIcon from '@assets/svg/basket/chevron-right.svg';
import { colors } from '@/theme/colors';
import { spacing, typography } from '@/theme/tokens';

type EntryOptionRowProps = {
  title: string;
  /** A second line, such as a search result's brand and contents. */
  detail?: string;
  /** An 18px glyph; results go without, ways to add carry one. */
  icon?: ReactNode;
  onPress: () => void;
  /** Defaults to the title. */
  accessibilityLabel?: string;
  /** A hairline above, between rows; the first row of a list has none. */
  divider?: boolean;
};

/**
 * One line of the add screen's card. The ways to add, the search results and
 * "Adicionar <termo>" are all this row, so the card reads as one list whatever
 * it holds: what changes is the content, never the shape.
 */
export function EntryOptionRow({
  title,
  detail,
  icon,
  onPress,
  accessibilityLabel,
  divider = false,
}: EntryOptionRowProps) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        divider && styles.divider,
        pressed && styles.pressed,
      ]}
    >
      {icon ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.icon}
        >
          {icon}
        </View>
      ) : null}
      <View style={styles.texts}>
        <Text numberOfLines={2} style={styles.title}>
          {title}
        </Text>
        {detail ? (
          <Text numberOfLines={1} style={styles.detail}>
            {detail}
          </Text>
        ) : null}
      </View>
      <ChevronRightIcon height={16} width={16} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 52,
    paddingVertical: spacing.sm,
  },
  divider: {
    borderTopColor: colors.border.subtle,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  icon: {
    alignItems: 'center',
    backgroundColor: colors.surface.raised,
    borderRadius: 16,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  texts: { flex: 1, gap: 2 },
  title: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  detail: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  pressed: { opacity: 0.85 },
});
