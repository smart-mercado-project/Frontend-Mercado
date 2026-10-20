import Ionicons from '@react-native-vector-icons/ionicons';
import { useRouter } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge, Button, Card, SectionHeader } from '@/components/ui/shared';
import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';

type IconName = ComponentProps<typeof Ionicons>['name'];

type ActivePurchase = {
  spent: number;
  limit: number;
  itemsChecked: number;
  itemsTotal: number;
};
type Offer = {
  title: string;
  brand: string;
  oldPrice: number;
  price: number;
  pricePerKg: number;
};
type RecentPurchase = {
  id: string;
  date: string;
  items: number;
  total: number;
};
type QuickAction = { id: string; label: string; icon: IconName };
type HomeData = {
  userName: string;
  activePurchase: ActivePurchase | null;
  plannedLimit: number;
  offer: Offer | null;
  recentPurchases: RecentPurchase[];
};

// Change this one word to see the three pictures from the prototype:
//   'progress'       = picture 1, purchase in progress
//   'planning'       = picture 2, start a new purchase
//   'planning-offer' = picture 3, start a new purchase + sponsored offer
type Scenario = 'progress' | 'planning' | 'planning-offer';
const SCENARIO: Scenario = 'progress';

// Sample data only. There is no API or storage behind it yet.
function getSampleHomeData(scenario: Scenario): HomeData {
  const offer: Offer = {
    title: 'Café Rituais 100% Arábica',
    brand: '3 Corações',
    oldPrice: 21.9,
    price: 15.9,
    pricePerKg: 31.8,
  };
  const recentPurchases: RecentPurchase[] = [
    { id: 'p1', date: '08 set', items: 23, total: 286.4 },
  ];

  if (scenario === 'progress') {
    return {
      userName: 'Carlos',
      activePurchase: {
        spent: 144.5,
        limit: 300,
        itemsChecked: 9,
        itemsTotal: 17,
      },
      plannedLimit: 300,
      offer: null,
      recentPurchases,
    };
  }

  return {
    userName: scenario === 'planning-offer' ? 'Mario' : 'Carlos',
    activePurchase: null,
    plannedLimit: 300,
    offer: scenario === 'planning-offer' ? offer : null,
    recentPurchases,
  };
}

const actionsWithPurchase: QuickAction[] = [
  { id: 'add', label: 'Adicionar produto', icon: 'add' },
  { id: 'scan', label: 'Escanear produto', icon: 'scan-outline' },
  { id: 'cart', label: 'Ver carrinho', icon: 'bag-outline' },
  { id: 'list', label: 'Nova lista', icon: 'list-outline' },
];

const actionsWithoutPurchase: QuickAction[] = [
  { id: 'history', label: 'Histórico de compras', icon: 'time-outline' },
  { id: 'list', label: 'Nova lista', icon: 'list-outline' },
  { id: 'start', label: 'Iniciar compra', icon: 'add' },
  { id: 'scan', label: 'Escanear produto', icon: 'scan-outline' },
];

function formatBRL(amount: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(amount);
}

function HeaderButton({
  icon,
  label,
  showDot = false,
}: {
  icon: IconName;
  label: string;
  showDot?: boolean;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={() => undefined}
      style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={20} color={colors.text.inverse} />
      {showDot ? <View style={styles.dot} /> : null}
    </Pressable>
  );
}

