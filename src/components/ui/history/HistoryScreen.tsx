import Ionicons from '@react-native-vector-icons/ionicons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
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
import {
  useHistoryPurchases,
  useHistorySummary,
  usePurchaseDetail,
} from '@/services/domains/historyQueries';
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

  const summary = useHistorySummary();
  const purchases = useHistoryPurchases();
  const detail = usePurchaseDetail(purchaseId, Boolean(purchaseId));
  const refetchSummary = summary.refetch;
  const refetchPurchases = purchases.refetch;

  useFocusEffect(
    useCallback(() => {
      void refetchSummary();
      void refetchPurchases();
    }, [refetchPurchases, refetchSummary]),
  );

  const loading = summary.isPending || purchases.isPending;
  const list = purchases.data?.items ?? [];
  const total = purchases.data?.total ?? list.length;
  const summaryData = summary.data;
  /**
   * Losing the connection is no reason to blank a history already on screen.
   * The error card takes the screen only when neither query has an answer to
   * show; when just one failed, its own block says so and offers the retry.
   */
  const error =
    (summary.isError || purchases.isError) && !summaryData && !purchases.data;
  const highlights = buildHighlights(summaryData, list, total);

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
        <HistoryHeader loading />
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.loadingCards}>
            {Array.from({ length: 2 }, (_, index) => (
              <Card key={index} padding="small" variant="muted">
                <Skeleton count={1} height={spacing['4xl'] + spacing['3xl']} />
              </Card>
            ))}
          </View>
        </ScrollView>
        {sheet}
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView edges={['bottom']} style={styles.screen}>
        <HistoryHeader />
        <View style={styles.content}>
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
              }}
            />
          </Card>
        </View>
        {sheet}
      </SafeAreaView>
    );
  }

  const purchaseCount = summaryData?.purchaseCount ?? 0;

  if (purchaseCount === 0 && list.length === 0 && !purchaseId) {
    return (
      <SafeAreaView edges={['bottom']} style={styles.screen}>
        <HistoryHeader />
        <View style={styles.content}>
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
              title="Nenhuma compra nos últimos 30 dias"
              description="Quando você concluir uma compra, ela aparece aqui."
              actionLabel="Começar uma compra"
              onAction={() => router.push('/home')}
            />
          </Card>
        </View>
        {sheet}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['bottom']} style={styles.screen}>
      <HistoryHeader summary={summaryData} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {highlights.length > 0 ? (
          <>
            <SectionHeader title="Destaques" />
            <HighlightList items={highlights} />
          </>
        ) : null}

        <SectionHeader title="Suas compras" />
        {list.length === 0 ? (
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
