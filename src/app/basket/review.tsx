import Ionicons from '@react-native-vector-icons/ionicons';
import { isAxiosError } from 'axios';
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
import { Button } from '@/components/ui/shared';
import {
  listMeasurementUnits,
  type MeasurementUnit,
} from '@/services/domains/referenceData';
import {
  completeSession,
  getActiveSession,
  type CartItem,
  type CompleteSessionConflict,
  type ShoppingSession,
} from '@/services/domains/shopping';
import { colors } from '@/theme/colors';
import { borderWidths, shadows, spacing, typography } from '@/theme/tokens';
import { describeRequestError } from '@/utils/errors/describeRequestError';
import { formatCurrencyBRL, formatStoredDecimal } from '@/utils/format/number';

const CONFLICT_MESSAGES: Record<
  Exclude<CompleteSessionConflict, 'SHOPPING_SESSION_NOT_ACTIVE'>,
  string
> = {
  EMPTY_CART: 'Sua cesta está vazia. Adicione itens antes de finalizar.',
  CATALOG_ITEM_UNAVAILABLE:
    'Um item do carrinho não está mais disponível. Volte ao carrinho e ajuste o item.',
};

/** The conflict code a 409 carries in its body, when it is one we know. */
function conflictOf(error: unknown): CompleteSessionConflict | null {
  if (!isAxiosError(error) || error.response?.status !== 409) return null;

  const code: unknown = error.response.data?.code;

  return code === 'EMPTY_CART' ||
    code === 'SHOPPING_SESSION_NOT_ACTIVE' ||
    code === 'CATALOG_ITEM_UNAVAILABLE'
    ? code
    : null;
}

function describeAmount(item: CartItem, units: MeasurementUnit[]): string {
  const symbol =
    units.find((unit) => unit.code === item.unit)?.symbol ??
    item.unit.toLowerCase();

  return `${formatStoredDecimal(item.quantity)} ${symbol}`;
}

export default function ReviewScreen() {
  const router = useRouter();
  const [session, setSession] = useState<ShoppingSession | null>(null);
  const [units, setUnits] = useState<MeasurementUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string>();
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState<string>();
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

      if (!isActive()) return;

      setUnits(loadedUnits);
      setSession(loadedSession);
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

  const finish = async () => {
    if (!session || isFinishing.current) return;

    isFinishing.current = true;
    setFinishing(true);
    setFinishError(undefined);

    try {
      const purchase = await completeSession(session.id);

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
    <SafeAreaView edges={['top']} style={styles.screen}>
      <EntryHeader
        onBack={() => router.back()}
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

            {/* TODO(backend): the planned-list checklist needs a session started from a shoppingListId, which the API rejects today (SHOPPING_LISTS_NOT_SUPPORTED). */}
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

            <Button
              fullWidth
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
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.backLink,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.backLabel}>Voltar ao carrinho</Text>
          </Pressable>
        )}
      </ScrollView>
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
