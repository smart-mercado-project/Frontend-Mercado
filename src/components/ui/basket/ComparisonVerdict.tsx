import { StyleSheet, Text, View } from 'react-native';

import ScaleIcon from '@assets/svg/basket/scale.svg';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import { formatCurrencyBRL } from '@/utils/format/number';

type ComparisonVerdictProps = {
  /** Option that wins on price per kilo or litre. */
  winnerLabel: string;
  winnerName: string;
  unitSymbol: string;
  /** How much less it costs per unit than the runner-up. */
  savingsPerUnit: number;
  percent: number;
};

/**
 * The answer, before the evidence. The shopper came here for one thing — which
 * one is cheaper by measure — so the screen says it in words first and leaves
 * the numbers to the cards below.
 */
export function ComparisonVerdict({
  winnerLabel,
  winnerName,
  unitSymbol,
  savingsPerUnit,
  percent,
}: ComparisonVerdictProps) {
  return (
    <View style={styles.banner}>
      <View style={styles.badge}>
        <ScaleIcon />
      </View>
      <View style={styles.copy}>
        <Text style={styles.eyebrow}>Melhor custo-benefício</Text>
        <Text style={styles.headline}>
          {winnerLabel} ({winnerName}) é {percent}% mais barata
        </Text>
        <Text style={styles.detail}>
          Economia de {formatCurrencyBRL(savingsPerUnit)} por {unitSymbol}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.brand.secondary,
    borderColor: colors.border.inverseAccent,
    borderRadius: radii.xl,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
  },
  badge: {
    alignItems: 'center',
    backgroundColor: colors.gold.action,
    borderRadius: radii.md,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  copy: { flex: 1, gap: 2 },
  eyebrow: {
    color: colors.gold.champagne,
    fontFamily: typography.family.display,
    fontSize: typography.size.label,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.caps,
    textTransform: 'uppercase',
  },
  headline: {
    color: colors.surface.raised,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.snug,
    lineHeight: typography.lineHeight.subtitle,
  },
  detail: {
    color: colors.text.inverseMuted,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
});
