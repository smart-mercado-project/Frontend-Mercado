import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import ScaleIcon from '@assets/svg/basket/scale.svg';
import { BottomSheet } from '@/components/ui/shared';
import type { ComparisonAlternative } from '@/services/domains/comparison';
import type { CartItem } from '@/services/domains/shopping';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import { formatCurrencyBRL, formatStoredDecimal } from '@/utils/format/number';

type CompareSheetProps = {
  /** The line being compared, or null while the sheet is closed. */
  item: CartItem | null;
  alternatives: ComparisonAlternative[];
  loading?: boolean;
  /** Id of the option being applied, which blocks a second tap. */
  substitutingId?: string | null;
  loadError?: string;
  substituteError?: string;
  onClose: () => void;
  onRetry: () => void;
  onSubstitute: (alternative: ComparisonAlternative) => void;
};

/** A date the shopper reads at a glance: today, yesterday, or how long ago. */
function observedLabel(isoDate: string): string {
  const days = Math.floor(
    (Date.now() - new Date(isoDate).getTime()) / 86_400_000,
  );

  if (days <= 0) return 'preço visto hoje';
  if (days === 1) return 'preço visto ontem';

  return `preço visto há ${days} dias`;
}

const packLabel = (alternative: ComparisonAlternative) =>
  alternative.packageContent
    ? `${formatStoredDecimal(alternative.packageContent.quantity)} ${alternative.packageContent.unit.toLowerCase()}`
    : null;

/**
 * Ranks the options for a line by their normalized price, which is the only
 * comparison that holds between packages of different sizes.
 *
 * Nothing here claims a product is on the shelf today: each price carries the
 * date it was seen, and the shopper decides.
 */
