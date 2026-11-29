import { zodResolver } from '@hookform/resolvers/zod';
import { useImperativeHandle, useState, type ReactNode, type Ref } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import PlusIcon from '@assets/svg/basket/plus.svg';
import ScaleIcon from '@assets/svg/basket/scale-small.svg';
import { EntryField } from '@/components/ui/basket/EntryField';
import { SkuSummaryCard } from '@/components/ui/basket/SkuSummaryCard';
import { UnitPicker } from '@/components/ui/basket/UnitPicker';
import { UnitPricePanel } from '@/components/ui/basket/UnitPricePanel';
import { captureCopy } from '@/constants/captureCopy';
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
import { quantityModeOf } from '@/utils/shopping/quantityMode';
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
  /** Compares the product as it stands, without adding it. */
  onCompare?: (values: CartItemDraft) => void;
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
  onCompare,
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

  const [
    nameText,
    packageQuantityText,
    packageUnit,
    quantityText,
    priceText,
    unit,
  ] = useWatch({
    control,
    name: [
      'name',
      'packageQuantity',
      'packageUnit',
      'quantity',
      'priceAmount',
      'unit',
    ],
  });
  const mode = quantityModeOf(unit);
  const [countUnit] = useState<string>(
    draft.unit === UNIT_CODES.unit ? UNIT_CODES.unit : UNIT_CODES.package,
  );
  const unitDimension = units.find((known) => known.code === unit)?.dimension;
  const unitSymbol =
    units.find((known) => known.code === unit)?.symbol ?? unit.toLowerCase();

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

  const price = parseDecimalInput(priceText);
  const packageQuantity = parseDecimalInput(packageQuantityText);
  const quantity = parseDecimalInput(quantityText);
  const invalidPrice =
    priceText.includes('-') || exceedsDecimalScale(priceText, 2);
  const invalidPackageQuantity =
    packageQuantityText.includes('-') ||
    exceedsDecimalScale(packageQuantityText, 6);
  // A count is whole and a weight goes to the gram; an older unit keeps the
  // API's six places.
  const invalidQuantity =
    quantityText.includes('-') ||
    exceedsDecimalScale(
      quantityText,
      mode === 'count' ? 0 : mode === 'weight' ? 3 : 6,
    );

  // A price per kilo is already what compares; a package compares by what it
  // holds, as the server derives it.
  const unitPrice =
    price === null || invalidPrice
      ? null
      : mode === 'weight'
        ? { amount: price, unitSymbol: 'kg' }
        : // An older line priced per litre or per gram is already a rate.
          mode === 'other' &&
            (unitDimension === 'MASS' || unitDimension === 'VOLUME')
          ? getUnitPrice(price, 1, unit)
          : packageQuantity === null || !packageUnit || invalidPackageQuantity
            ? null
            : getUnitPrice(price, packageQuantity, packageUnit);

  /**
   * Names the one thing still blocking the comparison. A content that does
   * not compare (a count) has nothing to ask for, so it shows no figure.
   */
  const missingForComparison = invalidPrice
    ? 'Preço inválido'
    : invalidPackageQuantity && mode !== 'weight'
      ? 'Conteúdo inválido'
      : price === null
        ? 'Informe o preço'
        : unitPrice === null && (packageQuantity === null || !packageUnit)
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
    mode !== 'weight' && hasContent && !packageUnit && 'unidade',
    mode !== 'weight' && !hasContent && Boolean(packageUnit) && 'conteúdo',
    !quantityText?.trim() && (mode === 'weight' ? 'peso' : 'quantidade'),
    !priceText?.trim() && 'preço',
  ].filter((word): word is string => Boolean(word));
  const missingLabel = missing.length > 0 ? `Falta ${joinPt(missing)}` : null;

  // Contents are what a price is compared by: a weight, a volume, a count, a
  // length or a number of washes. A package or a serving says nothing of it.
  const contentUnits = units.filter((unit) =>
    CONTENT_DIMENSIONS.has(unit.dimension),
  );
  const priceLabel =
    mode === 'weight'
      ? 'Preço por kg (R$) *'
      : unit === UNIT_CODES.package
        ? 'Preço por embalagem (R$) *'
        : unit === UNIT_CODES.unit
          ? 'Preço por unidade (R$) *'
          : `Preço por ${unitSymbol} (R$) *`;

  /** Sold by the kilo or by the package: the weight and the count start over. */
  const setSoldByWeight = (byWeight: boolean) => {
    // A loose item counted one by one stays one when the switch goes back.
    setValue('unit', byWeight ? UNIT_CODES.kilogram : countUnit);
    setValue('quantity', byWeight ? '' : '1', {
      shouldValidate: Boolean(errors.quantity),
    });
    // Nothing weighed is packed: contents typed before would block the
    // submit from fields no longer shown.
    if (byWeight) {
      setValue('packageQuantity', '');
      setValue('packageUnit', '');
    }
  };
  const count = parseDecimalInput(quantityText);
  const stepCount = (delta: number) => {
    const current = count !== null && Number.isInteger(count) ? count : 1;

    setValue('quantity', String(Math.min(999, Math.max(1, current + delta))), {
      shouldValidate: Boolean(errors.quantity),
    });
  };

  // Sold by the kilo, nothing is packed: what was typed as contents is left
  // out of the line.
  const submit = (values: CartItemValues) =>
    onSubmit(
      mode === 'weight'
        ? { ...values, packageQuantity: undefined, packageUnit: '' }
        : values,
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
        {mode === 'other' ? null : (
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Vendido por kg</Text>
            <Switch
              accessibilityLabel="Vendido por kg"
              ios_backgroundColor={colors.border.strong}
              onValueChange={setSoldByWeight}
              thumbColor={
                mode === 'weight' ? colors.gold.action : colors.surface.raised
              }
              trackColor={{
                false: colors.border.strong,
                true: colors.brand.primary,
              }}
              value={mode === 'weight'}
            />
          </View>
        )}

        {mode === 'weight' ? (
          <Controller
            control={control}
            name="quantity"
            render={({ field: { onBlur, onChange, ref: inputRef, value } }) => (
              <EntryField
                errorMessage={errors.quantity?.message}
                keyboardType="decimal-pad"
                label="Peso (kg) *"
                onBlur={onBlur}
                onChangeText={onChange}
                placeholder="0,000"
                ref={inputRef}
                value={value}
                {...next('priceAmount')}
              />
            )}
          />
        ) : (
          <>
            <Text style={styles.cardHint}>
              O conteúdo da embalagem é o que permite comparar tamanhos
              diferentes.
            </Text>

            {/* One row per pair: side by side, four labels did not fit a phone. */}
            <View style={styles.pair}>
              <Controller
                control={control}
                name="packageQuantity"
                render={({
                  field: { onBlur, onChange, ref: inputRef, value },
                }) => (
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

            {mode === 'count' ? (
              <Controller
                control={control}
                name="quantity"
                render={({
                  field: { onBlur, onChange, ref: inputRef, value },
                }) => (
                  <View style={styles.stepper}>
                    <Text style={styles.stepperLabel}>Quantidade *</Text>
                    <View style={styles.stepperRow}>
                      <Pressable
                        accessibilityLabel="Diminuir quantidade"
                        accessibilityRole="button"
                        onPress={() => stepCount(-1)}
                        style={({ pressed }) => [
                          styles.step,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text style={styles.stepLabel}>−</Text>
                      </Pressable>
                      <TextInput
                        accessibilityLabel="Quantidade *"
                        keyboardType="number-pad"
                        onBlur={onBlur}
                        onChangeText={onChange}
                        ref={inputRef}
                        selectTextOnFocus
                        style={styles.count}
                        value={value}
                      />
                      <Pressable
                        accessibilityLabel="Aumentar quantidade"
                        accessibilityRole="button"
                        onPress={() => stepCount(1)}
                        style={({ pressed }) => [
                          styles.step,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text style={styles.stepLabel}>+</Text>
                      </Pressable>
                    </View>
                    {errors.quantity?.message ? (
                      <Text accessibilityRole="alert" style={styles.error}>
                        {errors.quantity.message}
                      </Text>
                    ) : null}
                  </View>
                )}
              />
            ) : (
              // A line saved in another unit before quantities counted
              // packages keeps it: changing it would change its total.
              <Controller
                control={control}
                name="quantity"
                render={({
                  field: { onBlur, onChange, ref: inputRef, value },
                }) => (
                  <EntryField
                    errorMessage={errors.quantity?.message}
                    keyboardType="decimal-pad"
                    label={`Quantidade (${unitSymbol}) *`}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    ref={inputRef}
                    value={value}
                    {...next('priceAmount')}
                  />
                )}
              />
            )}
          </>
        )}
      </View>

      <View style={styles.card}>
        <Controller
          control={control}
          name="priceAmount"
          render={({ field: { onBlur, onChange, ref: inputRef, value } }) => (
            <EntryField
              errorMessage={errors.priceAmount?.message}
              keyboardType="decimal-pad"
              label={priceLabel}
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
        onPress={() => void handleSubmit(submit)()}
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

      {onCompare ? (
        <Pressable
          accessibilityLabel={captureCopy.compare.enter}
          accessibilityRole="button"
          disabled={submitting}
          onPress={() => onCompare(getValues())}
          style={({ pressed }) => [
            styles.compareAction,
            pressed && styles.pressed,
          ]}
        >
          <ScaleIcon />
          <Text style={styles.compareActionLabel}>
            {captureCopy.compare.enter}
          </Text>
        </Pressable>
      ) : null}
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
  switchRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  switchLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
  },
  stepper: { gap: spacing.xs },
  stepperLabel: {
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.label,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.caps,
    textTransform: 'uppercase',
  },
  stepperRow: {
    alignItems: 'center',
    backgroundColor: colors.surface.canvas,
    borderColor: colors.border.field,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.xs,
  },
  step: {
    alignItems: 'center',
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.field,
    borderRadius: radii.sm,
    borderWidth: borderWidths.thin,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  stepLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.heavy,
    lineHeight: typography.lineHeight.subtitle,
  },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
  },
  count: {
    color: colors.text.primary,
    flex: 1,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
    padding: 0,
    textAlign: 'center',
  },
  compareAction: {
    alignItems: 'center',
    borderColor: colors.border.field,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.xs,
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: spacing.md,
  },
  compareActionLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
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
