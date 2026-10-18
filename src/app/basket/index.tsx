import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import ChevronRightIcon from '@assets/svg/basket/chevron-right.svg';
import PlusIcon from '@assets/svg/basket/plus.svg';
import {
  BudgetHeader,
  BudgetSheet,
  CartItemCard,
  CartItemEditSheet,
  CompareSheet,
  EntryHeader,
} from '@/components/ui/basket';
import {
  listAlternatives,
  substituteCartItem,
  type ComparisonAlternative,
} from '@/services/domains/comparison';
import { listMeasurementUnits } from '@/services/domains/referenceData';
import type { MeasurementUnit } from '@/services/domains/referenceData';
import {
  getActiveSession,
  removeCartItem,
  startSession,
  updateBudget,
  updateCartItem,
  type CartItem,
  type CartSummary,
  type ShoppingSession,
  type UpdateCartItemInput,
} from '@/services/domains/shopping';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import { describeRequestError } from '@/utils/errors/describeRequestError';

export default function BasketScreen() {
  const router = useRouter();
  const [session, setSession] = useState<ShoppingSession | null>(null);
  const [units, setUnits] = useState<MeasurementUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();
  const [editing, setEditing] = useState<CartItem | null>(null);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [comparing, setComparing] = useState<CartItem | null>(null);
  const [alternatives, setAlternatives] = useState<ComparisonAlternative[]>([]);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [comparisonError, setComparisonError] = useState<string>();
  const [substitutingId, setSubstitutingId] = useState<string | null>(null);
  const [substituteError, setSubstituteError] = useState<string>();

  /**
   * Every change refetches the session, because the server owns the totals and
   * the story requires what is shown to match what it answers.
   */
  const reload = useCallback(async () => {
    setErrorMessage(undefined);

    try {
      setSession(await getActiveSession());
    } catch (error) {
      setErrorMessage(
        describeRequestError(error, {
          fallback: 'Não foi possível carregar a compra. Tente novamente.',
        }),
      );
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const load = async () => {
        setLoading(true);

        try {
          const [loadedUnits, loadedSession] = await Promise.all([
            listMeasurementUnits(),
            getActiveSession(),
          ]);

          if (!active) return;

          setUnits(loadedUnits);
          setSession(loadedSession);
          setErrorMessage(undefined);
        } catch (error) {
          if (!active) return;

          setErrorMessage(
            describeRequestError(error, {
              fallback: 'Não foi possível carregar a compra. Tente novamente.',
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
    }, []),
  );

  const applyEdit = async (itemId: string, input: UpdateCartItemInput) => {
    if (!session) return;

    setBusy(true);

    try {
      await updateCartItem(session.id, itemId, input);
      setEditing(null);
      await reload();
    } catch (error) {
      setErrorMessage(
        describeRequestError(error, {
          fallback: 'Não foi possível salvar o item. Tente novamente.',
          httpStatusMessages: {
            400: 'Os dados do item não foram aceitos. Revise e tente novamente.',
            409: 'A compra mudou enquanto você editava. Recarregue e tente de novo.',
          },
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item: CartItem) => {
    if (!session) return;

    setBusy(true);

    try {
      await removeCartItem(session.id, item.id);
      await reload();
    } catch (error) {
      setErrorMessage(
        describeRequestError(error, {
          fallback: 'Não foi possível remover o item. Tente novamente.',
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  /**
   * A ceiling can be set before the first item, so naming one starts the trip
   * when there is none yet. It is a target, not a commitment: nothing in the
   * cart is blocked by it.
   */
  const saveBudget = async (budgetAmount: string | null) => {
    setBusy(true);

    try {
      setSession(
        session
          ? await updateBudget(session.id, budgetAmount)
          : await startSession(budgetAmount ?? undefined),
      );
      setBudgetOpen(false);
      setErrorMessage(undefined);
    } catch (error) {
      setErrorMessage(
        describeRequestError(error, {
          fallback: 'Não foi possível salvar o teto. Tente novamente.',
          httpStatusMessages: {
            400: 'O valor do teto não foi aceito. Revise e tente novamente.',
          },
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  const openComparison = async (item: CartItem) => {
    setComparing(item);
    setAlternatives([]);
    setSubstituteError(undefined);
    setComparisonError(undefined);
    setComparisonLoading(true);

    try {
      setAlternatives(await listAlternatives(item));
    } catch (error) {
      setComparisonError(
        describeRequestError(error, {
          fallback: 'Não foi possível comparar agora. Tente novamente.',
        }),
      );
    } finally {
      setComparisonLoading(false);
    }
  };

  /**
   * The API answers a substitution with the whole session, so the totals come
   * from it rather than from a second request.
   */
  const substitute = async (alternative: ComparisonAlternative) => {
    if (!session || !comparing) return;

    setSubstitutingId(alternative.id);
    setSubstituteError(undefined);

    try {
      setSession(await substituteCartItem(session.id, comparing, alternative));
      setComparing(null);
    } catch (error) {
      setSubstituteError(
        describeRequestError(error, {
          fallback: 'Não foi possível trocar o item. Tente novamente.',
          httpStatusMessages: {
            404: 'Este item não está mais na compra. Recarregue o carrinho.',
            409: 'A compra mudou enquanto você comparava. Recarregue e tente de novo.',
          },
        }),
      );
    } finally {
      setSubstitutingId(null);
    }
  };

  const items = session?.items ?? [];
  // Before the first item there is no session, and so no summary to show.
  const summary: CartSummary = session?.summary ?? {
    itemCount: 0,
    totalAmount: '0.00',
    overBudget: false,
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <EntryHeader
        onBack={() => router.back()}
        subtitle="acompanhe o seu total"
        title="Compra atual"
      />

      {loading ? null : (
        <BudgetHeader
          budgetAmount={session?.budgetAmount}
          onEditBudget={() => setBudgetOpen(true)}
          summary={summary}
        />
      )}

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heading}>
          <View>
            <Text style={styles.eyebrow}>Carrinho</Text>
            <Text style={styles.title}>Compra atual</Text>
          </View>
        </View>

        {errorMessage ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {errorMessage}
          </Text>
        ) : null}

        {loading ? (
          <ActivityIndicator color={colors.brand.secondary} />
        ) : (
          <>
            <View style={styles.countRow}>
              <Text style={styles.countLabel}>Itens no carrinho</Text>
              <Text style={styles.countLabel}>
                {items.length} {items.length === 1 ? 'item' : 'itens'}
              </Text>
            </View>

            {items.length === 0 ? (
              <View style={styles.empty}>
                <Text style={styles.emptyTitle}>Seu carrinho está vazio</Text>
                <Text style={styles.emptyBody}>
                  Adicione itens escaneando o código de barras ou preenchendo os
                  dados do produto.
                </Text>
              </View>
            ) : (
              items.map((item) => (
                <CartItemCard
                  busy={busy}
                  item={item}
                  key={item.id}
                  onCompare={() => void openComparison(item)}
                  onEdit={() => setEditing(item)}
                  onRemove={() => void remove(item)}
                  units={units}
                />
              ))
            )}

            <Pressable
              accessibilityLabel="Adicionar produto"
              accessibilityRole="button"
              onPress={() => router.push('/basket/add-item')}
              style={({ pressed }) => [
                styles.primaryAction,
                pressed && styles.pressed,
              ]}
            >
              <PlusIcon />
              <Text style={styles.primaryActionLabel}>Adicionar produto</Text>
            </Pressable>

            <Pressable
              accessibilityLabel="Finalizar compra"
              accessibilityRole="button"
              onPress={() => undefined}
              style={({ pressed }) => [
                styles.finishAction,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.finishActionLabel}>Finalizar compra</Text>
              <ChevronRightIcon />
            </Pressable>
          </>
        )}
      </ScrollView>

      <CompareSheet
        alternatives={alternatives}
        item={comparing}
        loadError={comparisonError}
        loading={comparisonLoading}
        onClose={() => setComparing(null)}
        onRetry={() => comparing && void openComparison(comparing)}
        onSubstitute={(alternative) => void substitute(alternative)}
        substituteError={substituteError}
        substitutingId={substitutingId}
      />

      <BudgetSheet
        budgetAmount={session?.budgetAmount}
        // A reopened sheet prefills from whatever the server now holds.
        key={session?.budgetAmount ?? 'no-budget'}
        onClose={() => setBudgetOpen(false)}
        onSave={(budgetAmount) => void saveBudget(budgetAmount)}
        saving={busy}
        visible={budgetOpen}
      />

      <CartItemEditSheet
        item={editing}
        onClose={() => setEditing(null)}
        onSave={applyEdit}
        saving={busy}
        units={units}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface.muted, flex: 1 },
  content: {
    gap: spacing.lg,
    paddingBottom: spacing['4xl'],
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
  },
  heading: { flexDirection: 'row', justifyContent: 'space-between' },
  eyebrow: {
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.label,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.caps,
    textTransform: 'uppercase',
  },
  title: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.display,
    fontWeight: typography.weight.heavy,
  },
  countRow: {
    borderBottomColor: colors.border.subtle,
    borderBottomWidth: borderWidths.thin,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: spacing.xs,
  },
  countLabel: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing['3xl'],
  },
  emptyTitle: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.heavy,
    textAlign: 'center',
  },
  emptyBody: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.meta,
    textAlign: 'center',
  },
  primaryAction: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderRadius: radii.lg,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    minHeight: 52,
  },
  primaryActionLabel: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.loose,
  },
  finishAction: {
    alignItems: 'center',
    backgroundColor: colors.gold.action,
    borderRadius: radii.lg,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    minHeight: 52,
  },
  finishActionLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.loose,
  },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  pressed: { opacity: 0.85 },
});
