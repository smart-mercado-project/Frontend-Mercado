import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import ChevronIcon from '@assets/svg/basket/chevron-right.svg';
import ListTodoIcon from '@assets/svg/basket/list-todo.svg';
import { BottomSheet } from '@/components/ui/shared';
import { captureCopy } from '@/constants/captureCopy';
import type { ChecklistItem } from '@/services/domains/shopping';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

const COPY = captureCopy.listLink;

type ListLinkFieldProps = {
  /** The purchase's list; the field is not shown without one. */
  checklist: ChecklistItem[];
  /** The planned item the product counts for, if any. */
  selected?: ChecklistItem;
  /** An item's id, or `none` for a product the list did not plan. */
  onChange: (choice: string | 'none') => void;
};

/**
 * Which planned item of the purchase's list the product being added is
 * bought for. It starts at the item planned as this very product, and the
 * shopper may pick another, or none.
 */
export function ListLinkField({
  checklist,
  selected,
  onChange,
}: ListLinkFieldProps) {
  const [open, setOpen] = useState(false);
  // A skipped item is one the shopper chose not to buy.
  const options = checklist.filter((item) => item.status !== 'SKIPPED');

  if (options.length === 0) return null;

  const label = selected ? COPY.linked(selected.name) : COPY.none;
  const choose = (choice: string | 'none') => {
    onChange(choice);
    setOpen(false);
  };

  return (
    <>
      <Pressable
        accessibilityHint={COPY.hint}
        accessibilityLabel={label}
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.field, pressed && styles.pressed]}
      >
        <ListTodoIcon />
        <Text numberOfLines={1} style={styles.label}>
          {label}
        </Text>
        <View style={styles.chevron}>
          <ChevronIcon height={14} width={14} />
        </View>
      </Pressable>

      <BottomSheet
        description={COPY.sheetDescription}
        onClose={() => setOpen(false)}
        title={COPY.sheetTitle}
        visible={open}
      >
        <View style={styles.options}>
          {options.map((item) => (
            <Option
              key={item.id}
              label={item.name}
              onPress={() => choose(item.id)}
              selected={selected?.id === item.id}
            />
          ))}
          <Option
            label={COPY.noneOption}
            onPress={() => choose('none')}
            selected={!selected}
          />
        </View>
      </BottomSheet>
    </>
  );
}

function Option({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        selected && styles.optionSelected,
        pressed && styles.pressed,
      ]}
    >
      <Text
        style={[styles.optionLabel, selected && styles.optionLabelSelected]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    alignItems: 'center',
    alignSelf: 'stretch',
    borderColor: colors.border.field,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  label: {
    color: colors.text.primary,
    flex: 1,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  chevron: { transform: [{ rotate: '90deg' }] },
  options: { gap: spacing.sm },
  option: {
    backgroundColor: colors.surface.muted,
    borderColor: colors.border.default,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.lg,
  },
  optionSelected: {
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.secondary,
  },
  optionLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
  },
  optionLabelSelected: { color: colors.text.inverse },
  pressed: { opacity: 0.85 },
});
