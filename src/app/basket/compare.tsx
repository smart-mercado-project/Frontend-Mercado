import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  ComparisonCard,
  ComparisonVerdict,
  EntryHeader,
  type ComparisonOption,
} from '@/components/ui/basket';
import {
  listAlternatives,
  substituteCartItem,
  type ComparisonAlternative,
} from '@/services/domains/comparison';
import {
  type CartItem,
  type ShoppingSession,
} from '@/services/domains/shopping';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import { describeRequestError } from '@/utils/errors/describeRequestError';
import { parseDecimalInput } from '@/utils/format/number';
import { getUnitPrice, type UnitPrice } from '@/utils/pricing/unitPrice';
import { goBack } from '@/utils/navigation/goBack';
import { getActiveSession } from '@/services/offline/shoppingRepository';

const BASKET_ID = 'basket';

/** What the shopper may correct on the shelf, per option. */
type Draft = { price: string; packageQuantity: string };

/** Money keeps both decimals, so a price reads '13,90' and never '13,9'. */
const priceText = (value: string | undefined) => {
  if (!value) return '';

  const amount = Number(value);

  return Number.isFinite(amount) ? amount.toFixed(2).replace('.', ',') : '';
};

/** Contents drop the stored padding, so '500.000000' reads as '500'. */
const quantityText = (value: string | undefined) => {
  if (!value) return '';

  const amount = Number(value);

  return Number.isFinite(amount) ? String(amount).replace('.', ',') : '';
};

/** A date read at a glance: today, yesterday, or how long ago. */
function observedLabel(isoDate: string): string {
  const days = Math.floor(
    (Date.now() - new Date(isoDate).getTime()) / 86_400_000,
  );

  if (days <= 0) return 'visto hoje';
  if (days === 1) return 'visto ontem';

  return `visto há ${days} dias`;
}

