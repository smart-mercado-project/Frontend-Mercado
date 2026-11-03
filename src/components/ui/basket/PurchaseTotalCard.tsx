import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/ui/shared';
import type { CartSummary } from '@/services/domains/shopping';
import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';
import { formatCurrencyBRL } from '@/utils/format/number';

type PurchaseTotalCardProps = {
  summary: CartSummary;
  /** The ceiling for this trip, absent when the shopper set none. */
  budgetAmount?: string;
};

/**
 * The trip's total against its ceiling, as the server summed it. The item
 * count is the session's `summary.itemCount`; the completion screen shows the
 * purchase's own `lineCount` instead, and the two are not converted.
 *
 * Passing the ceiling is a warning, never a block, as on the cart header.
 */
export function PurchaseTotalCard({
  summary,
  budgetAmount,
}: PurchaseTotalCardProps) {
  const budget = budgetAmount === undefined ? null : Number(budgetAmount);
  const remaining =
    summary.remainingAmount === undefined
      ? null
      : Number(summary.remainingAmount);
  const percent = summary.budgetUsedPercent ?? 0;
  const fillWidth = Math.min(100, Math.max(0, percent));
  const itemLabel = `${summary.itemCount} ${summary.itemCount === 1 ? 'item' : 'itens'}`;

  return (
    <Card padding="large" style={styles.card}>
      <Text style={styles.eyebrow}>Total da compra</Text>
      <Text style={styles.total}>
        {formatCurrencyBRL(Number(summary.totalAmount))}
      </Text>
      <Text style={styles.meta}>
        {budget === null
          ? itemLabel
          : `${itemLabel} • teto de ${formatCurrencyBRL(budget)}`}
      </Text>

      {budget !== null ? (
        <View
          accessibilityLabel={`Teto usado: ${percent}%`}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: fillWidth }}
          style={styles.track}
        >
          <View
            style={[
              styles.fill,
              { width: `${fillWidth}%` },
              summary.overBudget && styles.fillOver,
            ]}
          />
        </View>
      ) : null}

      {budget !== null && remaining !== null ? (
        <Text style={[styles.balance, summary.overBudget && styles.over]}>
          {summary.overBudget
            ? `Passou ${formatCurrencyBRL(Math.abs(remaining))} do teto.`
            : `Sobrou ${formatCurrencyBRL(remaining)} do teto.`}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: spacing.xs },
  eyebrow: {
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.label,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.caps,
    textTransform: 'uppercase',
  },
  total: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.hero,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.hero,
    lineHeight: typography.lineHeight.hero,
  },
  meta: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.meta,
  },
  track: {
    alignSelf: 'stretch',
    backgroundColor: colors.border.default,
    borderRadius: radii.pill,
    height: 10,
    marginTop: spacing.md,
    overflow: 'hidden',
  },
  fill: {
    backgroundColor: colors.gold.action,
    borderRadius: radii.pill,
    height: '100%',
  },
  fillOver: { backgroundColor: colors.status.warning },
  balance: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.meta,
    marginTop: spacing.sm,
  },
  over: { color: colors.status.warning, fontWeight: typography.weight.bold },
});
