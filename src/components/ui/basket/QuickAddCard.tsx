import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { captureCopy } from '@/constants/captureCopy';

import BoxIcon from '@assets/svg/basket/coffee.svg';
import PlusIcon from '@assets/svg/basket/plus.svg';
import ScaleIcon from '@assets/svg/basket/scale-small.svg';
import { EntryField } from '@/components/ui/basket/EntryField';
import { LabelReadingPanel } from '@/components/ui/basket/LabelReadingPanel';
import type { LabelReading } from '@/services/domains/labelReading';
import type { MeasurementUnit } from '@/services/domains/referenceData';
import { colors } from '@/theme/colors';
import {
  borderWidths,
  radii,
  shadows,
  spacing,
  typography,
} from '@/theme/tokens';
import { toPriceField } from '@/utils/format/money';
import {
  exceedsDecimalScale,
  formatCurrencyBRL,
  parseDecimalInput,
} from '@/utils/format/number';
import { describePackage } from '@/utils/format/measurement';
import { getUnitPrice } from '@/utils/pricing/unitPrice';
import type { Quantity } from '@/services/domains/catalog';

/** What the card needs to know about the product it is about to add. */
export type QuickAddProduct = {
  name: string;
  brand?: string;
  variant?: string;
  packageContent?: Quantity;
  /** Unit of the line itself, such as a package or a kilo. */
  unit: string;
  /** Suggested price, from a previous purchase — never from the catalog. */
  suggestedPrice?: string;
  /**
   * Where this product came from, which decides the badge and the notice.
   * `produce` is a fruit or vegetable read from a photo or a sign.
   */
  origin: 'catalog' | 'history' | 'unknown' | 'produce';
  /** Preserved from the scan when the catalog did not know the code. */
  barcode?: string;
};

type QuickAddCardProps = {
  product: QuickAddProduct;
  units: MeasurementUnit[];
  submitting?: boolean;
  errorMessage?: string;
  onCancel: () => void;
  /** Opens the full form with the price and quantity as they stand. */
  onDetails: (values: { priceAmount: string; quantity: string }) => void;
  onAdd: (values: { priceAmount: string; quantity: string }) => void;
  /** Puts this product in a comparison, with the price as it stands. */
  onCompare?: (values: { priceAmount: string; quantity: string }) => void;
  /** A shelf-label reading for this product; it fills the price. */
  reading?: LabelReading | null;
  /**
   * What the code printed on the label says about the product: `same` settles
   * a doubt the reading raised, `other` is certain it is another product.
   */
  productCheck?: 'same' | 'other';
  /** The item of the purchase's list this product joins, if any. */
  /** The field that ties the product to an item of the purchase's list. */
  listLink?: ReactNode;
  /** Offered only where the device can read a label. */
  onReadLabel?: () => void;
  /** The quantity to start from, so reading a label again keeps it. */
  initialQuantity?: number;
  /** The weight to start from, for a product sold by the kilo. */
  initialWeight?: string;
  onQuantityChange?: (quantity: number) => void;
};

/**
 * Everything a scanned product still needs before it joins the basket: the
 * shelf price, and how many. It rises over the capture screen instead of
 * replacing it, so the shopper confirms the price and goes straight back to
 * reading the next barcode.
 *
 * The price is never prefilled from the catalog — only from what this shopper
 * paid before, and even then it is labelled as the old price.
 */
