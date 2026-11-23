import Ionicons from '@react-native-vector-icons/ionicons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Card,
  EmptyState,
  SectionHeader,
  Skeleton,
} from '@/components/ui/shared';
import { HistoryHeader } from '@/components/ui/history/HistoryHeader';
import { HighlightList } from '@/components/ui/history/HighlightList';
import { ReceiptDetailSheet } from '@/components/ui/history/ReceiptDetailSheet';
import { ReceiptRow } from '@/components/ui/history/ReceiptRow';
import { RangeSelector } from '@/components/ui/history/RangeSelector';
import { CustomRangeSheet } from '@/components/ui/history/CustomRangeSheet';
import { SpendingChart } from '@/components/ui/history/SpendingChart';
import {
  useHistoryPurchases,
  useHistorySummary,
  usePurchaseDetail,
  useSpendingSeries,
} from '@/services/domains/historyQueries';
import type { SpendingSeriesBucket } from '@/services/domains/spendingSeries';
import type { HistoryRange } from '@/utils/history/range';
import {
  DEFAULT_HISTORY_RANGE,
  formatRangeChip,
  historyRangeKey,
} from '@/utils/history/range';
import { formatBucketAxisLabel } from '@/utils/history/seriesLabels';
import { buildHighlights } from '@/utils/history/highlights';
import { describeRequestError } from '@/utils/errors/describeRequestError';
import { requestErrorCode } from '@/utils/errors/requestErrorCode';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/tokens';

