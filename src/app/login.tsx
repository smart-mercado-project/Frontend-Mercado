import { zodResolver } from '@hookform/resolvers/zod';
import Ionicons from '@react-native-vector-icons/ionicons';
import { isAxiosError } from 'axios';
import { Stack, useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { AuthCheckbox } from '@/components/ui/auth/AuthCheckbox';
import { AuthLayout } from '@/components/ui/auth/AuthLayout';
import { AuthModeSwitch } from '@/components/ui/auth/AuthModeSwitch';
import { AuthTextField } from '@/components/ui/auth/AuthTextField';
import { Button } from '@/components/ui/shared';
import { login } from '@/services/domains/auth/auth.service';
import { startPushRegistration } from '@/services/domains/notifications/pushRegistration';
import { colors } from '@/theme/colors';
import { shadows, spacing } from '@/theme/tokens';
import { resolveStartRoute } from '@/utils/navigation/startRoute';
import { loginSchema } from '@/utils/validation/auth.schema';

export default function LoginScreen() {
  const router = useRouter();
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<
    z.input<typeof loginSchema>,
    unknown,
    z.output<typeof loginSchema>
  >({
    defaultValues: { email: '', password: '', remember: false },
    mode: 'onBlur',
    resolver: zodResolver(loginSchema),
  });

  const submitLogin = handleSubmit(async ({ email, password }) => {
    try {
      await login({ email, password });
      void startPushRegistration();
      // Signing in mid-trip returns to the trip, not to the home screen.
      router.replace(await resolveStartRoute());
    } catch (error) {
      let message = 'Não foi possível entrar. Tente novamente.';

      if (isAxiosError(error)) {
        if (error.response?.status === 401) {
          message = 'E-mail ou senha incorretos.';
        } else if (!error.response) {
          message = 'Sem conexão com o servidor.';
        }
      }

      setError('password', { message });
    }
  });

  return (
    <>
      <Stack.Screen
        options={{
          contentStyle: { backgroundColor: colors.brand.primary },
          headerShown: false,
        }}
      />
      <AuthLayout footer="Mercadô • Seu assistente mobile de compras">
        <View style={styles.form}>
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
                autoComplete="current-password"
                errorMessage={errors.password?.message}
                icon="lock-closed-outline"
                label="Senha"
                labelAction={{
                  label: 'Esqueceu a senha?',
                  onPress: () => router.push('/forgot-password'),
                }}
                labelTone="accent"
                onBlur={onBlur}
                onChangeText={onChange}
                onSubmitEditing={() => void submitLogin()}
                placeholder="Sua senha"
                returnKeyType="go"
                secureTextEntry
                textContentType="password"
                value={value}
              />
            )}
          />

          <Controller
            control={control}
            name="remember"
            render={({ field: { onChange, value } }) => (
              <AuthCheckbox
                checked={value}
                label="Lembrar meu acesso"
                onChange={onChange}
              />
            )}
          />

          <Button
            fullWidth
            loading={isSubmitting}
            onPress={() => void submitLogin()}
            size="large"
            style={styles.submit}
            title="Entrar no Mercadô"
            trailing={
              <Ionicons
                color={colors.brand.primary}
                name="arrow-forward"
                size={18}
              />
            }
            variant="accent"
          />
        </View>

        <AuthModeSwitch
          mode="login"
          onChange={(mode) => {
            if (mode === 'register') router.push('/sign-up');
          }}
          prompt="Não tem uma conta ainda?"
        />
      </AuthLayout>
    </>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  submit: { marginTop: spacing.sm, ...shadows.action },
});
