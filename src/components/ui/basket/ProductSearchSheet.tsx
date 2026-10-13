import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { EntryField } from '@/components/ui/basket/EntryField';
import { BottomSheet } from '@/components/ui/shared';
import type { CatalogSku } from '@/services/domains/catalog';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import {
  productSearchSchema,
  type ProductSearchValues,
} from '@/utils/validation/cartItem.schema';

type ProductSearchSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** A code or a name; the caller routes it to the right lookup. */
  onSearch: (query: string) => void;
  onSelect: (sku: CatalogSku) => void;
  onManualEntry: () => void;
  results: CatalogSku[];
  searching?: boolean;
  searched?: boolean;
  errorMessage?: string;
};

/**
 * The typed half of the lookup the story asks for. One field takes either a
 * barcode or a product name, so a camera the shopper cannot use is never the
 * only way to identify a product.
 */
export function ProductSearchSheet({
  visible,
  onClose,
  onSearch,
  onSelect,
  onManualEntry,
  results,
  searching = false,
  searched = false,
  errorMessage,
}: ProductSearchSheetProps) {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<{ query: string }, unknown, ProductSearchValues>({
    defaultValues: { query: '' },
    mode: 'onBlur',
    resolver: zodResolver(productSearchSchema),
  });

  const submit = handleSubmit(({ query }) => onSearch(query));

  return (
    <BottomSheet
      description="Busque pelo código de barras ou pelo nome do produto."
      footer={
        <Pressable
          accessibilityRole="button"
          onPress={onManualEntry}
          style={({ pressed }) => [styles.manual, pressed && styles.pressed]}
        >
          <Text style={styles.manualLabel}>Preencher manualmente</Text>
        </Pressable>
      }
      onClose={onClose}
      title="Buscar produto"
      visible={visible}
    >
      <Controller
        control={control}
        name="query"
        render={({ field: { onBlur, onChange, value } }) => (
          <EntryField
            autoCapitalize="none"
            autoCorrect={false}
            errorMessage={errors.query?.message}
            label="Nome ou código de barras"
            onBlur={onBlur}
            onChangeText={onChange}
            onSubmitEditing={submit}
            placeholder="Arroz, ou 7891234567895"
            returnKeyType="search"
            value={value}
          />
        )}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy: searching, disabled: searching }}
        disabled={searching}
        onPress={submit}
        style={({ pressed }) => [
          styles.searchAction,
          pressed && styles.pressed,
          searching && styles.disabled,
        ]}
      >
        <Text style={styles.searchActionLabel}>Buscar</Text>
      </Pressable>

      {errorMessage ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {errorMessage}
        </Text>
      ) : null}

      {searching ? <ActivityIndicator color={colors.brand.secondary} /> : null}

      {results.map((sku) => (
        <Pressable
          accessibilityLabel={`Preencher com ${sku.name}`}
          accessibilityRole="button"
          key={sku.id}
          onPress={() => onSelect(sku)}
          style={({ pressed }) => [styles.result, pressed && styles.pressed]}
        >
          <Text style={styles.resultName}>{sku.name}</Text>
          <Text style={styles.resultDetails}>
            {[
              sku.brand,
              sku.variant,
              sku.packageContent
                ? sku.packageContent.quantity + ' ' + sku.packageContent.unit
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </Pressable>
      ))}

      {searched && !searching && results.length === 0 ? (
        <Text style={styles.empty}>
          Nenhum produto encontrado. Preencha os dados manualmente para seguir
          com a compra.
        </Text>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  searchAction: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderRadius: radii.md,
    justifyContent: 'center',
    minHeight: 48,
  },
  searchActionLabel: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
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
  empty: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.meta,
  },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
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
  disabled: { opacity: 0.5 },
});
