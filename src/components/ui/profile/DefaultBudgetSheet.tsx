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

type DefaultBudgetSheetProps = {
  visible: boolean;
  /** The default already saved, which prefills the field. */
  budgetAmount?: string;
  saving?: boolean;
  errorMessage?: string;
  onClose: () => void;
  /** `null` removes the default budget. */
  onSave: (budgetAmount: string | null) => void;
};

/** Money reads '200,00' and never '200', the way a price tag does. */
function amountForDisplay(value: string | undefined): string {
  if (!value) return '';

  const amount = Number(value);

  return Number.isFinite(amount) ? amount.toFixed(2).replace('.', ',') : '';
}

export function DefaultBudgetSheet({
  visible,
  budgetAmount,
  saving = false,
  errorMessage,
  onClose,
  onSave,
}: DefaultBudgetSheetProps) {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<BudgetInput, unknown, BudgetValues>({
    defaultValues: { budgetAmount: amountForDisplay(budgetAmount) },
    mode: 'onBlur',
    resolver: zodResolver(budgetSchema),
  });

  const hasBudget = Number(budgetAmount) > 0;
  // React Native 0.88 types press events on their own, so the form is
  // submitted through a callback rather than handed the event.
  const submit = handleSubmit((values) => onSave(values.budgetAmount));

  return (
    <BottomSheet
      description="É o teto que você usa na maioria das compras. Você pode mudar quando quiser."
      onClose={onClose}
      title={hasBudget ? 'Editar teto padrão' : 'Definir teto padrão'}
      visible={visible}
    >
      <View style={styles.content}>
        <Controller
          control={control}
          name="budgetAmount"
          render={({ field: { onBlur, onChange, value } }) => (
            <EntryField
              errorMessage={errors.budgetAmount?.message}
              helperText="Deixe em branco e use Remover para ficar sem teto padrão."
              keyboardType="decimal-pad"
              label="Teto padrão (R$) *"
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

        {errorMessage ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {errorMessage}
          </Text>
        ) : null}

        <Pressable
          accessibilityLabel="Salvar teto padrão"
          accessibilityRole="button"
          accessibilityState={{ busy: saving, disabled: saving }}
          disabled={saving}
          onPress={() => void submit()}
          style={({ pressed }) => [
            styles.primary,
            pressed && styles.pressed,
            saving && styles.disabled,
          ]}
        >
          <Text style={styles.primaryLabel}>Salvar teto padrão</Text>
        </Pressable>

        {hasBudget ? (
          <Pressable
            accessibilityLabel="Remover teto padrão"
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
            <Text style={styles.secondaryLabel}>Remover teto padrão</Text>
          </Pressable>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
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
