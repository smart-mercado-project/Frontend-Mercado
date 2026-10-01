import { StyleSheet, Text, View, type ViewProps } from 'react-native';

import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';

type BudgetProgressProps = Omit<ViewProps, 'children'> & {
  spent: number;
  limit: number;
  currency?: string;
};

function formatAmount(amount: number, currency: string): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency,
  }).format(amount);
}

export function BudgetProgress({
  spent,
  limit,
  currency = 'BRL',
  style,
  ...viewProps
}: BudgetProgressProps) {
  const safeSpent = Number.isFinite(spent) ? Math.max(0, spent) : 0;
  const safeLimit = Number.isFinite(limit) ? Math.max(0, limit) : 0;
  const hasLimit = safeLimit > 0;
  const percentage = hasLimit ? Math.round((safeSpent / safeLimit) * 100) : 0;
  const fillWidth = Math.min(100, percentage);
  const isOverLimit = hasLimit && safeSpent > safeLimit;
  const isNearLimit = !isOverLimit && percentage >= 85;
  const fillColor = isOverLimit
    ? colors.status.danger
    : isNearLimit
      ? colors.gold.deep
      : colors.brand.secondary;
  const remaining = Math.max(0, safeLimit - safeSpent);

  return (
    <View {...viewProps} style={[styles.container, style]}>
      <View style={styles.amounts}>
        <View style={styles.amountBlock}>
          <Text style={styles.caption}>Spent</Text>
          <Text style={styles.spent}>{formatAmount(safeSpent, currency)}</Text>
        </View>
        <View style={[styles.amountBlock, styles.limitBlock]}>
          <Text style={styles.caption}>Budget</Text>
          <Text style={styles.limit}>{formatAmount(safeLimit, currency)}</Text>
        </View>
      </View>

      <View
        accessibilityLabel={`Budget used: ${percentage}%`}
        accessibilityRole="progressbar"
        accessibilityValue={{
          min: 0,
          max: 100,
          now: Math.min(100, percentage),
        }}
        style={styles.track}
      >
        <View
          style={[
            styles.fill,
            { backgroundColor: fillColor, width: `${fillWidth}%` },
          ]}
        />
      </View>

      <View style={styles.footer}>
        <Text style={[styles.percent, isOverLimit && styles.overLimit]}>
          {hasLimit ? `${percentage}% used` : 'No budget limit set'}
        </Text>
        <Text style={[styles.remaining, isOverLimit && styles.overLimit]}>
          {!hasLimit
            ? formatAmount(safeSpent, currency)
            : isOverLimit
              ? `${formatAmount(safeSpent - safeLimit, currency)} over budget`
              : `${formatAmount(remaining, currency)} remaining`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  amounts: { flexDirection: 'row', justifyContent: 'space-between' },
  amountBlock: { gap: spacing.xs },
  limitBlock: { alignItems: 'flex-end' },
  caption: {
    color: colors.text.muted,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.medium,
  },
  spent: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.title,
    fontWeight: typography.weight.heavy,
  },
  limit: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.body,
    fontWeight: typography.weight.bold,
  },
  track: {
    backgroundColor: colors.surface.muted,
    borderRadius: radii.pill,
    height: 10,
    overflow: 'hidden',
  },
  fill: { borderRadius: radii.pill, height: '100%' },
  footer: { flexDirection: 'row', justifyContent: 'space-between' },
  percent: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  remaining: {
    color: colors.text.muted,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  overLimit: { color: colors.status.danger },
});
