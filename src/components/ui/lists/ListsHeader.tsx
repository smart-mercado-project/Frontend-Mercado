import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import ArrowLeftIcon from '@assets/svg/basket/arrow-left.svg';
import BrandBasketIcon from '@assets/svg/basket/brand-basket.svg';
import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';

export function ListsHeader() {
  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  return (
    <View style={styles.header}>
      <View style={styles.lead}>
        <Pressable
          accessibilityLabel="Voltar"
          accessibilityRole="button"
          onPress={goBack}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <ArrowLeftIcon />
        </Pressable>
        <View>
          <Text accessibilityRole="header" style={styles.title}>
            Suas listas
          </Text>
          <Text style={styles.subtitle}>salvas para compras</Text>
        </View>
      </View>
      <BrandBasketIcon />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderBottomColor: colors.brand.deep,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  lead: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  back: {
    alignItems: 'center',
    backgroundColor: colors.surface.inverseControl,
    borderRadius: radii.md,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  title: {
    color: colors.surface.raised,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.snug,
  },
  subtitle: {
    color: colors.text.inverseSubtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.label,
    lineHeight: typography.lineHeight.label,
  },
  pressed: { opacity: 0.65 },
});
