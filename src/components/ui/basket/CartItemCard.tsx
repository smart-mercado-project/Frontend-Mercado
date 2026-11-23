import type { FC } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { SvgProps } from 'react-native-svg';

import CoffeeIcon from '@assets/svg/basket/coffee.svg';
import PenLineIcon from '@assets/svg/basket/pen-line.svg';
import ScaleIcon from '@assets/svg/basket/scale.svg';
import TrashIcon from '@assets/svg/basket/trash.svg';
import type { MeasurementUnit } from '@/services/domains/referenceData';
import type { CartItem } from '@/services/domains/shopping';
import type { PendingMark } from '@/services/offline/sessionOverlay';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import {
  formatCurrencyBRL,
  formatStoredDecimal,
  formatUnitRate,
} from '@/utils/format/number';

type CartItemCardProps = {
  item: CartItem;
  /** Reference units, which carry the symbol to show for each stored code. */
  units?: MeasurementUnit[];
  busy?: boolean;
  /** The line was bought for an item of the purchase's list. */
  fromList?: boolean;
  /** A change to the line the server does not have yet, or has refused. */
  syncMark?: PendingMark;
  onEdit: () => void;
  onCompare: () => void;
  onRemove: () => void;
};

/**
 * Brand, variant, contents and how many, as one line of supporting text.
 *
 * The API stores a unit as its code, so 'PACKAGE' only becomes 'pacote' by
 * looking it up; without the reference list the code is all there is to show.
 */
/** The symbol a unit is shown by ('un', 'lavagem'), not its stored code. */
function symbolOf(code: string, units: MeasurementUnit[]): string {
  return units.find((unit) => unit.code === code)?.symbol ?? code.toLowerCase();
}

function describe(item: CartItem, units: MeasurementUnit[]): string {
  const symbolOf = (code: string) =>
    units.find((unit) => unit.code === code)?.symbol ?? code.toLowerCase();

  const content = item.packageContent
    ? `${formatStoredDecimal(item.packageContent.quantity)} ${symbolOf(item.packageContent.unit)}`
    : null;
  const amount = `${formatStoredDecimal(item.quantity)} ${symbolOf(item.unit)}`;

  return [item.brand, item.variant, content, amount]
    .filter(Boolean)
    .join(' • ');
}

export function CartItemCard({
  item,
  units = [],
  busy = false,
  fromList = false,
  syncMark,
  onEdit,
  onCompare,
  onRemove,
}: CartItemCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.icon}>
          <CoffeeIcon />
        </View>
        <View style={styles.copy}>
          <Text style={styles.name}>{item.name}</Text>
          {fromList || syncMark ? (
            <View style={styles.tags}>
              {fromList ? <Text style={styles.listTag}>da lista</Text> : null}
              {syncMark ? (
                <Text style={[styles.listTag, syncTagStyles[syncMark]]}>
                  {syncMark === 'pending' ? 'pendente' : 'não sincronizado'}
                </Text>
              ) : null}
            </View>
          ) : null}
          <Text style={styles.details}>{describe(item, units)}</Text>
          {item.comparablePrice ? (
            <Text style={styles.comparable}>
              {formatUnitRate(
                Number(item.comparablePrice.amount),
                symbolOf(item.comparablePrice.unit, units),
              )}
            </Text>
          ) : null}
        </View>
        {/* An empty total is a line the device could not price: its unit
            needs a conversion only the server can make. */}
        {item.lineTotal === '' ? (
          <Text style={styles.pendingTotal}>a calcular</Text>
        ) : (
          <Text style={styles.total}>
            {formatCurrencyBRL(Number(item.lineTotal))}
          </Text>
        )}
      </View>

      <View style={styles.actions}>
        <CardAction
          busy={busy}
          icon={PenLineIcon}
          label="Editar"
          onPress={onEdit}
          productName={item.name}
        />
        <CardAction
          busy={busy}
          icon={ScaleIcon}
          label="Comparar"
          onPress={onCompare}
          productName={item.name}
        />
        <CardAction
          busy={busy}
          icon={TrashIcon}
          label="Remover"
          onPress={onRemove}
          productName={item.name}
        />
      </View>
    </View>
  );
}

type CardActionProps = {
  icon: FC<SvgProps>;
  label: string;
  productName: string;
  busy: boolean;
  onPress: () => void;
};

function CardAction({
  icon: Icon,
  label,
  productName,
  busy,
  onPress,
}: CardActionProps) {
  return (
    <Pressable
      accessibilityLabel={`${label} ${productName}`}
      accessibilityRole="button"
      accessibilityState={{ disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        pressed && styles.pressed,
        busy && styles.disabled,
      ]}
    >
      <Icon />
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.subtle,
    borderRadius: radii.xl,
    borderWidth: borderWidths.thin,
    gap: spacing.md,
    padding: spacing.lg,
  },
  head: { flexDirection: 'row', gap: spacing.md },
  icon: {
    alignItems: 'center',
    backgroundColor: colors.surface.info,
    borderColor: colors.border.info,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  copy: { flex: 1, gap: spacing.xs },
  name: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
  },
  listTag: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface.accentChip,
    borderRadius: radii.pill,
    color: colors.brand.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.micro,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.caps,
    overflow: 'hidden',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    textTransform: 'uppercase',
  },
  details: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
  },
  comparable: {
    color: colors.text.label,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
    fontWeight: typography.weight.bold,
  },
  total: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
  },
  pendingTotal: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  pendingTag: {
    backgroundColor: colors.surface.info,
    color: colors.text.label,
  },
  notSyncedTag: {
    backgroundColor: colors.statusSurface.danger,
    color: colors.status.danger,
  },
  actions: {
    borderTopColor: colors.border.subtle,
    borderTopWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
  action: {
    alignItems: 'center',
    backgroundColor: colors.surface.canvas,
    borderColor: colors.border.field,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    flex: 1,
    flexDirection: 'row',
    gap: spacing.xs,
    justifyContent: 'center',
    minHeight: 38,
  },
  actionLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
});

const syncTagStyles = {
  pending: styles.pendingTag,
  notSynced: styles.notSyncedTag,
} as const;
