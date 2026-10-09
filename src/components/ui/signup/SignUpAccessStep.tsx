import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { AuthModeSwitch } from '@/components/ui/auth/AuthModeSwitch';
import { AuthTextField } from '@/components/ui/auth/AuthTextField';
import { Button } from '@/components/ui/shared';
import { spacing } from '@/theme/tokens';
import {
  SIGN_UP_MAX_PASSWORD_LENGTH,
  SIGN_UP_MIN_PASSWORD_LENGTH,
  signUpAccessSchema,
  type SignUpAccessForm,
} from '@/utils/validation/signUp.schema';

import { SignUpStepHeader } from './SignUpStepHeader';

type SignUpAccessStepProps = {
  onContinue: (values: SignUpAccessForm) => void | Promise<void>;
  onSelectLogin: () => void;
  defaultValues?: Partial<SignUpAccessForm>;
};

export function SignUpAccessStep({
  onContinue,
  onSelectLogin,
  defaultValues,
}: SignUpAccessStepProps) {
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<
    z.input<typeof signUpAccessSchema>,
    unknown,
    z.output<typeof signUpAccessSchema>
  >({
    defaultValues: {
      name: defaultValues?.name ?? '',
      email: defaultValues?.email ?? '',
      password: '',
      confirmPassword: '',
    },
    mode: 'onBlur',
    resolver: zodResolver(signUpAccessSchema),
  });

  const submit = handleSubmit(onContinue);

  return (
    <View style={styles.container}>
      <SignUpStepHeader
        eyebrow="Etapa 1 de 4 • Acesso"
        step={1}
        title="Criar sua conta"
      />

      <Controller
        control={control}
        name="name"
        render={({ field: { onBlur, onChange, value } }) => (
          <AuthTextField
            autoCapitalize="words"
            autoComplete="name"
            errorMessage={errors.name?.message}
            icon="person-outline"
            label="Seu nome completo"
            labelTone="accent"
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder="Ex: Carlos Eduardo Silva"
            returnKeyType="next"
            textContentType="name"
            value={value}
          />
        )}
      />

      <Controller
        control={control}
        name="email"
        render={({ field: { onBlur, onChange, value } }) => (
          <AuthTextField
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            errorMessage={errors.email?.message}
            icon="mail-outline"
            keyboardType="email-address"
            label="E-mail"
            labelTone="accent"
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder="seuemail@exemplo.com"
            returnKeyType="next"
            textContentType="emailAddress"
            value={value}
          />
        )}
      />

      <Controller
        control={control}
        name="password"
        render={({ field: { onBlur, onChange, value } }) => (
          <AuthTextField
            autoCapitalize="none"
            autoComplete="new-password"
            errorMessage={errors.password?.message}
            icon="lock-closed-outline"
            label="Crie uma senha"
            labelTone="accent"
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder={`De ${SIGN_UP_MIN_PASSWORD_LENGTH} a ${SIGN_UP_MAX_PASSWORD_LENGTH} caracteres`}
            returnKeyType="next"
            secureTextEntry
            textContentType="newPassword"
            value={value}
          />
        )}
      />

      <Controller
        control={control}
        name="confirmPassword"
        render={({ field: { onBlur, onChange, value } }) => (
          <AuthTextField
            autoCapitalize="none"
            autoComplete="new-password"
            errorMessage={errors.confirmPassword?.message}
            icon="lock-closed-outline"
            label="Confirme a senha"
            labelTone="accent"
            onBlur={onBlur}
            onChangeText={onChange}
            onSubmitEditing={() => void submit()}
            placeholder="Repita sua senha"
            returnKeyType="done"
            secureTextEntry
            textContentType="newPassword"
            value={value}
          />
        )}
      />

      <Button
        fullWidth
        loading={isSubmitting}
        onPress={() => void submit()}
        size="large"
        title="Continuar"
        variant="accent"
      />

      <AuthModeSwitch
        mode="register"
        onChange={onSelectLogin}
        prompt="Já possui uma conta?"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
});
