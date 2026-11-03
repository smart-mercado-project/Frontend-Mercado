import Ionicons from '@react-native-vector-icons/ionicons';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  BottomSheet,
  Button,
  Card,
  TextInputField,
} from '@/components/ui/shared';
import {
  usePlannedLists,
  useStartSession,
} from '@/services/domains/homeQueries';
import type { ShoppingSession } from '@/services/domains/shopping';
import { colors } from '@/theme/colors';
import { spacing, typography } from '@/theme/tokens';
import { describeRequestError } from '@/utils/errors/describeRequestError';
import { toPriceField } from '@/utils/format/money';
import { budgetSchema } from '@/utils/validation/budget.schema';

type StartPurchaseSheetProps = {
  visible: boolean;
  onClose: () => void;
  onStarted: (session: ShoppingSession) => void;
  /** The shopper's default ceiling, as the API carries it, to start from. */
  initialBudget?: string;
  /** Puts the planned lists first, for a trip that starts from one. */
  listFirst?: boolean;
};

/**
 * The ceiling is the same field the cart edits, so it answers to the same
 * rule: one range, one parser, one set of words for a value the API will not
 * take. Two screens disagreeing about what a valid ceiling is would be a
 * difference the shopper cannot explain.
 */
function readBudget(text: string): BudgetReading {
  const parsed = budgetSchema.safeParse({ budgetAmount: text });

  return parsed.success
    ? { amount: parsed.data.budgetAmount }
    : { error: parsed.error.issues[0]?.message ?? 'Informe um valor válido.' };
}

type BudgetReading = { amount: string } | { error: string };

function ListOption({
  label,
  caption,
  selected,
  onPress,
}: {
  label: string;
  caption?: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Card
      variant={selected ? 'default' : 'muted'}
      padding="small"
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
    >
      <View style={styles.optionRow}>
        <View style={styles.optionText}>
          <Text style={styles.optionTitle}>{label}</Text>
          {caption ? <Text style={styles.caption}>{caption}</Text> : null}
        </View>
        <Ionicons
          name={selected ? 'radio-button-on' : 'radio-button-off'}
          size={22}
          color={selected ? colors.brand.primary : colors.text.muted}
        />
      </View>
    </Card>
  );
}

export function StartPurchaseSheet({
  visible,
  onClose,
  onStarted,
  initialBudget,
  listFirst = false,
}: StartPurchaseSheetProps) {
  // The default ceiling is a suggestion: it fills the field, and the shopper
  // changes or clears it for this trip only.
  const startingBudget = initialBudget ? toPriceField(initialBudget) : '';
  const [budgetText, setBudgetText] = useState(startingBudget);
  const [listId, setListId] = useState<string | null>(null);
  const [budgetError, setBudgetError] = useState<string | undefined>();

  const lists = usePlannedLists(visible);
  const start = useStartSession();

  const submitError = start.isError
    ? describeRequestError(start.error, {
        fallback: 'Não foi possível iniciar a compra. Tente novamente.',
        httpStatusMessages: {
          400: 'Confira o valor informado e tente novamente.',
          409: 'Você já tem uma compra em andamento.',
        },
      })
    : undefined;

  function resetForm() {
    setBudgetText(startingBudget);
    setListId(null);
    setBudgetError(undefined);
    start.reset();
  }

  function handleClose() {
    resetForm();
    onClose();
  }

  function handleSubmit() {
    const budget = readBudget(budgetText);

    if ('error' in budget) {
      setBudgetError(budget.error);
      return;
    }
    setBudgetError(undefined);

    start.mutate(
      {
        budgetAmount: budget.amount,
        shoppingListId: listId ?? undefined,
      },
      {
        onSuccess: (session) => {
          resetForm();
          onStarted(session);
        },
      },
    );
  }

  const budgetField = (
    <TextInputField
      label="Teto de gastos (R$)"
      value={budgetText}
      onChangeText={setBudgetText}
      keyboardType="decimal-pad"
      placeholder="300,00"
      errorMessage={budgetError}
    />
  );
  const listSection = (
    <View style={styles.stack}>
      <Text style={styles.sectionLabel}>Lista planejada (opcional)</Text>

      <ListOption
        label="Sem lista"
        selected={listId === null}
        onPress={() => setListId(null)}
      />

      {lists.isLoading ? (
        <Text style={styles.caption}>Carregando listas...</Text>
      ) : null}

      {lists.isError ? (
        <Text style={styles.caption}>
          Não foi possível carregar suas listas. Você ainda pode iniciar a
          compra sem lista.
        </Text>
      ) : null}

      {lists.data?.length === 0 ? (
        <Text style={styles.caption}>
          Você ainda não tem listas planejadas.
        </Text>
      ) : null}

      {lists.data?.map((list) => (
        <ListOption
          key={list.id}
          label={list.name}
          caption={`${list.items.length} ${list.items.length === 1 ? 'item' : 'itens'}`}
          selected={listId === list.id}
          onPress={() => setListId(list.id)}
        />
      ))}

      <Text style={styles.caption}>
        A lista serve de guia para a compra. Nenhum item é adicionado ao
        carrinho.
      </Text>
    </View>
  );

  return (
    <BottomSheet
      visible={visible}
      title="Iniciar compra"
      description="Defina seu teto de gastos. Você pode escolher uma lista planejada, se quiser."
      onClose={handleClose}
      dismissible={!start.isPending}
      footer={
        <Button
          title="Iniciar compra"
          size="large"
          fullWidth
          loading={start.isPending}
          onPress={handleSubmit}
        />
      }
    >
      <View style={styles.stack}>
        {listFirst ? listSection : budgetField}
        {listFirst ? budgetField : listSection}
        {submitError ? <Text style={styles.error}>{submitError}</Text> : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  sectionLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.semibold,
  },
  caption: {
    color: colors.text.muted,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
  },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  optionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  optionText: { flex: 1 },
  optionTitle: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.bold,
  },
});
