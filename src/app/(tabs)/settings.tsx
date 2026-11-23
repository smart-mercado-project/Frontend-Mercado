import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { EntryHeader } from '@/components/ui/basket/EntryHeader';
import { DefaultBudgetSheet } from '@/components/ui/profile/DefaultBudgetSheet';
import {
  BudgetCard,
  ProfileHero,
  ProfileIdentity,
  ProfileLink,
  SectionLabel,
} from '@/components/ui/profile/ProfileCards';
import { Button } from '@/components/ui/shared';
import { useProfile, useUpdateDefaultBudget } from '@/hooks/useProfile';
import { logout } from '@/services/domains/auth/auth.service';
import { stopPushRegistration } from '@/services/domains/notifications/pushRegistration';
import {
  clearShopperData,
  countUnsentChanges,
} from '@/services/offline/shoppingRepository';
import { colors } from '@/theme/colors';
import { spacing, typography } from '@/theme/tokens';
import { getRequestErrorMessage } from '@/utils/errors/getRequestErrorMessage';

const CONNECTION_MESSAGES = {
  networkMessage: 'Sem conexão com o servidor. Verifique sua internet.',
  timeoutMessage: 'A solicitação demorou demais. Tente novamente.',
};

/**
 * The shopper's account: who is signed in, the ceiling a new purchase starts
 * from, the ways into what they keep (lists, purchases), and the way out.
 *
 * Only the wine block depends on the profile answering. The cards below it
 * work without it, so a slow or failed request never strands the shopper.
 */
export default function ProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: profile, isPending, isError, error, refetch } = useProfile();
  const update = useUpdateDefaultBudget();
  const [sheetVisible, setSheetVisible] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const closeSheet = () => {
    setSheetVisible(false);
    update.reset();
  };

  const saveBudget = (amount: string | null) => {
    update.mutate(amount, { onSuccess: closeSheet });
  };

  const saveError = update.isError
    ? getRequestErrorMessage(update.error, {
        fallback: 'Não foi possível salvar o teto. Tente novamente.',
        ...CONNECTION_MESSAGES,
        httpStatusMessages: {
          400: 'Confira o valor informado e tente novamente.',
          401: 'Sua sessão expirou. Entre novamente.',
        },
      })
    : undefined;

  const signOut = async () => {
    setSigningOut(true);

    try {
      await stopPushRegistration();
      await logout();
    } catch {
      // The server may not hear about it, but the tokens are gone either way.
    } finally {
      // Whatever the server answered, this phone holds no session any more,
      // and nothing of this account may be shown to whoever signs in next.
      await clearShopperData().catch(() => {
        // A local database that cannot be cleared must not keep the shopper
        // signed in; the next sign-out tries again.
      });
      queryClient.clear();
      router.replace('/login');
    }
  };

  const confirmSignOut = async () => {
    const unsent = await countUnsentChanges().catch(() => 0);
    let message = 'Você vai precisar entrar de novo.';

    if (unsent === 1) {
      message =
        'Uma alteração da sua compra ainda não foi enviada. Se você sair agora, ela será perdida.';
    } else if (unsent > 1) {
      message = `${unsent} alterações da sua compra ainda não foram enviadas. Se você sair agora, elas serão perdidas.`;
    }

    Alert.alert('Sair da conta?', message, [
      { text: 'Voltar', style: 'cancel' },
      {
        text: 'Sair',
        style: 'destructive',
        onPress: () => void signOut(),
      },
    ]);
  };

  let hero;
  if (isPending) {
    hero = (
      <View accessibilityLabel="Carregando seu perfil" style={styles.state}>
        <ActivityIndicator color={colors.gold.action} />
        <Text style={styles.stateText}>Carregando seu perfil...</Text>
      </View>
    );
  } else if (isError && profile === undefined) {
    hero = (
      <View style={styles.state}>
        <Text accessibilityRole="alert" style={styles.stateText}>
          {getRequestErrorMessage(error, {
            fallback: 'Não foi possível carregar seu perfil.',
            ...CONNECTION_MESSAGES,
            httpStatusMessages: { 401: 'Sua sessão expirou. Entre novamente.' },
          }) ?? 'Não foi possível carregar seu perfil.'}
        </Text>
        <Button
          onPress={() => void refetch()}
          title="Tentar novamente"
          variant="accent"
        />
      </View>
    );
  } else if (profile) {
    hero = (
      <>
        <ProfileIdentity email={profile.email} name={profile.name} />
        <BudgetCard
          amount={profile.defaultBudgetAmount}
          onPress={() => setSheetVisible(true)}
        />
      </>
    );
  }

  return (
    <View style={styles.screen}>
      <EntryHeader
        backLabel="Voltar ao início"
        onBack={() => router.navigate('/home')}
        subtitle="sua conta"
        title="Perfil"
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <ProfileHero>{hero}</ProfileHero>

        <View style={styles.body}>
          <View style={styles.section}>
            <SectionLabel>Sua atividade</SectionLabel>
            <View style={styles.cards}>
              <ProfileLink
                description="Gerenciar listas salvas para compras"
                icon="list-outline"
                onPress={() => router.push('/lists')}
                title="Minhas Listas"
              />
              <ProfileLink
                description="Recibos anteriores e totais apurados"
                icon="receipt-outline"
                onPress={() => router.push('/history')}
                title="Histórico de Compras"
              />
            </View>
          </View>

          <View style={styles.section}>
            <SectionLabel>Privacidade</SectionLabel>
            <View style={styles.cards}>
              <ProfileLink
                description="O que guardamos e o que sai do aparelho"
                icon="shield-checkmark-outline"
                onPress={() => router.push('/legal/privacy')}
                title="Política de Privacidade"
              />
              <ProfileLink
                description="As regras de uso que você aceitou"
                icon="document-text-outline"
                onPress={() => router.push('/legal/terms')}
                title="Termos de Uso"
              />
            </View>
          </View>

          <View style={styles.section}>
            <SectionLabel>Conta</SectionLabel>
            <ProfileLink
              description="Desconectar desta sessão"
              icon={signingOut ? 'hourglass-outline' : 'log-out-outline'}
              onPress={signingOut ? undefined : () => void confirmSignOut()}
              title="Sair da conta"
              tone="danger"
            />
          </View>
        </View>
      </ScrollView>

      {sheetVisible && profile ? (
        <DefaultBudgetSheet
          visible
          budgetAmount={profile.defaultBudgetAmount}
          saving={update.isPending}
          errorMessage={saveError}
          onClose={closeSheet}
          onSave={saveBudget}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface.muted, flex: 1 },
  // The tab bar sits below the scroll and keeps the bottom clear.
  content: { flexGrow: 1, paddingBottom: spacing['3xl'] },
  body: {
    gap: spacing['3xl'],
    paddingHorizontal: spacing.xl,
    paddingTop: spacing['2xl'],
  },
  section: { gap: spacing.sm },
  cards: { gap: spacing.md },
  state: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing['3xl'],
  },
  stateText: {
    color: colors.text.inverseSubtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.bodySmall,
    textAlign: 'center',
  },
});
