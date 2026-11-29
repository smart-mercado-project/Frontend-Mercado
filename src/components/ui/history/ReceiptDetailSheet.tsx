import Ionicons from '@react-native-vector-icons/ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { Badge, BottomSheet, Button, Skeleton } from '@/components/ui/shared';
import { colors } from '@/theme/colors';
import { spacing, typography } from '@/theme/tokens';
import type { HistoryPurchase } from '@/services/domains/history';
import { formatDay } from '@/utils/format/date';
import { formatBRL } from '@/utils/format/money';
import { formatStoredDecimal } from '@/utils/format/number';
import { formatUnit } from '@/utils/format/unit';
import { formatLineAmount } from '@/utils/format/lineAmount';

export function ReceiptDetailSheet({
  purchase,
  visible,
  onClose,
  error,
  loading = false,
  onRetry,
}: {
  purchase?: HistoryPurchase;
  visible: boolean;
  onClose: () => void;
  error?: string;
  loading?: boolean;
  onRetry?: () => void;
}) {
  return (
    <BottomSheet
      title={`Compra de ${purchase ? formatDay(purchase.completedAt) : ''}`}
      visible={visible}
      onClose={onClose}
    >
      {loading ? (
        <Skeleton count={1} height={112} />
      ) : error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          {onRetry ? (
            <Button
              onPress={onRetry}
              title="Tentar de novo"
              variant="secondary"
            />
          ) : null}
        </View>
      ) : purchase ? (
        <>
          <Text style={styles.amount}>{formatBRL(purchase.totalAmount)}</Text>
          {purchase.budgetResult ? (
            <Badge
              label={
                purchase.budgetResult.status === 'WITHIN_BUDGET'
                  ? 'Dentro do teto'
                  : `Passou ${formatBRL(purchase.budgetResult.amount)}`
              }
              tone={
                purchase.budgetResult.status === 'WITHIN_BUDGET'
                  ? 'success'
                  : 'warning'
              }
            />
          ) : null}
          {purchase.shoppingListName ? (
            <Text style={styles.listName}>{purchase.shoppingListName}</Text>
          ) : null}
          {purchase.lines?.map((line) => (
            <View key={line.id} style={styles.lineRow}>
              <View style={styles.lineCopy}>
                <Text style={styles.lineName}>{line.name}</Text>
                {line.brand || line.variant ? (
                  <Text style={styles.lineMeta}>
                    {[line.brand, line.variant].filter(Boolean).join(' ')}
                  </Text>
                ) : null}
                {line.categoryName || line.categoryPath ? (
                  <Text style={styles.lineMeta}>
                    {line.categoryName ?? line.categoryPath}
                  </Text>
                ) : null}
              </View>
              <View style={styles.lineAmountWrap}>
                <Text style={styles.lineAmount}>
                  {formatLineAmount(line, formatUnit)} ×{' '}
                  {formatBRL(line.priceAmount)}
                </Text>
                <Text style={styles.lineTotal}>
                  {formatBRL(line.lineTotal)}
                </Text>
              </View>
            </View>
          ))}
          {purchase.checklist && purchase.checklist.length > 0 ? (
            <View style={styles.checklist}>
              <Text style={styles.sectionTitle}>Itens planejados</Text>
              {purchase.checklist.map((item) => (
                <View key={item.id} style={styles.checkRow}>
                  <Ionicons
                    color={
                      item.status === 'CHECKED'
                        ? colors.status.success
                        : item.status === 'SKIPPED'
                          ? colors.status.warning
                          : colors.text.secondary
                    }
                    name={
                      item.status === 'CHECKED'
                        ? 'checkmark-circle'
                        : item.status === 'SKIPPED'
                          ? 'close-circle'
                          : 'ellipse-outline'
                    }
                    size={16}
                  />
                  <Text style={styles.checkLabel}>
                    {item.name} · {formatStoredDecimal(item.plannedQuantity)}{' '}
                    {formatUnit(item.plannedUnit)}
                    {item.status === 'CHECKED'
                      ? ' · Comprado'
                      : item.status === 'SKIPPED'
                        ? ' · Pulado'
                        : ' · Pendente'}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  errorBox: { gap: spacing.md },
  errorText: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  amount: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.display,
    fontWeight: typography.weight.heavy,
  },
  listName: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  lineRow: {
    borderBottomColor: colors.border.default,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
    paddingBottom: spacing.sm,
  },
  lineCopy: { flex: 1 },
  lineName: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
  },
  lineMeta: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  lineAmountWrap: { alignItems: 'flex-end', gap: spacing.xs },
  lineAmount: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  lineTotal: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
  },
  checklist: { gap: spacing.sm },
  sectionTitle: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.bold,
  },
  checkRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  checkLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
});
