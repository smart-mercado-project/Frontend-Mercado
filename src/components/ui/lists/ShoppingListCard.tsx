import Ionicons from '@react-native-vector-icons/ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge, Button, Card } from '@/components/ui/shared';
import type { ShoppingList } from '@/services/domains/shoppingLists';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type ShoppingListCardProps = {
  list: ShoppingList;
  onEdit: (list: ShoppingList) => void;
  onDelete: (list: ShoppingList) => void;
  /** Starts a trip from this list; the API copies it into the checklist. */
  onUse: (list: ShoppingList) => void;
  /** True while any list on the screen is being turned into a trip. */
  busy?: boolean;
  starting?: boolean;
};

const ITEM_COUNT_LABELS = ['itens cadastrados', 'item cadastrado'];

function lastUsedLabel(lastUsedAt: string | null): string {
  if (!lastUsedAt) return 'Ainda não usada';

  const days = Math.max(
    0,
    Math.floor((Date.now() - new Date(lastUsedAt).getTime()) / 86400000),
  );

  return `Última vez: há ${days} ${days === 1 ? 'dia' : 'dias'}`;
}

export function ShoppingListCard({
  list,
  onEdit,
  onDelete,
  onUse,
  busy = false,
  starting = false,
}: ShoppingListCardProps) {
  const remainingItems = Math.max(0, list.items.length - 4);

  return (
    <Card padding="medium" style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.listIcon}>
          <Ionicons color={colors.gold.action} name="list-outline" size={22} />
        </View>
        <View style={styles.titleBlock}>
          <Text numberOfLines={1} style={styles.name}>
            {list.name}
          </Text>
          <Text style={styles.itemCount}>
            {list.items.length}{' '}
            {list.items.length === 1
              ? ITEM_COUNT_LABELS[1]
              : ITEM_COUNT_LABELS[0]}
          </Text>
        </View>
        <Pressable
          accessibilityLabel={`Editar lista ${list.name}`}
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => onEdit(list)}
          style={({ pressed }) => [
            styles.iconButton,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons
            color={colors.text.secondary}
            name="create-outline"
            size={20}
          />
        </Pressable>
        <Pressable
          accessibilityLabel={`Excluir lista ${list.name}`}
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => onDelete(list)}
          style={({ pressed }) => [
            styles.iconButton,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons
            color={colors.status.danger}
            name="trash-outline"
            size={20}
          />
        </Pressable>
      </View>

      <View style={styles.chips}>
        {list.items.slice(0, 4).map((item) => (
          <Badge key={item.id} label={item.name} tone="neutral" />
        ))}
        {remainingItems > 0 ? (
          <Badge label={`+${remainingItems}`} tone="accent" />
        ) : null}
      </View>

      <View style={styles.footer}>
        <Text style={styles.lastUsed}>{lastUsedLabel(list.lastUsedAt)}</Text>
        {/* The API copies the list into the trip checklist, not into cart
            lines: what to buy, which the shopper then prices at the shelf. */}
        <Button
          disabled={busy}
          loading={starting}
          onPress={() => onUse(list)}
          size="small"
          title="Usar na compra"
          variant="secondary"
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.default,
    borderWidth: borderWidths.thin,
    gap: spacing.md,
  },
  topRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  listIcon: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderRadius: radii.md,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  titleBlock: { flex: 1, gap: spacing.xs },
  name: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.bold,
  },
  itemCount: {
    color: colors.text.label,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  iconButton: {
    alignItems: 'center',
    borderRadius: radii.pill,
    height: 36,
    justifyContent: 'center',
    width: 32,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  footer: {
    alignItems: 'center',
    borderTopColor: colors.border.default,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
  },
  lastUsed: {
    color: colors.text.subtle,
    flex: 1,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  pressed: { opacity: 0.65 },
});
