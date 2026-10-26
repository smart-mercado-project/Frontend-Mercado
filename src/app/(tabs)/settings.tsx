import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { DefaultBudgetSheet } from '@/components/ui/profile/DefaultBudgetSheet';
import { Card, EmptyState, SectionHeader } from '@/components/ui/shared';
import { useProfile, useUpdateDefaultBudget } from '@/hooks/useProfile';
import type { Profile } from '@/services/domains/profile';
import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';
import { getRequestErrorMessage } from '@/utils/errors/getRequestErrorMessage';
import { formatCurrencyBRL } from '@/utils/format/number';

function initialsOf(profile: Profile): string {
  const source = profile.name ?? profile.email.split('@')[0] ?? '';
  const parts = source.split(/[\s._-]+/).filter(Boolean);

  if (parts.length === 0) return '?';

  const letters =
    parts.length > 1
      ? `${parts[0]?.charAt(0) ?? ''}${parts[parts.length - 1]?.charAt(0) ?? ''}`
      : source.slice(0, 2);

  return letters.toUpperCase();
}

function ProfileCard({ profile }: { profile: Profile }) {
  return (
    <Card padding="large">
      <View style={styles.profileRow}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initialsOf(profile)}</Text>
        </View>
        <View style={styles.flex}>
          <Text style={styles.name}>{profile.name ?? profile.email}</Text>
          {profile.name ? (
            <Text style={styles.caption}>{profile.email}</Text>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

function DefaultBudgetRow({
  amount,
  onPress,
}: {
  amount: string | undefined;
  onPress: () => void;
}) {
  const hasBudget = Number(amount) > 0;

  return (
    <Card padding="large">
      <View style={styles.prefRow}>
        <View style={styles.flex}>
          <Text style={styles.prefTitle}>Teto padrão</Text>
          <Text style={styles.caption}>Seu teto de gastos habitual</Text>
        </View>
        <Pressable
          accessibilityLabel={
            hasBudget ? 'Editar teto padrão' : 'Definir teto padrão'
          }
          accessibilityRole="button"
          onPress={onPress}
          style={({ pressed }) => [
            styles.valueButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.valueText}>
            {hasBudget ? formatCurrencyBRL(Number(amount)) : 'Definir'}
          </Text>
        </Pressable>
      </View>
    </Card>
  );
}

function LoadingCard() {
  return (
    <Card padding="large">
      <View accessibilityLabel="Carregando perfil" style={styles.loadingBox}>
        <ActivityIndicator color={colors.brand.primary} />
        <Text style={styles.caption}>Carregando seu perfil...</Text>
      </View>
    </Card>
  );
}

function ErrorCard({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <Card padding="large">
      <EmptyState
        title="Não foi possível carregar seu perfil"
        description={
          getRequestErrorMessage(error, {
            fallback: 'Algo deu errado. Tente novamente.',
            networkMessage:
              'Sem conexão com o servidor. Verifique sua internet.',
            timeoutMessage: 'A solicitação demorou demais. Tente novamente.',
            httpStatusMessages: {
              401: 'Sua sessão expirou. Entre novamente.',
            },
          }) ?? 'Algo deu errado. Tente novamente.'
        }
        actionLabel="Tentar novamente"
        onAction={onRetry}
      />
    </Card>
  );
}

export default function SettingsScreen() {
  const { data: profile, isPending, isError, error, refetch } = useProfile();
  const update = useUpdateDefaultBudget();
  const [sheetVisible, setSheetVisible] = useState(false);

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
        networkMessage: 'Sem conexão com o servidor. Verifique sua internet.',
        timeoutMessage: 'A solicitação demorou demais. Tente novamente.',
        httpStatusMessages: {
          400: 'Confira o valor informado e tente novamente.',
          401: 'Sua sessão expirou. Entre novamente.',
        },
      })
    : undefined;

  let content;
  if (isPending) {
    content = <LoadingCard />;
  } else if (isError && profile === undefined) {
    content = <ErrorCard error={error} onRetry={() => void refetch()} />;
  } else if (profile) {
    content = (
      <>
        <ProfileCard profile={profile} />
        <View style={styles.section}>
          <Text style={styles.eyebrow}>PREFERÊNCIAS DE COMPRA</Text>
          <DefaultBudgetRow
            amount={profile.defaultBudgetAmount}
            onPress={() => setSheetVisible(true)}
          />
        </View>
      </>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <SectionHeader
          title="Perfil"
          description="Seus dados e preferências de compra."
        />
        {content}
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
  container: { backgroundColor: colors.surface.canvas, flex: 1 },
  content: {
    gap: spacing.lg,
    padding: spacing.xl,
    paddingBottom: spacing['4xl'],
  },
  section: { gap: spacing.md },
  flex: { flex: 1 },
  eyebrow: {
    color: colors.text.muted,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.5,
  },
  profileRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderRadius: radii.pill,
    height: 56,
    justifyContent: 'center',
    width: 56,
  },
  avatarText: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
  },
  name: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
  },
  caption: {
    color: colors.text.muted,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
  },
  prefRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  prefTitle: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.bold,
  },
  valueButton: {
    backgroundColor: colors.surface.muted,
    borderColor: colors.border.default,
    borderRadius: radii.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  valueText: {
    color: colors.brand.secondary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  pressed: { opacity: 0.7 },
  loadingBox: {
    alignItems: 'center',
    gap: spacing.md,
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
});
