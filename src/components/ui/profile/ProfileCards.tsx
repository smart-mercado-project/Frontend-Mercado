import Ionicons from '@react-native-vector-icons/ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import {
  borderWidths,
  radii,
  shadows,
  spacing,
  typography,
} from '@/theme/tokens';
import { formatCurrencyBRL } from '@/utils/format/number';

type IconName = ComponentProps<typeof Ionicons>['name'];

/**
 * The wine block at the top of the profile: who is signed in, and the ceiling
 * a new purchase starts from. Its body is whatever the profile's state allows
 * (the shopper, a spinner, or a way to retry).
 */
export function ProfileHero({ children }: { children: ReactNode }) {
  return (
    <View style={styles.hero}>
      {/* The header already names the screen; a reader would hear it twice. */}
      <Text
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.heroEyebrow}
      >
        PERFIL
      </Text>
      {children}
    </View>
  );
}

export function ProfileIdentity({
  name,
  email,
}: {
  name?: string;
  email: string;
}) {
  return (
    <View style={styles.identity}>
      <View accessibilityElementsHidden style={styles.avatarRing}>
        <View style={styles.avatar}>
          <Ionicons
            color={colors.text.primary}
            name="person-outline"
            size={36}
          />
        </View>
      </View>
      {/* Two lines leave room for a long name at a large system font size. */}
      <Text accessibilityRole="header" numberOfLines={2} style={styles.name}>
        {name ?? email}
      </Text>
      {/* Without a name the address already stands in for it above. */}
      {name ? (
        <Text numberOfLines={1} style={styles.email}>
          {email}
        </Text>
      ) : null}
    </View>
  );
}

export function BudgetCard({
  amount,
  onPress,
}: {
  amount: string | undefined;
  onPress: () => void;
}) {
  const hasBudget = Number(amount) > 0;

  return (
    <Pressable
      accessibilityLabel={
        hasBudget
          ? `Teto padrão de gastos: ${formatCurrencyBRL(Number(amount))}. Editar`
          : 'Definir teto padrão de gastos'
      }
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.budget, pressed && styles.pressed]}
    >
      <View style={styles.flex}>
        <Text style={styles.budgetLabel}>Teto padrão de gastos</Text>
        <Text style={styles.budgetValue}>
          {hasBudget ? formatCurrencyBRL(Number(amount)) : 'Definir'}
        </Text>
      </View>
      <Ionicons
        color={colors.text.inverseFaint}
        name="chevron-forward"
        size={20}
      />
    </Pressable>
  );
}

/** Drawn in capitals, read as written, and a stop for heading navigation. */
export function SectionLabel({ children }: { children: string }) {
  return (
    <Text
      accessibilityLabel={children}
      accessibilityRole="header"
      style={styles.sectionLabel}
    >
      {children.toUpperCase()}
    </Text>
  );
}

/**
 * A card that leads somewhere, with the wine edge on its left the design gives
 * every one of them. Without `onPress` it holds the place of a screen still to
 * come and does nothing.
 */
export function ProfileLink({
  icon,
  title,
  description,
  tone = 'default',
  onPress,
}: {
  icon: IconName;
  title: string;
  description: string;
  tone?: 'default' | 'danger';
  onPress?: () => void;
}) {
  const danger = tone === 'danger';

  return (
    <Pressable
      accessibilityHint={description}
      accessibilityLabel={title}
      accessibilityRole="button"
      // Looks like its siblings, but a reader learns it leads nowhere yet.
      accessibilityState={{ disabled: !onPress }}
      onPress={onPress}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <View style={[styles.chip, danger && styles.chipDanger]}>
        <Ionicons
          color={danger ? colors.status.dangerStrong : colors.brand.primary}
          name={icon}
          size={22}
        />
      </View>
      <View style={styles.flex}>
        <Text style={styles.linkTitle}>{title}</Text>
        <Text style={styles.linkDescription}>{description}</Text>
      </View>
      <Ionicons color={colors.text.faint} name="chevron-forward" size={20} />
    </Pressable>
  );
}

const AVATAR = 80;
const RING = 4;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  hero: {
    backgroundColor: colors.brand.secondary,
    paddingBottom: spacing['3xl'],
    paddingHorizontal: spacing['2xl'],
    paddingTop: spacing['2xl'],
  },
  heroEyebrow: {
    color: colors.text.inverseFaint,
    fontFamily: typography.family.display,
    fontSize: typography.size.label,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.wide,
    lineHeight: typography.lineHeight.label,
  },
  identity: {
    alignItems: 'center',
    marginBottom: spacing.xl,
    marginTop: spacing.lg,
  },
  avatarRing: {
    borderColor: colors.inverse.ring,
    borderRadius: radii.pill,
    borderWidth: RING,
    marginBottom: spacing.md,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: colors.gold.action,
    borderRadius: radii.pill,
    height: AVATAR,
    justifyContent: 'center',
    width: AVATAR,
  },
  name: {
    color: colors.surface.raised,
    fontFamily: typography.family.display,
    fontSize: typography.size.display,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.snug,
    lineHeight: typography.lineHeight.display,
    textAlign: 'center',
  },
  email: {
    color: colors.text.inverseSubtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.meta,
    lineHeight: typography.lineHeight.meta,
    marginTop: 2,
    textAlign: 'center',
  },
  budget: {
    alignItems: 'center',
    backgroundColor: colors.surface.inverseControl,
    borderColor: colors.inverse.ring,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  budgetLabel: {
    color: colors.text.inverseSubtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
  },
  budgetValue: {
    color: colors.gold.action,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.heavy,
    lineHeight: typography.lineHeight.subtitle,
    marginTop: 2,
  },
  sectionLabel: {
    color: colors.brand.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.label,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.wide,
    lineHeight: typography.lineHeight.label,
  },
  link: {
    alignItems: 'center',
    backgroundColor: colors.surface.raised,
    borderColor: colors.brand.primary,
    borderLeftWidth: 4,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.xl,
    minHeight: 88,
    paddingLeft: spacing.xl,
    paddingRight: spacing.lg,
    paddingVertical: spacing.lg,
    ...shadows.card,
  },
  chip: {
    alignItems: 'center',
    backgroundColor: colors.surface.accentChip,
    borderRadius: radii.sm,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  chipDanger: { backgroundColor: colors.statusSurface.dangerSoft },
  linkTitle: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.tight,
    lineHeight: typography.lineHeight.body,
  },
  linkDescription: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
    marginTop: 2,
  },
});
