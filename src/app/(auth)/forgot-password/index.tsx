import { zodResolver } from '@hookform/resolvers/zod';
import Ionicons from '@react-native-vector-icons/ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, Text, View } from 'react-native';
import type { z } from 'zod';

import { RecoveryLayout } from '@/components/ui/auth';
import { Button, TextInputField } from '@/components/ui/shared';
import { requestRecoveryCode } from '@/services/domains/passwordRecovery';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import { getRequestErrorMessage } from '@/utils/errors/getRequestErrorMessage';
import {
  recoveryEmailSchema,
  type RecoveryEmailForm,
} from '@/utils/validation/passwordRecovery.schema';

export default function ForgotPasswordEmailScreen() {
  const [submitError, setSubmitError] = useState<string>();
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof recoveryEmailSchema>, unknown, RecoveryEmailForm>({
    defaultValues: { email: '' },
    mode: 'onBlur',
    resolver: zodResolver(recoveryEmailSchema),
  });

  const submit = handleSubmit(async ({ email }) => {
    setSubmitError(undefined);

    try {
      await requestRecoveryCode({ email });
      router.push({
        pathname: '/(auth)/forgot-password/code',
        params: { email },
      });
    } catch (error) {
      setSubmitError(
        getRequestErrorMessage(error, {
          fallback: 'Não foi possível enviar o código. Tente novamente.',
          networkMessage:
            'Não foi possível conectar ao servidor. Verifique sua conexão.',
          timeoutMessage: 'O envio demorou demais. Tente novamente.',
        }),
      );
    }
  });

  return (
    <RecoveryLayout
      backLabel="Voltar ao Login"
      currentStep={1}
      subtitle="Informe seu e-mail cadastrado para redefinir sua credencial com segurança."
      footer={
        <Text style={styles.footerText}>
          Lembrou sua senha?{' '}
          <Text
            accessibilityRole="link"
            onPress={() => router.back()}
            style={styles.footerLink}
          >
            Voltar ao Login
          </Text>
        </Text>
      }
    >
      <Controller
        control={control}
        name="email"
        render={({ field: { onBlur, onChange, value } }) => (
          <TextInputField
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            errorMessage={errors.email?.message}
            fieldStyle={styles.field}
            inputStyle={styles.input}
            keyboardType="email-address"
            label="E-MAIL CADASTRADO"
            labelStyle={styles.label}
            leading={
              <Ionicons
                color={colors.gold.champagne}
                name="mail-outline"
                size={18}
              />
            }
            onBlur={onBlur}
            onChangeText={onChange}
            onSubmitEditing={submit}
            placeholder="voce@email.com"
            returnKeyType="send"
            textContentType="emailAddress"
            value={value}
          />
        )}
      />

      <View style={styles.notice}>
        <Ionicons
          color={colors.gold.champagne}
          name="shield-checkmark-outline"
          size={18}
        />
        <Text style={styles.noticeText}>
          Enviaremos um código temporário de 6 dígitos para validar a posse da
          sua conta e permitir a redefinição da senha.
        </Text>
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
        title="Enviar código de recuperação"
        variant="accent"
      />
    </RecoveryLayout>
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
  notice: {
    alignItems: 'flex-start',
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.secondary,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
  },
  noticeText: {
    color: colors.surface.canvas,
    flex: 1,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.bodySmall,
  },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  footerText: {
    color: colors.gold.champagne,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  footerLink: { fontWeight: typography.weight.bold },
});
