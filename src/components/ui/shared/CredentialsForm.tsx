import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { Button } from '@/components/ui/shared/Button';
import { TextInputField } from '@/components/ui/shared/TextInputField';
import {
  credentialsSchema,
  type Credentials,
} from '@/utils/validation/credentials.schema';

export type { Credentials } from '@/utils/validation/credentials.schema';

type CredentialsFormProps = {
  onSubmit: (credentials: Credentials) => void | Promise<void>;
  submitLabel?: string;
};

export function CredentialsForm({
  onSubmit,
  submitLabel = 'Continue',
}: CredentialsFormProps) {
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<
    z.input<typeof credentialsSchema>,
    unknown,
    z.output<typeof credentialsSchema>
  >({
    defaultValues: { email: '', password: '' },
    mode: 'onBlur',
    resolver: zodResolver(credentialsSchema),
  });

  const submitCredentials = handleSubmit(onSubmit);

  return (
    <View style={styles.container}>
      <Controller
        control={control}
        name="email"
        render={({ field: { onBlur, onChange, value } }) => (
          <TextInputField
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            errorMessage={errors.email?.message}
            keyboardType="email-address"
            label="Email address"
            onBlur={onBlur}
            onChangeText={onChange}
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
          <TextInputField
            autoCapitalize="none"
            autoComplete="current-password"
            errorMessage={errors.password?.message}
            label="Password"
            onBlur={onBlur}
            onChangeText={onChange}
            secureTextEntry
            textContentType="password"
            value={value}
          />
        )}
      />

      <Button
        onPress={() => void submitCredentials()}
        title={submitLabel}
        loading={isSubmitting}
      />
    </View>
  );
}

const styles = StyleSheet.create({ container: { gap: 16 } });
