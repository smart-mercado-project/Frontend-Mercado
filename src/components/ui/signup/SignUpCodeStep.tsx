import Ionicons from '@react-native-vector-icons/ionicons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/shared';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import {
  SIGN_UP_CODE_LENGTH,
  SIGN_UP_CODE_VALIDITY_MINUTES,
} from '@/utils/validation/signUp.schema';

import { SignUpCodeInput } from './SignUpCodeInput';
import { SignUpStepHeader } from './SignUpStepHeader';

type SignUpCodeStepProps = {
  email: string;
  /** When the API accepts another code request. */
  resendAvailableAt: number;
  /**
   * The registration is gone (expired or too many wrong codes): only a new
   * code helps, so checking is off and asking for one is the main action.
   */
  codeIsSpent?: boolean;
  errorMessage?: string;
  notice?: string;
  /** Resolves true once the code is accepted. */
  onVerify: (code: string) => Promise<boolean>;
  onResend: () => Promise<void>;
  onEditEmail: () => void;
};

/** Seconds until `until`, ticking while there are any left. */
function useSecondsLeft(until: number) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => {
      const current = Date.now();

      setNow(current);
      if (current >= until) clearInterval(id);
    }, 1000);

    return () => clearInterval(id);
  }, [until]);

  return Math.max(0, Math.ceil((until - now) / 1000));
}

export function SignUpCodeStep({
  email,
  resendAvailableAt,
  codeIsSpent = false,
  errorMessage,
  notice,
  onVerify,
  onResend,
  onEditEmail,
}: SignUpCodeStepProps) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'verify' | 'resend'>();
  const secondsLeft = useSecondsLeft(resendAvailableAt);
  const canResend = !busy && secondsLeft === 0;

  const verify = async (value: string) => {
    if (busy || codeIsSpent || value.length < SIGN_UP_CODE_LENGTH) return;

    setBusy('verify');
    try {
      if (!(await onVerify(value))) setCode('');
    } finally {
      setBusy(undefined);
    }
  };

  const changeCode = (value: string) => {
    setCode(value);
    // The last digit is the shopper's intent; no extra tap to confirm it.
    if (value.length === SIGN_UP_CODE_LENGTH) void verify(value);
  };

  const resend = async () => {
    if (!canResend) return;

    setBusy('resend');
    setCode('');
    try {
      await onResend();
    } finally {
      setBusy(undefined);
    }
  };

  const resendLabel =
    secondsLeft > 0
      ? `Reenviar código em ${secondsLeft}s`
      : codeIsSpent
        ? 'Enviar novo código'
        : 'Reenviar código';

  return (
    <View style={styles.container}>
      <SignUpStepHeader
        eyebrow="Etapa 2 de 4 • E-mail"
        onBack={busy ? undefined : onEditEmail}
        step={2}
        title="Confira seu e-mail"
      />

      <View style={styles.intro}>
        <View style={styles.mailIcon}>
          <Ionicons
            color={colors.gold.champagne}
            name="mail-outline"
            size={22}
          />
        </View>
        <Text style={styles.title}>Digite o código</Text>
        <Text style={styles.description}>
          {`Enviamos um código de ${SIGN_UP_CODE_LENGTH} dígitos para o seu e-mail. Ele vale por ${SIGN_UP_CODE_VALIDITY_MINUTES} minutos.`}
        </Text>
        <View style={styles.emailPill}>
          <Text numberOfLines={1} style={styles.email}>
            {email}
          </Text>
          <Pressable
            accessibilityLabel="Editar e-mail"
            accessibilityRole="button"
            disabled={Boolean(busy)}
            hitSlop={8}
            onPress={onEditEmail}
          >
            <Text style={styles.edit}>Editar</Text>
          </Pressable>
        </View>
      </View>

      <SignUpCodeInput
        editable={!busy && !codeIsSpent}
        errorMessage={errorMessage}
        label="Código do e-mail"
        length={SIGN_UP_CODE_LENGTH}
        onChangeText={changeCode}
        value={code}
      />

      {notice && !errorMessage ? (
        <Text accessibilityLiveRegion="polite" style={styles.notice}>
          {notice}
        </Text>
      ) : null}

      {codeIsSpent ? (
        <Button
          disabled={!canResend}
          fullWidth
          loading={busy === 'resend'}
          onPress={() => void resend()}
          size="large"
          title={resendLabel}
          variant="accent"
        />
      ) : (
        <>
          <Button
            disabled={code.length < SIGN_UP_CODE_LENGTH || busy === 'resend'}
            fullWidth
            loading={busy === 'verify'}
            onPress={() => void verify(code)}
            size="large"
            title="Verificar código"
            variant="accent"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{
              disabled: !canResend,
              busy: busy === 'resend',
            }}
            disabled={!canResend}
            hitSlop={8}
            onPress={() => void resend()}
            style={styles.resend}
          >
            <Text style={[styles.resendLabel, !canResend && styles.muted]}>
              {busy === 'resend' ? 'Enviando...' : resendLabel}
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  intro: { alignItems: 'center', gap: spacing.sm },
  mailIcon: {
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
    lineHeight: typography.lineHeight.bodySmall,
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
  notice: {
    color: colors.gold.champagne,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    textAlign: 'center',
  },
  resend: { alignSelf: 'center', paddingVertical: spacing.xs },
  resendLabel: {
    color: colors.gold.action,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.semibold,
    textDecorationLine: 'underline',
  },
  muted: { color: colors.surface.canvas + '80', textDecorationLine: 'none' },
});
