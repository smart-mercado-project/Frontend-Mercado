import Ionicons from '@react-native-vector-icons/ionicons';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { UnitPicker } from '@/components/ui/basket/UnitPicker';
import {
  BottomSheet,
  Button,
  Card,
  TextInputField,
} from '@/components/ui/shared';
import type { MeasurementUnit } from '@/services/domains/referenceData';
import { listMeasurementUnits } from '@/services/offline/shoppingRepository';
import {
  buildDefaultListName,
  type SaveShoppingListInput,
  type ShoppingList,
  type ShoppingListItem,
} from '@/services/domains/shoppingLists';
import { colors } from '@/theme/colors';
import {
  formatQuantity,
  parseDecimalInput,
  toDecimalString,
} from '@/utils/format/number';
import {
  shoppingListItemSchema,
  shoppingListNameSchema,
} from '@/utils/validation/shoppingList.schema';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type ListEditorSheetProps = {
  visible: boolean;
  list?: ShoppingList;
  onClose: () => void;
  onSave: (input: SaveShoppingListInput) => void | Promise<void>;
  isSaving?: boolean;
  errorMessage?: string;
};

type Draft = { name: string; items: ShoppingListItem[] };

const copyDraft = (list?: ShoppingList): Draft => ({
  name: list?.name ?? '',
  items: list?.items.map((item) => ({ ...item })) ?? [],
});

function stepForUnit(code: string): number {
  if (code === 'KG' || code === 'L') return 0.5;
  if (code === 'G' || code === 'ML') return 100;

  return 1;
}

function quantityLabel(
  quantity: string,
  code: string,
  units: MeasurementUnit[],
) {
  const value = parseDecimalInput(quantity) ?? 0;
  const symbol = units.find((unit) => unit.code === code)?.symbol ?? code;

  return `${formatQuantity(value)} ${symbol}`;
}

