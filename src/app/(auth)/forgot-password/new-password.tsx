import { zodResolver } from '@hookform/resolvers/zod';
import Ionicons from '@react-native-vector-icons/ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { z } from 'zod';

import { RecoveryLayout } from '@/components/ui/auth';
import { Button, TextInputField } from '@/components/ui/shared';
import { resetPassword } from '@/services/domains/passwordRecovery';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import { getRequestErrorMessage } from '@/utils/errors/getRequestErrorMessage';
import {
  hasLettersAndNumbers,
  hasMinimumLength,
  MIN_PASSWORD_LENGTH,
  newPasswordFormSchema,
  passwordsMatch,
  type NewPasswordForm,
} from '@/utils/validation/passwordRecovery.schema';

export default function ForgotPasswordNewPasswordScreen() {
  const { email = '', code = '' } = useLocalSearchParams<{
    email?: string;
    code?: string;
  }>();
  const [submitError, setSubmitError] = useState<string>();
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isConfirmVisible, setIsConfirmVisible] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof newPasswordFormSchema>, unknown, NewPasswordForm>({
    defaultValues: { password: '', confirmPassword: '' },
    mode: 'onBlur',
    resolver: zodResolver(newPasswordFormSchema),
  });

  const [password = '', confirmPassword = ''] = useWatch({
    control,
    name: ['password', 'confirmPassword'],
  });

  const submit = handleSubmit(async (values) => {
    setSubmitError(undefined);

    try {
      await resetPassword({ email, code, password: values.password });
      router.dismissAll();
    } catch (error) {
      setSubmitError(
        getRequestErrorMessage(error, {
          fallback: 'Não foi possível redefinir a senha. Tente novamente.',
          networkMessage:
            'Não foi possível conectar ao servidor. Verifique sua conexão.',
          timeoutMessage: 'A redefinição demorou demais. Tente novamente.',
        }),
      );
    }
  });

  return (
    <RecoveryLayout
      backLabel="Voltar"
      currentStep={3}
      subtitle="Crie sua nova senha de acesso ao Mercadô."
    >
      <Controller
        control={control}
        name="password"
        render={({ field: { onBlur, onChange, value } }) => (
          <TextInputField
            autoCapitalize="none"
            autoComplete="new-password"
            errorMessage={errors.password?.message}
            fieldStyle={styles.field}
            inputStyle={styles.input}
            label="NOVA SENHA"
            labelStyle={styles.label}
            leading={
              <Ionicons
                color={colors.gold.champagne}
                name="lock-closed-outline"
                size={18}
              />
            }
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder={'Mínimo ' + MIN_PASSWORD_LENGTH + ' caracteres'}
            secureTextEntry={!isPasswordVisible}
            textContentType="newPassword"
            trailing={
              <VisibilityToggle
                isVisible={isPasswordVisible}
                onToggle={() => setIsPasswordVisible((current) => !current)}
              />
            }
            value={value}
          />
        )}
      />

      <Controller
        control={control}
        name="confirmPassword"
        render={({ field: { onBlur, onChange, value } }) => (
          <TextInputField
            autoCapitalize="none"
            autoComplete="new-password"
            errorMessage={errors.confirmPassword?.message}
            fieldStyle={styles.field}
            inputStyle={styles.input}
            label="CONFIRMAR NOVA SENHA"
            labelStyle={styles.label}
            leading={
              <Ionicons
                color={colors.gold.champagne}
                name="key-outline"
                size={18}
              />
            }
            onBlur={onBlur}
            onChangeText={onChange}
            onSubmitEditing={submit}
            placeholder="Repita a nova senha"
            returnKeyType="done"
            secureTextEntry={!isConfirmVisible}
            textContentType="newPassword"
            trailing={
              <VisibilityToggle
                isVisible={isConfirmVisible}
                onToggle={() => setIsConfirmVisible((current) => !current)}
              />
            }
            value={value}
          />
        )}
      />

      <View style={styles.criteria}>
        <Text style={styles.criteriaTitle}>CRITÉRIOS DE SEGURANÇA</Text>
        <Criterion
          label={'Pelo menos ' + MIN_PASSWORD_LENGTH + ' caracteres'}
          met={hasMinimumLength(password)}
        />
        <Criterion
          label="Combina letras e números"
          met={hasLettersAndNumbers(password)}
        />
        <Criterion
          label="Senhas são idênticas"
          met={passwordsMatch(password, confirmPassword)}
        />
      </View>

      {submitError ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {submitError}
        </Text>
      ) : null}

      <Button
        fullWidth
        loading={isSubmitting}
        onPress={submit}
        size="large"
        title="Redefinir e Concluir"
        variant="accent"
      />
    </RecoveryLayout>
  );
}

function VisibilityToggle({
  isVisible,
  onToggle,
}: {
  isVisible: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={isVisible ? 'Ocultar senha' : 'Mostrar senha'}
      accessibilityRole="button"
      hitSlop={8}
      onPress={onToggle}
    >
      <Ionicons
        color={colors.gold.champagne}
        name={isVisible ? 'eye-off-outline' : 'eye-outline'}
        size={18}
      />
    </Pressable>
  );
}

function Criterion({ label, met }: { label: string; met: boolean }) {
  return (
    <View
      accessibilityLabel={label + ': ' + (met ? 'atendido' : 'pendente')}
      style={styles.criterion}
    >
      <Ionicons
        color={met ? colors.gold.champagne : colors.gold.deep}
        name={met ? 'checkmark-circle' : 'ellipse-outline'}
        size={16}
      />
      <Text style={[styles.criterionLabel, met && styles.criterionLabelMet]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    color: colors.gold.champagne,
    fontSize: typography.size.caption,
    letterSpacing: 0.6,
  },
  field: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.secondary,
  },
  input: { color: colors.surface.canvas },
  criteria: {
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.secondary,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    gap: spacing.sm,
    padding: spacing.lg,
  },
  criteriaTitle: {
    color: colors.gold.champagne,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.6,
  },
  criterion: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  criterionLabel: {
    color: colors.gold.deep,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  criterionLabelMet: { color: colors.surface.canvas },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
});
