import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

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
  PACKAGE: 'Pacotes',
};

const nameOf = (unit: MeasurementUnit) => UNIT_NAMES[unit.code] ?? unit.code;

type UnitPickerProps = {
  label: string;
  /** Code of the selected unit, which is how the API identifies units. */
  value: string;
  units: MeasurementUnit[];
  onChange: (unitCode: string) => void;
};

/**
 * Compact dropdown over the reference units. Options open in the shared bottom
 * sheet, which keeps the control small while staying touch friendly.
 */
export function UnitPicker({ label, value, units, onChange }: UnitPickerProps) {
  const [open, setOpen] = useState(false);
  const selected = units.find((unit) => unit.code === value);

  const select = (unitCode: string) => {
    onChange(unitCode);
    setOpen(false);
  };

  return (
    <>
      <Pressable
        accessibilityHint="Abre a lista de unidades"
        accessibilityLabel={`${label}: ${selected ? nameOf(selected) : 'não selecionada'}`}
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}
      >
        <Text style={styles.triggerLabel}>{selected?.symbol ?? '--'}</Text>
      </Pressable>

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
  trigger: {
    alignItems: 'center',
    backgroundColor: colors.surface.canvas,
    borderColor: colors.border.field,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    height: 42,
    justifyContent: 'center',
    minWidth: 64,
    paddingHorizontal: spacing.sm,
  },
  triggerLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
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
