import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { CartSummary } from '@/services/domains/shopping';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import { formatCurrencyBRL } from '@/utils/format/number';

type BudgetHeaderProps = {
  summary: CartSummary;
  /** The ceiling for this trip, absent when the shopper set none. */
  budgetAmount?: string;
  /** Opens the ceiling editor; omitted where the trip cannot be changed. */
  onEditBudget?: () => void;
};

const toAmount = (value: string | undefined) =>
  value === undefined ? null : Number(value);

/**
 * What the trip costs so far against the ceiling. Every figure comes from the
 * server's summary, so the screen never disagrees with the cart.
 *
 * There is no "nearly there" state: the story rules out a threshold nobody
 * approved, so the bar reads one way under the ceiling and another past it.
 */
export function BudgetHeader({
  summary,
  budgetAmount,
  onEditBudget,
}: BudgetHeaderProps) {
  const total = Number(summary.totalAmount);
  const budget = toAmount(budgetAmount);
  const remaining = toAmount(summary.remainingAmount);
  const percent = summary.budgetUsedPercent;
  const fillWidth = percent === undefined ? 0 : Math.min(100, percent);

  return (
    <View style={styles.section}>
      <View style={styles.amounts}>
        <View>
          <Text style={styles.caption}>Compra atual</Text>
          <Text style={styles.total}>{formatCurrencyBRL(total)}</Text>
        </View>
        {remaining !== null ? (
          <View style={styles.remainingBlock}>
            <Text style={[styles.caption, styles.alignEnd]}>
              {summary.overBudget ? 'Excedido' : 'Restante'}
            </Text>
            <Text
              style={[
                styles.remaining,
                summary.overBudget && styles.overBudget,
              ]}
            >
              {formatCurrencyBRL(Math.abs(remaining))}
            </Text>
          </View>
        ) : null}
      </View>

      {budget !== null ? (
        <View style={styles.progressBlock}>
          <View
            accessibilityLabel={`Teto usado: ${percent ?? 0}%`}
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
          <View style={styles.scale}>
            <Text style={styles.scaleLabel}>{formatCurrencyBRL(0)}</Text>
            <Text style={styles.scaleLabel}>{formatCurrencyBRL(budget)}</Text>
          </View>
        </View>
      ) : null}

      <View style={styles.footer}>
        <Text style={styles.note}>
          {budget === null ? (
            'Sem teto definido para esta compra.'
          ) : (
            <>
              <Text style={styles.noteStrong}>{percent ?? 0}% usado.</Text>
              {summary.overBudget
                ? ' Você passou do teto, mas pode continuar.'
                : ' O teto não bloqueia a compra.'}
            </>
          )}
        </Text>

        {onEditBudget ? (
          <Pressable
            accessibilityLabel={
              budget === null ? 'Definir teto' : 'Editar teto'
            }
            accessibilityRole="button"
            onPress={onEditBudget}
            style={({ pressed }) => [
              styles.editAction,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.editLabel}>
              {budget === null ? 'Definir teto' : 'Editar'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: colors.brand.secondary,
    borderBottomColor: colors.brand.deep,
    borderBottomWidth: borderWidths.thin,
    gap: spacing.md,
    paddingBottom: spacing['2xl'],
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
  },
  amounts: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  remainingBlock: { alignItems: 'flex-end' },
  alignEnd: { textAlign: 'right' },
  caption: {
    color: colors.text.inverseFaint,
    fontFamily: typography.family.display,
    fontSize: typography.size.label,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.caps,
    lineHeight: typography.lineHeight.label,
    textTransform: 'uppercase',
  },
  total: {
    color: colors.surface.raised,
    fontFamily: typography.family.display,
    fontSize: typography.size.total,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.hero,
  },
  remaining: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.balance,
    fontWeight: typography.weight.heavy,
  },
  overBudget: { color: colors.gold.action },
  progressBlock: { gap: spacing.xs },
  track: {
    backgroundColor: colors.surface.budgetTrack,
    borderRadius: radii.pill,
    height: 10,
    overflow: 'hidden',
  },
  fill: {
    backgroundColor: colors.gold.action,
    borderRadius: radii.pill,
    height: '100%',
  },
  fillOver: { backgroundColor: colors.gold.deep },
  scale: { flexDirection: 'row', justifyContent: 'space-between' },
  scaleLabel: {
    color: colors.text.inverseFaint,
    fontFamily: typography.family.body,
    fontSize: typography.size.label,
    fontWeight: typography.weight.semibold,
  },
  footer: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  editAction: {
    backgroundColor: colors.surface.inverseControl,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  editLabel: {
    color: colors.gold.champagne,
    fontFamily: typography.family.display,
    fontSize: typography.size.label,
    fontWeight: typography.weight.heavy,
  },
  pressed: { opacity: 0.7 },
  note: {
    flexShrink: 1,
    color: colors.text.inverseMuted,
    fontFamily: typography.family.body,
    fontSize: typography.size.label,
    lineHeight: typography.lineHeight.label,
  },
  noteStrong: {
    color: colors.gold.champagne,
    fontWeight: typography.weight.heavy,
  },
});
