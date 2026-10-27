import { zodResolver } from '@hookform/resolvers/zod';
import Ionicons from '@react-native-vector-icons/ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { z } from 'zod';

import {
  RecoveryFooterLink,
  RecoveryLayout,
  RecoveryTextField,
} from '@/components/ui/auth';
import { Button } from '@/components/ui/shared';
import {
  requestRecoveryCode,
  resetPassword,
} from '@/services/domains/passwordRecovery';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import { describeRequestError } from '@/utils/errors/describeRequestError';
import { requestErrorCode } from '@/utils/errors/requestErrorCode';
import { goBack } from '@/utils/navigation/goBack';
import {
  hasLettersAndNumbers,
  hasMinimumLength,
  maskEmail,
  MIN_PASSWORD_LENGTH,
  passwordsMatch,
  resetPasswordFormSchema,
  type ResetPasswordForm,
} from '@/utils/validation/passwordRecovery.schema';

/**
 * The code and the new password in one step, because the API offers no way to
 * check a code on its own: the reset call is what accepts or refuses it. A
 * screen in between could only wave the shopper through and let them discover
 * a bad code after typing a password twice.
 */
export default function ForgotPasswordResetScreen() {
  const { email = '' } = useLocalSearchParams<{ email?: string }>();
  const [submitError, setSubmitError] = useState<string>();
  /** A spent or expired code is recoverable, but only by asking for another. */
  const [codeIsSpent, setCodeIsSpent] = useState(false);
  const [resendNotice, setResendNotice] = useState<string>();
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isConfirmVisible, setIsConfirmVisible] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<
    z.input<typeof resetPasswordFormSchema>,
    unknown,
    ResetPasswordForm
  >({
    defaultValues: { code: '', password: '', confirmPassword: '' },
    mode: 'onBlur',
    resolver: zodResolver(resetPasswordFormSchema),
  });

  const [password = '', confirmPassword = ''] = useWatch({
    control,
    name: ['password', 'confirmPassword'],
  });

  const submit = handleSubmit(async (values) => {
    setSubmitError(undefined);
    setResendNotice(undefined);
    setCodeIsSpent(false);

    try {
      await resetPassword({
        email,
        code: values.code,
        password: values.password,
      });
      router.replace('/login');
    } catch (error) {
      const code = requestErrorCode(error);
      const spent =
        code === 'INVALID_RESET_TOKEN' || code === 'EXPIRED_RESET_TOKEN';

      setCodeIsSpent(spent);
      setSubmitError(
        spent
          ? 'Este código não vale mais. Peça um novo e use o mais recente.'
          : describeRequestError(error, {
              fallback: 'Não foi possível redefinir a senha. Tente novamente.',
              timeoutMessage: 'A redefinição demorou demais. Tente novamente.',
            }),
      );
    }
  });

  const resend = async () => {
    setSubmitError(undefined);
    setResendNotice(undefined);

    try {
      await requestRecoveryCode({ email });
      setCodeIsSpent(false);
      setResendNotice('Enviamos um código novo. Confira seu e-mail.');
    } catch (error) {
      setSubmitError(
        describeRequestError(error, {
          fallback: 'Não foi possível reenviar o código. Tente novamente.',
        }),
      );
    }
  };

  return (
    <RecoveryLayout
      backLabel="Voltar"
      currentStep={2}
      subtitle="Cole o código que enviamos e crie sua nova senha."
      footer={
        <RecoveryFooterLink
          actionLabel="Corrigir e-mail"
          onPress={() => goBack('/forgot-password')}
          question="Digitou o e-mail errado?"
        />
      }
    >
      <View style={styles.banner}>
        <Ionicons
          color={colors.gold.champagne}
          name="mail-open-outline"
          size={18}
        />
        <Text style={styles.bannerText}>
          Código enviado para{' '}
          <Text style={styles.masked}>{maskEmail(email)}</Text>
        </Text>
      </View>

      <Controller
        control={control}
        name="code"
        render={({ field: { onBlur, onChange, value } }) => (
          <RecoveryTextField
            autoCapitalize="none"
            autoCorrect={false}
            errorMessage={errors.code?.message}
            icon="key-outline"
            label="CÓDIGO DO E-MAIL"
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder="Cole aqui o código do e-mail"
            value={value}
          />
        )}
      />

      <Controller
        control={control}
        name="password"
        render={({ field: { onBlur, onChange, value } }) => (
          <RecoveryTextField
            autoCapitalize="none"
            autoComplete="new-password"
            errorMessage={errors.password?.message}
            icon="lock-closed-outline"
            label="NOVA SENHA"
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres`}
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
          <RecoveryTextField
            autoCapitalize="none"
            autoComplete="new-password"
            errorMessage={errors.confirmPassword?.message}
            icon="key-outline"
            label="CONFIRMAR NOVA SENHA"
            onBlur={onBlur}
            onChangeText={onChange}
            onSubmitEditing={() => void submit()}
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
          label={`Pelo menos ${MIN_PASSWORD_LENGTH} caracteres`}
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

      {resendNotice ? (
        <Text accessibilityRole="alert" style={styles.notice}>
          {resendNotice}
        </Text>
      ) : null}

      <Button
        fullWidth
        loading={isSubmitting}
        onPress={() => void submit()}
        size="large"
        title="Redefinir e Concluir"
        variant="accent"
      />

      <Pressable
        accessibilityLabel="Reenviar código"
        accessibilityRole="button"
        onPress={() => void resend()}
        style={styles.resend}
      >
        <Text style={[styles.resendLabel, codeIsSpent && styles.resendUrgent]}>
          Reenviar código
        </Text>
      </Pressable>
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
      accessibilityLabel={`${label}: ${met ? 'atendido' : 'pendente'}`}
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
  banner: {
    alignItems: 'center',
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.secondary,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  bannerText: {
    color: colors.surface.canvas,
    flex: 1,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  masked: { fontWeight: typography.weight.bold },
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
    color: colors.inverse.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  notice: {
    color: colors.gold.champagne,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  resend: { alignSelf: 'center', paddingVertical: spacing.sm },
  resendLabel: {
    color: colors.gold.champagne,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    textDecorationLine: 'underline',
  },
  resendUrgent: { color: colors.surface.canvas },
});
