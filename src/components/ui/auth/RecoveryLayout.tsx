import Ionicons from '@react-native-vector-icons/ionicons';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RecoveryStepper } from '@/components/ui/auth/RecoveryStepper';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import { goBack } from '@/utils/navigation/goBack';

type RecoveryLayoutProps = {
  backLabel: string;
  subtitle: string;
  currentStep: number;
  children: ReactNode;
  footer?: ReactNode;
};

export function RecoveryLayout({
  backLabel,
  subtitle,
  currentStep,
  children,
  footer,
}: RecoveryLayoutProps) {
  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable
            accessibilityLabel={backLabel}
            accessibilityRole="button"
            onPress={() => goBack('/login')}
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}
          >
            <Ionicons
              color={colors.surface.canvas}
              name="arrow-back"
              size={18}
            />
            <Text style={styles.backLabel}>{backLabel}</Text>
          </Pressable>

          <View style={styles.hero}>
            <View style={styles.logo}>
              <Ionicons color={colors.gold.champagne} name="basket" size={34} />
            </View>
            <Text style={styles.title}>Recuperar Senha</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>

          <View style={styles.card}>
            <RecoveryStepper currentStep={currentStep} />
            {children}
          </View>

          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.brand.primary, flex: 1 },
  flex: { flex: 1 },
  content: {
    gap: spacing['2xl'],
    padding: spacing.xl,
    paddingBottom: spacing['4xl'],
  },
  back: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.brand.deep,
    borderColor: colors.brand.secondary,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  pressed: { opacity: 0.84 },
  backLabel: {
    color: colors.surface.canvas,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.semibold,
  },
  hero: { alignItems: 'center', gap: spacing.md },
  logo: {
    alignItems: 'center',
    backgroundColor: colors.brand.deep,
    borderColor: colors.gold.deep,
    borderRadius: radii.lg,
    borderWidth: borderWidths.medium,
    height: 76,
    justifyContent: 'center',
    width: 76,
  },
  title: {
    color: colors.surface.canvas,
    fontFamily: typography.family.display,
    fontSize: typography.size.display,
    fontWeight: typography.weight.heavy,
    textAlign: 'center',
  },
  subtitle: {
    color: colors.gold.champagne,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.bodySmall,
    textAlign: 'center',
  },
  card: {
    backgroundColor: colors.brand.deep,
    borderColor: colors.brand.secondary,
    borderRadius: radii['2xl'],
    borderWidth: borderWidths.thin,
    gap: spacing.xl,
    padding: spacing.xl,
  },
  footer: { alignItems: 'center' },
});
