import Ionicons from '@react-native-vector-icons/ionicons';
import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EntryHeader, PurchaseTotalCard } from '@/components/ui/basket';
import { UnsyncedChangesSheet } from '@/components/ui/basket/UnsyncedChangesSheet';
import { Button } from '@/components/ui/shared';
import {
  homeActiveSessionKey,
  homeRecentPurchasesKey,
} from '@/services/domains/homeQueries';
import { invalidateHistory } from '@/services/domains/historyQueries';
import { type MeasurementUnit } from '@/services/domains/referenceData';
import {
  type CartItem,
  type CompleteSessionConflict,
  type ShoppingSession,
} from '@/services/domains/shopping';
import { colors } from '@/theme/colors';
import {
  borderWidths,
  radii,
  shadows,
  spacing,
  typography,
} from '@/theme/tokens';
import { describeRequestError } from '@/utils/errors/describeRequestError';
import { requestErrorCode } from '@/utils/errors/requestErrorCode';
import { formatLineAmount } from '@/utils/format/lineAmount';
import { formatCurrencyBRL } from '@/utils/format/number';
import { goBack } from '@/utils/navigation/goBack';
import { checklistProgress, leftOut } from '@/utils/shopping/checklist';
import {
  completeSession,
  discardChange,
  getSessionChangeCounts,
  getActiveSession,
  listUnsyncedChanges,
  listMeasurementUnits,
  PendingChangesError,
  retryUnsynced,
  type SessionChangeCounts,
  type UnsyncedChange,
} from '@/services/offline/shoppingRepository';
import { useOfflineStatus } from '@/hooks/useOfflineStatus';

const CONFLICT_MESSAGES: Record<
  Exclude<CompleteSessionConflict, 'SHOPPING_SESSION_NOT_ACTIVE'>,
  string
> = {
  EMPTY_CART: 'Sua cesta está vazia. Adicione itens antes de finalizar.',
  CATALOG_ITEM_UNAVAILABLE:
    'Um item do carrinho não está mais disponível. Volte ao carrinho e ajuste o item.',
};

/** The conflict code the answer carries, when it is one we know. */
function conflictOf(error: unknown): CompleteSessionConflict | null {
  const code = requestErrorCode(error);

  return code === 'EMPTY_CART' ||
    code === 'SHOPPING_SESSION_NOT_ACTIVE' ||
    code === 'CATALOG_ITEM_UNAVAILABLE'
    ? code
    : null;
}

function describeAmount(item: CartItem, units: MeasurementUnit[]): string {
  return formatLineAmount(
    item,
    (code) =>
      units.find((unit) => unit.code === code)?.symbol ?? code.toLowerCase(),
  );
}

/** Items left out shown before the shopper asks for the rest. */
const LEFT_OUT_PREVIEW = 3;

/**
 * The list the purchase started from, at the last moment it can still help:
 * how much of it is in the cart, and what was left out. Finishing is never
 * held back by it, so a long list shows its first few and keeps the rest a
 * tap away rather than between the shopper and the button.
 */
