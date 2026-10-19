import Ionicons from '@react-native-vector-icons/ionicons';
import { Redirect, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PurchaseResultSummary } from '@/components/ui/basket';
import { Button } from '@/components/ui/shared';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type CompletedParams = {
  purchaseId?: string;
  totalAmount?: string;
  budgetAmount?: string;
  remainingAmount?: string;
  lineCount?: string;
};

/** A route param read as a number, or undefined when absent or malformed. */
const toNumber = (value: string | undefined) => {
  if (value === undefined || value.trim() === '') return undefined;

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : undefined;
};

const toCount = (value: string | undefined) => {
  const parsed = toNumber(value);

  return parsed !== undefined && Number.isInteger(parsed) && parsed >= 0
    ? parsed
    : undefined;
};

/**
 * Shows the purchase the server recorded, carried over from the completion
 * response. Without it, as on a deep link, there is nothing to show.
 */
export default function CompletedScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<CompletedParams>();
  const totalAmount = toNumber(params.totalAmount);

  if (!params.purchaseId || totalAmount === undefined) {
    return <Redirect href="/home" />;
  }

  return (
    <>
      <Stack.Screen
        options={{
          contentStyle: { backgroundColor: colors.brand.primary },
          // The trip is closed, so swiping back to its cart has nothing to edit.
          gestureEnabled: false,
        }}
      />
      <StatusBar style="light" />
      <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View accessibilityElementsHidden style={styles.ring}>
            <Ionicons color={colors.gold.action} name="checkmark" size={40} />
          </View>
          <Text accessibilityRole="header" style={styles.title}>
            Compra registrada
          </Text>
          <Text style={styles.description}>
            Seu histórico já está atualizado.
          </Text>

          <PurchaseResultSummary
            budgetAmount={toNumber(params.budgetAmount)}
            lineCount={toCount(params.lineCount)}
            remainingAmount={toNumber(params.remainingAmount)}
            totalAmount={totalAmount}
          />

          <Button
            fullWidth
            onPress={() => router.replace('/home')}
            size="large"
            style={styles.home}
            title="Voltar ao início"
            variant="accent"
          />

          {/* TODO(#50): open the receipt for params.purchaseId through GET /api/purchases/{purchaseId} once the history screens exist. */}
          <Pressable
            accessibilityRole="link"
            accessibilityState={{ disabled: true }}
            disabled
            style={styles.disabled}
          >
            <Text style={styles.receipt}>Ver recibo</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.brand.primary, flex: 1 },
  content: {
    alignItems: 'center',
    gap: spacing.lg,
    paddingBottom: spacing['3xl'],
    paddingHorizontal: spacing.xl,
    paddingTop: spacing['4xl'],
  },
  ring: {
    alignItems: 'center',
    backgroundColor: colors.inverse.accentSurface,
    borderColor: colors.gold.action,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thick,
    height: 92,
    justifyContent: 'center',
    width: 92,
  },
  title: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.display,
    fontWeight: typography.weight.heavy,
    lineHeight: typography.lineHeight.display,
    textAlign: 'center',
  },
  description: {
    color: colors.text.inverseMuted,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  home: { marginTop: spacing.lg },
  receipt: {
    color: colors.gold.champagne,
    fontFamily: typography.family.display,
    fontSize: typography.size.meta,
    fontWeight: typography.weight.heavy,
    textDecorationLine: 'underline',
  },
  disabled: { opacity: 0.5 },
});
