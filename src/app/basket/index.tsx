import Ionicons from '@react-native-vector-icons/ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import ChevronRightIcon from '@assets/svg/basket/chevron-right.svg';
import PlusIcon from '@assets/svg/basket/plus.svg';
import {
  BudgetHeader,
  BudgetSheet,
  CartItemCard,
  CartItemEditSheet,
  EntryHeader,
} from '@/components/ui/basket';
import { ChecklistSheet } from '@/components/ui/basket/ChecklistSheet';
import { AdSlot } from '@/components/ui/ads';
import { Skeleton } from '@/components/ui/shared';
import type { MeasurementUnit } from '@/services/domains/referenceData';
import {
  type CartItem,
  type ChecklistItem,
  type ChecklistStatus,
  type CartSummary,
  type ShoppingSession,
  type UpdateCartItemInput,
} from '@/services/domains/shopping';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import { describeRequestError } from '@/utils/errors/describeRequestError';
import { requestErrorCode } from '@/utils/errors/requestErrorCode';
import { compareCartLine } from '@/utils/compare/compareCartLine';
import { checklistProgress } from '@/utils/shopping/checklist';
import { goBack } from '@/utils/navigation/goBack';
import {
  listMeasurementUnits,
  discardChange,
  getSessionChangeCounts,
  getActiveSessionView,
  listUnsyncedChanges,
  removeCartItem,
  retryUnsynced,
  startSession,
  syncNow,
  updateBudget,
  updateCartItem,
  updateChecklistStatus,
  type UnsyncedChange,
  type SessionChangeCounts,
} from '@/services/offline/shoppingRepository';
import { UnsyncedChangesSheet } from '@/components/ui/basket/UnsyncedChangesSheet';
import type { PendingMark } from '@/services/offline/sessionOverlay';
import { OfflineStatusBar } from '@/components/ui/basket/OfflineStatusBar';
import { useOfflineStatus } from '@/hooks/useOfflineStatus';

