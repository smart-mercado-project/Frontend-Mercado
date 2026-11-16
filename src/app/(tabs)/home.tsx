import Ionicons from '@react-native-vector-icons/ionicons';
import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
  type Href,
} from 'expo-router';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { BrandMark, HeaderFrame } from '@/components/ui/basket/EntryHeader';
import { AdSlot } from '@/components/ui/ads';
import { StartPurchaseSheet } from '@/components/ui/purchase/StartPurchaseSheet';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  SectionHeader,
} from '@/components/ui/shared';
import { useLabelReadingSupport } from '@/hooks/useLabelReadingSupport';
import { useProfile } from '@/hooks/useProfile';
import { updateProduceModel } from '@/services/device/produceModel';
import {
  useActiveSession,
  useCancelSession,
  useRecentPurchases,
} from '@/services/domains/homeQueries';
import type {
  PurchaseResponse,
  ShoppingSession,
} from '@/services/domains/shopping';
import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';
import { describeRequestError } from '@/utils/errors/describeRequestError';
import { formatDay } from '@/utils/format/date';
import { formatBRL } from '@/utils/format/money';
import { checklistProgress } from '@/utils/shopping/checklist';

type IconName = ComponentProps<typeof Ionicons>['name'];

/**
 * A shortcut on Home. The history action opens the purchase ledger directly.
 */
type QuickAction = {
  id: string;
  label: string;
  icon: IconName;
  onPress?: () => void;
};

// The API sends money as strings. Anything unreadable becomes 0.
function toAmount(value: string | undefined | null): number {
  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : 0;
}

/** The first name the profile carries, if any: Home greets, it does not file. */
function firstName(name: string | undefined): string | undefined {
  return name?.trim().split(/\s+/)[0] || undefined;
}

function Header() {
  return (
    <HeaderFrame>
      <View style={styles.brand}>
        <BrandMark inline />
        <Text accessibilityRole="header" style={styles.brandName}>
          Mercadô
        </Text>
      </View>
    </HeaderFrame>
  );
}

// Placeholder for the 3D basket illustration from the prototype.
function BasketOrb() {
  return (
    <View style={styles.orb}>
      <Ionicons name="basket" size={32} color={colors.gold.champagne} />
    </View>
  );
}

function ProgressBar({ percent, over }: { percent: number; over: boolean }) {
  const width = Math.min(100, percent);

  return (
    <View
      accessibilityLabel={`${percent}% do teto consumido`}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: width }}
      style={styles.track}
    >
      <View
        style={[
          styles.fill,
          {
            width: `${width}%`,
            backgroundColor: over
              ? colors.status.danger
              : colors.brand.secondary,
          },
        ]}
      />
    </View>
  );
}

// Shows what the API calculated (totals, percent, remaining) instead of
// recomputing it, so Home always matches the cart.
function ActivePurchaseCard({
  session,
  onResume,
  onCancel,
  cancelling,
}: {
  session: ShoppingSession;
  onResume: () => void;
  onCancel: () => void;
  cancelling: boolean;
}) {
  const { summary } = session;
  const spent = toAmount(summary.totalAmount);
  const limit = toAmount(session.budgetAmount);
  const hasLimit = limit > 0;
  const percent = Math.round(summary.budgetUsedPercent ?? 0);
  const over = summary.overBudget;
  const remaining = toAmount(summary.remainingAmount);
  const itemsLabel = `${summary.itemCount} ${summary.itemCount === 1 ? 'item' : 'itens'}`;
  const list = checklistProgress(session);

  return (
    <Card padding="large">
      <View style={styles.cardStack}>
        <View style={styles.rowBetween}>
          <Text style={styles.eyebrow}>EM ANDAMENTO</Text>
          <View style={styles.badges}>
            {list ? (
              <Badge label={`Lista ${list.checked}/${list.total}`} />
            ) : null}
            <Badge label={itemsLabel} />
          </View>
        </View>
        <View style={styles.rowBetween}>
          <View style={styles.flex}>
            <Text style={styles.cardTitle}>Compra atual</Text>
            <Text style={[styles.caption, styles.gapTop]}>Gasto até agora</Text>
            <Text style={styles.bigAmount}>{formatBRL(spent)}</Text>
            <Text style={styles.caption}>
              {hasLimit ? (
                <>
                  do teto de <Text style={styles.bold}>{formatBRL(limit)}</Text>
                </>
              ) : (
                'Sem teto de gastos definido'
              )}
            </Text>
          </View>
          <BasketOrb />
        </View>
        {hasLimit ? (
          <>
            <ProgressBar percent={percent} over={over} />
            <View style={styles.rowBetween}>
              <Text style={styles.caption}>{percent}% consumido</Text>
              <Text style={[styles.caption, over && styles.danger]}>
                {over
                  ? `${formatBRL(Math.abs(remaining))} acima do teto`
                  : `${formatBRL(remaining)} restante`}
              </Text>
            </View>
          </>
        ) : null}
        <Button
          title="Continuar compra"
          size="large"
          fullWidth
          onPress={onResume}
        />
        <Pressable
          accessibilityLabel="Cancelar compra"
          accessibilityRole="button"
          accessibilityState={{ busy: cancelling, disabled: cancelling }}
          disabled={cancelling}
          hitSlop={8}
          onPress={onCancel}
          style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
        >
          <Text style={styles.cancelLabel}>
            {cancelling ? 'Cancelando...' : 'Cancelar compra'}
          </Text>
        </Pressable>
      </View>
    </Card>
  );
}

