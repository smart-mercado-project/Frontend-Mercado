import { StyleSheet, Text, View } from 'react-native';

import ScaleIcon from '@assets/svg/basket/scale-small.svg';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import { formatCurrencyBRL, formatUnitRate } from '@/utils/format/number';
import type { UnitPrice } from '@/utils/pricing/unitPrice';

type UnitPricePanelProps = {
  /** Price of one kilo or litre, or null when no basis supports one. */
  unitPrice: UnitPrice | null;
  /** Names what is still missing, so the panel does not guess wrong. */
  missingLabel: string;
  /** What the whole line costs, or null until a price is typed. */
  lineTotal: number | null;
};

/**
 * The two figures that answer different questions: what this package costs per
 * kilo, and what the shopper is about to spend on the line.
 */
export function UnitPricePanel({
  unitPrice,
  missingLabel,
  lineTotal,
}: UnitPricePanelProps) {
  return (
    <View style={styles.panel}>
      <View style={styles.lead}>
        <View style={styles.iconChip}>
          <ScaleIcon />
        </View>
        <View style={styles.comparison}>
          <Text style={styles.caption}>Preço equivalente</Text>
          <Text style={styles.comparisonValue}>
            {unitPrice === null
              ? missingLabel
              : formatUnitRate(unitPrice.amount, unitPrice.unitSymbol)}
          </Text>
        </View>
      </View>

      <View style={styles.total}>
        <Text style={styles.totalCaption}>Total do item</Text>
        <Text style={styles.totalValue}>
          {lineTotal === null ? '--' : formatCurrencyBRL(lineTotal)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    alignItems: 'center',
    backgroundColor: colors.surface.info,
    borderColor: colors.border.info,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  lead: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  iconChip: {
    alignItems: 'center',
    backgroundColor: colors.surface.infoIcon,
    borderRadius: radii.sm,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  comparison: { flex: 1 },
  caption: {
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.micro,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.wide,
    lineHeight: typography.lineHeight.micro,
    textTransform: 'uppercase',
  },
  comparisonValue: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  total: { alignItems: 'flex-end' },
  totalCaption: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
    fontWeight: typography.weight.bold,
    lineHeight: typography.lineHeight.micro,
  },
  totalValue: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
  },
});
