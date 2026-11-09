import { StyleSheet, Text, View } from 'react-native';

import type { HistorySpendingChange } from '@/services/domains/history';
import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';
import { describeChange } from '@/utils/history/highlights';
import { formatBRL } from '@/utils/format/money';

export function PeriodSummaryCard({
  totalSpent,
  purchaseCount,
  spendingChange,
  loading = false,
}: {
  totalSpent: string;
  purchaseCount: number;
  spendingChange?: HistorySpendingChange;
  loading?: boolean;
}) {
  const change = describeChange(spendingChange);

  return (
    <View style={styles.summary}>
      {loading ? (
        <View style={[styles.skeletonBlock, styles.labelSkeleton]} />
      ) : (
        <Text style={styles.label}>GASTO NOS ÚLTIMOS 30 DIAS</Text>
      )}
      {loading ? (
        <View
          accessibilityLabel="Carregando"
          accessibilityRole="progressbar"
          style={styles.skeletons}
        >
          <View style={[styles.skeletonBlock, styles.amountSkeleton]} />
          <View style={styles.skeletonStats}>
            <View style={[styles.skeletonBlock, styles.purchaseSkeleton]} />
            <View style={[styles.skeletonBlock, styles.comparisonSkeleton]} />
          </View>
        </View>
      ) : (
        <>
          <Text style={styles.amount}>{formatBRL(totalSpent || '0')}</Text>
          <View style={styles.statistics}>
            <View style={[styles.statistic, styles.purchaseStatistic]}>
              <Text style={styles.statisticLabel}>Compras</Text>
              <Text style={styles.purchaseValue}>{purchaseCount}</Text>
            </View>
            {change ? (
              <View style={[styles.statistic, styles.comparisonStatistic]}>
                <Text style={styles.statisticLabel}>
                  Contra os 30 dias anteriores
                </Text>
                <Text style={styles.comparisonValue}>
                  {change.sign} {change.absolute}
                </Text>
              </View>
            ) : null}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { gap: spacing.sm },
  label: {
    color: colors.gold.copper,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    letterSpacing: typography.letterSpacing.wide,
  },
  amount: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.hero,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.hero,
    lineHeight: typography.lineHeight.hero,
  },
  statistics: { flexDirection: 'row', gap: spacing.sm },
  statistic: {
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs,
    padding: spacing.md,
  },
  purchaseStatistic: {
    backgroundColor: colors.inverse.raised,
    borderColor: colors.inverse.border,
    flex: 1,
  },
  statisticLabel: {
    color: colors.inverse.textMuted,
    fontFamily: typography.family.body,
    fontSize: typography.size.label,
  },
  purchaseValue: {
    color: colors.text.inverse,
    fontFamily: typography.family.body,
    fontSize: typography.size.body,
    fontWeight: typography.weight.bold,
  },
  comparisonStatistic: {
    backgroundColor: colors.inverse.accentSurface,
    borderColor: colors.inverse.borderAccent,
    flex: 2,
  },
  comparisonValue: {
    color: colors.gold.action,
    fontFamily: typography.family.body,
    fontSize: typography.size.body,
    fontWeight: typography.weight.bold,
  },
  skeletons: { gap: spacing.sm },
  skeletonBlock: {
    backgroundColor: colors.surface.inverseControl,
    borderRadius: radii.pill,
  },
  labelSkeleton: { height: typography.lineHeight.label, width: '50%' },
  amountSkeleton: { height: typography.lineHeight.hero, width: '60%' },
  skeletonStats: { flexDirection: 'row', gap: spacing.sm },
  purchaseSkeleton: { flex: 1, height: spacing['3xl'] },
  comparisonSkeleton: { flex: 2, height: spacing['3xl'] },
});