function PlanningCard({
  defaultBudget,
  onStart,
}: {
  /** The ceiling the profile keeps, which the start sheet begins from. */
  defaultBudget?: string;
  onStart: () => void;
}) {
  const budget = toAmount(defaultBudget);

  return (
    <Card padding="large">
      <View style={styles.cardStack}>
        <Text style={styles.eyebrow}>PLANEJAMENTO</Text>
        <View style={styles.rowBetween}>
          <View style={styles.flex}>
            <Text style={styles.cardTitle}>Iniciar nova compra</Text>
            <Text style={[styles.caption, styles.gapTop]}>
              Defina seu teto de gastos e acompanhe cada item no carrinho em
              tempo real.
            </Text>
          </View>
          <BasketOrb />
        </View>
        <View style={styles.budgetRow}>
          <Text style={styles.caption}>
            {budget > 0 ? 'Teto padrão:' : 'Sem teto padrão'}
          </Text>
          {budget > 0 ? (
            <Text style={styles.budgetAmount}>{formatBRL(budget)}</Text>
          ) : null}
        </View>
        <Button
          title="Definir ponto de partida"
          size="large"
          fullWidth
          onPress={onStart}
        />
      </View>
    </Card>
  );
}

function LoadingCard() {
  return (
    <Card padding="large">
      <View
        accessibilityLabel="Carregando sua compra"
        style={styles.loadingBox}
      >
        <ActivityIndicator color={colors.brand.primary} />
        <Text style={styles.caption}>Carregando sua compra...</Text>
      </View>
    </Card>
  );
}

function ErrorCard({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <Card padding="large">
      <EmptyState
        title="Não foi possível carregar sua compra"
        description={
          describeRequestError(error, {
            fallback: 'Tente novamente em instantes.',
          }) ?? 'Tente novamente em instantes.'
        }
        actionLabel="Tentar novamente"
        onAction={onRetry}
      />
    </Card>
  );
}

function QuickActions({ actions }: { actions: QuickAction[] }) {
  return (
    <View style={styles.section}>
      <SectionHeader title="Ações rápidas" />
      <View style={styles.grid}>
        {actions.map((action) => (
          <Card
            key={action.id}
            variant="muted"
            onPress={action.onPress ?? (() => undefined)}
            accessibilityLabel={action.label}
            style={styles.tile}
          >
            <View style={styles.tileContent}>
              <View style={styles.tileIcon}>
                <Ionicons
                  name={action.icon}
                  size={22}
                  color={colors.brand.primary}
                />
              </View>
              <Text style={styles.tileLabel}>{action.label}</Text>
            </View>
          </Card>
        ))}
      </View>
    </View>
  );
}

/**
 * The last purchases as the API recorded them. Tapping a purchase opens its
 * receipt in the history screen; the small link beside the title opens the
 * history itself, which a purchase in progress otherwise hides from Home.
 */
