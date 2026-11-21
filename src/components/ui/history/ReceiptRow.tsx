import Ionicons from '@react-native-vector-icons/ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { Badge, Card } from '@/components/ui/shared';
import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';
import type { HistoryPurchase } from '@/services/domains/history';
import { formatDay } from '@/utils/format/date';
import { formatBRL, toCents } from '@/utils/format/money';

export function ReceiptRow({
  purchase,
  onPress,
}: {
  purchase: HistoryPurchase;
  onPress: () => void;
}) {
  const itemsLabel = `${purchase.lineCount} ${purchase.lineCount === 1 ? 'item' : 'itens'}`;
  const meta = [purchase.shoppingListName?.trim(), itemsLabel]
    .filter((part) => Boolean(part))
    .join(' · ');
  const budget = purchase.budgetResult;
  const spentCents = toCents(purchase.totalAmount);
  const budgetCents = toCents(purchase.budgetAmount ?? '');
  const budgetPercentage =
    budgetCents !== null && budgetCents > 0 && spentCents !== null
      ? Math.round((spentCents / budgetCents) * 100)
      : null;
  const badgeText =
    budget?.status === 'WITHIN_BUDGET'
      ? 'Dentro do teto'
      : budget?.amount
        ? `Passou ${formatBRL(budget.amount)}`
        : undefined;

  return (
    <Card
      accessibilityLabel={`Compra de ${formatDay(purchase.completedAt)}`}
      accessibilityRole="button"
      onPress={onPress}
      padding="small"
      variant="muted"
    >
      <View>
        <View style={styles.row}>
          <View style={styles.iconWrap}>
            <Ionicons
              name="receipt-outline"
              size={typography.size.body}
              color={colors.brand.primary}
            />
          </View>
          <View style={styles.copy}>
            <Text style={styles.date}>{formatDay(purchase.completedAt)}</Text>
            <Text style={styles.meta}>{meta}</Text>
          </View>
          <View style={styles.trailing}>
            <View style={styles.right}>
              <Text style={styles.total}>
                {formatBRL(purchase.totalAmount)}
              </Text>
              {badgeText ? (
                <Badge
                  label={badgeText}
                  tone={
                    budget?.status === 'WITHIN_BUDGET' ? 'success' : 'warning'
                  }
                />
              ) : null}
            </View>
            <Ionicons
              color={colors.text.faint}
              name="chevron-forward"
              size={typography.size.bodySmall}
            />
          </View>
        </View>
        {budget && budgetPercentage !== null ? (
          <View style={styles.budget}>
            <View
              accessibilityLabel={`Teto usado: ${budgetPercentage}%`}
              accessibilityRole="progressbar"
              accessibilityValue={{
                min: 0,
                max: 100,
                now: Math.min(100, budgetPercentage),
              }}
              style={styles.track}
            >
              <View
                style={[
                  styles.fill,
                  {
                    backgroundColor:
                      budget.status === 'OVER_BUDGET'
                        ? colors.status.danger
                        : colors.brand.secondary,
                    width: `${Math.min(100, budgetPercentage)}%`,
                  },
                ]}
              />
            </View>
            <Text style={styles.budgetLabel}>{budgetPercentage}% do teto</Text>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  iconWrap: {
    alignItems: 'center',
    backgroundColor: colors.gold.champagne,
    borderRadius: radii.pill,
    height: spacing['4xl'],
    justifyContent: 'center',
    width: spacing['4xl'],
  },
  copy: { flex: 1, gap: spacing.xs },
  date: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.bold,
  },
  meta: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  trailing: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  right: { alignItems: 'flex-end', gap: spacing.xs },
  total: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
  },
  budget: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  track: {
    backgroundColor: colors.border.default,
    borderRadius: radii.pill,
    flex: 1,
    height: spacing.sm - spacing.xs / 2,
    overflow: 'hidden',
  },
  fill: { borderRadius: radii.pill, height: '100%' },
  budgetLabel: {
    color: colors.text.secondary,
    flexShrink: 0,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
});
