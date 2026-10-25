import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import PlusIcon from '@assets/svg/basket/plus.svg';
import {
  BudgetHeader,
  BudgetSheet,
  CartItemCard,
  CartItemEditSheet,
  EntryHeader,
} from '@/components/ui/basket';
import { Skeleton } from '@/components/ui/shared';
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
import { goBack } from '@/utils/navigation/goBack';

export default function BasketScreen() {
  const router = useRouter();
  const [session, setSession] = useState<ShoppingSession | null>(null);
  const [units, setUnits] = useState<MeasurementUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();
  const [editing, setEditing] = useState<CartItem | null>(null);
  const [budgetOpen, setBudgetOpen] = useState(false);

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
          : await startSession({ budgetAmount: budgetAmount ?? undefined }),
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
        // Where back leads depends on how the cart was reached, so the
        // label names the move rather than a destination it cannot promise.
        backLabel="Voltar"
        onBack={() => goBack('/home')}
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
          <Skeleton count={3} />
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
                  Leia o código de barras, busque pelo nome ou traga os itens de
                  uma lista pronta.
                </Text>
                <Pressable
                  accessibilityLabel="Adicionar o primeiro produto"
                  accessibilityRole="button"
                  onPress={() => router.push('/basket/add-item')}
                  style={({ pressed }) => [
                    styles.primaryAction,
                    pressed && styles.pressed,
                  ]}
                >
                  <PlusIcon />
                  <Text style={styles.primaryActionLabel}>
                    Adicionar produto
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityLabel="Trazer de uma lista"
                  accessibilityRole="button"
                  onPress={() => router.push('/lists')}
                  style={({ pressed }) => [
                    styles.emptyGhost,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.emptyGhostLabel}>
                    Trazer de uma lista
                  </Text>
                </Pressable>
              </View>
            ) : (
              items.map((item) => (
                <CartItemCard
                  busy={busy}
                  item={item}
                  key={item.id}
                  onCompare={() =>
                    router.push({
                      pathname: '/basket/compare',
                      params: { itemId: item.id },
                    })
                  }
                  onEdit={() => setEditing(item)}
                  onRemove={() => void remove(item)}
                  units={units}
                />
              ))
            )}
          </>
        )}
      </ScrollView>

      {/* Both moves a shopper makes from the cart — one more product, or done
          — stay in reach instead of waiting at the end of a growing list. */}
      {items.length > 0 ? (
        <View style={styles.actionBar}>
          <Pressable
            accessibilityLabel="Adicionar produto"
            accessibilityRole="button"
            onPress={() => router.push('/basket/add-item')}
            style={({ pressed }) => [
              styles.addAction,
              pressed && styles.pressed,
            ]}
          >
            <PlusIcon />
            <Text style={styles.addActionLabel}>Adicionar</Text>
          </Pressable>
          {/* The API ends a trip but does not close one, and the review screen
              is still to be built (#37). Until then this says so instead of
              answering a tap with nothing. */}
          <View
            accessibilityLabel="Finalizar compra: ainda não disponível"
            accessibilityState={{ disabled: true }}
            style={styles.finishAction}
          >
            <Text style={styles.finishActionLabel}>Finalizar compra</Text>
            <Text style={styles.finishActionNote}>em breve</Text>
          </View>
        </View>
      ) : null}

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
    paddingHorizontal: spacing.xl,
  },
  emptyGhost: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  emptyGhostLabel: {
    color: colors.brand.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
    textDecorationLine: 'underline',
  },
  actionBar: {
    backgroundColor: colors.surface.canvas,
    borderTopColor: colors.border.subtle,
    borderTopWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
  },
  addAction: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderRadius: radii.lg,
    flexDirection: 'row',
    gap: spacing.xs,
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: spacing.lg,
  },
  addActionLabel: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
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
    flex: 1,
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.subtle,
    borderWidth: borderWidths.thin,
    borderRadius: radii.lg,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    minHeight: 52,
  },
  finishActionLabel: {
    color: colors.text.subtle,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.loose,
  },
  finishActionNote: {
    color: colors.text.label,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  pressed: { opacity: 0.85 },
});