function Header({ showStats }: { showStats: boolean }) {
  return (
    <SafeAreaView edges={['top']} style={styles.headerSafe}>
      <View style={styles.header}>
        <View style={styles.brand}>
          <Ionicons
            name="basket-outline"
            size={22}
            color={colors.gold.champagne}
          />
          <Text style={styles.brandName}>Mercadô</Text>
        </View>
        <View style={styles.headerActions}>
          {showStats ? (
            <HeaderButton icon="stats-chart-outline" label="Estatísticas" />
          ) : null}
          <HeaderButton
            icon="notifications-outline"
            label="Notificações"
            showDot
          />
        </View>
      </View>
    </SafeAreaView>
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

function ActivePurchaseCard({ purchase }: { purchase: ActivePurchase }) {
  const { spent, limit, itemsChecked, itemsTotal } = purchase;
  const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
  const over = limit > 0 && spent > limit;

  return (
    <Card padding="large">
      <View style={styles.cardStack}>
        <View style={styles.rowBetween}>
          <Text style={styles.eyebrow}>EM ANDAMENTO</Text>
          <Badge label={`${itemsChecked} de ${itemsTotal} itens`} />
        </View>
        <View style={styles.rowBetween}>
          <View style={styles.flex}>
            <Text style={styles.cardTitle}>Compra atual</Text>
            <Text style={[styles.caption, styles.gapTop]}>Gasto até agora</Text>
            <Text style={styles.bigAmount}>{formatBRL(spent)}</Text>
            <Text style={styles.caption}>
              do teto de <Text style={styles.bold}>{formatBRL(limit)}</Text>
            </Text>
          </View>
          <BasketOrb />
        </View>
        <ProgressBar percent={percent} over={over} />
        <View style={styles.rowBetween}>
          <Text style={styles.caption}>{percent}% consumido</Text>
          <Text style={[styles.caption, over && styles.danger]}>
            {over
              ? `${formatBRL(spent - limit)} acima do teto`
              : `${formatBRL(limit - spent)} restante`}
          </Text>
        </View>
        <Button
          title="Continuar compra"
          size="large"
          fullWidth
          onPress={() => undefined}
        />
      </View>
    </Card>
  );
}

function PlanningCard({ plannedLimit }: { plannedLimit: number }) {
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
        <View style={styles.limitBox}>
          <Text style={styles.caption}>Teto configurado:</Text>
          <Text style={styles.limitValue}>{formatBRL(plannedLimit)}</Text>
        </View>
        <Button
          title="Definir ponto de partida"
          size="large"
          fullWidth
          onPress={() => undefined}
        />
      </View>
    </Card>
  );
}

function OfferCard({ offer }: { offer: Offer }) {
  return (
    <View style={styles.section}>
      <View style={styles.rowBetween}>
        <Text style={styles.eyebrow}>DESTAQUE NO SUPERMERCADO</Text>
        <Badge label="PATROCINADO" />
      </View>
      <Card variant="muted" padding="small">
        <View style={styles.rowBetween}>
          <View style={styles.offerIcon}>
            <Ionicons
              name="cafe-outline"
              size={22}
              color={colors.gold.champagne}
            />
          </View>
          <View style={styles.flex}>
            <Text style={styles.cardTitle}>{offer.title}</Text>
            <Text style={styles.caption}>
              {offer.brand} •{' '}
              <Text style={styles.strike}>{formatBRL(offer.oldPrice)}</Text>{' '}
              <Text style={styles.bold}>{formatBRL(offer.price)}</Text>
            </Text>
            <Text style={styles.caption}>
              ({formatBRL(offer.pricePerKg)}/kg)
            </Text>
          </View>
          <Button title="Ver oferta" size="small" onPress={() => undefined} />
        </View>
      </Card>
    </View>
  );
}

/** Where each tile leads. The rest wait for their own screens. */
const ACTION_ROUTES: Record<string, '/basket' | '/basket/add-item' | '/lists'> =
  {
    scan: '/basket/add-item',
    add: '/basket/add-item',
    cart: '/basket',
    start: '/basket',
    list: '/lists',
  };

function QuickActions({ actions }: { actions: QuickAction[] }) {
  const router = useRouter();

  return (
    <View style={styles.section}>
      <SectionHeader title="Ações rápidas" />
      <View style={styles.grid}>
        {actions.map((action) => {
          const target = ACTION_ROUTES[action.id];

          return (
            <Card
              key={action.id}
              variant="muted"
              onPress={target ? () => router.push(target) : () => undefined}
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
          );
        })}
      </View>
    </View>
  );
}

function RecentPurchases({ purchases }: { purchases: RecentPurchase[] }) {
  return (
    <View style={styles.section}>
      <SectionHeader
        title="Compras recentes"
        actionLabel="Ver todas"
        onAction={() => undefined}
      />
      {purchases.map((purchase) => (
        <Card
          key={purchase.id}
          variant="muted"
          padding="small"
          onPress={() => undefined}
          accessibilityLabel={`Compra de ${purchase.date}`}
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
              <Text style={styles.cardTitle}>{purchase.date}</Text>
              <Text style={styles.caption}>{purchase.items} itens</Text>
            </View>
            <Text style={styles.amount}>{formatBRL(purchase.total)}</Text>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.text.muted}
            />
          </View>
        </Card>
      ))}
    </View>
  );
}

export default function HomeScreen() {
  const data = getSampleHomeData(SCENARIO);
  const { activePurchase, offer } = data;

  return (
    <View style={styles.screen}>
      <Header showStats={!activePurchase && offer !== null} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.greeting}>
          <Text style={styles.greetingTitle}>Olá, {data.userName}</Text>
          <Text style={styles.caption}>
            Acompanhe seus gastos em tempo real.
          </Text>
        </View>

        {activePurchase ? (
          <ActivePurchaseCard purchase={activePurchase} />
        ) : (
          <PlanningCard plannedLimit={data.plannedLimit} />
        )}

        {!activePurchase && offer ? <OfferCard offer={offer} /> : null}

        <QuickActions
          actions={
            activePurchase ? actionsWithPurchase : actionsWithoutPurchase
          }
        />
        <RecentPurchases purchases={data.recentPurchases} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface.canvas, flex: 1 },
  headerSafe: { backgroundColor: colors.brand.primary },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  brand: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  brandName: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.heavy,
  },
  headerActions: { flexDirection: 'row', gap: spacing.sm },
  headerButton: {
    alignItems: 'center',
    backgroundColor: colors.brand.secondary,
    borderRadius: radii.md,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  dot: {
    backgroundColor: colors.gold.action,
    borderRadius: radii.pill,
    height: 9,
    position: 'absolute',
    right: 8,
    top: 8,
    width: 9,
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
  strike: { textDecorationLine: 'line-through' },
  danger: { color: colors.status.danger },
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
  track: {
    backgroundColor: colors.border.default,
    borderRadius: radii.pill,
    height: 8,
    overflow: 'hidden',
  },
  fill: { borderRadius: radii.pill, height: '100%' },
  limitBox: {
    alignItems: 'center',
    backgroundColor: colors.surface.muted,
    borderColor: colors.border.default,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  limitValue: {
    color: colors.brand.secondary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
  },
  offerIcon: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderRadius: radii.md,
    height: 44,
    justifyContent: 'center',
    width: 44,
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
