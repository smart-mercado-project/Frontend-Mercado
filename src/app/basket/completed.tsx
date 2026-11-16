import Ionicons from '@react-native-vector-icons/ionicons';
import { Redirect, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdSlot } from '@/components/ui/ads';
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

          <AdSlot slot="purchaseCompleted" />

          <Button
            fullWidth
            onPress={() =>
              router.push({
                pathname: '/history',
                params: { purchaseId: params.purchaseId },
              })
            }
            size="large"
            style={styles.history}
            title="Ver recibo"
            variant="secondary"
          />
          <Button
            fullWidth
            onPress={() => router.replace('/home')}
            size="large"
            style={styles.home}
            title="Voltar ao início"
            variant="accent"
          />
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
    // Lower on the screen, where the eye lands after the tap that finished.
    paddingTop: spacing['4xl'] + spacing['3xl'] * 2,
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
  history: { marginTop: spacing.lg },
  home: { marginTop: spacing.sm },
});
