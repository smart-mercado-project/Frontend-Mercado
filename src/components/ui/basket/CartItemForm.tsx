import { zodResolver } from '@hookform/resolvers/zod';
import { useImperativeHandle, type Ref } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import PlusIcon from '@assets/svg/basket/plus.svg';
import { EntryField } from '@/components/ui/basket/EntryField';
import { SkuSummaryCard } from '@/components/ui/basket/SkuSummaryCard';
import { UnitPicker } from '@/components/ui/basket/UnitPicker';
import { UnitPricePanel } from '@/components/ui/basket/UnitPricePanel';
import type { Sku } from '@/services/domains/catalog';
import {
  UNIT_IDS,
  type MeasurementUnit,
} from '@/services/domains/referenceData';
import { colors } from '@/theme/colors';
import {
  borderWidths,
  radii,
  shadows,
  spacing,
  typography,
} from '@/theme/tokens';
import { formatCurrencyBRL, parseDecimalInput } from '@/utils/format/number';
import { getUnitPrice } from '@/utils/pricing/unitPrice';
import {
  cartItemSchema,
  type CartItemInput,
  type CartItemValues,
} from '@/utils/validation/cartItem.schema';

/** Identity a lookup can fill in. The price is never part of it. */
export type CartItemDraft = Omit<
  CartItemInput,
  'quantity' | 'quantityUnitId' | 'priceAmount'
>;

export const EMPTY_DRAFT: CartItemDraft = {
  nameSnapshot: '',
  brandSnapshot: '',
  variantSnapshot: '',
  packageQuantitySnapshot: '',
  packageUnitIdSnapshot: null,
};

/** Trims a stored decimal string for display, so '500.000000' reads as '500'. */
function forDisplay(value: string | null): string {
  if (!value) return '';
  // Only zeroes after the point are padding; '500' must not become '5'.
  if (!value.includes('.')) return value;

  return value.replace(/0+$/, '').replace(/\.$/, '');
}

export function draftFromSku(sku: Sku): CartItemDraft {
  return {
    nameSnapshot: sku.productName,
    brandSnapshot: sku.brand ?? '',
    variantSnapshot: sku.variant ?? '',
    packageQuantitySnapshot: forDisplay(sku.packageQuantity),
    packageUnitIdSnapshot: sku.packageUnitId,
  };
}

export type CartItemFormHandle = {
  /** Replaces the identity fields, leaving the typed price untouched. */
  fillIdentity: (draft: CartItemDraft) => void;
};

type CartItemFormProps = {
  draft: CartItemDraft;
  /** The catalog hit behind the draft, shown as read-only context. */
  sku: Sku | null;
  scannedCode: string | null;
  units: MeasurementUnit[];
  submitting?: boolean;
  onSubmit: (values: CartItemValues) => void;
  ref?: Ref<CartItemFormHandle>;
};

