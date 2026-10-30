import { zodResolver } from '@hookform/resolvers/zod';
import { useImperativeHandle, type Ref } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import PlusIcon from '@assets/svg/basket/plus.svg';
import { EntryField } from '@/components/ui/basket/EntryField';
import { SkuSummaryCard } from '@/components/ui/basket/SkuSummaryCard';
import { UnitPicker } from '@/components/ui/basket/UnitPicker';
import { UnitPricePanel } from '@/components/ui/basket/UnitPricePanel';
import type { CatalogSku } from '@/services/domains/catalog';
import type { ItemHistoryEntry } from '@/services/domains/itemHistory';
import {
  UNIT_CODES,
  type MeasurementUnit,
} from '@/services/domains/referenceData';
import type { CartItem } from '@/services/domains/shopping';
import { colors } from '@/theme/colors';
import {
  borderWidths,
  radii,
  shadows,
  spacing,
  typography,
} from '@/theme/tokens';
import {
  formatCurrencyBRL,
  formatStoredDecimal,
  parseDecimalInput,
} from '@/utils/format/number';
import { getUnitPrice } from '@/utils/pricing/unitPrice';
import {
  cartItemSchema,
  type CartItemInput,
  type CartItemValues,
} from '@/utils/validation/cartItem.schema';

/** Every field as the form holds it, which is all text plus the unit codes. */
export type CartItemDraft = CartItemInput;

export const EMPTY_DRAFT: CartItemDraft = {
  name: '',
  brand: '',
  variant: '',
  packageQuantity: '',
  packageUnit: '',
  quantity: '1',
  unit: UNIT_CODES.package,
  priceAmount: '',
};

/** Money keeps both decimals, so a price reads '13,90' and never '13,9'. */
function priceForDisplay(value: string | undefined): string {
  if (!value) return '';

  const amount = Number(value);

  return Number.isFinite(amount) ? amount.toFixed(2).replace('.', ',') : '';
}

/** Identity from the catalog. The price stays with the shopper. */
export function draftFromSku(sku: CatalogSku): CartItemDraft {
  return {
    ...EMPTY_DRAFT,
    name: sku.name,
    brand: sku.brand ?? '',
    variant: sku.variant ?? '',
    packageQuantity: formatStoredDecimal(sku.packageContent?.quantity),
    packageUnit: sku.packageContent?.unit ?? '',
  };
}

/** Identity and the most recent historical price, ready for shopper review. */
export function draftFromHistoryEntry(entry: ItemHistoryEntry): CartItemDraft {
  return {
    ...EMPTY_DRAFT,
    name: entry.name,
    brand: entry.brand ?? '',
    variant: entry.variant ?? '',
    packageQuantity: formatStoredDecimal(entry.packageContent?.quantity),
    packageUnit: entry.packageContent?.unit ?? '',
    priceAmount: priceForDisplay(entry.lastPrice.amount),
  };
}

/** Everything from a line already in the cart, for editing it. */
export function draftFromCartItem(item: CartItem): CartItemDraft {
  return {
    name: item.name,
    brand: item.brand ?? '',
    variant: item.variant ?? '',
    packageQuantity: formatStoredDecimal(item.packageContent?.quantity),
    packageUnit: item.packageContent?.unit ?? '',
    quantity: formatStoredDecimal(item.quantity),
    unit: item.unit,
    priceAmount: priceForDisplay(item.priceAmount),
  };
}

export type CartItemFormHandle = {
  /** Replaces identity and applies a supplied historical price when present. */
  fillIdentity: (draft: CartItemDraft) => void;
  /** Puts a price chosen elsewhere, such as from a label reading, in the field. */
  setPrice: (price: string) => void;
};

