import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { AuthLayout } from '@/components/ui/auth/AuthLayout';
import {
  SignUpAccessStep,
  SignUpBudgetStep,
  SignUpCodeStep,
  SignUpSuccessStep,
} from '@/components/ui/signup';
import { register } from '@/services/domains/auth/auth.service';
import { startPushRegistration } from '@/services/domains/notifications/pushRegistration';
import { getRequestErrorMessage } from '@/utils/errors/getRequestErrorMessage';
import type { SignUpAccessForm } from '@/utils/validation/signUp.schema';

const AUTH_FOOTER = 'Mercadô • Controle Inteligente de Mercado';

export default function SignUpScreen() {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [accessDetails, setAccessDetails] = useState<
    SignUpAccessForm & { monthlyBudget?: number }
  >({ name: '', email: '', password: '', confirmPassword: '' });
  const [registrationError, setRegistrationError] = useState<string>();
  const isRegistering = useRef(false);

  const continueAccess = (values: SignUpAccessForm) => {
    setAccessDetails(values);
    setStep(2);
  };

  const createAccount = async (monthlyBudget: number) => {
    if (isRegistering.current) return;

    isRegistering.current = true;
    setRegistrationError(undefined);
    setAccessDetails((current) => ({ ...current, monthlyBudget }));

    try {
      await register({
        email: accessDetails.email,
        password: accessDetails.password,
      });
      void startPushRegistration();
      setAccessDetails((current) => ({
        ...current,
        password: '',
        confirmPassword: '',
      }));
      setStep(4);
    } catch (error) {
      setRegistrationError(
        getRequestErrorMessage(error, {
          fallback: 'Não foi possível criar sua conta. Tente novamente.',
          networkMessage:
            'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
          timeoutMessage:
            'O cadastro está demorando para responder. Tente novamente.',
          httpStatusMessages: {
            400: 'Não foi possível criar a conta com os dados informados.',
            409: 'Este e-mail já está cadastrado.',
            422: 'Os dados informados não foram aceitos. Verifique e tente novamente.',
          },
        }) ?? 'Não foi possível criar sua conta. Tente novamente.',
      );
    } finally {
      isRegistering.current = false;
    }
  };

  if (step === 1) {
    return (
      <AuthLayout footer={AUTH_FOOTER}>
        <SignUpAccessStep
          defaultValues={accessDetails}
          onContinue={continueAccess}
          onSelectLogin={() => router.replace('/login')}
        />
      </AuthLayout>
    );
  }

  if (step === 2) {
    return (
      <AuthLayout footer={AUTH_FOOTER}>
        <SignUpCodeStep
          email={accessDetails.email}
          onBack={() => setStep(1)}
          onValidated={() => setStep(3)}
        />
      </AuthLayout>
    );
  }

  if (step === 3) {
    return (
      <AuthLayout footer={AUTH_FOOTER}>
        <SignUpBudgetStep
          onBack={() => setStep(2)}
          onFinish={createAccount}
          submissionError={registrationError}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout footer={AUTH_FOOTER}>
      <SignUpSuccessStep onEnter={() => router.replace('/home')} />
    </AuthLayout>
  );
}
