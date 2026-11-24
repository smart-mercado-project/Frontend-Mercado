import { Pressable, StyleSheet, Text, View } from 'react-native';

import { captureCopy } from '@/constants/captureCopy';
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

/** The warnings worth a sentence; a mismatched product gets its own prompt. */
const WARNINGS: Partial<Record<LabelWarning, string>> = {
  PRICE_INCONSISTENT: captureCopy.label.priceInconsistent,
  MULTIBUY_NOT_APPLIED: captureCopy.label.multibuy,
  MEMBER_PRICE_PRESENT: captureCopy.label.memberPrice,
};

const money = (amount: string) => formatCurrencyBRL(Number(amount));

/**
 * What the shopper should do about the price, if anything. A confident
 * reading says nothing: the price is already in the field.
 */
function status(
  reading: LabelReading,
): { text: string; check: boolean } | null {
  // Read on the device a moment ago; the API's answer replaces it shortly.
  if (reading.provisional)
    return { text: captureCopy.label.checking, check: false };
  if (reading.interpreter === 'LOCAL' && !reading.kept) {
    return { text: captureCopy.label.offline, check: true };
  }
  if (reading.confidence === 'HIGH') return null;
  if (reading.confidence === 'MEDIUM') {
    return { text: captureCopy.label.check, check: true };
  }

  return { text: captureCopy.label.choose, check: true };
}

type LabelReadingPanelProps = {
  reading: LabelReading;
  /** The price in the field, as typed; a chip matching it shows as chosen. */
  price: string;
  onSelectPrice: (amount: string) => void;
  /** The API replaced the price the device had put in the field. */
  corrected?: boolean;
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
  corrected = false,
}: LabelReadingPanelProps) {
  // A sure reading says nothing, except that it changed the price.
  const advice =
    status(reading) ??
    (corrected ? { text: captureCopy.label.corrected, check: true } : null);
  const typed = toCents(price);
  const showChips =
    reading.prices.length > 1 ||
    reading.prices.some((option) => !option.selected);
  const warnings = reading.warnings
    .map((warning) => WARNINGS[warning])
    .filter((warning): warning is string => Boolean(warning));

  // A sure reading of one price, with nothing to warn about, needs no panel.
  if (!advice && !showChips && warnings.length === 0) return null;

  return (
    <View accessibilityLiveRegion="polite" style={styles.panel}>
      {advice ? (
        <Text style={[styles.status, advice.check && styles.statusCheck]}>
          {advice.text}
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