export default function CompareScreen() {
  const { itemId } = useLocalSearchParams<{ itemId?: string }>();
  const [session, setSession] = useState<ShoppingSession | null>(null);
  const [alternatives, setAlternatives] = useState<ComparisonAlternative[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string>();
  const [choosingId, setChoosingId] = useState<string | null>(null);
  const [substituteError, setSubstituteError] = useState<string>();

  const item: CartItem | undefined = session?.items.find(
    (candidate) => candidate.id === itemId,
  );

  /** Bumped by the retry button, which is all a retry needs to be. */
  const [reloadToken, setReloadToken] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const load = async () => {
        setLoading(true);
        setLoadError(undefined);

        try {
          const current = await getActiveSession();

          if (!active) return;

          setSession(current);

          const line = current?.items.find(
            (candidate) => candidate.id === itemId,
          );

          if (!line) {
            setLoadError('Este item não está mais na compra.');

            return;
          }

          const options = await listAlternatives(line);

          if (!active) return;

          setAlternatives(options);
          setDrafts({
            [BASKET_ID]: {
              price: priceText(line.priceAmount),
              packageQuantity: quantityText(line.packageContent?.quantity),
            },
            ...Object.fromEntries(
              options.map((option) => [
                option.id,
                {
                  price: priceText(option.price?.amount),
                  packageQuantity: quantityText(
                    option.packageContent?.quantity,
                  ),
                },
              ]),
            ),
          });
        } catch (error) {
          if (!active) return;

          setLoadError(
            describeRequestError(error, {
              fallback: 'Não foi possível comparar agora. Tente novamente.',
            }),
          );
        } finally {
          if (active) setLoading(false);
        }
      };

      void load();

      return () => {
        active = false;
      };
      // reloadToken is the retry itself: it is here to re-run the load, and
      // the rule cannot see a dependency that the body never reads.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [itemId, reloadToken]),
  );

  const unitCode =
    item?.packageContent?.unit ?? alternatives[0]?.packageContent?.unit ?? '';

  /** Re-prices every option from whatever is typed, so edits rank live. */
  const priced = useMemo(() => {
    if (!item) return [];

    const rows: {
      option: ComparisonOption;
      unitPrice: UnitPrice | null;
      alternative?: ComparisonAlternative;
    }[] = [];

    const rate = (draft: Draft | undefined) => {
      const price = parseDecimalInput(draft?.price ?? '');
      const quantity = parseDecimalInput(draft?.packageQuantity ?? '');

      return price === null || quantity === null
        ? null
        : getUnitPrice(price, quantity, unitCode);
    };

    rows.push({
      option: {
        id: BASKET_ID,
        label: 'No carrinho',
        name: item.name,
        variant: item.brand ?? item.variant,
        price: drafts[BASKET_ID]?.price ?? '',
        packageQuantity: drafts[BASKET_ID]?.packageQuantity ?? '',
        packageUnitSymbol: (item.packageContent?.unit ?? '--').toLowerCase(),
        inBasket: true,
      },
      unitPrice: rate(drafts[BASKET_ID]),
    });

    alternatives.forEach((alternative, index) => {
      rows.push({
        alternative,
        option: {
          id: alternative.id,
          label: `Opção ${String.fromCharCode(65 + index)}`,
          name: alternative.name,
          variant: alternative.brand ?? alternative.variant,
          price: drafts[alternative.id]?.price ?? '',
          packageQuantity: drafts[alternative.id]?.packageQuantity ?? '',
          packageUnitSymbol: (
            alternative.packageContent?.unit ?? '--'
          ).toLowerCase(),
          observedLabel: alternative.price
            ? observedLabel(alternative.price.observedAt)
            : undefined,
        },
        unitPrice: rate(drafts[alternative.id]),
      });
    });

    return rows;
  }, [alternatives, drafts, item, unitCode]);

  const ranked = priced
    .filter((row) => row.unitPrice !== null)
    .sort((left, right) => left.unitPrice!.amount - right.unitPrice!.amount);
  const winner = ranked[0];
  const runnerUp = ranked[1];

  /**
   * The question on this screen is whether to swap, so the verdict measures
   * the best option against the line already in the cart: that difference is
   * what the shopper gains by acting. It falls back to the next best option
   * only when the cart line is itself the winner, or carries no price to
   * measure against.
   */
  const basketRow = ranked.find((row) => row.option.id === BASKET_ID);
  const benchmark = basketRow && basketRow !== winner ? basketRow : runnerUp;

  const edit = (id: string, patch: Partial<Draft>) =>
    setDrafts((current) => ({
      ...current,
      [id]: { ...current[id], ...patch } as Draft,
    }));

  /**
   * Substitutes with the price on screen rather than the stored one: if the
   * shopper corrected it at the shelf, that is the real price.
   */
  const choose = async (alternative: ComparisonAlternative) => {
    if (!session || !item) return;

    const draft = drafts[alternative.id];
    const price = parseDecimalInput(draft?.price ?? '');

    if (price === null) {
      setSubstituteError('Confirme o preço da embalagem antes de trocar.');

      return;
    }

    setChoosingId(alternative.id);
    setSubstituteError(undefined);

    try {
      await substituteCartItem(
        session.id,
        item,
        {
          ...alternative,
          packageContent: alternative.packageContent
            ? {
                ...alternative.packageContent,
                quantity:
                  parseDecimalInput(draft?.packageQuantity ?? '')?.toFixed(6) ??
                  alternative.packageContent.quantity,
              }
            : undefined,
        },
        price.toFixed(2),
      );

      // The swap is done, so the answer belongs in the cart, whether or not
      // this screen was reached from it.
      goBack('/basket');
    } catch (error) {
      setSubstituteError(
        describeRequestError(error, {
          fallback: 'Não foi possível trocar o item. Tente novamente.',
          httpStatusMessages: {
            404: 'Este item não está mais na compra. Volte ao carrinho.',
            409: 'A compra mudou enquanto você comparava. Volte e tente novamente.',
          },
        }),
      );
    } finally {
      setChoosingId(null);
    }
  };

  return (
    <SafeAreaView
      // The header paints the top; the page's own colour runs under the
      // navigation bar.
      edges={['bottom']}
      style={styles.screen}
    >
      <EntryHeader
        onBack={() => goBack('/basket')}
        subtitle="descubra qual produto compensa mais por medida"
        title="Comparador inteligente"
      />

      <KeyboardAwareScrollView
        bottomOffset={spacing['2xl']}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View accessibilityRole="progressbar" style={styles.status}>
            <ActivityIndicator color={colors.brand.secondary} size="large" />
            <Text style={styles.statusText}>Buscando alternativas...</Text>
          </View>
        ) : loadError ? (
          <View style={styles.status}>
            <Text accessibilityRole="alert" style={styles.error}>
              {loadError}
            </Text>
            <Pressable
              accessibilityLabel="Tentar comparar de novo"
              accessibilityRole="button"
              onPress={() => setReloadToken((token) => token + 1)}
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
            {winner && benchmark ? (
              <ComparisonVerdict
                percent={Math.round(
                  ((benchmark.unitPrice!.amount - winner.unitPrice!.amount) /
                    benchmark.unitPrice!.amount) *
                    100,
                )}
                savingsPerUnit={
                  benchmark.unitPrice!.amount - winner.unitPrice!.amount
                }
                unitSymbol={winner.unitPrice!.unitSymbol}
                winnerLabel={winner.option.label}
                winnerName={winner.option.variant ?? winner.option.name}
              />
            ) : null}

            {substituteError ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {substituteError}
              </Text>
            ) : null}

            <View style={styles.grid}>
              {priced.map((row) => (
                <ComparisonCard
                  busy={choosingId !== null}
                  choosing={choosingId === row.option.id}
                  key={row.option.id}
                  onChangePrice={(value) =>
                    edit(row.option.id, { price: value })
                  }
                  onChangeQuantity={(value) =>
                    edit(row.option.id, { packageQuantity: value })
                  }
                  onChoose={() =>
                    row.alternative && void choose(row.alternative)
                  }
                  option={row.option}
                  unitPrice={row.unitPrice}
                  winner={winner?.option.id === row.option.id}
                />
              ))}
            </View>

            <View style={styles.note}>
              <Text style={styles.noteText}>
                Nem sempre a embalagem maior é a mais vantajosa. O Mercadô
                calcula o valor por quilo ou litro em tempo real, para você
                nunca pagar mais por ilusão de volume.
              </Text>
            </View>

            <Text style={styles.footnote}>
              Os preços têm a data em que foram vistos e não garantem estoque. A
              quantidade do carrinho é mantida na troca.
            </Text>
          </>
        )}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface.canvas, flex: 1 },
  content: {
    gap: spacing.lg,
    paddingBottom: spacing['4xl'],
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  status: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing['3xl'],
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
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.meta,
    textAlign: 'center',
  },
  retry: {
    backgroundColor: colors.surface.raised,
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
  note: {
    backgroundColor: colors.surface.info,
    borderColor: colors.border.info,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    padding: spacing.md,
  },
  noteText: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.meta,
  },
  footnote: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
    lineHeight: typography.lineHeight.micro,
    textAlign: 'center',
  },
  pressed: { opacity: 0.85 },
});
