import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { AuthLayout } from '@/components/ui/auth/AuthLayout';
import {
  SignUpAccessStep,
  SignUpBudgetStep,
  SignUpCodeStep,
  SignUpSuccessStep,
  type SignUpAccessError,
} from '@/components/ui/signup';
import { LEGAL_VERSION } from '@/content/legal';
import { useUpdateDefaultBudget } from '@/hooks/useProfile';
import {
  resendVerificationCode,
  startRegistration,
  verifyRegistration,
} from '@/services/domains/auth/auth.service';
import { startPushRegistration } from '@/services/domains/notifications/pushRegistration';
import { classifyRequestError } from '@/utils/errors/classifyRequestError';
import { describeRequestError } from '@/utils/errors/describeRequestError';
import { requestErrorCode } from '@/utils/errors/requestErrorCode';
import {
  SIGN_UP_RESEND_INTERVAL_MS,
  type SignUpAccessForm,
} from '@/utils/validation/signUp.schema';

const AUTH_FOOTER = 'Mercadô • Controle Inteligente de Mercado';

const RESEND_TOO_SOON =
  'Aguarde alguns segundos antes de pedir um novo código.';
const CODE_NOT_SENT = 'Não foi possível enviar o código. Tente novamente.';

/** What the API's refusal to start a registration means for the shopper. */
function registrationError(error: unknown): SignUpAccessError {
  const http = classifyRequestError(error);

  switch (requestErrorCode(error)) {
    case 'EMAIL_ALREADY_REGISTERED':
      return {
        field: 'email',
        message: 'Este e-mail já está cadastrado. Entre ou use outro e-mail.',
      };
    case 'PASSWORD_TOO_LONG':
      return {
        field: 'password',
        message: 'A senha é longa demais. Use uma senha mais curta.',
      };
    case 'CODE_RESEND_TOO_SOON':
      return { message: RESEND_TOO_SOON };
  }

  if (http.kind === 'http' && http.status === 503) {
    return { message: CODE_NOT_SENT };
  }

  return {
    message:
      describeRequestError(error, {
        fallback: 'Não foi possível iniciar o cadastro. Tente novamente.',
        httpStatusMessages: {
          400: 'Confira os dados informados e tente novamente.',
        },
      }) ?? 'Não foi possível iniciar o cadastro. Tente novamente.',
  };
}

/**
 * The API's order: the details start a registration and mail a code, the
 * code creates the account and opens the session, and only then is there a
 * profile to save the spending ceiling to.
 */
export default function SignUpScreen() {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [access, setAccess] = useState<SignUpAccessForm>({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    acceptedTerms: false,
  });
  const [resendAvailableAt, setResendAvailableAt] = useState(0);
  const [codeIsSpent, setCodeIsSpent] = useState(false);
  const [codeError, setCodeError] = useState<string>();
  const [codeNotice, setCodeNotice] = useState<string>();
  const [budgetError, setBudgetError] = useState<string>();
  /** The details the current code was mailed for. */
  const codeSentFor = useRef<string>(undefined);
  const updateBudget = useUpdateDefaultBudget();

  const register = async (values: SignUpAccessForm) => {
    await startRegistration({
      fullName: values.name,
      email: values.email,
      password: values.password,
      acceptedTermsVersion: LEGAL_VERSION,
    });
    codeSentFor.current = JSON.stringify([
      values.name,
      values.email,
      values.password,
    ]);
    setResendAvailableAt(Date.now() + SIGN_UP_RESEND_INTERVAL_MS);
    setCodeIsSpent(false);
  };

  const continueAccess = async (
    values: SignUpAccessForm,
  ): Promise<SignUpAccessError | undefined> => {
    const unchanged =
      codeSentFor.current ===
      JSON.stringify([values.name, values.email, values.password]);

    // Back from the code to look, nothing edited: the code mailed still holds.
    if (!unchanged || codeIsSpent) {
      try {
        await register(values);
      } catch (error) {
        return registrationError(error);
      }
      setCodeNotice(undefined);
    }

    setAccess(values);
    setCodeError(undefined);
    setStep(2);
    return undefined;
  };

  const verify = async (code: string) => {
    setCodeError(undefined);
    setCodeNotice(undefined);

    try {
      await verifyRegistration({ email: access.email, code });
    } catch (error) {
      switch (requestErrorCode(error)) {
        case 'INVALID_VERIFICATION_CODE':
          setCodeError('Código incorreto. Confira o e-mail e tente novamente.');
          break;
        case 'VERIFICATION_CODE_EXPIRED':
          setCodeIsSpent(true);
          setCodeError('Este código expirou. Peça um novo código.');
          break;
        case 'TOO_MANY_VERIFICATION_ATTEMPTS':
          setCodeIsSpent(true);
          setCodeError(
            'Muitas tentativas com código incorreto. Peça um novo código.',
          );
          break;
        case 'EMAIL_ALREADY_REGISTERED':
          setCodeError('Este e-mail já está cadastrado. Entre com sua senha.');
          break;
        default:
          setCodeError(
            describeRequestError(error, {
              fallback: 'Não foi possível verificar o código. Tente novamente.',
            }),
          );
      }
      return false;
    }

    void startPushRegistration();

    // The account exists; the password has no further use here.
    setAccess((current) => ({ ...current, password: '', confirmPassword: '' }));
    codeSentFor.current = undefined;
    setStep(3);
    return true;
  };

  const resend = async () => {
    setCodeError(undefined);
    setCodeNotice(undefined);

    try {
      // A spent registration is gone, and resending would only answer 202
      // without mailing anything: starting over is what brings a code.
      if (codeIsSpent) {
        await register(access);
      } else {
        await resendVerificationCode(access.email);
        setResendAvailableAt(Date.now() + SIGN_UP_RESEND_INTERVAL_MS);
      }
      setCodeNotice('Enviamos um novo código para o seu e-mail.');
    } catch (error) {
      if (codeIsSpent) {
        setCodeError(registrationError(error).message);
        return;
      }

      const http = classifyRequestError(error);

      setCodeError(
        requestErrorCode(error) === 'CODE_RESEND_TOO_SOON'
          ? RESEND_TOO_SOON
          : http.kind === 'http' && http.status === 503
            ? CODE_NOT_SENT
            : describeRequestError(error, {
                fallback:
                  'Não foi possível reenviar o código. Tente novamente.',
              }),
      );
    }
  };

  const saveBudget = async (amount: number) => {
    setBudgetError(undefined);

    try {
      await updateBudget.mutateAsync(String(amount));
      setStep(4);
    } catch (error) {
      setBudgetError(
        describeRequestError(error, {
          fallback: 'Não foi possível salvar o teto. Tente novamente.',
        }),
      );
    }
  };

  if (step === 1) {
    return (
      <AuthLayout footer={AUTH_FOOTER}>
        <SignUpAccessStep
          defaultValues={access}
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
          codeIsSpent={codeIsSpent}
          email={access.email}
          errorMessage={codeError}
          notice={codeNotice}
          onEditEmail={() => setStep(1)}
          onResend={resend}
          onVerify={verify}
          resendAvailableAt={resendAvailableAt}
        />
      </AuthLayout>
    );
  }

  if (step === 3) {
    return (
      <AuthLayout footer={AUTH_FOOTER}>
        <SignUpBudgetStep
          onFinish={saveBudget}
          onSkip={() => setStep(4)}
          submissionError={budgetError}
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