export default function HistoryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ purchaseId?: string | string[] }>();
  const purchaseId = Array.isArray(params.purchaseId)
    ? params.purchaseId[0]
    : params.purchaseId;

  const [range, setRange] = useState<HistoryRange>(DEFAULT_HISTORY_RANGE);
  const [customRangeVisible, setCustomRangeVisible] = useState(false);
  const [bucketFilter, setBucketFilter] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const purchasesOffset = useRef<number | null>(null);
  const summary = useHistorySummary(range);
  const purchases = useHistoryPurchases(
    bucketFilter ? { kind: 'custom', ...bucketFilter } : range,
  );
  const spendingSeries = useSpendingSeries(range);
  const detail = usePurchaseDetail(purchaseId, Boolean(purchaseId));
  const refetchSummary = summary.refetch;
  const refetchPurchases = purchases.refetch;
  const refetchSpendingSeries = spendingSeries.refetch;

  useFocusEffect(
    useCallback(() => {
      void refetchSummary();
      void refetchPurchases();
      void refetchSpendingSeries();
    }, [refetchPurchases, refetchSpendingSeries, refetchSummary]),
  );

  useEffect(() => {
    if (bucketFilter && purchasesOffset.current !== null) {
      scrollRef.current?.scrollTo({
        y: purchasesOffset.current,
        animated: true,
      });
    }
  }, [bucketFilter]);

  const list = purchases.data?.items ?? [];
  const total = purchases.data?.total ?? list.length;
  const summaryData = summary.data;
  /**
   * While another range loads, the previous one stays on screen so the scroll
   * position survives. An empty previous range is not shown, though: it would
   * claim the new range has no purchases before the answer arrives.
   */
  const stale = summary.isPlaceholderData || purchases.isPlaceholderData;
  const loading =
    summary.isPending ||
    purchases.isPending ||
    (stale && (summaryData?.purchaseCount ?? 0) === 0 && list.length === 0);
  /**
   * Losing the connection is no reason to blank a history already on screen.
   * The error card takes the screen only when neither query has an answer to
   * show; when just one failed, its own block says so and offers the retry.
   */
  const error =
    (summary.isError || purchases.isError) && !summaryData && !purchases.data;
  const highlights =
    bucketFilter || stale ? [] : buildHighlights(summaryData, list, total);

  const changeRange = (nextRange: HistoryRange) => {
    setRange(nextRange);
    setBucketFilter(null);
  };

  const applyBucketFilter = (bucket: SpendingSeriesBucket) => {
    const from =
      bucket.start < (spendingSeries.data?.from ?? bucket.start)
        ? (spendingSeries.data?.from ?? bucket.start)
        : bucket.start;
    const to =
      bucket.end > (spendingSeries.data?.to ?? bucket.end)
        ? (spendingSeries.data?.to ?? bucket.end)
        : bucket.end;

    setBucketFilter({ from, to });
  };

  const bucketLabel =
    bucketFilter && spendingSeries.data
      ? formatBucketAxisLabel(
          { start: bucketFilter.from, end: bucketFilter.to },
          spendingSeries.data.granularity,
        )
      : undefined;

  const onPurchasesLayout = (event: LayoutChangeEvent) => {
    purchasesOffset.current = event.nativeEvent.layout.y;
  };

  const rangeSelector = (
    <RangeSelector
      onChange={changeRange}
      onOpenCustom={() => setCustomRangeVisible(true)}
      range={range}
    />
  );
  const rangeSheet = customRangeVisible ? (
    <CustomRangeSheet
      initialRange={range}
      onApply={changeRange}
      onClose={() => setCustomRangeVisible(false)}
      visible
    />
  ) : null;
  const chart = (
    <SpendingChart
      errorMessage={
        requestErrorCode(spendingSeries.error) === 'INVALID_PERIOD'
          ? 'Este período é muito longo. Escolha um intervalo menor.'
          : undefined
      }
      isError={spendingSeries.isError}
      isLoading={spendingSeries.isPending}
      key={historyRangeKey(range)}
      onRetry={() => {
        void spendingSeries.refetch();
      }}
      onViewPurchases={applyBucketFilter}
      series={spendingSeries.data}
    />
  );

  const openDetail = (id: string) => {
    router.setParams({ purchaseId: id });
  };

  const shownDetail = detail.data ?? undefined;
  const sheet = (
    <ReceiptDetailSheet
      error={
        detail.isError
          ? requestErrorCode(detail.error) === 'PURCHASE_NOT_FOUND'
            ? 'Não encontramos esta compra.'
            : (describeRequestError(detail.error, {
                fallback: 'Não foi possível carregar o recibo.',
              }) ?? 'Não foi possível carregar o recibo.')
          : undefined
      }
      onClose={() => router.setParams({ purchaseId: undefined })}
      onRetry={() => detail.refetch()}
      loading={detail.isPending}
      purchase={
        shownDetail ?? list.find((purchase) => purchase.id === purchaseId)
      }
      visible={Boolean(purchaseId)}
    />
  );

  if (loading) {
    return (
      <SafeAreaView edges={['bottom']} style={styles.screen}>
        <HistoryHeader loading range={range} />
        <ScrollView contentContainerStyle={styles.content}>
          {rangeSelector}
          {chart}
          <View style={styles.loadingCards}>
            {Array.from({ length: 2 }, (_, index) => (
              <Card key={index} padding="small" variant="muted">
                <Skeleton count={1} height={spacing['4xl'] + spacing['3xl']} />
              </Card>
            ))}
          </View>
        </ScrollView>
        {sheet}
        {rangeSheet}
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView edges={['bottom']} style={styles.screen}>
        <HistoryHeader range={range} />
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {rangeSelector}
          {chart}
          <Card padding="large">
            <EmptyState
              title="Não foi possível carregar o histórico"
              description={
                describeRequestError(summary.error ?? purchases.error, {
                  fallback: 'Tente novamente em instantes.',
                }) ?? 'Tente novamente em instantes.'
              }
              actionLabel="Tentar de novo"
              onAction={() => {
                void summary.refetch();
                void purchases.refetch();
                void spendingSeries.refetch();
              }}
            />
          </Card>
        </ScrollView>
        {sheet}
        {rangeSheet}
      </SafeAreaView>
    );
  }

  const purchaseCount = summaryData?.purchaseCount ?? 0;

  const emptyHistory = purchaseCount === 0 && list.length === 0 && !purchaseId;
  const emptyTitle =
    range.kind === 'custom'
      ? `Nenhuma compra entre ${formatRangeChip(range)}`
      : range.preset === '1Y'
        ? 'Nenhuma compra no último ano'
        : `Nenhuma compra nos últimos ${formatRangeChip(range)}`;

  if (emptyHistory) {
    return (
      <SafeAreaView edges={['bottom']} style={styles.screen}>
        <HistoryHeader range={range} />
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {rangeSelector}
          {chart}
          <Card padding="none">
            <EmptyState
              icon={
                <Ionicons
                  accessibilityLabel="Recibo"
                  color={colors.brand.primary}
                  name="receipt-outline"
                  size={spacing['2xl']}
                />
              }
              title={emptyTitle}
              description="Quando você concluir uma compra, ela aparece aqui."
              actionLabel="Começar uma compra"
              onAction={() => router.push('/home')}
            />
          </Card>
        </ScrollView>
        {sheet}
        {rangeSheet}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['bottom']} style={styles.screen}>
      <HistoryHeader
        loading={summary.isPlaceholderData}
        range={range}
        summary={summaryData}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
      >
        {rangeSelector}
        {chart}
        {highlights.length > 0 ? (
          <>
            <SectionHeader title="Destaques" />
            <HighlightList items={highlights} />
          </>
        ) : null}

        <SectionHeader
          actionLabel={bucketFilter ? 'Limpar filtro' : undefined}
          description={bucketLabel}
          onAction={bucketFilter ? () => setBucketFilter(null) : undefined}
          onLayout={onPurchasesLayout}
          title="Suas compras"
        />
        {purchases.isPlaceholderData ? (
          <Card padding="small" variant="muted">
            <Skeleton count={1} height={spacing['4xl'] + spacing['3xl']} />
          </Card>
        ) : list.length === 0 ? (
          <Card padding="none">
            {purchases.isError ? (
              <EmptyState
                title="Não foi possível carregar suas compras"
                description={
                  describeRequestError(purchases.error, {
                    fallback: 'Tente novamente em instantes.',
                  }) ?? 'Tente novamente em instantes.'
                }
                actionLabel="Tentar de novo"
                onAction={() => void purchases.refetch()}
              />
            ) : (
              <EmptyState
                title="Sem compras no período"
                description="Quando você concluir uma compra, ela aparece aqui."
              />
            )}
          </Card>
        ) : (
          list.map((purchase) => (
            <ReceiptRow
              key={purchase.id}
              onPress={() => openDetail(purchase.id)}
              purchase={purchase}
            />
          ))
        )}
      </ScrollView>
      {sheet}
      {rangeSheet}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface.canvas, flex: 1 },
  loadingCards: { gap: spacing.sm },
  content: {
    gap: spacing.xl,
    padding: spacing.xl,
    paddingBottom: spacing['4xl'],
  },
});
