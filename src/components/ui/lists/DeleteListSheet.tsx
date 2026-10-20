import { StyleSheet, Text } from 'react-native';

import { BottomSheet, Button } from '@/components/ui/shared';
import type { ShoppingList } from '@/services/domains/shoppingLists';
import { colors } from '@/theme/colors';
import { spacing, typography } from '@/theme/tokens';

type DeleteListSheetProps = {
  visible: boolean;
  list?: ShoppingList;
  onClose: () => void;
  onConfirm: () => void;
  isDeleting?: boolean;
  errorMessage?: string;
};

export function DeleteListSheet({
  visible,
  list,
  onClose,
  onConfirm,
  isDeleting = false,
  errorMessage,
}: DeleteListSheetProps) {
  return (
    <BottomSheet
      footer={
        <>
          <Button
            fullWidth
            loading={isDeleting}
            onPress={onConfirm}
            title="Excluir"
            variant="danger"
          />
          <Button
            fullWidth
            disabled={isDeleting}
            onPress={onClose}
            title="Cancelar"
            variant="secondary"
          />
        </>
      }
      onClose={onClose}
      title="Excluir lista?"
      visible={visible}
    >
      <Text style={styles.description}>
        Tem certeza de que deseja excluir a lista {list?.name ?? ''}?
      </Text>
      {errorMessage ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {errorMessage}
        </Text>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  description: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.bodySmall,
  },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    marginTop: spacing.xs,
  },
});
