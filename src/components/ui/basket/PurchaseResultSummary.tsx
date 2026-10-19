import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { borderWidths, spacing, typography } from '@/theme/tokens';
import { formatCurrencyBRL } from '@/utils/format/number';

type PurchaseResultSummaryProps = {
  totalAmount: number;
  /** Absent when the trip had no ceiling. */
  budgetAmount?: number;
  /** The server's budget minus total; negative once the ceiling was passed. */
  remainingAmount?: number;
  /** The purchase's `lineCount`, not the session's item count. */
  lineCount?: number;
};

type Row = { label: string; value: string; highlighted?: boolean };

/**
 * The recorded purchase, read on the wine completion screen.
 *
 * The balance row follows the server's definition of `remainingAmount`: what
 * was left of the ceiling, which is not a saving, so it is never labelled one.
 */
export function PurchaseResultSummary({
  totalAmount,
  budgetAmount,
  remainingAmount,
  lineCount,
}: PurchaseResultSummaryProps) {
  const rows: Row[] = [
    { label: 'Total gasto', value: formatCurrencyBRL(totalAmount) },
  ];

  if (budgetAmount !== undefined) {
    rows.push({
      label: 'Teto definido',
      value: formatCurrencyBRL(budgetAmount),
    });

    if (remainingAmount !== undefined) {
      rows.push({
        label: remainingAmount < 0 ? 'Passou do teto' : 'Sobrou do teto',
        value: formatCurrencyBRL(Math.abs(remainingAmount)),
        highlighted: true,
      });
    }
  }

  if (lineCount !== undefined) {
    rows.push({ label: 'Itens', value: String(lineCount) });
  }

  return (
    <View style={styles.container}>
      {rows.map((row) => (
        <View key={row.label} style={styles.row}>
          <Text style={styles.label}>{row.label}</Text>
          <Text style={[styles.value, row.highlighted && styles.highlighted]}>
            {row.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignSelf: 'stretch' },
  row: {
    alignItems: 'center',
    borderBottomColor: colors.inverse.divider,
    borderBottomWidth: borderWidths.thin,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
  },
  label: {
    color: colors.text.inverseMuted,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  value: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  highlighted: { color: colors.gold.action },
});
