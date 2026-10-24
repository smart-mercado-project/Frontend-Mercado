import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import BoxIcon from '@assets/svg/basket/coffee.svg';
import PlusIcon from '@assets/svg/basket/plus.svg';
import { EntryField } from '@/components/ui/basket/EntryField';
import type { MeasurementUnit } from '@/services/domains/referenceData';
import { colors } from '@/theme/colors';
import {
  borderWidths,
  radii,
  shadows,
  spacing,
  typography,
} from '@/theme/tokens';
import { formatCurrencyBRL, parseDecimalInput } from '@/utils/format/number';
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
  /** Where this product came from, which decides the badge and the notice. */
  origin: 'catalog' | 'history' | 'unknown';
  /** Preserved from the scan when the catalog did not know the code. */
  barcode?: string;
};

type QuickAddCardProps = {
  product: QuickAddProduct;
  units: MeasurementUnit[];
  submitting?: boolean;
  errorMessage?: string;
  onCancel: () => void;
  onDetails: () => void;
  onAdd: (values: { priceAmount: string; quantity: string }) => void;
};

const BADGES: Record<QuickAddProduct['origin'], string> = {
  catalog: 'No catálogo',
  history: 'Comprado antes',
  unknown: 'Sem cadastro',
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
export function QuickAddCard({
  product,
  units,
  submitting = false,
  errorMessage,
  onCancel,
  onDetails,
  onAdd,
}: QuickAddCardProps) {
  const [price, setPrice] = useState(product.suggestedPrice ?? '');
  const [quantity, setQuantity] = useState(1);

  const parsedPrice = parseDecimalInput(price);
  const lineTotal = parsedPrice === null ? null : parsedPrice * quantity;
  const pack = describePackage(product.packageContent, units);

  const unitPrice =
    parsedPrice === null || !product.packageContent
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
    <View style={styles.card}>
      <View style={styles.grab} />

      <View style={styles.head}>
        <View style={styles.icon}>
          <BoxIcon />
        </View>
        <View style={styles.copy}>
          <Text numberOfLines={2} style={styles.name}>
            {product.name}
          </Text>
          <Text numberOfLines={1} style={styles.identity}>
            {identity || (product.barcode ? `código ${product.barcode}` : '—')}
          </Text>
        </View>
        <Text
          style={[
            styles.badge,
            product.origin === 'unknown' && styles.badgeNew,
            product.origin === 'history' && styles.badgeHistory,
          ]}
        >
          {BADGES[product.origin]}
        </Text>
      </View>

      {product.origin === 'history' ? (
        <Text style={styles.notice}>
          Preço da última compra. Confirme o valor na prateleira.
        </Text>
      ) : null}

      <View style={styles.row}>
        <View style={styles.rowItem}>
          <EntryField
            accessibilityLabel="Preço na prateleira"
            autoFocus
            keyboardType="decimal-pad"
            label="Preço na prateleira *"
            onChangeText={setPrice}
            placeholder="0,00"
            prefix="R$"
            value={price}
          />
        </View>

        <View style={styles.stepper}>
          <Text style={styles.stepperLabel}>Quantidade</Text>
          <View style={styles.stepperRow}>
            <Pressable
              accessibilityLabel="Diminuir quantidade"
              accessibilityRole="button"
              onPress={() => setQuantity((current) => Math.max(1, current - 1))}
              style={({ pressed }) => [styles.step, pressed && styles.pressed]}
            >
              <Text style={styles.stepLabel}>−</Text>
            </Pressable>
            <Text style={styles.quantity}>{quantity}</Text>
            <Pressable
              accessibilityLabel="Aumentar quantidade"
              accessibilityRole="button"
              onPress={() => setQuantity((current) => current + 1)}
              style={({ pressed }) => [styles.step, pressed && styles.pressed]}
            >
              <Text style={styles.stepLabel}>+</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View style={styles.foot}>
        <Text style={styles.rate}>
          {unitPrice
            ? `${formatCurrencyBRL(unitPrice.amount)} por ${unitPrice.unitSymbol}`
            : 'Sem base de comparação'}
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

      <Pressable
        accessibilityLabel="Adicionar e continuar lendo"
        accessibilityRole="button"
        accessibilityState={{ busy: submitting, disabled: submitting }}
        disabled={submitting}
        onPress={() =>
          onAdd({
            priceAmount: price,
            quantity: String(quantity),
          })
        }
        style={({ pressed }) => [
          styles.add,
          pressed && styles.pressed,
          submitting && styles.disabled,
        ]}
      >
        <PlusIcon />
        <Text style={styles.addLabel}>
          {submitting ? 'Adicionando...' : 'Adicionar e continuar lendo'}
        </Text>
      </Pressable>

      <View style={styles.links}>
        <Pressable
          accessibilityLabel="Preencher mais detalhes"
          accessibilityRole="button"
          onPress={onDetails}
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
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.raised,
    borderTopLeftRadius: radii['2xl'],
    borderTopRightRadius: radii['2xl'],
    bottom: 0,
    gap: spacing.md,
    left: 0,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    position: 'absolute',
    right: 0,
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
    backgroundColor: colors.statusSurface.success,
    borderRadius: radii.pill,
    color: colors.status.success,
    fontFamily: typography.family.display,
    fontSize: typography.size.micro,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.caps,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    textTransform: 'uppercase',
  },
  badgeNew: {
    backgroundColor: colors.statusSurface.warning,
    color: colors.status.warning,
  },
  badgeHistory: {
    backgroundColor: colors.surface.info,
    color: colors.text.label,
  },
  notice: {
    color: colors.status.warning,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  row: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.md },
  rowItem: { flex: 1.3 },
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
  add: {
    alignItems: 'center',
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
