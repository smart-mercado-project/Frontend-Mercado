import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { EntryField } from '@/components/ui/basket/EntryField';
import { BottomSheet, EmptyState } from '@/components/ui/shared';
import { captureCopy } from '@/constants/captureCopy';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useItemHistory } from '@/hooks/useItemHistory';
import type { ItemHistoryEntry } from '@/services/domains/itemHistory';
import type { MeasurementUnit } from '@/services/domains/referenceData';
import { describePackage } from '@/utils/format/measurement';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import { describeRequestError } from '@/utils/errors/describeRequestError';
import { formatCurrencyBRL } from '@/utils/format/number';

type ProductHistorySheetProps = {
  visible: boolean;
  /** Reference units, so a stored code reads as the word on the label. */
  units?: MeasurementUnit[];
  onClose: () => void;
  onSelect: (entry: ItemHistoryEntry) => void;
  onManualEntry: () => void;
};

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('pt-BR').format(new Date(value));
}

export function ProductHistorySheet({
  visible,
  units = [],
  onClose,
  onSelect,
  onManualEntry,
}: ProductHistorySheetProps) {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query);
  const { items, isLoading, isError, error, refetch } = useItemHistory(
    debouncedQuery,
    visible,
  );

  return (
    <BottomSheet
      description="Os preços são referências de compras anteriores e podem não corresponder ao valor atual."
      footer={
        <Pressable
          accessibilityRole="button"
          onPress={onManualEntry}
          style={({ pressed }) => [styles.manual, pressed && styles.pressed]}
        >
          <Text style={styles.manualLabel}>{captureCopy.entry.manual}</Text>
        </Pressable>
      }
      onClose={onClose}
      title="Histórico de produtos"
      visible={visible}
    >
      <EntryField
        accessibilityLabel="Buscar no histórico"
        autoCapitalize="none"
        autoCorrect={false}
        label="Buscar produto"
        onChangeText={setQuery}
        placeholder="Digite o nome do produto"
        returnKeyType="search"
        value={query}
      />

      {isLoading ? (
        <ActivityIndicator
          accessibilityLabel="Carregando histórico"
          color={colors.brand.secondary}
          testID="history-loading"
        />
      ) : null}

      {isError ? (
        <>
          <Text accessibilityRole="alert" style={styles.error}>
            {describeRequestError(error, {
              fallback: 'Não foi possível carregar o histórico.',
            })}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void refetch()}
            style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
          >
            <Text style={styles.retryLabel}>Tentar de novo</Text>
          </Pressable>
        </>
      ) : null}

      {!isLoading && !isError && items.length === 0 ? (
        <EmptyState
          description={
            debouncedQuery.trim()
              ? 'Tente buscar por outro nome ou preencha os dados manualmente.'
              : 'Os produtos de compras anteriores aparecerão aqui.'
          }
          title={
            debouncedQuery.trim()
              ? 'Nenhum produto encontrado'
              : 'Seu histórico está vazio'
          }
        />
      ) : null}

      {items.map((entry, index) => (
        <Pressable
          accessibilityLabel={`Selecionar ${entry.name}`}
          accessibilityRole="button"
          key={`${entry.skuId ?? entry.name}-${index}`}
          onPress={() => onSelect(entry)}
          style={({ pressed }) => [styles.result, pressed && styles.pressed]}
        >
          <Text style={styles.resultName}>{entry.name}</Text>
          <Text style={styles.resultDetails}>
            {[
              entry.brand,
              entry.variant,
              describePackage(entry.packageContent, units),
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <Text style={styles.resultPrice}>
            Último preço pago:{' '}
            {formatCurrencyBRL(Number(entry.lastPrice.amount))} em{' '}
            {formatDate(entry.lastPrice.observedAt)} (referência histórica, não
            é o preço atual)
          </Text>
        </Pressable>
      ))}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  result: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.subtle,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    gap: spacing.xs,
    padding: spacing.md,
  },
  resultName: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  resultDetails: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.label,
  },
  resultPrice: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.label,
    fontWeight: typography.weight.bold,
  },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  retry: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderRadius: radii.md,
    justifyContent: 'center',
    minHeight: 44,
  },
  retryLabel: {
    color: colors.text.inverse,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  manual: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  manualLabel: {
    color: colors.brand.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  pressed: { opacity: 0.8 },
});
