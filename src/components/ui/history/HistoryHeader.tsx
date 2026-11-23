import Ionicons from '@react-native-vector-icons/ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FocusedStatusBar } from '@/components/ui/shared/FocusedStatusBar';
import { PeriodSummaryCard } from '@/components/ui/history/PeriodSummaryCard';
import type { HistorySummary } from '@/services/domains/history';
import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';
import { goBack } from '@/utils/navigation/goBack';
import type { HistoryRange } from '@/utils/history/range';
import { DEFAULT_HISTORY_RANGE } from '@/utils/history/range';

export function HistoryHeader({
  summary,
  loading = false,
  range = DEFAULT_HISTORY_RANGE,
}: {
  summary?: HistorySummary;
  loading?: boolean;
  range?: HistoryRange;
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: spacing.md + insets.top }]}>
      <FocusedStatusBar style="light" />
      <View style={styles.lead}>
        <Pressable
          accessibilityLabel="Voltar"
          accessibilityRole="button"
          onPress={() => goBack('/home')}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <Ionicons color={colors.text.inverse} name="arrow-back" size={20} />
        </Pressable>
        <View>
          <Text accessibilityRole="header" style={styles.title}>
            Histórico
          </Text>
          <Text style={styles.subtitle}>suas compras concluídas</Text>
        </View>
      </View>
      {summary || loading ? (
        <PeriodSummaryCard
          loading={loading}
          purchaseCount={summary?.purchaseCount ?? 0}
          spendingChange={summary?.changeFromPreviousPeriod}
          range={range}
          totalSpent={summary?.totalSpent ?? '0'}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.brand.primary,
    borderBottomLeftRadius: radii.xl,
    borderBottomRightRadius: radii.xl,
    borderBottomColor: colors.brand.deep,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing.lg,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  lead: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  back: {
    alignItems: 'center',
    backgroundColor: colors.surface.inverseControl,
    borderRadius: radii.md,
    height: spacing['3xl'] + spacing.xs,
    justifyContent: 'center',
    width: spacing['3xl'] + spacing.xs,
  },
  title: {
    color: colors.text.inverse,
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
  pressed: { opacity: 0.7 },
});
