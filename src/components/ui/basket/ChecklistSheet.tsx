import Ionicons from '@react-native-vector-icons/ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BottomSheet, Button } from '@/components/ui/shared';
import type { MeasurementUnit } from '@/services/domains/referenceData';
import type {
  CartItem,
  ChecklistItem,
  ChecklistStatus,
} from '@/services/domains/shopping';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import { formatStoredDecimal } from '@/utils/format/number';
import {
  badgeFor,
  boughtFor,
  checklistProgress,
  linesFor,
  type ChecklistBadge,
} from '@/utils/shopping/checklist';

type ChecklistSheetProps = {
  visible: boolean;
  listName?: string;
  checklist: ChecklistItem[];
  cart: CartItem[];
  units: MeasurementUnit[];
  /** The item whose change is on its way, which waits for it. */
  savingId?: string;
  errorMessage?: string;
  onSetStatus: (item: ChecklistItem, status: ChecklistStatus) => void;
  /** Adds this item with what the list planned for it. */
  onAddFor: (item: ChecklistItem) => void;
  /** What tapping an item does: 'Adicionar', or 'Comparar' while comparing. */
  actionLabel?: string;
  onClose: () => void;
};

const amount = (
  quantity: number | string,
  unit: string,
  units: MeasurementUnit[],
) =>
  `${formatStoredDecimal(String(quantity))} ${
    units.find((candidate) => candidate.code === unit)?.symbol ??
    unit.toLowerCase()
  }`;

function badgeText(badge: ChecklistBadge): string {
  switch (badge.kind) {
    case 'checked':
      return 'Coletado';
    case 'skipped':
      return 'Pulado';
    case 'inCart':
      return 'No carrinho';
    case 'partial':
      return `${formatStoredDecimal(String(badge.bought))} de ${formatStoredDecimal(String(badge.planned))}`;
    default:
      return 'Pendente';
  }
}

/** The shopper's mark: picked up, or back to pending; a skipped item returns. */
const nextStatus = (status: ChecklistStatus): ChecklistStatus =>
  status === 'PENDING' ? 'CHECKED' : 'PENDING';

/**
 * The list the purchase started from, alongside the cart rather than in place
 * of it: what is planned, how much of it the cart already holds, and the
 * shopper's own mark of what is picked up. Marking is manual; adding a line
 * never marks an item by itself.
 */
export function ChecklistSheet({
  visible,
  listName,
  checklist,
  cart,
  units,
  savingId,
  errorMessage,
  onSetStatus,
  onAddFor,
  actionLabel = 'Adicionar',
  onClose,
}: ChecklistSheetProps) {
  const progress = checklistProgress({ checklist, items: cart });

  return (
    <BottomSheet
      description="Seu carrinho continua sendo o centro. Itens extras ficam separados."
      footer={
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            {progress
              ? `${progress.inCart} de ${progress.total} ${progress.total === 1 ? 'item' : 'itens'} no carrinho`
              : ''}
          </Text>
          <Button onPress={onClose} title="Continuar comprando" />
        </View>
      }
      onClose={onClose}
      title={listName ? `Checklist • ${listName}` : 'Checklist'}
      visible={visible}
    >
      <View style={styles.list}>
        {checklist.map((item) => {
          const badge = badgeFor(item, cart);
          const bought = boughtFor(item, cart);
          const checked = item.status === 'CHECKED';
          const skipped = item.status === 'SKIPPED';
          const saving = savingId === item.id;
          const canSkip =
            item.status === 'PENDING' && linesFor(item, cart).length === 0;

          return (
            <View
              key={item.id}
              style={[styles.row, skipped && styles.rowSkipped]}
            >
              <Pressable
                accessibilityLabel={`${item.name}: coletado`}
                accessibilityRole="checkbox"
                accessibilityState={{ checked, busy: saving, disabled: saving }}
                disabled={saving}
                hitSlop={8}
                onPress={() => onSetStatus(item, nextStatus(item.status))}
                style={({ pressed }) => [
                  styles.check,
                  checked && styles.checkOn,
                  pressed && styles.pressed,
                ]}
              >
                {checked ? (
                  <Ionicons
                    color={colors.text.inverse}
                    name="checkmark"
                    size={16}
                  />
                ) : null}
              </Pressable>

              <Pressable
                accessibilityHint="Com o que a lista planejou; falta só o preço"
                accessibilityLabel={`${actionLabel} ${item.name}`}
                accessibilityRole="button"
                disabled={skipped}
                onPress={() => onAddFor(item)}
                style={({ pressed }) => [
                  styles.body,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  numberOfLines={2}
                  style={[styles.name, (checked || skipped) && styles.done]}
                >
                  {item.name}
                </Text>
                <Text style={styles.detail}>
                  {`Planejado: ${amount(item.plannedQuantity, item.plannedUnit, units)} • Comprado: ${
                    bought.kind === 'quantity'
                      ? amount(bought.amount, item.plannedUnit, units)
                      : `${bought.count} ${bought.count === 1 ? 'item' : 'itens'}`
                  }`}
                </Text>
                {/* Side by side, well apart: one adds, the other drops the
                    item, and a thumb must not hit one for the other. */}
                {skipped && !canSkip ? null : (
                  <View style={styles.actions}>
                    {skipped ? null : (
                      <Text style={styles.action}>{actionLabel}</Text>
                    )}
                    {canSkip ? (
                      <Pressable
                        accessibilityLabel={`Não vou levar ${item.name}`}
                        accessibilityRole="button"
                        disabled={saving}
                        // Reaches up and down, not sideways toward Adicionar.
                        hitSlop={{ top: 8, bottom: 8, left: 0, right: 8 }}
                        onPress={() => onSetStatus(item, 'SKIPPED')}
                      >
                        <Text style={styles.skipLabel}>Não vou levar</Text>
                      </Pressable>
                    ) : null}
                  </View>
                )}
              </Pressable>

              <Text
                style={[
                  styles.badge,
                  badge.kind === 'partial' && styles.badgePartial,
                  (badge.kind === 'checked' || badge.kind === 'inCart') &&
                    styles.badgeDone,
                ]}
              >
                {badgeText(badge)}
              </Text>
            </View>
          );
        })}

        {errorMessage ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {errorMessage}
          </Text>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: {
    alignItems: 'center',
    backgroundColor: colors.surface.muted,
    borderRadius: radii.md,
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  rowSkipped: { opacity: 0.6 },
  check: {
    alignItems: 'center',
    borderColor: colors.border.strong,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thick,
    height: 26,
    justifyContent: 'center',
    width: 26,
  },
  checkOn: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  body: { flex: 1, gap: 2 },
  name: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
  },
  done: { textDecorationLine: 'line-through' },
  detail: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
  },
  actions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing['2xl'],
    paddingTop: spacing.xs,
  },
  // Says what tapping the item does, which a name alone does not.
  action: {
    color: colors.brand.secondary,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
  },
  skipLabel: {
    color: colors.text.label,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    textDecorationLine: 'underline',
  },
  badge: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.default,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
    overflow: 'hidden',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  badgePartial: {
    backgroundColor: colors.surface.selected,
    borderColor: colors.gold.action,
    color: colors.text.primary,
  },
  badgeDone: {
    backgroundColor: colors.statusSurface.success,
    borderColor: colors.statusSurface.success,
    color: colors.status.success,
  },
  footer: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  footerText: {
    color: colors.text.subtle,
    flexShrink: 1,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  pressed: { opacity: 0.7 },
});
