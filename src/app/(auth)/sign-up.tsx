import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import {
  SignUpAccessStep,
  SignUpBudgetStep,
  SignUpCodeStep,
  SignUpLayout,
  SignUpSuccessStep,
} from '@/components/ui/signup';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/tokens';
import type { SignUpAccessForm } from '@/utils/validation/signUp.schema';

const LOGIN_ROUTE = '/login' as unknown as Href; // TODO(auth): remover o cast quando a rota de login existir

export default function SignUpScreen() {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [accessDetails, setAccessDetails] = useState<
    Pick<SignUpAccessForm, 'name' | 'email'> & { monthlyBudget?: number }
  >({ name: '', email: '' });

  const continueAccess = ({ name, email }: SignUpAccessForm) => {
    setAccessDetails({ name, email });
    setStep(2);
  };

  if (step === 1) {
    return (
      <SignUpLayout
        footer={
          <Text style={styles.footerText}>
            Mercadô • Controle Inteligente de Mercado
          </Text>
        }
      >
        <SignUpAccessStep
          defaultValues={accessDetails}
          onContinue={continueAccess}
          onSelectLogin={() => router.replace(LOGIN_ROUTE)}
        />
      </SignUpLayout>
    );
  }

  if (step === 2) {
    return (
      <SignUpLayout
        footer={
          <Text style={styles.footerText}>
            Mercadô • Controle Inteligente de Mercado
          </Text>
        }
      >
        <SignUpCodeStep
          email={accessDetails.email}
          onBack={() => setStep(1)}
          onValidated={() => setStep(3)}
        />
      </SignUpLayout>
    );
  }

  if (step === 3) {
    return (
      <SignUpLayout
        footer={
          <Text style={styles.footerText}>
            Mercadô • Controle Inteligente de Mercado
          </Text>
        }
      >
        <SignUpBudgetStep
          onBack={() => setStep(2)}
          onFinish={(amount) => {
            setAccessDetails((current) => ({
              ...current,
              monthlyBudget: amount,
            }));
            setStep(4);
          }}
        />
      </SignUpLayout>
    );
  }

  return (
    <SignUpLayout
      footer={
        <Text style={styles.footerText}>
          Mercadô • Controle Inteligente de Mercado
        </Text>
      }
    >
      <SignUpSuccessStep
        onEnter={() => {
          // TODO(auth): apontar para a Home real e garantir o usuário logado quando a API e o token existirem. Atenção: após o merge de feat/login, '/' redireciona para /login e a Home passa a ser '/ui-kit'; revisar este destino no merge.
          router.replace('/');
        }}
      />
    </SignUpLayout>
  );
}

const styles = StyleSheet.create({
  footerText: {
    color: colors.gold.deep,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    textAlign: 'center',
  },
});
