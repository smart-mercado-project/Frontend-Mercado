import { zodResolver } from '@hookform/resolvers/zod';
import { useImperativeHandle, type ReactNode, type Ref } from 'react';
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
  type MeasurementDimension,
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
  exceedsDecimalScale,
  formatCurrencyBRL,
  formatStoredDecimal,
  parseDecimalInput,
} from '@/utils/format/number';
import { joinPt } from '@/utils/format/list';
import { getUnitPrice } from '@/utils/pricing/unitPrice';
import {
  cartItemSchema,
  type CartItemInput,
  type CartItemValues,
} from '@/utils/validation/cartItem.schema';

/** Dimensions a package's contents can be given in, as the server compares them. */
const CONTENT_DIMENSIONS = new Set<MeasurementDimension>([
  'MASS',
  'VOLUME',
  'COUNT',
  'LENGTH',
  'WASH',
]);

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
  /** Every field as it stands now. */
  values: () => CartItemDraft;
  /** Puts the given values in their fields, leaving the others as they are. */
  fillFields: (fields: Partial<CartItemDraft>) => void;
};

type CartItemFormProps = {
  draft: CartItemDraft;
  /** The catalog hit behind the draft, shown as read-only context. */
  sku?: CatalogSku | null;
  units: MeasurementUnit[];
  submitting?: boolean;
  submitLabel?: string;
  /** Hides the catalog card when the form edits a line already in the cart. */
  showSummary?: boolean;
  onSubmit: (values: CartItemValues) => void;
  /** Follows the price field, for a caller that shows what it matches. */
  onPriceChange?: (price: string) => void;
  /** Shown above the button, such as the list item the line is bought for. */
  beforeSubmit?: ReactNode;
  ref?: Ref<CartItemFormHandle>;
};

