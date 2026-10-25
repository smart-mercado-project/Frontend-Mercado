import { Pressable, StyleSheet, Text, View } from 'react-native';

import ArrowLeftIcon from '@assets/svg/basket/arrow-left.svg';
import BrandBasketIcon from '@assets/svg/basket/brand-basket.svg';
import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';

type EntryHeaderProps = {
  title?: string;
  /** Names the active mode, such as 'leitura por câmera'. */
  subtitle: string;
  /** Where the arrow leads, for whoever hears the screen instead of seeing it. */
  backLabel?: string;
  onBack: () => void;
};

export function EntryHeader({
  title = 'Adicionar produto',
  subtitle,
  backLabel = 'Voltar para o carrinho',
  onBack,
}: EntryHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.lead}>
        <Pressable
          accessibilityLabel={backLabel}
          accessibilityRole="button"
          onPress={onBack}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <ArrowLeftIcon />
        </Pressable>
        <View style={styles.titles}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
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
  titles: { gap: 0 },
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
