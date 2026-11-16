import { useImperativeHandle, useState, type Ref } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import ChevronIcon from '@assets/svg/basket/chevron-right.svg';
import { FieldLabel } from '@/components/ui/basket/EntryField';
import { BottomSheet } from '@/components/ui/shared';
import type { MeasurementUnit } from '@/services/domains/referenceData';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

/** Spoken names, so the symbol on screen stays readable to a screen reader. */
const UNIT_NAMES: Record<string, string> = {
  G: 'Gramas',
  KG: 'Quilos',
  ML: 'Mililitros',
  L: 'Litros',
  UNIT: 'Unidades',
  M: 'Metros',
  CM: 'Centímetros',
  WASH: 'Lavagens',
  PACKAGE: 'Pacotes',
};

const nameOf = (unit: MeasurementUnit) => UNIT_NAMES[unit.code] ?? unit.code;

/** What a form may do with the picker: open it, as it focuses a field. */
export type UnitPickerHandle = { focus: () => void };

type UnitPickerProps = {
  /** Names the picker to a screen reader, and titles its sheet. */
  label: string;
  /** Printed over the control, like an entry field's label. */
  title?: string;
  /** Code of the selected unit, which is how the API identifies units. */
  value: string;
  units: MeasurementUnit[];
  onChange: (unitCode: string) => void;
  errorMessage?: string;
  /** Said by the empty control, so it reads as something to choose. */
  placeholder?: string;
  ref?: Ref<UnitPickerHandle>;
};

/**
 * Compact dropdown over the reference units. Options open in the shared bottom
 * sheet, which keeps the control small while staying touch friendly.
 *
 * The control says it opens a list: an empty one reads "Escolher" and every
 * state carries a chevron. A bare "--" did not read as a control, and a
 * shopper spent half a minute looking for how to set the unit.
 */
export function UnitPicker({
  label,
  title,
  value,
  units,
  onChange,
  errorMessage,
  placeholder = 'Escolher',
  ref,
}: UnitPickerProps) {
  const [open, setOpen] = useState(false);
  const selected = units.find((unit) => unit.code === value);

  // A form focuses the first field it refused; for the unit, that means
  // opening the list it asks for.
  useImperativeHandle(ref, () => ({ focus: () => setOpen(true) }));

  const select = (unitCode: string) => {
    onChange(unitCode);
    setOpen(false);
  };

  return (
    <>
      <View style={styles.container}>
        {title ? (
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <FieldLabel>{title}</FieldLabel>
          </View>
        ) : null}
        <Pressable
          accessibilityHint={errorMessage ?? 'Abre a lista de unidades'}
          accessibilityLabel={`${label}: ${selected ? nameOf(selected) : 'não selecionada'}`}
          accessibilityRole="button"
          onPress={() => setOpen(true)}
          style={({ pressed }) => [
            styles.trigger,
            errorMessage ? styles.triggerError : null,
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.triggerLabel, !selected && styles.triggerEmpty]}>
            {selected?.symbol ?? placeholder}
          </Text>
          <View style={styles.chevron}>
            <ChevronIcon height={14} width={14} />
          </View>
        </Pressable>
        {errorMessage ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {errorMessage}
          </Text>
        ) : null}
      </View>

      <BottomSheet
        description="Como o conteúdo do pacote é medido."
        onClose={() => setOpen(false)}
        title={label}
        visible={open}
      >
        <View style={styles.options}>
          {units.map((unit) => {
            const isSelected = unit.code === value;

            return (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                key={unit.code}
                onPress={() => select(unit.code)}
                style={({ pressed }) => [
                  styles.option,
                  isSelected && styles.selectedOption,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.optionSymbol,
                    isSelected && styles.selectedOptionText,
                  ]}
                >
                  {unit.symbol}
                </Text>
                <Text
                  style={[
                    styles.optionName,
                    isSelected && styles.selectedOptionText,
                  ]}
                >
                  {nameOf(unit)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  // The same gap between label, control and error as an entry field.
  container: { gap: spacing.xs },
  trigger: {
    alignItems: 'center',
    backgroundColor: colors.surface.canvas,
    borderColor: colors.border.field,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.xs,
    height: 42,
    justifyContent: 'space-between',
    minWidth: 64,
    paddingHorizontal: spacing.sm,
  },
  triggerError: { borderColor: colors.status.danger },
  triggerLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
  },
  // Like an empty entry field: the placeholder's colour and weight.
  triggerEmpty: {
    color: colors.text.placeholder,
    fontWeight: typography.weight.regular,
  },
  chevron: { transform: [{ rotate: '90deg' }] },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
  },
  options: { gap: spacing.sm },
  option: {
    alignItems: 'center',
    backgroundColor: colors.surface.muted,
    borderColor: colors.border.default,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
  },
  selectedOption: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  optionSymbol: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
    minWidth: 48,
  },
  optionName: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  selectedOptionText: { color: colors.text.inverse },
  pressed: { opacity: 0.7 },
});
