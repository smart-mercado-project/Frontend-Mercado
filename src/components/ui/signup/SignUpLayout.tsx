import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from '@react-native-vector-icons/ionicons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card } from '@/components/ui/shared';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type SignUpLayoutProps = {
  children: ReactNode;
  footer?: ReactNode;
};

export function SignUpLayout({ children, footer }: SignUpLayoutProps) {
  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brand}>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={styles.brandMark}
            >
              <Ionicons color={colors.gold.champagne} name="basket" size={34} />
            </View>
            <Text accessibilityRole="header" style={styles.brandName}>
              Mercadô
            </Text>
          </View>

          <Card padding="large" style={styles.card}>
            <View style={styles.cardContent}>{children}</View>
          </Card>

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
  brand: { alignItems: 'center', gap: spacing.md },
  brandMark: {
    alignItems: 'center',
    backgroundColor: colors.brand.deep,
    borderColor: colors.gold.deep,
    borderRadius: radii.lg,
    borderWidth: borderWidths.medium,
    height: 76,
    justifyContent: 'center',
    width: 76,
  },
  brandName: {
    color: colors.surface.canvas,
    fontFamily: typography.family.display,
    fontSize: typography.size.display,
    fontWeight: typography.weight.heavy,
  },
  card: {
    backgroundColor: colors.brand.deep,
    borderColor: colors.brand.secondary,
    borderRadius: radii['2xl'],
  },
  cardContent: { gap: spacing.xl },
  footer: { alignItems: 'center' },
});
