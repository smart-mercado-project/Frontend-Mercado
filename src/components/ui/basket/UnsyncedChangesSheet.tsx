import { Alert, StyleSheet, Text, View } from 'react-native';

import { BottomSheet, Button } from '@/components/ui/shared';
import type { UnsyncedChange } from '@/services/offline/shoppingRepository';
import { colors } from '@/theme/colors';
import { borderWidths, spacing, typography } from '@/theme/tokens';

type UnsyncedChangesSheetProps = {
  visible: boolean;
  changes: UnsyncedChange[];
  busy?: boolean;
  onRetry: () => void;
  onDiscard: (change: UnsyncedChange) => void;
  onClose: () => void;
};

/**
 * The changes the server refused. Sending them again is the default; a change
 * the shopper no longer wants can be dropped, which cannot be undone, so it is
 * confirmed first.
 */
export function UnsyncedChangesSheet({
  visible,
  changes,
  busy = false,
  onRetry,
  onDiscard,
  onClose,
}: UnsyncedChangesSheetProps) {
  const confirmDiscard = (change: UnsyncedChange) =>
    Alert.alert('Descartar alteração?', change.description, [
      { text: 'Voltar', style: 'cancel' },
      {
        text: 'Descartar',
        style: 'destructive',
        onPress: () => onDiscard(change),
      },
    ]);

  return (
    <BottomSheet
      description="O servidor não aceitou estas alterações. Envie de novo ou descarte as que não quer mais."
      footer={
        <Button
          disabled={busy || changes.length === 0}
          fullWidth
          loading={busy}
          onPress={onRetry}
          title="Tentar enviar de novo"
        />
      }
      onClose={onClose}
      title="Alterações não aceitas"
      visible={visible}
    >
      <View style={styles.list}>
        {changes.length === 0 ? (
          <Text style={styles.empty}>Nenhuma alteração pendente.</Text>
        ) : (
          changes.map((change) => (
            <View key={change.opId} style={styles.row}>
              <Text style={styles.description}>{change.description}</Text>
              <Button
                accessibilityLabel={`Descartar: ${change.description}`}
                disabled={busy}
                onPress={() => confirmDiscard(change)}
                size="small"
                title="Descartar"
                variant="subtle"
              />
            </View>
          ))
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.xs },
  row: {
    alignItems: 'center',
    borderBottomColor: colors.border.subtle,
    borderBottomWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  description: {
    color: colors.text.primary,
    flex: 1,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.semibold,
    lineHeight: typography.lineHeight.bodySmall,
  },
  empty: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
});