function RecentPurchases({
  purchases,
  onOpenPurchase,
  onOpenHistory,
}: {
  purchases: PurchaseResponse[];
  onOpenPurchase: (purchaseId: string) => void;
  onOpenHistory: () => void;
}) {
  if (purchases.length === 0) return null;

  return (
    <View style={styles.section}>
      <SectionHeader
        actionLabel="Ver histórico"
        actionSize="small"
        onAction={onOpenHistory}
        title="Compras recentes"
      />
      {purchases.map((purchase) => {
        const remaining =
          purchase.remainingAmount === null
            ? null
            : toAmount(purchase.remainingAmount);
        const items = `${purchase.lineCount} ${purchase.lineCount === 1 ? 'item' : 'itens'}`;

        return (
          <Card
            key={purchase.id}
            variant="muted"
            padding="small"
            accessibilityLabel={`Compra de ${formatDay(purchase.completedAt)}`}
            accessibilityRole="button"
            onPress={() => onOpenPurchase(purchase.id)}
          >
            <View style={styles.rowBetween}>
              <View style={styles.receiptIcon}>
                <Ionicons
                  name="receipt-outline"
                  size={20}
                  color={colors.brand.primary}
                />
              </View>
              <View style={styles.flex}>
                <Text style={styles.cardTitle}>
                  {formatDay(purchase.completedAt)}
                </Text>
                <Text style={styles.caption}>
                  {items}
                  {remaining === null
                    ? ''
                    : remaining < 0
                      ? ' · acima do teto'
                      : ' · dentro do teto'}
                </Text>
              </View>
              <Text style={styles.amount}>
                {formatBRL(toAmount(purchase.totalAmount))}
              </Text>
            </View>
          </Card>
        );
      })}
    </View>
  );
}

/**
 * Home has two faces. Without a purchase open it plans the next one: the
 * default ceiling, the lists, the purchases behind. With one open it leads
 * back into it: adding, reading labels, finishing. Planning stays a tap away
 * in both, so an open purchase never takes a feature away.
 */
