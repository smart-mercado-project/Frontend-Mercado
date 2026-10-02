import Ionicons from '@react-native-vector-icons/ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CodeInput, RecoveryLayout } from '@/components/ui/auth';
import { Button } from '@/components/ui/shared';
import {
  requestRecoveryCode,
  verifyRecoveryCode,
} from '@/services/domains/passwordRecovery';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import { getRequestErrorMessage } from '@/utils/errors/getRequestErrorMessage';
import {
  maskEmail,
  RECOVERY_CODE_LENGTH,
  recoveryCodeSchema,
} from '@/utils/validation/passwordRecovery.schema';

const RESEND_SECONDS = 24;

export default function ForgotPasswordCodeScreen() {
  const { email = '' } = useLocalSearchParams<{ email?: string }>();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (secondsLeft <= 0) return;

    const timer = setTimeout(
      () => setSecondsLeft((current) => current - 1),
      1000,
    );
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const submit = async () => {
    const parsed = recoveryCodeSchema.safeParse({ code });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }

    setError(undefined);
    setIsSubmitting(true);

    try {
      await verifyRecoveryCode({ email, code });
      router.push({
        pathname: '/(auth)/forgot-password/new-password',
        params: { email, code },
      });
    } catch (requestError) {
      setError(
        getRequestErrorMessage(requestError, {
          // EF004-02: an expired or invalid code sends the user back to resend.
          fallback: 'Código inválido ou expirado. Solicite um novo código.',
          networkMessage:
            'Não foi possível conectar ao servidor. Verifique sua conexão.',
          timeoutMessage: 'A validação demorou demais. Tente novamente.',
        }),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const resend = async () => {
    setError(undefined);
    setCode('');
    setSecondsLeft(RESEND_SECONDS);

    try {
      await requestRecoveryCode({ email });
    } catch (requestError) {
      setError(
        getRequestErrorMessage(requestError, {
          fallback: 'Não foi possível reenviar o código. Tente novamente.',
        }),
      );
    }
  };

  return (
    <RecoveryLayout
      backLabel="Voltar"
      currentStep={2}
      subtitle="Digite o código de verificação enviado para seu e-mail."
      footer={
        <Text style={styles.footerText}>
          Digitou o e-mail errado?{' '}
          <Text
            accessibilityRole="link"
            onPress={() => router.back()}
            style={styles.footerLink}
          >
            Corrigir e-mail
          </Text>
        </Text>
      }
    >
      <View style={styles.banner}>
        <Ionicons
          color={colors.gold.champagne}
          name="mail-open-outline"
          size={18}
        />
        <Text style={styles.bannerText}>Código enviado para {email}</Text>
      </View>

      <View style={styles.headings}>
        <Text style={styles.heading}>
          CÓDIGO DE {RECOVERY_CODE_LENGTH} DÍGITOS
        </Text>
        <Text style={styles.subheading}>
          Enviado para <Text style={styles.masked}>{maskEmail(email)}</Text>
        </Text>
      </View>

      <CodeInput
        editable={!isSubmitting}
        errorMessage={error}
        label={`Código de ${RECOVERY_CODE_LENGTH} dígitos`}
        length={RECOVERY_CODE_LENGTH}
        onChangeText={setCode}
        value={code}
      />

      {secondsLeft > 0 ? (
        <Text style={styles.resendTimer}>Reenviar em {secondsLeft}s</Text>
      ) : (
        <Text
          accessibilityRole="link"
          onPress={resend}
          style={[styles.resendTimer, styles.resendLink]}
        >
          Reenviar código
        </Text>
      )}

      <Button
        fullWidth
        loading={isSubmitting}
        onPress={submit}
        size="large"
        title="Validar código"
        variant="accent"
      />
    </RecoveryLayout>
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
  headings: { alignItems: 'center', gap: spacing.xs },
  heading: {
    color: colors.gold.champagne,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.6,
  },
  subheading: {
    color: colors.surface.canvas,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  masked: { fontWeight: typography.weight.bold },
  resendTimer: {
    color: colors.gold.champagne,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    textAlign: 'right',
  },
  resendLink: { fontWeight: typography.weight.bold },
  footerText: {
    color: colors.gold.champagne,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  footerLink: { fontWeight: typography.weight.bold },
});
