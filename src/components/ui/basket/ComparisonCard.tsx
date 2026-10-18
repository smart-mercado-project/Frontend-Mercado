import { Pressable, StyleSheet, Text, View } from 'react-native';

import { EntryField } from '@/components/ui/basket/EntryField';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import { formatCurrencyBRL } from '@/utils/format/number';
import type { UnitPrice } from '@/utils/pricing/unitPrice';

export type ComparisonOption = {
  id: string;
  label: string;
  name: string;
  variant?: string;
  /** Price of the package, as text, because the shopper may correct it. */
  price: string;
  /** How much the package holds, as text, for the same reason. */
  packageQuantity: string;
  packageUnitSymbol: string;
  /** When this price was last seen, absent for the line already in the cart. */
  observedLabel?: string;
  /** True for the line the shopper is already carrying. */
  inBasket?: boolean;
};

type ComparisonCardProps = {
  option: ComparisonOption;
  unitPrice: UnitPrice | null;
  winner: boolean;
  busy?: boolean;
  choosing?: boolean;
  onChangePrice: (value: string) => void;
  onChangeQuantity: (value: string) => void;
  onChoose: () => void;
};

/**
 * One side of the comparison. The price and the contents stay editable: the
 * stored price is an observation from another day, and the shopper standing
 * at the shelf is the better source. Every edit re-prices the package by kilo
 * or litre straight away.
 */
export function ComparisonCard({
  option,
  unitPrice,
  winner,
  busy = false,
  choosing = false,
  onChangePrice,
  onChangeQuantity,
  onChoose,
}: ComparisonCardProps) {
  return (
    <View style={[styles.card, winner && styles.cardWinner]}>
      <View style={styles.tags}>
        <Text style={[styles.tag, winner && styles.tagWinner]}>
          {option.label}
        </Text>
        {winner ? <Text style={styles.wins}>✓ Vence</Text> : null}
      </View>

      <Text numberOfLines={2} style={styles.name}>
        {option.name}
      </Text>
      <Text numberOfLines={1} style={styles.variant}>
        {option.variant || 'Sem variação'}
      </Text>

      <EntryField
        accessibilityLabel={`Preço do pacote — ${option.label}`}
        keyboardType="decimal-pad"
        label="Preço do pacote"
        onChangeText={onChangePrice}
        placeholder="0,00"
        size="small"
        value={option.price}
      />

      <View style={styles.pair}>
        <EntryField
          accessibilityLabel={`Peso ou volume — ${option.label}`}
          containerStyle={styles.pairValue}
          keyboardType="decimal-pad"
          label="Peso / Volume"
          onChangeText={onChangeQuantity}
          placeholder="500"
          size="small"
          value={option.packageQuantity}
        />
        <View style={styles.unitChip}>
          <Text style={styles.unitChipLabel}>{option.packageUnitSymbol}</Text>
        </View>
      </View>

      <View style={styles.rate}>
        <Text style={styles.rateLabel}>
          Preço por {unitPrice?.unitSymbol ?? 'medida'}
        </Text>
        <Text style={[styles.rateValue, winner && styles.rateValueWinner]}>
          {unitPrice ? formatCurrencyBRL(unitPrice.amount) : '--'}
        </Text>
        {option.observedLabel ? (
          <Text style={styles.observed}>{option.observedLabel}</Text>
        ) : null}
      </View>

      {option.inBasket ? (
        <View style={styles.current}>
          <Text style={styles.currentLabel}>Já no carrinho</Text>
        </View>
      ) : (
        <Pressable
          accessibilityLabel={`Escolher ${option.label}`}
          accessibilityRole="button"
          accessibilityState={{ busy: choosing, disabled: busy }}
          disabled={busy}
          onPress={onChoose}
          style={({ pressed }) => [
            styles.choose,
            winner && styles.chooseWinner,
            pressed && styles.pressed,
            busy && styles.disabled,
          ]}
        >
          <Text
            style={[styles.chooseLabel, winner && styles.chooseLabelWinner]}
          >
            {choosing ? 'Trocando...' : `Escolher ${option.label}`}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.subtle,
    borderRadius: radii.xl,
    borderWidth: borderWidths.thin,
    flexBasis: '47%',
    flexGrow: 1,
    gap: spacing.sm,
    padding: spacing.md,
  },
  cardWinner: {
    borderColor: colors.gold.deep,
    borderWidth: borderWidths.thick,
  },
  tags: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  tag: {
    backgroundColor: colors.surface.muted,
    borderRadius: radii.pill,
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.micro,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.caps,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    textTransform: 'uppercase',
  },
  tagWinner: {
    backgroundColor: colors.surface.selected,
    color: colors.text.primary,
  },
  wins: {
    color: colors.status.success,
    fontFamily: typography.family.display,
    fontSize: typography.size.micro,
    fontWeight: typography.weight.heavy,
  },
  name: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  variant: {
    borderBottomColor: colors.border.subtle,
    borderBottomWidth: borderWidths.thin,
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    paddingBottom: spacing.sm,
  },
  pair: { alignItems: 'flex-end', flexDirection: 'row', gap: spacing.xs },
  pairValue: { flex: 1 },
  unitChip: {
    alignItems: 'center',
    backgroundColor: colors.surface.canvas,
    borderColor: colors.border.field,
    borderRadius: radii.sm,
    borderWidth: borderWidths.thin,
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: spacing.sm,
  },
  unitChipLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  rate: { gap: 1, paddingTop: spacing.xs },
  rateLabel: {
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.micro,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.caps,
    textTransform: 'uppercase',
  },
  rateValue: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.heavy,
  },
  rateValueWinner: { color: colors.status.success },
  observed: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
  },
  choose: {
    alignItems: 'center',
    backgroundColor: colors.surface.canvas,
    borderColor: colors.border.field,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    justifyContent: 'center',
    minHeight: 42,
  },
  chooseWinner: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  chooseLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
    textAlign: 'center',
  },
  chooseLabelWinner: { color: colors.text.inverse },
  current: {
    alignItems: 'center',
    borderColor: colors.border.subtle,
    borderRadius: radii.md,
    borderStyle: 'dashed',
    borderWidth: borderWidths.thin,
    justifyContent: 'center',
    minHeight: 42,
  },
  currentLabel: {
    color: colors.text.subtle,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});
