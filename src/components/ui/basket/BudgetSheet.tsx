import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { EntryField } from '@/components/ui/basket/EntryField';
import { BottomSheet } from '@/components/ui/shared';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import {
  budgetSchema,
  type BudgetInput,
  type BudgetValues,
} from '@/utils/validation/budget.schema';

type BudgetSheetProps = {
  visible: boolean;
  /** The ceiling already set, which prefills the field. */
  budgetAmount?: string;
  saving?: boolean;
  onClose: () => void;
  /** `null` clears the ceiling, leaving the trip without one. */
  onSave: (budgetAmount: string | null) => void;
};

/** Money reads '200,00' and never '200', the way a price tag does. */
function amountForDisplay(value: string | undefined): string {
  if (!value) return '';

  const amount = Number(value);

  return Number.isFinite(amount) ? amount.toFixed(2).replace('.', ',') : '';
}

/**
 * Sets the ceiling for the trip in progress. Without one the summary has
 * nothing to measure against, so the percentage and the remaining amount stay
 * hidden; with one, the server starts sending both.
 */
export function BudgetSheet({
  visible,
  budgetAmount,
  saving = false,
  onClose,
  onSave,
}: BudgetSheetProps) {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<BudgetInput, unknown, BudgetValues>({
    defaultValues: { budgetAmount: amountForDisplay(budgetAmount) },
    mode: 'onBlur',
    resolver: zodResolver(budgetSchema),
  });

  return (
    <BottomSheet
      description="O teto orienta a compra e não impede nenhum item."
      onClose={onClose}
      title={budgetAmount ? 'Editar teto' : 'Definir teto'}
      visible={visible}
    >
      <View style={styles.content}>
        <Controller
          control={control}
          name="budgetAmount"
          render={({ field: { onBlur, onChange, value } }) => (
            <EntryField
              errorMessage={errors.budgetAmount?.message}
              helperText="Quanto você pretende gastar nesta compra."
              keyboardType="decimal-pad"
              label="Teto da compra (R$) *"
              onBlur={onBlur}
              onChangeText={onChange}
              placeholder="0,00"
              prefix="R$"
              returnKeyType="done"
              size="large"
              value={value}
            />
          )}
        />

        <Pressable
          accessibilityLabel="Salvar teto"
          accessibilityRole="button"
          accessibilityState={{ busy: saving, disabled: saving }}
          disabled={saving}
          onPress={() =>
            void handleSubmit((values) => onSave(values.budgetAmount))()
          }
          style={({ pressed }) => [
            styles.primary,
            pressed && styles.pressed,
            saving && styles.disabled,
          ]}
        >
          <Text style={styles.primaryLabel}>Salvar teto</Text>
        </Pressable>

        {budgetAmount ? (
          <Pressable
            accessibilityLabel="Remover teto"
            accessibilityRole="button"
            accessibilityState={{ disabled: saving }}
            disabled={saving}
            onPress={() => onSave(null)}
            style={({ pressed }) => [
              styles.secondary,
              pressed && styles.pressed,
              saving && styles.disabled,
            ]}
          >
            <Text style={styles.secondaryLabel}>Remover teto</Text>
          </Pressable>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  primary: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderRadius: radii.lg,
    justifyContent: 'center',
    minHeight: 52,
  },
  primaryLabel: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.loose,
  },
  secondary: {
    alignItems: 'center',
    backgroundColor: colors.surface.canvas,
    borderColor: colors.border.field,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    justifyContent: 'center',
    minHeight: 48,
  },
  secondaryLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});
