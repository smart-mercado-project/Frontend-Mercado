import Ionicons from '@react-native-vector-icons/ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/shared';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import {
  SIGN_UP_BUDGET_DEFAULT,
  SIGN_UP_BUDGET_MAX,
  SIGN_UP_BUDGET_MIN,
  SIGN_UP_BUDGET_PRESETS,
  SIGN_UP_BUDGET_STEP,
  signUpBudgetSchema,
} from '@/utils/validation/signUp.schema';

import { SignUpStepHeader } from './SignUpStepHeader';

const AMOUNT_FONT_SIZE = 48;
const CURRENCY_FONT_SIZE = 24;

type SignUpBudgetStepProps = {
  onFinish: (amount: number) => void | Promise<void>;
  submissionError?: string;
  /**
   * Offered once saving fails: the account already exists, so the ceiling can
   * wait for the profile screen.
   */
  onSkip?: () => void;
};

/**
 * The account exists by now, so there is no way back to the code: the step
 * saves the ceiling to the profile.
 */
export function SignUpBudgetStep({
  onFinish,
  submissionError,
  onSkip,
}: SignUpBudgetStepProps) {
  const [amountText, setAmountText] = useState(String(SIGN_UP_BUDGET_DEFAULT));
  const [error, setError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const amount = amountText === '' ? 0 : Number(amountText);
  const isDecrementDisabled =
    isSubmitting || (amountText !== '' && amount <= SIGN_UP_BUDGET_MIN);
  const isIncrementDisabled = isSubmitting || amount >= SIGN_UP_BUDGET_MAX;

  const updateAmount = (value: string) => {
    setAmountText(value.replace(/\D/g, ''));
    if (error) setError(undefined);
  };

  const adjustAmount = (delta: number) => {
    const nextAmount =
      amountText === '' && delta < 0
        ? SIGN_UP_BUDGET_MIN
        : Math.min(
            SIGN_UP_BUDGET_MAX,
            Math.max(SIGN_UP_BUDGET_MIN, amount + delta),
          );
    updateAmount(String(nextAmount));
  };

  const submit = async () => {
    const parsed = signUpBudgetSchema.safeParse({ amount });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }

    setError(undefined);
    setIsSubmitting(true);

    try {
      await onFinish(amount);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <SignUpStepHeader
        eyebrow="Etapa 3 de 4 • Orçamento"
        step={3}
        title="Definir teto de compras"
      />

      <View style={styles.intro}>
        <Text style={styles.eyebrow}>META DE GASTOS</Text>
        <Text style={styles.title}>Qual é o seu teto de compras?</Text>
        <Text style={styles.description}>
          Avisaremos você no carrinho para não ultrapassar este valor no mês.
        </Text>
      </View>

      <View style={styles.amountRow}>
        <Pressable
          accessibilityLabel="Diminuir R$ 50"
          accessibilityRole="button"
          accessibilityState={{ disabled: isDecrementDisabled }}
          disabled={isDecrementDisabled}
          onPress={() => adjustAmount(-SIGN_UP_BUDGET_STEP)}
          style={[
            styles.adjustButton,
            styles.decreaseButton,
            isDecrementDisabled && styles.disabled,
          ]}
        >
          <Ionicons
            color={colors.surface.canvas}
            name="chevron-down"
            size={22}
          />
          <Text style={styles.decreaseLabel}>-50</Text>
        </Pressable>

        <Text style={styles.currency}>R$</Text>
        <TextInput
          accessibilityLabel="Teto de compras em reais"
          editable={!isSubmitting}
          keyboardType="number-pad"
          maxLength={6}
          onBlur={() => setIsFocused(false)}
          onChangeText={updateAmount}
          onFocus={() => setIsFocused(true)}
          selectTextOnFocus
          style={[
            styles.amountInput,
            amountText.length > 4 && {
              fontSize: Math.min(AMOUNT_FONT_SIZE, 180 / amountText.length),
            },
            isFocused && styles.amountInputFocused,
          ]}
          value={amountText}
        />

        <Pressable
          accessibilityLabel="Aumentar R$ 50"
          accessibilityRole="button"
          accessibilityState={{ disabled: isIncrementDisabled }}
          disabled={isIncrementDisabled}
          onPress={() => adjustAmount(SIGN_UP_BUDGET_STEP)}
          style={[
            styles.adjustButton,
            styles.increaseButton,
            isIncrementDisabled && styles.disabled,
          ]}
        >
          <Ionicons color={colors.gold.action} name="chevron-up" size={22} />
          <Text style={styles.increaseLabel}>+50</Text>
        </Pressable>
      </View>

      <Text style={styles.hint}>Toque no número para digitar livremente</Text>

      <View style={styles.presets}>
        {SIGN_UP_BUDGET_PRESETS.map((preset) => {
          const isSelected = amount === preset;

          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{
                disabled: isSubmitting,
                selected: isSelected,
              }}
              disabled={isSubmitting}
              key={preset}
              onPress={() => updateAmount(String(preset))}
              style={[styles.preset, isSelected && styles.presetSelected]}
            >
              <Text
                style={[
                  styles.presetLabel,
                  isSelected && styles.presetLabelSelected,
                ]}
              >
                R$ {preset}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {error || submissionError ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error ?? submissionError}
        </Text>
      ) : null}

      <Button
        fullWidth
        loading={isSubmitting}
        onPress={() => void submit()}
        size="large"
        title="Concluir"
        variant="accent"
      />

      {submissionError && onSkip ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isSubmitting }}
          disabled={isSubmitting}
          hitSlop={8}
          onPress={onSkip}
          style={styles.skip}
        >
          <Text style={styles.skipLabel}>Definir depois no Perfil</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  intro: { alignItems: 'center', gap: spacing.sm },
  eyebrow: {
    color: colors.gold.action,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.6,
  },
  title: {
    color: colors.surface.canvas,
    fontFamily: typography.family.display,
    fontSize: typography.size.title,
    fontWeight: typography.weight.heavy,
    textAlign: 'center',
  },
  description: {
    color: colors.surface.canvas + 'B3',
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.bodySmall,
    textAlign: 'center',
  },
  amountRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'center',
  },
  adjustButton: {
    alignItems: 'center',
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    height: 56,
    justifyContent: 'center',
    width: 40,
  },
  decreaseButton: {
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.secondary,
  },
  increaseButton: {
    backgroundColor: colors.gold.action + '33',
    borderColor: colors.gold.deep,
  },
  decreaseLabel: {
    color: colors.surface.canvas + '99',
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  increaseLabel: {
    color: colors.gold.action,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  disabled: { opacity: 0.5 },
  currency: {
    color: colors.gold.action,
    fontFamily: typography.family.display,
    fontSize: CURRENCY_FONT_SIZE,
    fontWeight: typography.weight.heavy,
  },
  amountInput: {
    borderBottomColor: 'transparent',
    borderBottomWidth: borderWidths.thick,
    color: colors.surface.canvas,
    fontFamily: typography.family.display,
    fontSize: AMOUNT_FONT_SIZE,
    fontWeight: typography.weight.heavy,
    minWidth: 120,
    outlineWidth: 0,
    paddingHorizontal: 0,
    paddingVertical: 0,
    textAlign: 'center',
  },
  amountInputFocused: { borderBottomColor: colors.gold.champagne },
  hint: {
    color: colors.surface.canvas + '99',
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    textAlign: 'center',
  },
  presets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'center',
  },
  preset: {
    alignItems: 'center',
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.secondary,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: spacing.md,
  },
  presetSelected: { backgroundColor: colors.gold.action },
  presetLabel: {
    color: colors.surface.canvas,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
  },
  presetLabelSelected: { color: colors.text.primary },
  skip: { alignSelf: 'center', paddingVertical: spacing.xs },
  skipLabel: {
    color: colors.gold.action,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.semibold,
    textDecorationLine: 'underline',
  },
  error: {
    color: colors.inverse.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    textAlign: 'center',
  },
});