export default function BasketScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [session, setSession] = useState<ShoppingSession | null>(null);
  const [units, setUnits] = useState<MeasurementUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();
  const [editing, setEditing] = useState<CartItem | null>(null);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);
  /** The planned item whose mark is on its way to the server. */
  const [savingChecklistId, setSavingChecklistId] = useState<string>();
  const [checklistError, setChecklistError] = useState<string>();
  /** Lines whose change the server does not have yet, or has refused. */
  const [marks, setMarks] = useState<Record<string, PendingMark>>({});
  const [sessionChanges, setSessionChanges] = useState<SessionChangeCounts>({
    pending: 0,
    notSynced: 0,
  });
  /** The refused changes, while their sheet is open. */
  const [unsynced, setUnsynced] = useState<UnsyncedChange[] | null>(null);
  const [resolving, setResolving] = useState(false);

  /**
   * Every change refetches the session, because the server owns the totals and
   * the story requires what is shown to match what it answers.
   */
  const reload = useCallback(async () => {
    setErrorMessage(undefined);

    try {
      const view = await getActiveSessionView();
      const changes = view.session
        ? await getSessionChangeCounts(view.session.id)
        : { pending: 0, notSynced: 0 };

      setSession(view.session);
      setMarks(view.overlay.items);
      setSessionChanges(changes);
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
          // Opening the cart is one of the moments the queue is sent.
          void syncNow().catch(() => undefined);

          const [loadedUnits, view] = await Promise.all([
            listMeasurementUnits(),
            getActiveSessionView(),
          ]);
          const changes = view.session
            ? await getSessionChangeCounts(view.session.id)
            : { pending: 0, notSynced: 0 };

          if (!active) return;

          setUnits(loadedUnits);
          setSession(view.session);
          setMarks(view.overlay.items);
          setSessionChanges(changes);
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

  // A delivered or refused change moves the queue, and the cart on screen is
  // the device's copy of it, so it is read again.
  const { status: offline, justSynced } = useOfflineStatus(() => {
    void reload();
  });

  const review = async () => {
    try {
      setUnsynced(await listUnsyncedChanges(session?.id));
    } catch (error) {
      setErrorMessage(
        describeRequestError(error, {
          fallback: 'Não foi possível carregar as alterações não aceitas.',
        }),
      );
    }
  };

  const retry = async () => {
    setResolving(true);

    try {
      await retryUnsynced(session?.id);
      setUnsynced(null);
      await reload();
    } catch (error) {
      setErrorMessage(
        describeRequestError(error, {
          fallback: 'Não foi possível reenviar as alterações.',
        }),
      );
    } finally {
      setResolving(false);
    }
  };

  const discard = async (change: UnsyncedChange) => {
    setResolving(true);

    try {
      await discardChange(change.opId);

      const left = await listUnsyncedChanges(session?.id);

      // Nothing left to decide: the sheet has done its job.
      setUnsynced(left.length > 0 ? left : null);
      await reload();
    } catch (error) {
      setErrorMessage(
        describeRequestError(error, {
          fallback: 'Não foi possível descartar a alteração.',
        }),
      );
    } finally {
      setResolving(false);
    }
  };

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
            409: 'A compra mudou enquanto você editava. Recarregue e tente novamente.',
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
   * The mark shows at once and the server's answer replaces it; a refusal
   * puts it back and says why.
   */
  const setChecklistStatus = async (
    item: ChecklistItem,
    status: ChecklistStatus,
  ) => {
    if (!session) return;

    const before = session;

    setChecklistError(undefined);
    setSavingChecklistId(item.id);
    setSession({
      ...session,
      checklist: session.checklist?.map((entry) =>
        entry.id === item.id ? { ...entry, status } : entry,
      ),
    });

    try {
      setSession(await updateChecklistStatus(session.id, item.id, status));
    } catch (error) {
      setSession(before);
      setChecklistError(
        requestErrorCode(error) === 'CHECKLIST_ITEM_HAS_ACTIVE_CART_ITEMS'
          ? 'Este item já está no carrinho. Remova-o do carrinho antes de pular.'
          : describeRequestError(error, {
              fallback: 'Não foi possível atualizar a lista. Tente novamente.',
            }),
      );
    } finally {
      setSavingChecklistId(undefined);
    }
  };

  /** Buys a planned item: the add screen opens bound to it. */
  const addFor = (item: ChecklistItem) => {
    setChecklistOpen(false);
    router.push({
      pathname: '/basket/add-item',
      params: { listItem: item.id },
    });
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
  // Completing records the purchase on the server, so it needs the connection
  // and every change of the trip already there; the receipt would leave a
  // queued one out.
  let finishBlocked: string | undefined;

  if (offline?.connectivity === 'offline') {
    finishBlocked = 'Para finalizar a compra, é preciso estar conectado.';
  } else if (sessionChanges.pending > 0) {
    finishBlocked = 'Aguarde o envio das alterações para finalizar a compra.';
  } else if (sessionChanges.notSynced > 0) {
    finishBlocked = 'Revise as alterações não aceitas para finalizar a compra.';
  }
  const progress = session ? checklistProgress(session) : null;
  // Before the first item there is no session, and so no summary to show.
  const summary: CartSummary = session?.summary ?? {
    itemCount: 0,
    totalAmount: '0.00',
    overBudget: false,
  };

  return (
    <SafeAreaView
      // The header paints the top. At the bottom the action bar runs under
      // the navigation bar in its own colour; without it, the page does.
      edges={items.length > 0 ? [] : ['bottom']}
      style={styles.screen}
    >
      <EntryHeader
        // Where back leads depends on how the cart was reached, so the
        // label names the move rather than a destination it cannot promise.
        backLabel="Voltar"
        onBack={() => goBack('/home')}
        subtitle="acompanhe o seu total"
        title="Compra atual"
      />

      <OfflineStatusBar
        justSynced={justSynced}
        onReview={() => void review()}
        status={offline}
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
          {progress ? (
            <Pressable
              accessibilityHint="Abre o checklist da lista"
              accessibilityLabel={`Lista: ${progress.checked} de ${progress.total} coletados`}
              accessibilityRole="button"
              onPress={() => setChecklistOpen(true)}
              style={({ pressed }) => [
                styles.listPill,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                color={colors.brand.primary}
                name="list-outline"
                size={16}
              />
              <Text style={styles.listPillLabel}>
                {`Lista ${progress.checked}/${progress.total}`}
              </Text>
            </Pressable>
          ) : null}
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
                  {progress
                    ? 'Adicione itens escaneando o código de barras ou consultando seu checklist de compras.'
                    : 'Leia o código de barras, busque pelo nome ou traga os itens de uma lista pronta.'}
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
                  accessibilityLabel={
                    progress ? 'Ver checklist' : 'Trazer de uma lista'
                  }
                  accessibilityRole="button"
                  onPress={() =>
                    progress ? setChecklistOpen(true) : router.push('/lists')
                  }
                  style={({ pressed }) => [
                    styles.emptyGhost,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.emptyGhostLabel}>
                    {progress ? 'Ver checklist' : 'Trazer de uma lista'}
                  </Text>
                </Pressable>

                <AdSlot slot="emptyCart" />
              </View>
            ) : (
              items.map((item) => (
                <CartItemCard
                  busy={busy}
                  fromList={Boolean(item.sessionListItemId)}
                  item={item}
                  key={item.id}
                  onCompare={() =>
                    session &&
                    compareCartLine(item, session.id, () =>
                      router.push('/basket/add-item'),
                    )
                  }
                  onEdit={() => setEditing(item)}
                  onRemove={() => void remove(item)}
                  syncMark={marks[item.id]}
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
        <View
          style={[
            styles.actionBar,
            { paddingBottom: spacing.lg + insets.bottom },
          ]}
          testID="basket-actions"
        >
          {finishBlocked ? (
            <Text style={styles.finishBlocked}>{finishBlocked}</Text>
          ) : null}
          {sessionChanges.notSynced > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void review()}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Text style={styles.finishBlockedLink}>
                Revisar alterações não aceitas
              </Text>
            </Pressable>
          ) : null}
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
          <Pressable
            accessibilityHint={finishBlocked}
            accessibilityLabel="Finalizar compra"
            accessibilityRole="button"
            accessibilityState={{ disabled: Boolean(finishBlocked) }}
            disabled={Boolean(finishBlocked)}
            onPress={() => router.push('/basket/review')}
            style={({ pressed }) => [
              styles.finishAction,
              finishBlocked ? styles.disabled : null,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.finishActionLabel}>Finalizar compra</Text>
            <ChevronRightIcon />
          </Pressable>
        </View>
      ) : null}

      <UnsyncedChangesSheet
        busy={resolving}
        changes={unsynced ?? []}
        onClose={() => setUnsynced(null)}
        onDiscard={(change) => void discard(change)}
        onRetry={() => void retry()}
        visible={unsynced !== null}
      />

      <ChecklistSheet
        cart={items}
        checklist={session?.checklist ?? []}
        errorMessage={checklistError}
        listName={session?.shoppingListName}
        onAddFor={addFor}
        onClose={() => {
          setChecklistOpen(false);
          setChecklistError(undefined);
        }}
        onSetStatus={(item, status) => void setChecklistStatus(item, status)}
        savingId={savingChecklistId}
        units={units}
        visible={checklistOpen}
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

  heading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  listPill: {
    alignItems: 'center',
    backgroundColor: colors.surface.info,
    borderColor: colors.border.info,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  listPillLabel: {
    color: colors.brand.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
  },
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
    // A little lower than the list heading, so the empty state reads as the
    // middle of the cart rather than a line under its title.
    paddingBottom: spacing['3xl'],
    paddingTop: spacing['4xl'] + spacing.lg,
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
    flexWrap: 'wrap',
    gap: spacing.sm,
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
  disabled: { opacity: 0.6 },
  // A line of its own above both actions, saying why one of them waits.
  finishBlocked: {
    color: colors.text.subtle,
    flexBasis: '100%',
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.semibold,
    lineHeight: typography.lineHeight.caption,
    textAlign: 'center',
  },
  finishBlockedLink: {
    color: colors.brand.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
    textDecorationLine: 'underline',
    textAlign: 'center',
  },
});