export default function HomeScreen() {
  const router = useRouter();
  const { start } = useLocalSearchParams<{ start?: string }>();
  const profile = useProfile();
  const labelSupport = useLabelReadingSupport();
  const recent = useRecentPurchases();
  const cancel = useCancelSession();
  const {
    data: session,
    isPending,
    isError,
    error,
    refetch,
  } = useActiveSession();
  const [sheet, setSheet] = useState<{ listFirst: boolean } | null>(null);
  // Remounts the sheet on each opening, so it starts from the ceiling the
  // profile holds now rather than the one it held when Home first rendered.
  const [sheetKey, setSheetKey] = useState(0);
  const { refetch: refetchRecent } = recent;

  // Home is the first screen after signing in: the produce model is checked
  // here in the background too, so it is often ready before the first Ler.
  useEffect(() => {
    void updateProduceModel();
  }, []);

  // Refetch when Home comes back into focus (for example after leaving the
  // basket), so the summary always shows current API values.
  const hasFocusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (hasFocusedOnce.current) {
        void refetch();
        void refetchRecent();
      }
      hasFocusedOnce.current = true;
    }, [refetch, refetchRecent]),
  );

  const openSheet = (listFirst = false) => {
    setSheetKey((key) => key + 1);
    setSheet({ listFirst });
  };

  // The purchase button of the tab bar lands here with a fresh `start` value
  // when there is nothing to resume; each value opens the sheet once.
  const [handledStart, setHandledStart] = useState<string>();
  if (start && start !== handledStart && session === null) {
    setHandledStart(start);
    setSheetKey((key) => key + 1);
    setSheet({ listFirst: false });
  }

  const go = (href: Href) => () => router.push(href);
  const openBasket = go('/basket');

  const confirmCancel = (current: ShoppingSession) =>
    Alert.alert(
      'Cancelar compra?',
      'Os itens do carrinho não vão para o seu histórico.',
      [
        { text: 'Voltar', style: 'cancel' },
        {
          text: 'Cancelar compra',
          style: 'destructive',
          onPress: () => cancel.mutate(current.id),
        },
      ],
    );

  // After a failed refetch we keep showing the last known purchase. The error
  // card only appears when there is nothing to show.
  const showError = isError && session === undefined;
  const hasPurchase = Boolean(session);

  const planningActions: QuickAction[] = [
    {
      id: 'from-list',
      label: 'Começar por uma lista',
      icon: 'list-outline',
      onPress: () => openSheet(true),
    },
    {
      id: 'history',
      label: 'Histórico de compras',
      icon: 'time-outline',
      onPress: () => router.push('/history'),
    },
    {
      id: 'lists',
      label: 'Minhas listas',
      icon: 'documents-outline',
      onPress: go('/lists'),
    },
    {
      id: 'budget',
      label: 'Teto padrão',
      icon: 'wallet-outline',
      onPress: () => router.navigate('/settings'),
    },
  ];
  const purchaseActions: QuickAction[] = [
    {
      id: 'scan',
      label: 'Escanear produto',
      icon: 'scan-outline',
      onPress: go('/basket/add-item'),
    },
    labelSupport.available
      ? {
          id: 'label',
          label: 'Ler etiqueta',
          icon: 'pricetag-outline',
          onPress: go('/basket/add-item'),
        }
      : {
          id: 'cart',
          label: 'Ver carrinho',
          icon: 'bag-outline',
          onPress: openBasket,
        },
    {
      id: 'finish',
      label: 'Finalizar compra',
      icon: 'checkmark-done-outline',
      onPress: go('/basket/review'),
    },
    {
      id: 'lists',
      label: 'Minhas listas',
      icon: 'documents-outline',
      onPress: go('/lists'),
    },
  ];

  let mainCard;
  if (isPending) {
    mainCard = <LoadingCard />;
  } else if (showError) {
    mainCard = <ErrorCard error={error} onRetry={() => void refetch()} />;
  } else if (session) {
    mainCard = (
      <ActivePurchaseCard
        cancelling={cancel.isPending}
        onCancel={() => confirmCancel(session)}
        onResume={openBasket}
        session={session}
      />
    );
  } else {
    mainCard = (
      <PlanningCard
        defaultBudget={profile.data?.defaultBudgetAmount}
        onStart={() => openSheet()}
      />
    );
  }

  const name = firstName(profile.data?.name);

  return (
    <View style={styles.screen}>
      <Header />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.greeting}>
          <Text style={styles.greetingTitle}>
            {name ? `Olá, ${name}` : 'Olá!'}
          </Text>
          <Text style={styles.caption}>
            {hasPurchase
              ? 'Sua compra está em andamento.'
              : 'Pronto para iniciar uma nova compra?'}
          </Text>
        </View>

        {mainCard}

        {hasPurchase ? null : <AdSlot slot="home" />}

        {cancel.isError ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {describeRequestError(cancel.error, {
              fallback: 'Não foi possível cancelar a compra. Tente novamente.',
            })}
          </Text>
        ) : null}

        {isPending || showError ? null : (
          <QuickActions
            actions={hasPurchase ? purchaseActions : planningActions}
          />
        )}
        <RecentPurchases
          onOpenHistory={() => router.push('/history')}
          purchases={recent.data ?? []}
          onOpenPurchase={(purchaseId) =>
            router.push({
              pathname: '/history',
              params: { purchaseId },
            })
          }
        />
      </ScrollView>

      <StartPurchaseSheet
        initialBudget={profile.data?.defaultBudgetAmount}
        key={sheetKey}
        listFirst={sheet?.listFirst}
        visible={sheet !== null}
        onClose={() => setSheet(null)}
        onStarted={() => {
          setSheet(null);
          openBasket();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface.canvas, flex: 1 },
  brand: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  brandName: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.heavy,
  },
  pressed: { opacity: 0.7 },
  content: {
    gap: spacing.xl,
    padding: spacing.xl,
    paddingBottom: spacing['4xl'],
  },
  greeting: { gap: spacing.xs },
  greetingTitle: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.display,
    fontWeight: typography.weight.heavy,
  },
  section: { gap: spacing.md },
  flex: { flex: 1 },
  cardStack: { gap: spacing.md },
  badges: { flexDirection: 'row', gap: spacing.xs },
  rowBetween: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  eyebrow: {
    color: colors.text.muted,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.5,
  },
  cardTitle: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.bold,
  },
  caption: {
    color: colors.text.muted,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
  },
  gapTop: { marginTop: spacing.xs },
  bold: { color: colors.text.primary, fontWeight: typography.weight.bold },
  danger: { color: colors.status.danger },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  bigAmount: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.display,
    fontWeight: typography.weight.heavy,
  },
  orb: {
    alignItems: 'center',
    backgroundColor: colors.brand.secondary,
    borderRadius: radii.pill,
    height: 72,
    justifyContent: 'center',
    width: 72,
  },
  budgetRow: {
    alignItems: 'center',
    backgroundColor: colors.surface.muted,
    borderRadius: radii.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  budgetAmount: {
    color: colors.brand.secondary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
  },
  cancel: { alignSelf: 'center', paddingVertical: spacing.xs },
  cancelLabel: {
    color: colors.text.muted,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    textDecorationLine: 'underline',
  },
  track: {
    backgroundColor: colors.border.default,
    borderRadius: radii.pill,
    height: 8,
    overflow: 'hidden',
  },
  fill: { borderRadius: radii.pill, height: '100%' },
  loadingBox: {
    alignItems: 'center',
    gap: spacing.md,
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: { flexBasis: '45%', flexGrow: 1, minHeight: 96 },
  tileContent: { alignItems: 'center', gap: spacing.sm },
  tileIcon: {
    alignItems: 'center',
    backgroundColor: colors.border.default,
    borderRadius: radii.pill,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  tileLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.semibold,
    textAlign: 'center',
  },
  receiptIcon: {
    alignItems: 'center',
    backgroundColor: colors.gold.champagne,
    borderRadius: radii.md,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  amount: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
});