export function CartItemForm({
  draft,
  sku,
  scannedCode,
  units,
  submitting = false,
  onSubmit,
  ref,
}: CartItemFormProps) {
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<CartItemInput, unknown, CartItemValues>({
    // The price is never prefilled: UC016 keeps it with the shopper.
    defaultValues: {
      ...draft,
      quantity: '1',
      quantityUnitId: UNIT_IDS.package,
      priceAmount: '',
    },
    mode: 'onBlur',
    resolver: zodResolver(cartItemSchema),
  });

  useImperativeHandle(ref, () => ({
    fillIdentity: (next) => {
      setValue('nameSnapshot', next.nameSnapshot, { shouldValidate: true });
      setValue('brandSnapshot', next.brandSnapshot);
      setValue('variantSnapshot', next.variantSnapshot);
      setValue('packageQuantitySnapshot', next.packageQuantitySnapshot);
      setValue('packageUnitIdSnapshot', next.packageUnitIdSnapshot);
    },
  }));

  const [packageQuantityText, packageUnitId, quantityText, priceText] =
    useWatch({
      control,
      name: [
        'packageQuantitySnapshot',
        'packageUnitIdSnapshot',
        'quantity',
        'priceAmount',
      ],
    });

  const price = parseDecimalInput(priceText);
  const packageQuantity = parseDecimalInput(packageQuantityText);
  const packageUnit = units.find((unit) => unit.id === packageUnitId);
  const quantity = parseDecimalInput(quantityText);

  const unitPrice =
    price === null || packageQuantity === null || !packageUnit
      ? null
      : getUnitPrice(price, packageQuantity, packageUnit, units);

  /** Names the one thing still blocking the comparison, rather than guessing. */
  const missingForComparison =
    price === null
      ? 'Informe o preço'
      : packageQuantity === null || !packageUnit
        ? 'Informe o conteúdo'
        : 'Sem base de comparação';
  const lineTotal =
    price === null || quantity === null ? null : price * quantity;

  // Package contents only compare within mass and volume; a count has no rate.
  const contentUnits = units.filter(
    (unit) => unit.dimension === 'MASS' || unit.dimension === 'VOLUME',
  );
  const quantityUnits = units.filter(
    (unit) => unit.dimension === 'PACKAGE_COUNT' || unit.dimension === 'COUNT',
  );

  return (
    <View style={styles.container}>
      <SkuSummaryCard scannedCode={scannedCode} sku={sku} />

      <View style={styles.card}>
        <Controller
          control={control}
          name="nameSnapshot"
          render={({ field: { onBlur, onChange, value } }) => (
            <EntryField
              autoCapitalize="sentences"
              errorMessage={errors.nameSnapshot?.message}
              label="Nome do produto *"
              onBlur={onBlur}
              onChangeText={onChange}
              placeholder="Café torrado e moído"
              returnKeyType="next"
              value={value}
            />
          )}
        />

        <View style={styles.row}>
          <Controller
            control={control}
            name="brandSnapshot"
            render={({ field: { onBlur, onChange, value } }) => (
              <EntryField
                containerStyle={styles.rowItem}
                errorMessage={errors.brandSnapshot?.message}
                label="Marca"
                onBlur={onBlur}
                onChangeText={onChange}
                placeholder="Pilão"
                returnKeyType="next"
                size="small"
                tone="muted"
                value={value}
              />
            )}
          />
          <Controller
            control={control}
            name="variantSnapshot"
            render={({ field: { onBlur, onChange, value } }) => (
              <EntryField
                containerStyle={styles.rowItem}
                errorMessage={errors.variantSnapshot?.message}
                label="Variação / Tipo"
                onBlur={onBlur}
                onChangeText={onChange}
                placeholder="Extraforte"
                returnKeyType="next"
                size="small"
                tone="muted"
                value={value}
              />
            )}
          />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardHint}>
          O conteúdo da embalagem é o que permite comparar tamanhos diferentes.
        </Text>

        <View style={styles.row}>
          <View style={styles.rowItem}>
            <View style={styles.pair}>
              <Controller
                control={control}
                name="packageQuantitySnapshot"
                render={({ field: { onBlur, onChange, value } }) => (
                  <EntryField
                    containerStyle={styles.pairValue}
                    errorMessage={errors.packageQuantitySnapshot?.message}
                    keyboardType="decimal-pad"
                    label="Conteúdo"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="500"
                    value={value}
                  />
                )}
              />
              <Controller
                control={control}
                name="packageUnitIdSnapshot"
                render={({ field: { onChange, value } }) => (
                  <UnitPicker
                    label="Unidade do conteúdo"
                    onChange={onChange}
                    units={contentUnits}
                    value={value ?? ''}
                  />
                )}
              />
            </View>
          </View>

          <View style={styles.rowItem}>
            <View style={styles.pair}>
              <Controller
                control={control}
                name="quantity"
                render={({ field: { onBlur, onChange, value } }) => (
                  <EntryField
                    containerStyle={styles.pairValue}
                    errorMessage={errors.quantity?.message}
                    keyboardType="decimal-pad"
                    label="Quantidade *"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="1"
                    value={value}
                  />
                )}
              />
              <Controller
                control={control}
                name="quantityUnitId"
                render={({ field: { onChange, value } }) => (
                  <UnitPicker
                    label="Unidade da quantidade"
                    onChange={onChange}
                    units={quantityUnits}
                    value={value}
                  />
                )}
              />
            </View>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Controller
          control={control}
          name="priceAmount"
          render={({ field: { onBlur, onChange, value } }) => (
            <EntryField
              errorMessage={errors.priceAmount?.message}
              helperText="Confira o valor na etiqueta da prateleira."
              keyboardType="decimal-pad"
              label="Preço por embalagem (R$) *"
              onBlur={onBlur}
              onChangeText={onChange}
              placeholder="0,00"
              prefix="R$"
              returnKeyType="done"
              size="large"
              value={value}
            />
          )}
        />

        <UnitPricePanel
          lineTotal={lineTotal}
          missingLabel={missingForComparison}
          unitPrice={unitPrice}
        />
      </View>

      <Pressable
        accessibilityLabel="Adicionar ao carrinho"
        accessibilityRole="button"
        accessibilityState={{ busy: submitting, disabled: submitting }}
        disabled={submitting}
        onPress={handleSubmit(onSubmit)}
        style={({ pressed }) => [
          styles.primaryAction,
          pressed && styles.pressed,
          submitting && styles.disabled,
        ]}
      >
        <PlusIcon />
        <Text style={styles.primaryActionLabel}>
          {lineTotal === null
            ? 'Adicionar ao carrinho'
            : `Adicionar ao carrinho (${formatCurrencyBRL(lineTotal)})`}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  card: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.subtle,
    borderRadius: radii.xl,
    borderWidth: borderWidths.thin,
    gap: spacing.md,
    padding: spacing.lg,
    ...shadows.card,
  },
  cardHint: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
    lineHeight: typography.lineHeight.micro,
  },
  row: { flexDirection: 'row', gap: spacing.md },
  rowItem: { flex: 1 },
  pair: { alignItems: 'flex-end', flexDirection: 'row', gap: spacing.xs },
  pairValue: { flex: 1 },
  primaryAction: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderRadius: radii.lg,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: spacing.lg,
  },
  primaryActionLabel: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.loose,
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});
