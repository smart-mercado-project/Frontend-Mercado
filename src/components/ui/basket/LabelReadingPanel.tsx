import { Pressable, StyleSheet, Text, View } from 'react-native';

import type {
  LabelReading,
  LabelWarning,
  PriceType,
} from '@/services/domains/labelReading';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import { toCents } from '@/utils/format/money';
import { formatCurrencyBRL } from '@/utils/format/number';

const PRICE_TYPES: Record<PriceType, string> = {
  REGULAR: 'Normal',
  PROMOTIONAL: 'Promoção',
  MEMBER: 'Clube',
};

const UNITS: Record<'KG' | 'L' | 'UNIT', string> = {
  KG: 'kg',
  L: 'L',
  UNIT: 'un',
};

/** The warnings worth a sentence; a mismatched product gets its own prompt. */
const WARNINGS: Partial<Record<LabelWarning, string>> = {
  PRICE_INCONSISTENT:
    'O preço por kg da etiqueta não bate com o conteúdo. Confira.',
  MULTIBUY_NOT_APPLIED:
    'Promoção leve/pague não aplicada: o preço é por unidade.',
  MEMBER_PRICE_PRESENT: 'Há um preço de clube; ele não é escolhido sozinho.',
};

const money = (amount: string) => formatCurrencyBRL(Number(amount));

/** How sure the reading is, in the shopper's words. */
function status(reading: LabelReading): { text: string; check: boolean } {
  if (reading.interpreter === 'LOCAL') {
    return { text: 'Sem conexão: confira o preço.', check: true };
  }
  if (reading.confidence === 'HIGH') {
    return { text: 'Preço lido da etiqueta.', check: false };
  }
  if (reading.confidence === 'MEDIUM') {
    return { text: 'Confira o preço lido.', check: true };
  }

  return { text: 'Escolha o preço da etiqueta.', check: true };
}

type LabelReadingPanelProps = {
  reading: LabelReading;
  /** The price in the field, as typed; a chip matching it shows as chosen. */
  price: string;
  onSelectPrice: (amount: string) => void;
};

/**
 * What a label reading found, shaped for a decision at the shelf: how sure it
 * is, the prices as chips when there is more than one or none was chosen, and
 * the warnings that change what to confirm. The price field stays the source
 * of truth; tapping a chip fills it.
 */
export function LabelReadingPanel({
  reading,
  price,
  onSelectPrice,
}: LabelReadingPanelProps) {
  const { text, check } = status(reading);
  const typed = toCents(price);
  const showChips =
    reading.prices.length > 1 ||
    reading.prices.some((option) => !option.selected);
  const warnings = reading.warnings
    .map((warning) => WARNINGS[warning])
    .filter((warning): warning is string => Boolean(warning));
  const unitPrice = reading.unitPrice;

  return (
    <View accessibilityLiveRegion="polite" style={styles.panel}>
      <Text style={[styles.status, check && styles.statusCheck]}>{text}</Text>

      {unitPrice ? (
        <Text style={styles.detail}>
          {`${money(unitPrice.amount)}/${UNITS[unitPrice.unit]} na etiqueta`}
          {reading.priceConsistency === 'MATCHES'
            ? ', confere com o conteúdo.'
            : '.'}
        </Text>
      ) : null}

      {showChips ? (
        <View accessibilityRole="radiogroup" style={styles.chips}>
          {reading.prices.map((option) => {
            const chosen = typed !== null && toCents(option.amount) === typed;
            const label = `${PRICE_TYPES[option.type]} ${money(option.amount)}`;

            return (
              <Pressable
                accessibilityLabel={label}
                accessibilityRole="radio"
                accessibilityState={{ selected: chosen }}
                key={`${option.type}-${option.amount}`}
                onPress={() => onSelectPrice(option.amount)}
                style={({ pressed }) => [
                  styles.chip,
                  chosen && styles.chipChosen,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[styles.chipLabel, chosen && styles.chipLabelChosen]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {warnings.map((warning) => (
        <Text key={warning} style={styles.warning}>
          {warning}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.surface.info,
    borderColor: colors.border.info,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    gap: spacing.xs,
    padding: spacing.md,
  },
  status: {
    color: colors.status.success,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
  },
  statusCheck: { color: colors.status.warning },
  detail: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  chip: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.field,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  chipChosen: {
    backgroundColor: colors.gold.action,
    borderColor: colors.gold.action,
  },
  chipLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  chipLabelChosen: { fontWeight: typography.weight.heavy },
  warning: {
    color: colors.status.warning,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  pressed: { opacity: 0.85 },
});