export function ListEditorSheet({
  visible,
  list,
  onClose,
  onSave,
  isSaving = false,
  errorMessage,
}: ListEditorSheetProps) {
  const [draft, setDraft] = useState<Draft>(() => copyDraft(list));
  const [nameError, setNameError] = useState<string>();
  const [itemName, setItemName] = useState('');
  const [itemQuantity, setItemQuantity] = useState('1');
  const [itemUnit, setItemUnit] = useState('UNIT');
  const [itemError, setItemError] = useState<string>();
  const [showItemForm, setShowItemForm] = useState(false);
  const [units, setUnits] = useState<MeasurementUnit[]>([]);
  const [unitLoadError, setUnitLoadError] = useState<string>();

  useEffect(() => {
    let isCurrent = true;
    listMeasurementUnits()
      .then((result) => {
        if (isCurrent) setUnits(result);
      })
      .catch(() => {
        if (isCurrent) {
          setUnitLoadError('Não foi possível carregar as unidades.');
        }
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  const selectedUnit = useMemo(
    () => units.find((unit) => unit.code === itemUnit),
    [itemUnit, units],
  );
  const itemFormUnits = useMemo(
    () =>
      units.filter((unit) =>
        ['G', 'KG', 'ML', 'L', 'UNIT', 'PACKAGE'].includes(unit.code),
      ),
    [units],
  );

  const updateQuantity = (itemId: string, direction: -1 | 1) => {
    setDraft((current) => ({
      ...current,
      items: current.items.map((item) => {
        if (item.id !== itemId) return item;

        const step = stepForUnit(item.unit);
        const currentQuantity = parseDecimalInput(item.quantity) ?? step;
        const nextQuantity = Math.max(step, currentQuantity + direction * step);

        return { ...item, quantity: toDecimalString(nextQuantity, 6) };
      }),
    }));
  };

  const addItem = () => {
    const parsed = shoppingListItemSchema.safeParse({
      name: itemName,
      quantity: itemQuantity,
      unit: itemUnit,
    });

    if (!parsed.success) {
      setItemError(parsed.error.issues[0]?.message);

      return;
    }

    setDraft((current) => ({
      ...current,
      items: [
        ...current.items,
        {
          ...parsed.data,
          // A draft entry has no id until the API gives it one on save.
          id: `draft-item-${Date.now()}-${current.items.length}`,
          position: current.items.length,
        },
      ],
    }));
    setItemName('');
    setItemQuantity('1');
    setItemError(undefined);
    setShowItemForm(false);
  };

  const saveDraft = async () => {
    const parsedName = shoppingListNameSchema.safeParse(draft.name);

    if (!parsedName.success) {
      setNameError(parsedName.error.issues[0]?.message);

      return;
    }

    setNameError(undefined);
    await onSave({
      ...(list ? { id: list.id } : {}),
      name: parsedName.data,
      items: draft.items.map(({ id, ...item }) => ({ id, ...item })),
    });
  };

  return (
    <BottomSheet
      description="Edite sua intenção de compra e salve para reutilizar."
      footer={
        <Button
          fullWidth
          leading={
            <Ionicons color={colors.text.inverse} name="checkmark" size={18} />
          }
          loading={isSaving}
          onPress={() => void saveDraft()}
          title="Salvar lista"
          variant="primary"
        />
      }
      onClose={onClose}
      title={list?.name ?? 'Nova lista'}
      visible={visible}
    >
      <TextInputField
        errorMessage={nameError}
        helperText="Deixe em branco para usar o nome padrão."
        label="Nome da lista"
        maxLength={61}
        onChangeText={(name) => {
          setDraft((current) => ({ ...current, name }));
          setNameError(undefined);
        }}
        placeholder={buildDefaultListName()}
        value={draft.name}
      />

      <View style={styles.sectionHeading}>
        <Text style={styles.sectionLabel}>ITENS NA LISTA</Text>
        <Text style={styles.itemTotal}>{draft.items.length}</Text>
      </View>

      {draft.items.map((item) => (
        <Card key={item.id} padding="small" style={styles.itemCard}>
          <View style={styles.itemInfo}>
            <Ionicons
              color={colors.brand.secondary}
              name="cube-outline"
              size={20}
            />
            <View style={styles.itemText}>
              <Text numberOfLines={1} style={styles.itemName}>
                {item.name}
              </Text>
              <Text style={styles.itemCategory}>{item.brand || 'Geral'}</Text>
            </View>
            <Pressable
              accessibilityLabel={`Remover ${item.name}`}
              accessibilityRole="button"
              hitSlop={8}
              onPress={() =>
                setDraft((current) => ({
                  ...current,
                  items: current.items.filter(
                    (draftItem) => draftItem.id !== item.id,
                  ),
                }))
              }
              style={styles.removeButton}
            >
              <Ionicons
                color={colors.status.danger}
                name="trash-outline"
                size={18}
              />
            </Pressable>
          </View>
          <View style={styles.quantityRow}>
            <Text style={styles.quantity}>
              {quantityLabel(item.quantity, item.unit, units)}
            </Text>
            <View style={styles.quantityControls}>
              <Pressable
                accessibilityLabel={`Diminuir quantidade de ${item.name}`}
                accessibilityRole="button"
                onPress={() => updateQuantity(item.id, -1)}
                style={styles.quantityButton}
              >
                <Ionicons
                  color={colors.brand.primary}
                  name="remove"
                  size={17}
                />
              </Pressable>
              <Pressable
                accessibilityLabel={`Aumentar quantidade de ${item.name}`}
                accessibilityRole="button"
                onPress={() => updateQuantity(item.id, 1)}
                style={styles.quantityButton}
              >
                <Ionicons color={colors.brand.primary} name="add" size={17} />
              </Pressable>
            </View>
          </View>
        </Card>
      ))}

      {showItemForm ? (
        <View style={styles.newItemForm}>
          <TextInputField
            label="Nome do item"
            maxLength={201}
            onChangeText={(value) => {
              setItemName(value);
              setItemError(undefined);
            }}
            placeholder="Ex.: Tomate"
            value={itemName}
          />
          <View style={styles.newItemControls}>
            <TextInputField
              keyboardType="decimal-pad"
              label="Quantidade"
              onChangeText={(value) => {
                setItemQuantity(value);
                setItemError(undefined);
              }}
              value={itemQuantity}
            />
            {selectedUnit ? (
              <View style={styles.unitControl}>
                <Text style={styles.unitLabel}>Unidade</Text>
                <UnitPicker
                  label="Unidade"
                  onChange={(unitCode) => {
                    const chosen = units.find((unit) => unit.code === unitCode);
                    if (chosen) setItemUnit(chosen.code);
                  }}
                  units={itemFormUnits}
                  value={selectedUnit.code}
                />
              </View>
            ) : null}
          </View>
          {itemError ? (
            <Text accessibilityRole="alert" style={styles.errorMessage}>
              {itemError}
            </Text>
          ) : null}
          {unitLoadError ? (
            <Text accessibilityRole="alert" style={styles.errorMessage}>
              {unitLoadError}
            </Text>
          ) : null}
          <View style={styles.formActions}>
            <Button
              disabled={!selectedUnit || Boolean(unitLoadError)}
              onPress={addItem}
              title="Adicionar item"
              size="small"
              variant="primary"
            />
            <Button
              onPress={() => {
                setShowItemForm(false);
                setItemError(undefined);
              }}
              title="Cancelar"
              size="small"
              variant="secondary"
            />
          </View>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => setShowItemForm(true)}
          style={({ pressed }) => [
            styles.addItemButton,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons color={colors.brand.secondary} name="add" size={20} />
          <Text style={styles.addItemLabel}>Adicionar item avulso</Text>
        </Pressable>
      )}

      {/* TODO(catalog): quick-item search from Figma requires the real catalog. */}
      {errorMessage ? (
        <Text accessibilityRole="alert" style={styles.errorMessage}>
          {errorMessage}
        </Text>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sectionHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  sectionLabel: {
    color: colors.text.label,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    letterSpacing: typography.letterSpacing.caps,
  },
  itemTotal: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  itemCard: {
    backgroundColor: colors.surface.canvas,
    borderColor: colors.border.default,
    gap: spacing.sm,
  },
  itemInfo: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  itemText: { flex: 1, gap: spacing.xs },
  itemName: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
  },
  itemCategory: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  removeButton: {
    alignItems: 'center',
    borderRadius: radii.pill,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  quantityRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingLeft: 28,
  },
  quantity: {
    color: colors.text.label,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.semibold,
  },
  quantityControls: { flexDirection: 'row', gap: spacing.xs },
  quantityButton: {
    alignItems: 'center',
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.field,
    borderRadius: radii.sm,
    borderWidth: borderWidths.thin,
    height: 34,
    justifyContent: 'center',
    width: 38,
  },
  addItemButton: {
    alignItems: 'center',
    backgroundColor: colors.surface.info,
    borderColor: colors.border.info,
    borderRadius: radii.md,
    borderStyle: 'dashed',
    borderWidth: borderWidths.medium,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    minHeight: 50,
  },
  addItemLabel: {
    color: colors.brand.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
  },
  newItemForm: { gap: spacing.md },
  newItemControls: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: spacing.md,
  },
  unitControl: { gap: spacing.xs, paddingBottom: spacing.xs },
  unitLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.semibold,
  },
  formActions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  errorMessage: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  pressed: { opacity: 0.7 },
});
