import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { Button } from '@/components/ui/shared';
import { spacing } from '@/theme/tokens';
import {
  signUpAccessSchema,
  type SignUpAccessForm,
} from '@/utils/validation/signUp.schema';

import { SignUpField } from './SignUpField';
import { SignUpModeSwitch } from './SignUpModeSwitch';
import { SignUpStepHeader } from './SignUpStepHeader';

type SignUpAccessStepProps = {
  onContinue: (values: SignUpAccessForm) => void | Promise<void>;
  onSelectLogin: () => void;
  defaultValues?: Partial<Pick<SignUpAccessForm, 'name' | 'email'>>;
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
        eyebrow="Etapa 1 de 3 • Acesso"
        step={1}
        title="Criar sua conta"
      />

      <Controller
        control={control}
        name="name"
        render={({ field: { onBlur, onChange, value } }) => (
          <SignUpField
            autoCapitalize="words"
            autoComplete="name"
            errorMessage={errors.name?.message}
            icon="person-outline"
            label="SEU NOME COMPLETO"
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
          <SignUpField
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            errorMessage={errors.email?.message}
            icon="mail-outline"
            keyboardType="email-address"
            label="E-MAIL"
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
          <SignUpField
            autoCapitalize="none"
            autoComplete="new-password"
            errorMessage={errors.password?.message}
            icon="lock-closed-outline"
            isPassword
            label="CRIE UMA SENHA"
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder="Mínimo 8 caracteres"
            returnKeyType="next"
            textContentType="newPassword"
            value={value}
          />
        )}
      />

      <Controller
        control={control}
        name="confirmPassword"
        render={({ field: { onBlur, onChange, value } }) => (
          <SignUpField
            autoCapitalize="none"
            autoComplete="new-password"
            errorMessage={errors.confirmPassword?.message}
            icon="lock-closed-outline"
            isPassword
            label="CONFIRME A SENHA"
            onBlur={onBlur}
            onChangeText={onChange}
            onSubmitEditing={() => void submit()}
            placeholder="Repita sua senha"
            returnKeyType="done"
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
        title="Continuar para Validação"
        variant="accent"
      />

      <SignUpModeSwitch
        active="signup"
        onSelectLogin={onSelectLogin}
        onSelectSignup={() => undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
});
