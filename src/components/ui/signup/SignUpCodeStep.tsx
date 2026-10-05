import Ionicons from '@react-native-vector-icons/ionicons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/shared';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import {
  SIGN_UP_CODE_LENGTH,
  signUpCodeSchema,
} from '@/utils/validation/signUp.schema';

import { SignUpCodeInput } from './SignUpCodeInput';
import { SignUpStepHeader } from './SignUpStepHeader';

const RESEND_SECONDS = 30; // Provisório até o backend definir.
const SIMULATED_DELAY_MS = 600; // TODO(api): trocar pela verificação real do código

type SignUpCodeStepProps = {
  email: string;
  onValidated: () => void | Promise<void>;
  onBack: () => void;
};

export function SignUpCodeStep({
  email,
  onValidated,
  onBack,
}: SignUpCodeStepProps) {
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
    const parsed = signUpCodeSchema.safeParse({ code });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }

    setError(undefined);
    setIsSubmitting(true);

    try {
      await new Promise<void>((resolve) =>
        setTimeout(resolve, SIMULATED_DELAY_MS),
      );
      await onValidated();
    } finally {
      setIsSubmitting(false);
    }
  };

  const resend = () => {
    setCode('');
    setError(undefined);
    setSecondsLeft(RESEND_SECONDS);
  };

  return (
    <View style={styles.container}>
      <SignUpStepHeader
        eyebrow="Etapa 2 de 3 • Validação"
        onBack={onBack}
        step={2}
        title="Confirmar seu e-mail"
      />

      <View style={styles.intro}>
        <View style={styles.shield}>
          <Ionicons
            color={colors.gold.champagne}
            name="shield-checkmark-outline"
            size={22}
          />
        </View>
        <Text style={styles.title}>Digite o código de 6 dígitos</Text>
        <Text style={styles.description}>
          Enviamos um código de segurança para:
        </Text>
        <View style={styles.emailPill}>
          <Text numberOfLines={1} style={styles.email}>
            {email}
          </Text>
          <Pressable accessibilityRole="link" hitSlop={8} onPress={onBack}>
            <Text style={styles.edit}>Editar</Text>
          </Pressable>
        </View>
      </View>

      <SignUpCodeInput
        editable={!isSubmitting}
        errorMessage={error}
        label={`Código de ${SIGN_UP_CODE_LENGTH} dígitos`}
        length={SIGN_UP_CODE_LENGTH}
        onChangeText={(nextCode) => {
          setCode(nextCode);
          if (error) setError(undefined);
        }}
        value={code}
      />

      {secondsLeft > 0 ? (
        <Text style={styles.resendCountdown}>
          Reenviar código em <Text style={styles.seconds}>{secondsLeft}s</Text>
        </Text>
      ) : (
        <Pressable
          accessibilityRole="link"
          onPress={resend}
          style={styles.resendLink}
        >
          <Text style={styles.resendLinkText}>Reenviar código</Text>
        </Pressable>
      )}

      <Button
        fullWidth
        loading={isSubmitting}
        onPress={() => void submit()}
        size="large"
        title="Validar e Continuar"
        variant="accent"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  intro: { alignItems: 'center', gap: spacing.sm },
  shield: {
    alignItems: 'center',
    backgroundColor: colors.brand.secondary,
    borderColor: colors.gold.deep,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  title: {
    color: colors.surface.canvas,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.heavy,
    textAlign: 'center',
  },
  description: {
    color: colors.surface.canvas + 'B3',
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    textAlign: 'center',
  },
  emailPill: {
    alignItems: 'center',
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.secondary,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.sm,
    maxWidth: '100%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  email: {
    color: colors.gold.action,
    flexShrink: 1,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.semibold,
  },
  edit: {
    color: colors.surface.canvas + '99',
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.semibold,
    textDecorationLine: 'underline',
  },
  resendCountdown: {
    color: colors.surface.canvas + '99',
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    textAlign: 'center',
  },
  seconds: {
    color: colors.surface.canvas,
    fontWeight: typography.weight.bold,
  },
  resendLink: { alignSelf: 'center' },
  resendLinkText: {
    color: colors.gold.action,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
});
