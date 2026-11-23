import { BarChart } from 'react-native-gifted-charts';
import { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { Button, Card, EmptyState, Skeleton } from '@/components/ui/shared';
import type {
  SpendingSeries,
  SpendingSeriesBucket,
} from '@/services/domains/spendingSeries';
import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';
import { formatBRL, toCents } from '@/utils/format/money';
import {
  bucketSummary,
  buildChartA11ySummary,
  formatBucketAxisLabel,
  formatBucketTick,
} from '@/utils/history/seriesLabels';

// Fits the longest axis label ("nov/25", "30/set") at the label font size.
const AXIS_LABEL_WIDTH = 46;
const Y_AXIS_WIDTH = 45;

type SpendingChartProps = {
  series?: SpendingSeries;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
  onViewPurchases: (bucket: SpendingSeriesBucket) => void;
};

type ChartSelection = {
  seriesKey: string;
  index: number;
};

export function SpendingChart({
  series,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  onViewPurchases,
}: SpendingChartProps) {
  const [selection, setSelection] = useState<ChartSelection | null>(null);
  const { width: screenWidth } = useWindowDimensions();

  if (isLoading) {
    return (
      <Card padding="small">
        <Skeleton count={1} height={228} />
      </Card>
    );
  }

  if (isError || !series) {
    return (
      <Card padding="medium">
        <View style={styles.error}>
          <Text style={styles.errorText}>
            {errorMessage ?? 'Não foi possível carregar o gráfico.'}
          </Text>
          <Button
            onPress={onRetry}
            size="small"
            title="Tentar de novo"
            variant="secondary"
          />
        </View>
      </Card>
    );
  }

  if (!series.enoughData) {
    return (
      <Card padding="none">
        <EmptyState
          description="O gráfico será exibido quando houver dados suficientes."
          title="Faça mais compras para ver a evolução do seu gasto"
        />
      </Card>
    );
  }

  if (series.buckets.length === 0) {
    return (
      <Card padding="none">
        <EmptyState
          description="Não há intervalos para exibir neste período."
          title="Sem dados para este período"
        />
      </Card>
    );
  }

  const seriesKey = `${series.from}:${series.to}:${series.granularity}`;
  const selectedBucket =
    selection?.seriesKey === seriesKey
      ? series.buckets[selection.index]
      : undefined;
  const graphCents = series.buckets.map(
    (bucket) => toCents(bucket.totalSpent) ?? 0,
  );
  const averageCents = toCents(series.averagePerBucket) ?? 0;
  const maximumCents = Math.max(averageCents, ...graphCents);
  const maximumValue = Math.max(1, maximumCents / 100);
  const visibleWidth = Math.max(280, screenWidth - spacing['4xl']);
  const bucketCount = series.buckets.length;
  const barWidth = bucketCount <= 8 ? 18 : bucketCount <= 14 ? 12 : 8;
  // Room for the first and last labels, which are centred on their bars.
  const edgeSpacing = Math.max(spacing.xs, (AXIS_LABEL_WIDTH - barWidth) / 2);
  const plotWidth = visibleWidth - Y_AXIS_WIDTH - spacing.md;
  const barSpacing =
    bucketCount <= 1
      ? spacing.sm
      : Math.max(
          spacing.xs,
          (plotWidth - 2 * edgeSpacing - bucketCount * barWidth) /
            (bucketCount - 1),
        );
  const contentWidth = Math.max(
    visibleWidth,
    Y_AXIS_WIDTH +
      2 * edgeSpacing +
      bucketCount * barWidth +
      (bucketCount - 1) * barSpacing +
      spacing.md,
  );
  // Label every n-th bar, counted back from the latest, so labels never touch.
  const labelStep = Math.max(
    1,
    Math.ceil((AXIS_LABEL_WIDTH + spacing.xs) / (barWidth + barSpacing)),
  );
  // The library centres a label box of labelWidth + spacing on the bar's left
  // edge plus labelWidth / 2; this shift puts the text back under the bar.
  const labelTextStyle = [
    styles.axisLabel,
    { transform: [{ translateX: (barWidth - AXIS_LABEL_WIDTH) / 2 }] },
  ];
  const data = series.buckets.map((bucket, index) => ({
    value: graphCents[index] / 100,
    frontColor: bucket.partial ? colors.gold.champagne : colors.brand.secondary,
    label:
      (bucketCount - 1 - index) % labelStep === 0
        ? formatBucketTick(bucket, series.granularity)
        : '',
    labelTextStyle,
    labelWidth: AXIS_LABEL_WIDTH,
    onPress: () => {
      setSelection((current) =>
        current?.seriesKey === seriesKey && current.index === index
          ? null
          : { seriesKey, index },
      );
    },
  }));
  const averageLabel = `Média ${formatBRL(series.averagePerBucket)}`;
  const moveSelection = (actionName: string) => {
    const index = selection?.seriesKey === seriesKey ? selection.index : -1;
    const next =
      actionName === 'increment'
        ? Math.min(index + 1, series.buckets.length - 1)
        : index - 1;

    setSelection(next < 0 ? null : { seriesKey, index: next });
  };

  return (
    <Card padding="medium">
      <View style={styles.total}>
        <Text style={styles.totalLabel}>Total no período</Text>
        <Text style={styles.totalAmount}>{formatBRL(series.totalSpent)}</Text>
      </View>
      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        style={styles.chartScroll}
      >
        <View
          accessibilityActions={[
            { name: 'increment', label: 'Próximo intervalo' },
            { name: 'decrement', label: 'Intervalo anterior' },
          ]}
          accessibilityLabel={buildChartA11ySummary(series)}
          accessibilityRole="adjustable"
          accessibilityValue={{
            text: selectedBucket
              ? bucketSummary(selectedBucket, series.granularity)
              : 'Nenhum intervalo selecionado',
          }}
          accessible
          onAccessibilityAction={(event) =>
            moveSelection(event.nativeEvent.actionName)
          }
          style={{ width: contentWidth }}
        >
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <BarChart
              backgroundColor={colors.surface.raised}
              barBorderRadius={radii.sm}
              barWidth={barWidth}
              data={data}
              disableScroll
              endSpacing={edgeSpacing}
              height={190}
              initialSpacing={edgeSpacing}
              isAnimated={false}
              maxValue={maximumValue * 1.15}
              noOfSections={4}
              onBackgroundPress={() => setSelection(null)}
              referenceLine1Config={{
                color: colors.gold.deep,
                dashGap: spacing.xs,
                dashWidth: spacing.xs,
                labelText: averageLabel,
                labelTextStyle: styles.referenceLabel,
                thickness: 1,
                type: 'dashed',
              }}
              referenceLine1Position={averageCents / 100}
              rulesColor={colors.border.default}
              rulesType="dashed"
              showReferenceLine1={averageCents > 0}
              showScrollIndicator={false}
              spacing={barSpacing}
              xAxisColor={colors.border.strong}
              xAxisLabelTextStyle={styles.axisLabel}
              xAxisLabelsHeight={18}
              yAxisColor={colors.border.default}
              yAxisLabelWidth={Y_AXIS_WIDTH}
              yAxisTextStyle={styles.axisLabel}
            />
          </View>
        </View>
      </ScrollView>
      {selectedBucket ? (
        <View style={styles.selection}>
          <View
            accessibilityLabel={bucketSummary(
              selectedBucket,
              series.granularity,
            )}
            accessible
            style={styles.selectionCopy}
          >
            <Text style={styles.bucketLabel}>
              {formatBucketAxisLabel(selectedBucket, series.granularity)}
              {selectedBucket.partial ? ' · Parcial' : ''}
            </Text>
            <Text style={styles.bucketAmount}>
              {formatBRL(selectedBucket.totalSpent)}
            </Text>
            <Text style={styles.purchaseCount}>
              {selectedBucket.purchaseCount}{' '}
              {selectedBucket.purchaseCount === 1 ? 'compra' : 'compras'}
            </Text>
          </View>
          <Button
            onPress={() => onViewPurchases(selectedBucket)}
            size="small"
            title="Ver compras"
            variant="secondary"
          />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  total: { gap: spacing.xs, marginBottom: spacing.md },
  totalLabel: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  totalAmount: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.title,
    fontWeight: typography.weight.heavy,
  },
  chartScroll: { marginHorizontal: -spacing.md },
  axisLabel: {
    color: colors.text.muted,
    fontFamily: typography.family.body,
    fontSize: typography.size.label,
  },
  referenceLabel: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.label,
  },
  selection: {
    alignItems: 'center',
    backgroundColor: colors.surface.muted,
    borderRadius: radii.md,
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    padding: spacing.md,
  },
  selectionCopy: { flex: 1, gap: spacing.xs },
  bucketLabel: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  bucketAmount: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.body,
    fontWeight: typography.weight.bold,
  },
  purchaseCount: {
    color: colors.text.muted,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  error: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  errorText: {
    color: colors.text.secondary,
    flex: 1,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
});