export function CartItemForm({
  draft,
  sku = null,
  units,
  submitting = false,
  submitLabel = 'Adicionar ao carrinho',
  showSummary = true,
  onSubmit,
  onPriceChange,
  beforeSubmit,
  ref,
}: CartItemFormProps) {
  const {
    control,
    getValues,
    handleSubmit,
    setFocus,
    setValue,
    formState: { errors },
  } = useForm<CartItemInput, unknown, CartItemValues>({
    defaultValues: draft,
    // Nothing is called wrong while it is still being typed: the first
    // submit says everything that is missing at once, puts the cursor on the
    // first of it, and from then on each field clears as it is fixed.
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    shouldFocusError: true,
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
    values: () => getValues(),
    fillFields: (fields) => {
      for (const [field, value] of Object.entries(fields)) {
        setValue(field as keyof CartItemDraft, value);
      }
    },
  }));

  const [nameText, packageQuantityText, packageUnit, quantityText, priceText] =
    useWatch({
      control,
      name: [
        'name',
        'packageQuantity',
        'packageUnit',
        'quantity',
        'priceAmount',
      ],
    });

  const price = parseDecimalInput(priceText);
  const packageQuantity = parseDecimalInput(packageQuantityText);
  const quantity = parseDecimalInput(quantityText);
  const invalidPrice =
    priceText.includes('-') || exceedsDecimalScale(priceText, 2);
  const invalidPackageQuantity =
    packageQuantityText.includes('-') ||
    exceedsDecimalScale(packageQuantityText, 6);
  const invalidQuantity =
    quantityText.includes('-') || exceedsDecimalScale(quantityText, 6);

  const unitPrice =
    price === null ||
    packageQuantity === null ||
    !packageUnit ||
    invalidPrice ||
    invalidPackageQuantity
      ? null
      : getUnitPrice(price, packageQuantity, packageUnit);

  /**
   * Names the one thing still blocking the comparison. A content that does
   * not compare (a count) has nothing to ask for, so it shows no figure.
   */
  const missingForComparison = invalidPrice
    ? 'Preço inválido'
    : invalidPackageQuantity
      ? 'Conteúdo inválido'
      : price === null
        ? 'Informe o preço'
        : packageQuantity === null || !packageUnit
          ? 'Informe o conteúdo'
          : '--';

  const lineTotal =
    price === null || quantity === null || invalidPrice || invalidQuantity
      ? null
      : price * quantity;

  /**
   * What the button still waits for, said on the button itself: a blocked
   * submit that did not say why was one of the things shoppers stumbled on.
   * Only emptiness counts here; whether a value is valid is the submit's job.
   */
  const hasContent = Boolean(packageQuantityText?.trim());
  const missing = [
    !nameText?.trim() && 'nome',
    hasContent && !packageUnit && 'unidade',
    !hasContent && Boolean(packageUnit) && 'conteúdo',
    !quantityText?.trim() && 'quantidade',
    !priceText?.trim() && 'preço',
  ].filter((word): word is string => Boolean(word));
  const missingLabel = missing.length > 0 ? `Falta ${joinPt(missing)}` : null;

  // Contents are what a price is compared by: a weight, a volume, a count, a
  // length or a number of washes. A package or a serving says nothing of it.
  const contentUnits = units.filter((unit) =>
    CONTENT_DIMENSIONS.has(unit.dimension),
  );
  const quantityUnits = units.filter(
    (unit) => unit.dimension !== 'LENGTH' && unit.dimension !== 'SERVING',
  );

  // "Next" on the keyboard walks the form without closing it. The quantity is
  // almost always 1, so the contents lead straight to the price.
  const next = (field: keyof CartItemInput) => ({
    onSubmitEditing: () => setFocus(field),
    returnKeyType: 'next' as const,
    submitBehavior: 'submit' as const,
  });

  return (
    <View style={styles.container}>
      {showSummary ? <SkuSummaryCard sku={sku} /> : null}

      <View style={styles.card}>
        <Controller
          control={control}
          name="name"
          render={({ field: { onBlur, onChange, ref: inputRef, value } }) => (
            <EntryField
              autoCapitalize="sentences"
              errorMessage={errors.name?.message}
              label="Nome do produto *"
              onBlur={onBlur}
              onChangeText={onChange}
              placeholder="Ex.: Arroz branco"
              ref={inputRef}
              value={value}
              {...next('brand')}
            />
          )}
        />

        <View style={styles.row}>
          <Controller
            control={control}
            name="brand"
            render={({ field: { onBlur, onChange, ref: inputRef, value } }) => (
              <EntryField
                containerStyle={styles.rowItem}
                errorMessage={errors.brand?.message}
                label="Marca"
                onBlur={onBlur}
                onChangeText={onChange}
                placeholder="Opcional"
                ref={inputRef}
                size="small"
                tone="muted"
                value={value}
                {...next('variant')}
              />
            )}
          />
          <Controller
            control={control}
            name="variant"
            render={({ field: { onBlur, onChange, ref: inputRef, value } }) => (
              <EntryField
                containerStyle={styles.rowItem}
                errorMessage={errors.variant?.message}
                label="Variação / Tipo"
                onBlur={onBlur}
                onChangeText={onChange}
                placeholder="Opcional"
                ref={inputRef}
                size="small"
                tone="muted"
                value={value}
                {...next('packageQuantity')}
              />
            )}
          />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardHint}>
          O conteúdo da embalagem é o que permite comparar tamanhos diferentes.
        </Text>

        {/* One row per pair: side by side, four labels did not fit a phone. */}
        <View style={styles.pair}>
          <Controller
            control={control}
            name="packageQuantity"
            render={({ field: { onBlur, onChange, ref: inputRef, value } }) => (
              <EntryField
                containerStyle={styles.pairValue}
                errorMessage={errors.packageQuantity?.message}
                keyboardType="decimal-pad"
                label="Conteúdo"
                onBlur={onBlur}
                onChangeText={onChange}
                placeholder="Ex.: 500"
                ref={inputRef}
                value={value}
                {...next('priceAmount')}
              />
            )}
          />
          <Controller
            control={control}
            name="packageUnit"
            render={({ field: { onChange, ref: pickerRef, value } }) => (
              <View style={styles.pairUnit}>
                <UnitPicker
                  errorMessage={errors.packageUnit?.message}
                  label="Unidade do conteúdo"
                  onChange={onChange}
                  ref={pickerRef}
                  title="Unidade"
                  units={contentUnits}
                  value={value}
                />
              </View>
            )}
          />
        </View>

        <View style={styles.pair}>
          <Controller
            control={control}
            name="quantity"
            render={({ field: { onBlur, onChange, ref: inputRef, value } }) => (
              <EntryField
                containerStyle={styles.pairValue}
                errorMessage={errors.quantity?.message}
                keyboardType="decimal-pad"
                label="Quantidade *"
                onBlur={onBlur}
                onChangeText={onChange}
                placeholder="1"
                ref={inputRef}
                value={value}
                {...next('priceAmount')}
              />
            )}
          />
          <Controller
            control={control}
            name="unit"
            render={({ field: { onChange, ref: pickerRef, value } }) => (
              <View style={styles.pairUnit}>
                <UnitPicker
                  errorMessage={errors.unit?.message}
                  label="Unidade da quantidade"
                  onChange={onChange}
                  ref={pickerRef}
                  title="Unidade"
                  units={quantityUnits}
                  value={value}
                />
              </View>
            )}
          />
        </View>
      </View>

      <View style={styles.card}>
        <Controller
          control={control}
          name="priceAmount"
          render={({ field: { onBlur, onChange, ref: inputRef, value } }) => (
            <EntryField
              errorMessage={errors.priceAmount?.message}
              keyboardType="decimal-pad"
              label="Preço por embalagem (R$) *"
              onBlur={onBlur}
              onChangeText={(text) => {
                onChange(text);
                onPriceChange?.(text);
              }}
              placeholder="0,00"
              prefix="R$"
              ref={inputRef}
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

      {beforeSubmit}

      <Pressable
        accessibilityHint={missingLabel ?? undefined}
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
        <View style={styles.primaryActionText}>
          <Text style={styles.primaryActionLabel}>
            {lineTotal === null || missingLabel
              ? submitLabel
              : `${submitLabel} (${formatCurrencyBRL(lineTotal)})`}
          </Text>
          {missingLabel ? (
            <Text style={styles.primaryActionMissing}>{missingLabel}</Text>
          ) : null}
        </View>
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
  // Each side keeps its own label and error, so an error under one never
  // pushes the other out of line.
  pair: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.sm },
  pairValue: { flex: 1 },
  pairUnit: { width: 128 },
  primaryAction: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderRadius: radii.lg,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  primaryActionText: { alignItems: 'center', flexShrink: 1 },
  primaryActionLabel: {
    color: colors.text.inverse,
    flexShrink: 1,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.loose,
  },
  primaryActionMissing: {
    color: colors.text.inverse,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
    opacity: 0.8,
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});
