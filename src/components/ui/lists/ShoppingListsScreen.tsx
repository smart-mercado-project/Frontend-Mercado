import Ionicons from '@react-native-vector-icons/ionicons';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge, Card, EmptyState, Skeleton } from '@/components/ui/shared';
import { DeleteListSheet } from '@/components/ui/lists/DeleteListSheet';
import { ListEditorSheet } from '@/components/ui/lists/ListEditorSheet';
import { ListsHeader } from '@/components/ui/lists/ListsHeader';
import { ShoppingListCard } from '@/components/ui/lists/ShoppingListCard';
import {
  useDeleteShoppingList,
  useSaveShoppingList,
  useShoppingLists,
} from '@/hooks/useShoppingLists';
import type { ShoppingList } from '@/services/domains/shoppingLists';
import { colors } from '@/theme/colors';
import {
  borderWidths,
  radii,
  shadows,
  spacing,
  typography,
} from '@/theme/tokens';
import { describeRequestError } from '@/utils/errors/describeRequestError';
import { startSession } from '@/services/offline/shoppingRepository';

export function ShoppingListsScreen() {
  const router = useRouter();
  const { data: lists = [], isError, isLoading, refetch } = useShoppingLists();
  const saveMutation = useSaveShoppingList();
  const deleteMutation = useDeleteShoppingList();
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingList, setEditingList] = useState<ShoppingList>();
  const [deletingList, setDeletingList] = useState<ShoppingList>();
  const [saveError, setSaveError] = useState<string>();
  const [deleteError, setDeleteError] = useState<string>();
  const [startingId, setStartingId] = useState<string>();
  const [startError, setStartError] = useState<string>();

  const openNewList = () => {
    setEditingList(undefined);
    setSaveError(undefined);
    setEditorVisible(true);
  };

  /**
   * Turns the plan into a trip. The API copies the list into the session's
   * checklist — what to buy — rather than into priced cart lines, because the
   * price is only known at the shelf.
   */
  const startPurchaseFromList = async (list: ShoppingList) => {
    setStartingId(list.id);
    setStartError(undefined);

    try {
      await startSession({ shoppingListId: list.id });
      router.push('/basket');
    } catch (error) {
      setStartError(
        describeRequestError(error, {
          fallback: 'Não foi possível começar a compra. Tente novamente.',
          httpStatusMessages: {
            409: 'Você já tem uma compra em andamento. Abra o carrinho para continuar.',
          },
        }),
      );
    } finally {
      setStartingId(undefined);
    }
  };

  const openEditor = (list: ShoppingList) => {
    setEditingList(list);
    setSaveError(undefined);
    setEditorVisible(true);
  };

  const closeEditor = () => {
    if (saveMutation.isPending) return;
    setEditorVisible(false);
    setEditingList(undefined);
  };

  const saveList = async (
    input: Parameters<typeof saveMutation.mutateAsync>[0],
  ) => {
    try {
      await saveMutation.mutateAsync(input);
      setEditorVisible(false);
      setEditingList(undefined);
      setSaveError(undefined);
    } catch (error) {
      setSaveError(
        describeRequestError(error, {
          fallback: 'Não foi possível salvar a lista. Tente novamente.',
          httpStatusMessages: {
            400: 'Os dados da lista não foram aceitos. Revise e tente novamente.',
            404: 'Esta lista não existe mais. Atualize a tela.',
          },
        }),
      );
    }
  };

  const confirmDelete = async () => {
    if (!deletingList) return;

    try {
      await deleteMutation.mutateAsync(deletingList.id);
      setDeletingList(undefined);
      setDeleteError(undefined);
    } catch (error) {
      setDeleteError(
        describeRequestError(error, {
          fallback: 'Não foi possível excluir a lista. Tente novamente.',
        }),
      );
    }
  };

  const retry = () => {
    void refetch();
  };

  return (
    <SafeAreaView edges={['bottom']} style={styles.safeArea}>
      <Stack.Screen options={{ headerShown: false }} />
      <ListsHeader />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Card padding="large" style={styles.hero}>
          <Text style={styles.heroEyebrow}>PLANEJAMENTO INTELIGENTE</Text>
          <Text style={styles.heroTitle}>Planeje sua próxima compra.</Text>
          <Text style={styles.heroDescription}>
            Crie listas reutilizáveis para agilizar a conferência de itens e
            controle do teto no supermercado.
          </Text>
        </Card>

        <View style={styles.createSection}>
          <Text style={styles.sectionLabel}>CRIAR SUA PRÓXIMA LISTA</Text>
          <Card
            accessibilityLabel="Criar uma nova lista"
            accessibilityRole="button"
            onPress={openNewList}
            padding="medium"
            style={styles.createButton}
          >
            <View style={styles.createCardContent}>
              <View style={styles.createIcon}>
                <Ionicons color={colors.gold.action} name="add" size={22} />
              </View>
              <View style={styles.createTextBlock}>
                <Text style={styles.createTitle}>Criar uma nova lista</Text>
                <Text style={styles.createHint}>
                  Comece com um checklist vazio
                </Text>
              </View>
              <Ionicons
                color={colors.brand.primary}
                name="arrow-forward"
                size={19}
              />
            </View>
          </Card>
        </View>

        {startError ? (
          <Text accessibilityRole="alert" style={styles.startError}>
            {startError}
          </Text>
        ) : null}

        <View style={styles.savedHeading}>
          <Text style={styles.sectionLabel}>LISTAS SALVAS</Text>
          <Badge
            label={`${lists.length} ${lists.length === 1 ? 'lista' : 'listas'}`}
            tone="brand"
          />
        </View>

        {isLoading ? (
          <Skeleton count={2} height={132} />
        ) : isError ? (
          <EmptyState
            actionLabel="Tentar novamente"
            description="Confira sua conexão e tente carregar as listas novamente."
            onAction={retry}
            style={styles.emptyState}
            title="Não foi possível carregar suas listas"
          />
        ) : lists.length === 0 ? (
          <EmptyState
            actionLabel="Criar lista"
            description="Crie uma lista reutilizável com os itens que costuma comprar."
            onAction={openNewList}
            style={styles.emptyState}
            title="Nenhuma lista ainda"
          />
        ) : (
          <View style={styles.list}>
            {lists.map((list) => (
              <ShoppingListCard
                busy={startingId !== undefined}
                key={list.id}
                list={list}
                onDelete={(target) => {
                  setDeleteError(undefined);
                  setDeletingList(target);
                }}
                onEdit={openEditor}
                onUse={(target) => void startPurchaseFromList(target)}
                starting={startingId === list.id}
              />
            ))}
          </View>
        )}
      </ScrollView>
      {editorVisible ? (
        <ListEditorSheet
          key={editingList?.id ?? 'new-list'}
          errorMessage={saveError}
          isSaving={saveMutation.isPending}
          list={editingList}
          onClose={closeEditor}
          onSave={saveList}
          visible
        />
      ) : null}
      <DeleteListSheet
        errorMessage={deleteError}
        isDeleting={deleteMutation.isPending}
        list={deletingList}
        onClose={() => {
          if (deleteMutation.isPending) return;
          setDeletingList(undefined);
          setDeleteError(undefined);
        }}
        onConfirm={() => void confirmDelete()}
        visible={Boolean(deletingList)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  startError: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.meta,
  },
  safeArea: { backgroundColor: colors.surface.canvas, flex: 1 },
  content: {
    gap: spacing.xl,
    padding: spacing.lg,
    paddingBottom: spacing['4xl'],
  },
  hero: {
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.deep,
    borderWidth: borderWidths.thin,
    gap: spacing.sm,
    ...shadows.card,
  },
  heroEyebrow: {
    color: colors.gold.action,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    letterSpacing: typography.letterSpacing.wide,
  },
  heroTitle: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.display,
    fontWeight: typography.weight.heavy,
    lineHeight: typography.lineHeight.display,
  },
  heroDescription: {
    color: colors.text.inverseSubtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.bodySmall,
  },
  createSection: { gap: spacing.sm },
  sectionLabel: {
    color: colors.text.label,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    letterSpacing: typography.letterSpacing.caps,
  },
  createButton: {
    backgroundColor: colors.gold.action,
    borderColor: colors.brand.primary,
    borderWidth: borderWidths.medium,
    ...shadows.action,
  },
  createCardContent: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 48,
  },
  createIcon: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderRadius: radii.md,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  createTextBlock: { flex: 1, gap: spacing.xs },
  createTitle: {
    color: colors.brand.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
  },
  createHint: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    paddingLeft: spacing.xs,
  },
  savedHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  status: {
    alignItems: 'center',
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.default,
    borderRadius: radii.xl,
    borderWidth: borderWidths.thin,
    gap: spacing.md,
    padding: spacing['2xl'],
  },
  statusText: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  emptyState: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.default,
    borderRadius: radii.xl,
    borderWidth: borderWidths.thin,
  },
  list: { gap: spacing.md },
});