export function CompareSheet({
  item,
  alternatives,
  loading = false,
  substitutingId = null,
  loadError,
  substituteError,
  onClose,
  onRetry,
  onSubstitute,
}: CompareSheetProps) {
  if (!item) return null;

  const basis = item.comparablePrice;
  const cheapest = alternatives.reduce<ComparisonAlternative | null>(
    (best, candidate) => {
      if (!candidate.comparablePrice) return best;
      if (!best?.comparablePrice) return candidate;

      return Number(candidate.comparablePrice.amount) <
        Number(best.comparablePrice.amount)
        ? candidate
        : best;
    },
    null,
  );

  return (
    <BottomSheet
      description="Os preços têm a data em que foram vistos e não garantem estoque."
      onClose={onClose}
      title="Comparar alternativas"
      visible
    >
      <View style={styles.container}>
        <View style={styles.current}>
          <View style={styles.currentIcon}>
            <ScaleIcon />
          </View>
          <View style={styles.currentCopy}>
            <Text style={styles.currentLabel}>No carrinho</Text>
            <Text style={styles.currentName}>{item.name}</Text>
            <Text style={styles.currentMeta}>
              {formatCurrencyBRL(Number(item.priceAmount))}
              {basis
                ? ` • ${formatCurrencyBRL(Number(basis.amount))} por ${basis.unit.toLowerCase()}`
                : ''}
            </Text>
          </View>
        </View>

        {loading ? (
          <View accessibilityRole="progressbar" style={styles.status}>
            <ActivityIndicator color={colors.brand.secondary} size="large" />
            <Text style={styles.statusText}>Buscando alternativas...</Text>
          </View>
        ) : loadError ? (
          <View style={styles.status}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {loadError}
            </Text>
            <Pressable
              accessibilityLabel="Tentar comparar de novo"
              accessibilityRole="button"
              onPress={onRetry}
              style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
            >
              <Text style={styles.retryLabel}>Tentar de novo</Text>
            </Pressable>
          </View>
        ) : alternatives.length === 0 ? (
          <View style={styles.status}>
            <Text style={styles.emptyTitle}>
              Sem alternativas para comparar
            </Text>
            <Text style={styles.statusText}>
              Ainda não temos outros tamanhos ou marcas deste produto com preço
              registrado.
            </Text>
          </View>
        ) : (
          <>
            {substituteError ? (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {substituteError}
              </Text>
            ) : null}

            {alternatives.map((alternative) => {
              const best = cheapest?.id === alternative.id;
              const difference = alternative.comparableDifference;
              const saves = difference ? Number(difference.amount) < 0 : false;
              const pack = packLabel(alternative);
              const busy = substitutingId !== null;

              return (
                <View
                  key={alternative.id}
                  style={[styles.option, best && styles.optionBest]}
                >
                  {best ? (
                    <Text style={styles.bestTag}>Melhor preço por medida</Text>
                  ) : null}

                  <View style={styles.optionHead}>
                    <View style={styles.optionCopy}>
                      <Text style={styles.optionName}>{alternative.name}</Text>
                      <Text style={styles.optionMeta}>
                        {[alternative.brand, pack].filter(Boolean).join(' • ')}
                      </Text>
                      <Text style={styles.observed}>
                        {observedLabel(alternative.price.observedAt)}
                      </Text>
                    </View>

                    <View style={styles.optionPrices}>
                      <Text style={styles.optionPrice}>
                        {formatCurrencyBRL(Number(alternative.price.amount))}
                      </Text>
                      {alternative.comparablePrice ? (
                        <Text style={styles.optionRate}>
                          {formatCurrencyBRL(
                            Number(alternative.comparablePrice.amount),
                          )}{' '}
                          por {alternative.comparablePrice.unit.toLowerCase()}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  {difference ? (
                    <Text
                      style={[styles.diff, saves ? styles.saves : styles.costs]}
                    >
                      {saves ? 'Economiza ' : 'Custa '}
                      {formatCurrencyBRL(
                        Math.abs(Number(difference.amount)),
                      )}{' '}
                      por medida ({Math.abs(difference.percent)}%
                      {saves ? ' a menos' : ' a mais'})
                    </Text>
                  ) : (
                    <Text style={styles.diffUnknown}>
                      Sem base comum para comparar por medida.
                    </Text>
                  )}

                  <Pressable
                    accessibilityLabel={`Substituir por ${alternative.name} de ${alternative.brand ?? 'outra marca'}`}
                    accessibilityRole="button"
                    accessibilityState={{ busy, disabled: busy }}
                    disabled={busy}
                    onPress={() => onSubstitute(alternative)}
                    style={({ pressed }) => [
                      styles.action,
                      best && styles.actionBest,
                      pressed && styles.pressed,
                      busy && styles.disabled,
                    ]}
                  >
                    <Text
                      style={[
                        styles.actionLabel,
                        best && styles.actionLabelBest,
                      ]}
                    >
                      {substitutingId === alternative.id
                        ? 'Substituindo...'
                        : 'Substituir'}
                    </Text>
                  </Pressable>
                </View>
              );
            })}

            <Text style={styles.footnote}>
              A quantidade do carrinho é mantida na troca.
            </Text>
          </>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  current: {
    alignItems: 'center',
    backgroundColor: colors.surface.info,
    borderColor: colors.border.info,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
  },
  currentIcon: {
    alignItems: 'center',
    backgroundColor: colors.surface.infoIcon,
    borderRadius: radii.md,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  currentCopy: { flex: 1, gap: 2 },
  currentLabel: {
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.label,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.caps,
    textTransform: 'uppercase',
  },
  currentName: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  currentMeta: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  status: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  statusText: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.meta,
    textAlign: 'center',
  },
  emptyTitle: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.heavy,
    textAlign: 'center',
  },
  errorText: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.meta,
    textAlign: 'center',
  },
  retry: {
    backgroundColor: colors.surface.canvas,
    borderColor: colors.border.field,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  retryLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  option: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.subtle,
    borderRadius: radii.xl,
    borderWidth: borderWidths.thin,
    gap: spacing.sm,
    padding: spacing.lg,
  },
  optionBest: {
    backgroundColor: colors.statusSurface.success,
    borderColor: colors.status.success,
  },
  bestTag: {
    color: colors.status.success,
    fontFamily: typography.family.display,
    fontSize: typography.size.micro,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.caps,
    textTransform: 'uppercase',
  },
  optionHead: { flexDirection: 'row', gap: spacing.md },
  optionCopy: { flex: 1, gap: 2 },
  optionName: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
  },
  optionMeta: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  observed: {
    color: colors.text.label,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
    fontWeight: typography.weight.bold,
  },
  optionPrices: { alignItems: 'flex-end', gap: 2 },
  optionPrice: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
  },
  optionRate: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
    fontWeight: typography.weight.bold,
  },
  diff: {
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  saves: { color: colors.status.success },
  costs: { color: colors.status.warning },
  diffUnknown: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  action: {
    alignItems: 'center',
    backgroundColor: colors.surface.canvas,
    borderColor: colors.border.field,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    justifyContent: 'center',
    minHeight: 44,
  },
  actionBest: {
    backgroundColor: colors.status.success,
    borderColor: colors.status.success,
  },
  actionLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  actionLabelBest: { color: colors.text.inverse },
  footnote: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
    textAlign: 'center',
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});
