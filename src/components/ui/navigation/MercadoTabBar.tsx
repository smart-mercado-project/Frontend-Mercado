import { useRouter } from 'expo-router';
import type { FC } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { SvgProps } from 'react-native-svg';

import HouseIcon from '@assets/svg/navigation/house.svg';
import ShoppingCartIcon from '@assets/svg/navigation/shopping-cart.svg';
import UserIcon from '@assets/svg/navigation/user.svg';
import { useActiveSession } from '@/services/domains/homeQueries';
import { colors } from '@/theme/colors';
import {
  borderWidths,
  radii,
  shadows,
  spacing,
  typography,
} from '@/theme/tokens';

/** How far the purchase button rises above the bar, as in the prototype. */
const RAISE = 20;
const ACTION_SIZE = 56;

type SideTab = {
  /** Route name inside the tabs group; the bar looks its key up in state. */
  name: string;
  label: string;
  icon: FC<SvgProps>;
};

const SIDE_TABS: readonly [SideTab, SideTab] = [
  { name: 'home', label: 'Início', icon: HouseIcon },
  { name: 'settings', label: 'Perfil', icon: UserIcon },
];

/** What this bar needs of the navigator, which the Tabs layout hands it. */
export type MercadoTabBarProps = {
  state: { index: number; routes: { key: string; name: string }[] };
  /** Takes the route's key, not its name. */
  navigateToTab: (routeKey: string) => void;
};

/**
 * The prototype's bottom bar: two destinations with the purchase raised
 * between them. The middle button is not a tab but the way into the trip,
 * which is why it carries the only accent on the bar.
 *
 * The tabs move through the navigator rather than through a path, so each one
 * returns to where that tab was left.
 */
export function MercadoTabBar({ state, navigateToTab }: MercadoTabBarProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: session } = useActiveSession();
  const current = state.routes[state.index]?.name;

  const goTo = (name: string) => {
    const route = state.routes.find((r) => r.name === name);
    if (route) navigateToTab(route.key);
  };

  return (
    <View style={[styles.wrapper, { paddingBottom: insets.bottom }]}>
      <View style={styles.bar}>
        {SIDE_TABS.map(({ name, label, icon: Icon }) => {
          const active = current === name;

          return (
            <Pressable
              accessibilityLabel={label}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              key={name}
              onPress={() => goTo(name)}
              style={({ pressed }) => [
                styles.tab,
                !active && styles.inactive,
                pressed && styles.pressed,
              ]}
            >
              <Icon />
              <Text style={[styles.tabLabel, active && styles.activeLabel]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Spans the bar to stay centred, so it must not take the taps that
          belong to the tabs underneath it. */}
      <View pointerEvents="box-none" style={styles.actionSlot}>
        <Pressable
          accessibilityLabel="Compra"
          accessibilityRole="button"
          onPress={() =>
            // Nothing to resume: the purchase starts where it is planned, on
            // Home's sheet. A new value each time reopens it after a close.
            session === null
              ? router.navigate({
                  pathname: '/home',
                  params: { start: String(Date.now()) },
                })
              : router.navigate('/basket')
          }
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <ShoppingCartIcon />
        </Pressable>
        <Text style={styles.actionLabel}>Compra</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The raised button is a sibling of the bar rather than a child of it, so
  // no platform clips it against the bar's edge.
  wrapper: {
    backgroundColor: colors.surface.raised,
    borderTopColor: colors.border.navigation,
    borderTopWidth: borderWidths.thin,
    ...shadows.navigation,
  },
  bar: {
    alignItems: 'center',
    flexDirection: 'row',
    height: 64,
    justifyContent: 'space-between',
    paddingHorizontal: spacing['3xl'],
  },
  tab: { alignItems: 'center', gap: spacing.xs },
  inactive: { opacity: 0.4 },
  tabLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.micro,
    fontWeight: typography.weight.bold,
    lineHeight: typography.lineHeight.micro,
    textAlign: 'center',
  },
  activeLabel: { color: colors.brand.primary },
  actionSlot: {
    alignItems: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: -RAISE,
  },
  action: {
    alignItems: 'center',
    backgroundColor: colors.gold.action,
    borderColor: colors.surface.raised,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thick,
    height: ACTION_SIZE,
    justifyContent: 'center',
    width: ACTION_SIZE,
    ...shadows.navigationAction,
  },
  actionLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.micro,
    fontWeight: typography.weight.heavy,
    lineHeight: typography.lineHeight.micro,
    paddingTop: 2,
    textAlign: 'center',
  },
  pressed: { opacity: 0.8 },
});