/** Rises from the bottom edge, its own colour running under the navigation bar. */
export function QuickAddCard({
  product,
  units,
  submitting = false,
  errorMessage,
  onCancel,
  onDetails,
  onCompare,
  onAdd,
  reading = null,
  productCheck,
  listLink,
  onReadLabel,
  initialQuantity = 1,
  initialWeight = '',
  onQuantityChange,
}: QuickAddCardProps) {
  const insets = useSafeAreaInsets();
  // Sold by the kilo: the shopper types what the scale shows instead of
  // counting, and the price is per kilo.
  const byWeight = product.unit === 'KG';
  const [weight, setWeight] = useState(initialWeight);
  const [weightMissing, setWeightMissing] = useState(false);
  const priceLabel = byWeight
    ? captureCopy.card.pricePerKg
    : product.origin === 'produce'
      ? captureCopy.card.pricePerUnit
      : 'Preço na prateleira';
  const readPrice = reading?.prices.find((option) => option.selected)?.amount;
  const [price, setPrice] = useState(
    readPrice ? toPriceField(readPrice) : (product.suggestedPrice ?? ''),
  );
  // A newer reading of the same label (the API confirming what the device
  // read) refills the price, unless the shopper already typed or chose one.
  const [priceTouched, setPriceTouched] = useState(false);
  const [shownReadPrice, setShownReadPrice] = useState(readPrice);

  if (readPrice !== shownReadPrice) {
    setShownReadPrice(readPrice);
    if (readPrice && !priceTouched) setPrice(toPriceField(readPrice));
  }

  const choosePrice = (next: string) => {
    setPriceTouched(true);
    setPrice(next);
  };
  const suspected =
    productCheck !== 'same' &&
    (reading?.warnings.includes('PRODUCT_MISMATCH') ?? false);
  const mismatch = productCheck === 'other' || suspected;
  // A label of another product is used only on purpose.
  const [mismatchAccepted, setMismatchAccepted] = useState(false);
  const blocked = mismatch && !mismatchAccepted;
  const [quantity, setQuantityState] = useState(initialQuantity);
  const setQuantity = (next: (current: number) => number) => {
    const value = next(quantity);

    setQuantityState(value);
    onQuantityChange?.(value);
  };

  const parsedPrice = parseDecimalInput(price);
  const parsedWeight = parseDecimalInput(weight);
  const amount = byWeight ? parsedWeight : quantity;
  const invalidPrice = price.includes('-') || exceedsDecimalScale(price, 2);
  const invalidWeight =
    byWeight &&
    (weight.includes('-') || exceedsDecimalScale(weight, 6));
  const lineTotal =
    parsedPrice === null ||
    amount === null ||
    invalidPrice ||
    invalidWeight
      ? null
      : parsedPrice * amount;
  const values = () => ({
    priceAmount: price,
    quantity: byWeight ? weight : String(quantity),
  });
  const pack = describePackage(product.packageContent, units);

  const unitPrice =
    parsedPrice === null || invalidPrice || !product.packageContent
      ? null
      : getUnitPrice(
          parsedPrice,
          Number(product.packageContent.quantity),
          product.packageContent.unit,
        );

  const identity = [product.brand, product.variant, pack]
    .filter(Boolean)
    .join(' • ');

  return (
    // Rides up with the keyboard, which opens on the price as the card does.
    <KeyboardStickyView style={styles.dock}>
      <View
        style={[styles.card, { paddingBottom: spacing.xl + insets.bottom }]}
        testID="quick-add-card"
      >
        <View style={styles.grab} />

        <View style={styles.head}>
          <View style={styles.icon}>
            <BoxIcon />
          </View>
          <View style={styles.copy}>
            <Text numberOfLines={2} style={styles.name}>
              {product.name}
            </Text>
            {identity ? (
              <Text numberOfLines={1} style={styles.identity}>
                {identity}
              </Text>
            ) : null}
          </View>
          {/* The one origin worth a word: it explains the price already there. */}
          {product.origin === 'history' ? (
            <Text style={styles.badge}>{captureCopy.card.boughtBefore}</Text>
          ) : null}
        </View>

        {product.origin === 'history' && !reading ? (
          <Text style={styles.notice}>{captureCopy.card.lastPrice}</Text>
        ) : null}

        {reading ? (
          <LabelReadingPanel
            onSelectPrice={(amount) => choosePrice(toPriceField(amount))}
            price={price}
            reading={reading}
          />
        ) : null}

        {blocked ? (
          <View accessibilityRole="alert" style={styles.mismatch}>
            <Text style={styles.mismatchText}>
              {productCheck === 'other'
                ? captureCopy.card.otherProductByCode
                : captureCopy.card.otherProductByText}
            </Text>
            <Pressable
              accessibilityLabel="Usar mesmo assim"
              accessibilityRole="button"
              onPress={() => setMismatchAccepted(true)}
              style={({ pressed }) => [
                styles.mismatchAction,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.mismatchActionLabel}>Usar mesmo assim</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.row}>
          <View style={styles.rowItem}>
            <EntryField
              accessibilityLabel={priceLabel}
              autoFocus
              keyboardType="decimal-pad"
              label={`${priceLabel} *`}
              onChangeText={choosePrice}
              placeholder="0,00"
              prefix="R$"
              value={price}
            />
          </View>

          {byWeight ? (
            <View style={styles.weight}>
              <EntryField
                accessibilityLabel="Peso (kg)"
                errorMessage={
                  weightMissing ? captureCopy.card.weightRequired : undefined
                }
                keyboardType="decimal-pad"
                label="Peso (kg) *"
                onChangeText={(next) => {
                  setWeight(next);
                  setWeightMissing(false);
                }}
                placeholder="0,000"
                value={weight}
              />
            </View>
          ) : (
            <View style={styles.stepper}>
              <Text style={styles.stepperLabel}>Quantidade</Text>
              <View style={styles.stepperRow}>
                <Pressable
                  accessibilityLabel="Diminuir quantidade"
                  accessibilityRole="button"
                  onPress={() =>
                    setQuantity((current) => Math.max(1, current - 1))
                  }
                  style={({ pressed }) => [
                    styles.step,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.stepLabel}>−</Text>
                </Pressable>
                <Text style={styles.quantity}>{quantity}</Text>
                <Pressable
                  accessibilityLabel="Aumentar quantidade"
                  accessibilityRole="button"
                  onPress={() => setQuantity((current) => current + 1)}
                  style={({ pressed }) => [
                    styles.step,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.stepLabel}>+</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>

        <View style={styles.foot}>
          <Text style={styles.rate}>
            {unitPrice
              ? `${formatCurrencyBRL(unitPrice.amount)} por ${unitPrice.unitSymbol}`
              : ''}
          </Text>
          <Text style={styles.total}>
            Total do item{' '}
            <Text style={styles.totalValue}>
              {lineTotal === null ? '--' : formatCurrencyBRL(lineTotal)}
            </Text>
          </Text>
        </View>

        {errorMessage ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {errorMessage} O que você digitou continua aqui.
          </Text>
        ) : null}

        {listLink}

        <View style={styles.actions}>
          {onCompare ? (
            <Pressable
              accessibilityLabel={captureCopy.compare.enter}
              accessibilityRole="button"
              disabled={submitting}
              onPress={() => onCompare(values())}
              style={({ pressed }) => [
                styles.compare,
                pressed && styles.pressed,
              ]}
            >
              <ScaleIcon />
              <Text style={styles.compareLabel}>
                {captureCopy.compare.enter}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityLabel="Adicionar e continuar lendo"
            accessibilityRole="button"
            accessibilityState={{
              busy: submitting,
              disabled: submitting || blocked,
            }}
            disabled={submitting || blocked}
            onPress={() => {
              if (byWeight && (parsedWeight === null || parsedWeight <= 0)) {
                setWeightMissing(true);

                return;
              }

              onAdd(values());
            }}
            style={({ pressed }) => [
              styles.add,
              pressed && styles.pressed,
              (submitting || blocked) && styles.disabled,
            ]}
          >
            <PlusIcon />
            <Text style={styles.addLabel}>
              {submitting ? 'Adicionando...' : 'Adicionar e continuar lendo'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.links}>
          {onReadLabel ? (
            <Pressable
              accessibilityLabel={
                reading
                  ? 'Ler a etiqueta de novo'
                  : 'Ler a etiqueta deste produto'
              }
              accessibilityRole="button"
              onPress={onReadLabel}
            >
              <Text style={styles.link}>
                {reading
                  ? 'Ler a etiqueta de novo'
                  : 'Ler a etiqueta deste produto'}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityLabel="Preencher mais detalhes"
            accessibilityRole="button"
            onPress={() => onDetails(values())}
          >
            <Text style={styles.link}>Preencher mais detalhes</Text>
          </Pressable>
          <Pressable
            accessibilityLabel="Cancelar"
            accessibilityRole="button"
            onPress={onCancel}
          >
            <Text style={styles.link}>Cancelar</Text>
          </Pressable>
        </View>
      </View>
    </KeyboardStickyView>
  );
}

const styles = StyleSheet.create({
  dock: { bottom: 0, left: 0, position: 'absolute', right: 0 },
  card: {
    backgroundColor: colors.surface.raised,
    borderTopLeftRadius: radii['2xl'],
    borderTopRightRadius: radii['2xl'],
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    ...shadows.sheet,
  },
  grab: {
    alignSelf: 'center',
    backgroundColor: colors.border.default,
    borderRadius: radii.pill,
    height: 4,
    width: 44,
  },
  head: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  icon: {
    alignItems: 'center',
    backgroundColor: colors.surface.info,
    borderColor: colors.border.info,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  copy: { flex: 1, gap: 2 },
  name: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  identity: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  badge: {
    backgroundColor: colors.surface.info,
    borderRadius: radii.pill,
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.micro,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.caps,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    textTransform: 'uppercase',
  },
  mismatch: {
    backgroundColor: colors.statusSurface.warning,
    borderRadius: radii.md,
    gap: spacing.sm,
    padding: spacing.md,
  },
  mismatchText: {
    color: colors.status.warning,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  mismatchAction: { alignSelf: 'flex-start', paddingVertical: spacing.xs },
  mismatchActionLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
    textDecorationLine: 'underline',
  },
  notice: {
    color: colors.status.warning,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  row: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.md },
  rowItem: { flex: 1.3 },
  weight: { flex: 1 },
  stepper: { flex: 1, gap: spacing.xs },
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
  quantity: {
    color: colors.text.primary,
    flex: 1,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
    textAlign: 'center',
  },
  foot: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  rate: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  total: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  totalValue: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
  },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.meta,
  },
  // Comparing sits beside adding, lighter, so the main move stays the main one.
  actions: { flexDirection: 'row', gap: spacing.sm },
  compare: {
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
  compareLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  add: {
    alignItems: 'center',
    flex: 1,
    backgroundColor: colors.gold.action,
    borderRadius: radii.lg,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    minHeight: 52,
  },
  addLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.loose,
  },
  links: {
    flexDirection: 'row',
    gap: spacing.xl,
    justifyContent: 'center',
  },
  link: {
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    textDecorationLine: 'underline',
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});
