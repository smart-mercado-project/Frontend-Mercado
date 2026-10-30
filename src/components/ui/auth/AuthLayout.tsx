import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '@/theme/colors';
import {
  borderWidths,
  radii,
  shadows,
  spacing,
  typography,
} from '@/theme/tokens';

const heroOrange = require('../../../../assets/images/hero-orange.png');
const heroBox = require('../../../../assets/images/hero-box.png');
const mercadoLogo = require('../../../../assets/images/mercado-logo.png');

const STRIPE_COUNT = 14;

type AuthLayoutProps = {
  children: ReactNode;
  footer: string;
};

export function AuthLayout({ children, footer }: AuthLayoutProps) {
  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View pointerEvents="none" style={styles.stripes}>
        {Array.from({ length: STRIPE_COUNT }, (_, index) => (
          <View
            key={index}
            style={[styles.stripe, index % 2 === 1 && styles.stripeLit]}
          />
        ))}
      </View>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
        {/* Scrolls the focused field above the keyboard on both platforms,
            where Android no longer resizes an edge-to-edge window. */}
        <KeyboardAwareScrollView
          bottomOffset={spacing['2xl']}
          bounces={false}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <AuthHero />
          <View style={styles.card}>
            <View style={styles.cardBody}>{children}</View>
            <Text style={styles.footer}>{footer}</Text>
          </View>
        </KeyboardAwareScrollView>
      </SafeAreaView>
    </View>
  );
}

function AuthHero() {
  return (
    <View style={styles.hero}>
      <Image
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        resizeMode="contain"
        source={heroOrange}
        style={styles.orange}
      />
      <Image
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        resizeMode="contain"
        source={heroBox}
        style={styles.box}
      />

      <View style={styles.brandTile}>
        <Image
          accessibilityLabel="Logo do Mercadô"
          resizeMode="contain"
          source={mercadoLogo}
          style={styles.logo}
        />
        <View style={styles.coin} />
      </View>
      <Text accessibilityRole="header" style={styles.brandName}>
        Mercadô
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.brand.primary, flex: 1 },
  stripes: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
  stripe: { flex: 1 },
  stripeLit: { backgroundColor: colors.inverse.raised, opacity: 0.35 },
  safeArea: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: spacing.md },
  hero: {
    alignItems: 'center',
    gap: spacing.md,
    justifyContent: 'flex-end',
    minHeight: 236,
    paddingBottom: spacing['2xl'],
    paddingTop: spacing['3xl'],
  },
  orange: {
    height: 255,
    left: -12,
    position: 'absolute',
    top: 4,
    width: 176,
  },
  box: {
    height: 344,
    position: 'absolute',
    right: -56,
    top: -36,
    width: 263,
  },
  logo: { height: 92, width: 92 },
  brandTile: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderColor: colors.inverse.borderAccent,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    height: 76,
    justifyContent: 'center',
    width: 76,
    ...shadows.card,
  },
  coin: {
    backgroundColor: colors.gold.action,
    borderRadius: radii.pill,
    bottom: -6,
    height: 16,
    position: 'absolute',
    right: -6,
    width: 16,
  },
  brandName: {
    color: colors.surface.raised,
    fontFamily: typography.family.display,
    fontSize: typography.size.hero,
    fontWeight: typography.weight.heavy,
    letterSpacing: -0.8,
    lineHeight: typography.lineHeight.hero,
    textShadowColor: colors.surface.overlay,
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 12,
  },
  card: {
    backgroundColor: colors.inverse.card,
    borderColor: colors.inverse.border,
    borderRadius: radii['2xl'],
    borderWidth: borderWidths.thin,
    flexGrow: 1,
    gap: spacing['2xl'],
    marginHorizontal: spacing.md,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing['2xl'],
    ...shadows.sheet,
  },
  cardBody: { flexGrow: 1, gap: spacing.xl },
  footer: {
    color: colors.inverse.textSubtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    textAlign: 'center',
  },
});