type CartItemFormProps = {
  draft: CartItemDraft;
  /** The catalog hit behind the draft, shown as read-only context. */
  sku?: CatalogSku | null;
  scannedCode?: string | null;
  units: MeasurementUnit[];
  submitting?: boolean;
  submitLabel?: string;
  /** Hides the catalog card when the form edits a line already in the cart. */
  showSummary?: boolean;
  onSubmit: (values: CartItemValues) => void;
  /** Follows the price field, for a caller that shows what it matches. */
  onPriceChange?: (price: string) => void;
  ref?: Ref<CartItemFormHandle>;
};

export function CartItemForm({
  draft,
  sku = null,
  scannedCode = null,
  units,
  submitting = false,
  submitLabel = 'Adicionar ao carrinho',
  showSummary = true,
  onSubmit,
  onPriceChange,
  ref,
}: CartItemFormProps) {
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<CartItemInput, unknown, CartItemValues>({
    defaultValues: draft,
    mode: 'onBlur',
    resolver: zodResolver(cartItemSchema),
  });

  useImperativeHandle(ref, () => ({
    fillIdentity: (next) => {
      setValue('name', next.name, { shouldValidate: true });
      setValue('brand', next.brand);
      setValue('variant', next.variant);
      setValue('packageQuantity', next.packageQuantity);
      setValue('packageUnit', next.packageUnit);
      if (next.priceAmount) {
        setValue('priceAmount', next.priceAmount);
      }
    },
    setPrice: (price) => {
      setValue('priceAmount', price, { shouldValidate: true });
      onPriceChange?.(price);
    },
  }));

  const [packageQuantityText, packageUnit, quantityText, priceText] = useWatch({
    control,
    name: ['packageQuantity', 'packageUnit', 'quantity', 'priceAmount'],
  });

  const price = parseDecimalInput(priceText);
  const packageQuantity = parseDecimalInput(packageQuantityText);
  const quantity = parseDecimalInput(quantityText);

  const unitPrice =
    price === null || packageQuantity === null || !packageUnit
      ? null
      : getUnitPrice(price, packageQuantity, packageUnit);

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
    (unit) => unit.dimension !== 'LENGTH' && unit.dimension !== 'SERVING',
  );

  return (
    <View style={styles.container}>
      {showSummary ? (
        <SkuSummaryCard scannedCode={scannedCode} sku={sku} />
      ) : null}

      <View style={styles.card}>
        <Controller
          control={control}
          name="name"
          render={({ field: { onBlur, onChange, value } }) => (
            <EntryField
              autoCapitalize="sentences"
              errorMessage={errors.name?.message}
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
            name="brand"
            render={({ field: { onBlur, onChange, value } }) => (
              <EntryField
                containerStyle={styles.rowItem}
                errorMessage={errors.brand?.message}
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
            name="variant"
            render={({ field: { onBlur, onChange, value } }) => (
              <EntryField
                containerStyle={styles.rowItem}
                errorMessage={errors.variant?.message}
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
                name="packageQuantity"
                render={({ field: { onBlur, onChange, value } }) => (
                  <EntryField
                    containerStyle={styles.pairValue}
                    errorMessage={errors.packageQuantity?.message}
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
                name="packageUnit"
                render={({ field: { onChange, value } }) => (
                  <UnitPicker
                    label="Unidade do conteúdo"
                    onChange={onChange}
                    units={contentUnits}
                    value={value}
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
                name="unit"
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
              onChangeText={(text) => {
                onChange(text);
                onPriceChange?.(text);
              }}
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
        accessibilityLabel={submitLabel}
        accessibilityRole="button"
        accessibilityState={{ busy: submitting, disabled: submitting }}
        disabled={submitting}
        onPress={() => void handleSubmit(onSubmit)()}
        style={({ pressed }) => [
          styles.primaryAction,
          pressed && styles.pressed,
          submitting && styles.disabled,
        ]}
      >
        <PlusIcon />
        <Text style={styles.primaryActionLabel}>
          {lineTotal === null
            ? submitLabel
            : `${submitLabel} (${formatCurrencyBRL(lineTotal)})`}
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
    flexShrink: 1,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.loose,
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});