function ListReview({
  session,
  onPick,
}: {
  session: ShoppingSession;
  onPick: (itemId: string) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const progress = checklistProgress(session);

  if (!progress) return null;

  const missing = leftOut(session);
  const shown = showAll ? missing : missing.slice(0, LEFT_OUT_PREVIEW);
  const hidden = missing.length - LEFT_OUT_PREVIEW;

  return (
    <View style={styles.listReview}>
      <Text style={styles.eyebrow}>Sua lista</Text>
      <Text style={styles.listSummary}>
        {`${progress.inCart} de ${progress.total} ${progress.total === 1 ? 'item' : 'itens'} da lista no carrinho`}
      </Text>
      {missing.length > 0 ? (
        <View style={styles.leftOut}>
          <Text style={styles.leftOutTitle}>Ficaram de fora</Text>
          {shown.map((item) => (
            <View key={item.id} style={styles.leftOutRow}>
              <Text numberOfLines={1} style={styles.leftOutName}>
                {item.name}
              </Text>
              <Pressable
                accessibilityLabel={`Pegar agora: ${item.name}`}
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => onPick(item.id)}
                style={({ pressed }) => [
                  styles.pickNow,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.pickNowLabel}>Pegar agora</Text>
              </Pressable>
            </View>
          ))}
          {hidden > 0 ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => setShowAll((all) => !all)}
              style={({ pressed }) => [
                styles.moreLeftOut,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.moreLeftOutLabel}>
                {showAll ? 'Ver menos' : `Ver todos os ${missing.length} itens`}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export default function ReviewScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [session, setSession] = useState<ShoppingSession | null>(null);
  const [units, setUnits] = useState<MeasurementUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string>();
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState<string>();
  const [sessionChanges, setSessionChanges] = useState<SessionChangeCounts>({
    pending: 0,
    notSynced: 0,
  });
  const [unsynced, setUnsynced] = useState<UnsyncedChange[] | null>(null);
  const [resolving, setResolving] = useState(false);
  const isFinishing = useRef(false);

  /** `isActive` lets a load the screen has since left drop its answer. */
  const load = useCallback(async (isActive: () => boolean = () => true) => {
    setLoading(true);
    setLoadError(undefined);

    try {
      const [loadedUnits, loadedSession] = await Promise.all([
        listMeasurementUnits(),
        getActiveSession(),
      ]);
      const changes = loadedSession
        ? await getSessionChangeCounts(loadedSession.id)
        : { pending: 0, notSynced: 0 };

      if (!isActive()) return;

      setUnits(loadedUnits);
      setSession(loadedSession);
      setSessionChanges(changes);
    } catch (error) {
      if (!isActive()) return;

      setLoadError(
        describeRequestError(error, {
          fallback: 'Não foi possível carregar a compra. Tente novamente.',
        }),
      );
    } finally {
      if (isActive()) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      void load(() => active);

      return () => {
        active = false;
      };
    }, [load]),
  );

  const refreshSessionChanges = useCallback(async () => {
    if (!session) return;

    try {
      setSessionChanges(await getSessionChangeCounts(session.id));
    } catch (error) {
      setFinishError(
        describeRequestError(error, {
          fallback: 'Não foi possível verificar as alterações da compra.',
        }),
      );
    }
  }, [session]);

  useOfflineStatus(() => {
    void refreshSessionChanges();
  });

  const reviewUnsynced = async () => {
    if (!session) return;

    try {
      setUnsynced(await listUnsyncedChanges(session.id));
    } catch (error) {
      setFinishError(
        describeRequestError(error, {
          fallback: 'Não foi possível carregar as alterações não aceitas.',
        }),
      );
    }
  };

  const retry = async () => {
    if (!session) return;

    setResolving(true);

    try {
      await retryUnsynced(session.id);
      setUnsynced(null);
    } catch (error) {
      setFinishError(
        describeRequestError(error, {
          fallback: 'Não foi possível reenviar as alterações.',
        }),
      );
    } finally {
      setResolving(false);
      await refreshSessionChanges();
    }
  };

  const discard = async (change: UnsyncedChange) => {
    setResolving(true);

    try {
      await discardChange(change.opId);
      if (session) {
        const remaining = await listUnsyncedChanges(session.id);

        setUnsynced(remaining.length > 0 ? remaining : null);
      }
    } catch (error) {
      setFinishError(
        describeRequestError(error, {
          fallback: 'Não foi possível descartar a alteração.',
        }),
      );
    } finally {
      setResolving(false);
      await refreshSessionChanges();
    }
  };

  const finish = async () => {
    if (!session || isFinishing.current) return;

    isFinishing.current = true;
    setFinishing(true);
    setFinishError(undefined);

    try {
      const changes = await getSessionChangeCounts(session.id);

      setSessionChanges(changes);

      if (changes.pending > 0) {
        setFinishError(
          'Aguarde o envio das alterações para finalizar a compra.',
        );

        return;
      }

      if (changes.notSynced > 0) {
        setFinishError(
          'Revise as alterações não aceitas para finalizar a compra.',
        );
        setUnsynced(await listUnsyncedChanges(session.id));

        return;
      }

      const purchase = await completeSession(session.id);

      // The trip is over: the home screen must not offer to resume it, and
      // lists it among the recent purchases instead.
      queryClient.setQueryData(homeActiveSessionKey, null);
      void queryClient.invalidateQueries({ queryKey: homeRecentPurchasesKey });
      void invalidateHistory(queryClient);
      router.replace({
        pathname: '/basket/completed',
        params: {
          purchaseId: purchase.id,
          totalAmount: purchase.totalAmount,
          budgetAmount: purchase.budgetAmount ?? undefined,
          remainingAmount: purchase.remainingAmount ?? undefined,
          lineCount: String(purchase.lineCount),
        },
      });
    } catch (error) {
      const conflict = conflictOf(error);

      // Cancelled or finished elsewhere: there is nothing left to review.
      if (conflict === 'SHOPPING_SESSION_NOT_ACTIVE') {
        router.replace('/home');
        return;
      }

      // The receipt would leave out changes still on their way to the server.
      if (error instanceof PendingChangesError) {
        setFinishError(
          'Há alterações da compra que ainda não foram resolvidas. Revise ou aguarde a sincronização.',
        );
        await refreshSessionChanges();
        return;
      }

      setFinishError(
        conflict
          ? CONFLICT_MESSAGES[conflict]
          : describeRequestError(error, {
              fallback: 'Não foi possível finalizar a compra. Tente novamente.',
            }),
      );
    } finally {
      isFinishing.current = false;
      setFinishing(false);
    }
  };

  const items = session?.items ?? [];

  return (
    <SafeAreaView
      // The header paints the top; the page's own colour runs under the
      // navigation bar.
      edges={['bottom']}
      style={styles.screen}
    >
      <EntryHeader
        onBack={() => goBack('/basket')}
        subtitle="confira antes de fechar"
        title="Revisar e finalizar"
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <ActivityIndicator color={colors.brand.secondary} />
        ) : loadError ? (
          <View style={styles.centered}>
            <Text accessibilityRole="alert" style={styles.error}>
              {loadError}
            </Text>
            <Button
              onPress={() => void load()}
              title="Tentar novamente"
              variant="secondary"
            />
          </View>
        ) : !session || items.length === 0 ? (
          <View style={styles.centered}>
            <Text style={styles.emptyTitle}>Seu carrinho está vazio</Text>
            <Text style={styles.emptyBody}>
              Adicione itens ao carrinho antes de finalizar a compra.
            </Text>
          </View>
        ) : (
          <>
            <PurchaseTotalCard
              budgetAmount={session.budgetAmount}
              summary={session.summary}
            />

            <ListReview
              onPick={(itemId) =>
                router.push({
                  pathname: '/basket/add-item',
                  params: { listItem: itemId },
                })
              }
              session={session}
            />

            <View>
              <Text style={styles.eyebrow}>Itens da compra</Text>
              {items.map((item) => (
                <View key={item.id} style={styles.itemRow}>
                  <View style={styles.itemCopy}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.itemAmount}>
                      {describeAmount(item, units)}
                    </Text>
                  </View>
                  <Text style={styles.itemTotal}>
                    {formatCurrencyBRL(Number(item.lineTotal))}
                  </Text>
                </View>
              ))}
            </View>

            {finishError ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {finishError}
              </Text>
            ) : null}

            {sessionChanges.pending > 0 ? (
              <Text style={styles.pendingChanges}>
                Aguarde o envio das alterações para finalizar a compra.
              </Text>
            ) : null}

            {sessionChanges.notSynced > 0 ? (
              <Button
                onPress={() => void reviewUnsynced()}
                title="Revisar alterações não aceitas"
                variant="secondary"
              />
            ) : null}

            <Button
              fullWidth
              disabled={
                finishing ||
                sessionChanges.pending > 0 ||
                sessionChanges.notSynced > 0
              }
              loading={finishing}
              onPress={() => void finish()}
              size="large"
              style={styles.finish}
              title="Finalizar compra"
              trailing={
                <Ionicons
                  color={colors.text.primary}
                  name="chevron-forward"
                  size={18}
                />
              }
              variant="accent"
            />
          </>
        )}

        {loading ? null : (
          <Pressable
            accessibilityRole="button"
            disabled={finishing}
            hitSlop={8}
            onPress={() => goBack('/basket')}
            style={({ pressed }) => [
              styles.backLink,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.backLabel}>Voltar ao carrinho</Text>
          </Pressable>
        )}
      </ScrollView>

      <UnsyncedChangesSheet
        busy={resolving}
        changes={unsynced ?? []}
        onClose={() => setUnsynced(null)}
        onDiscard={(change) => void discard(change)}
        onRetry={() => void retry()}
        visible={unsynced !== null}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface.canvas, flex: 1 },
  content: {
    gap: spacing.xl,
    paddingBottom: spacing['4xl'],
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
  },
  centered: {
    alignItems: 'center',
    gap: spacing.md,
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
  listReview: { gap: spacing.sm },
  listSummary: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
  },
  leftOut: {
    backgroundColor: colors.surface.info,
    borderColor: colors.border.info,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    gap: spacing.xs,
    padding: spacing.md,
  },
  leftOutTitle: {
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
  },
  leftOutRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
    minHeight: 44,
  },
  leftOutName: {
    color: colors.text.primary,
    flex: 1,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  moreLeftOut: { alignSelf: 'flex-start', paddingVertical: spacing.sm },
  moreLeftOutLabel: {
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
    textDecorationLine: 'underline',
  },
  pickNow: {
    backgroundColor: colors.brand.primary,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  pickNowLabel: {
    color: colors.text.inverse,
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
    marginBottom: spacing.xs,
    textTransform: 'uppercase',
  },
  itemRow: {
    alignItems: 'center',
    borderBottomColor: colors.border.default,
    borderBottomWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  itemCopy: { flex: 1, gap: 2 },
  itemName: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
  },
  itemAmount: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  itemTotal: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.meta,
    fontWeight: typography.weight.heavy,
  },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    textAlign: 'center',
  },
  pendingChanges: {
    color: colors.text.label,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    textAlign: 'center',
  },
  finish: shadows.action,
  backLink: { alignSelf: 'center' },
  backLabel: {
    color: colors.text.secondary,
    fontFamily: typography.family.display,
    fontSize: typography.size.meta,
    fontWeight: typography.weight.heavy,
    textDecorationLine: 'underline',
  },
  pressed: { opacity: 0.65 },
});
