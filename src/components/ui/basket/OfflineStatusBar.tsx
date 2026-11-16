import Ionicons from '@react-native-vector-icons/ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { OfflineStatus } from '@/services/offline/offlineRuntime';
import { colors } from '@/theme/colors';
import { spacing, typography } from '@/theme/tokens';

export type OfflineBarState =
  | { kind: 'offline' }
  | { kind: 'notSynced'; count: number }
  | { kind: 'syncing'; count: number }
  | { kind: 'synced' }
  | { kind: 'hidden' };

/**
 * What the bar says. Offline comes first: retrying or counting what is on its
 * way means nothing until the signal is back. A refusal comes before progress,
 * because it is the one that needs the shopper.
 */
export function offlineBarState(
  status: OfflineStatus | null,
  justSynced: boolean,
): OfflineBarState {
  if (!status) return { kind: 'hidden' };
  if (status.connectivity === 'offline') return { kind: 'offline' };
  if (status.notSynced > 0) {
    return { kind: 'notSynced', count: status.notSynced };
  }
  if (status.pending > 0) return { kind: 'syncing', count: status.pending };

  return justSynced ? { kind: 'synced' } : { kind: 'hidden' };
}

function changes(count: number): string {
  return count === 1 ? '1 alteração' : `${count} alterações`;
}

type OfflineStatusBarProps = {
  status: OfflineStatus | null;
  /** The queue drained a moment ago; see `useOfflineStatus`. */
  justSynced?: boolean;
  /** Opens the refused changes, to send them again or discard them. */
  onReview: () => void;
};

/**
 * In the store the signal drops, and the purchase carries on: the bar says
 * where the shopper's changes are instead of blocking anything.
 */
export function OfflineStatusBar({
  status,
  justSynced = false,
  onReview,
}: OfflineStatusBarProps) {
  const state = offlineBarState(status, justSynced);

  if (state.kind === 'hidden') return null;

  const tone = toneStyles[state.kind];

  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole={state.kind === 'notSynced' ? 'alert' : 'text'}
      style={[styles.bar, tone.bar]}
      testID="offline-status-bar"
    >
      <Ionicons color={tone.color} name={icons[state.kind]} size={16} />
      <Text style={[styles.text, { color: tone.color }]}>
        {state.kind === 'offline' ? (
          <>
            <Text style={styles.strong}>Sem conexão:</Text> suas alterações
            serão enviadas depois.
          </>
        ) : null}
        {state.kind === 'syncing'
          ? `Sincronizando ${changes(state.count)}…`
          : null}
        {state.kind === 'synced' ? 'Tudo sincronizado' : null}
        {state.kind === 'notSynced'
          ? `${changes(state.count)} não ${
              state.count === 1 ? 'foi aceita' : 'foram aceitas'
            } pelo servidor.`
          : null}
      </Text>
      {state.kind === 'notSynced' ? (
        <Pressable
          accessibilityLabel="Revisar alterações não aceitas"
          accessibilityRole="button"
          hitSlop={spacing.sm}
          onPress={onReview}
          style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
        >
          <Text style={[styles.retryLabel, { color: tone.color }]}>
            Revisar
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const icons = {
  offline: 'cloud-offline-outline',
  notSynced: 'alert-circle-outline',
  syncing: 'sync-outline',
  synced: 'checkmark-circle-outline',
} as const;

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  text: {
    flex: 1,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.semibold,
    lineHeight: typography.lineHeight.caption,
  },
  strong: { fontWeight: typography.weight.heavy },
  retry: { paddingVertical: spacing.xs },
  retryLabel: {
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
    textDecorationLine: 'underline',
  },
  pressed: { opacity: 0.7 },
  offline: {
    backgroundColor: colors.statusSurface.warning,
    borderBottomColor: colors.statusSurface.warning,
  },
  syncing: {
    backgroundColor: colors.surface.info,
    borderBottomColor: colors.border.info,
  },
  synced: {
    backgroundColor: colors.statusSurface.success,
    borderBottomColor: colors.statusSurface.success,
  },
  notSynced: {
    backgroundColor: colors.statusSurface.danger,
    borderBottomColor: colors.statusSurface.danger,
  },
});

const toneStyles = {
  offline: { bar: styles.offline, color: colors.status.warning },
  syncing: { bar: styles.syncing, color: colors.text.label },
  synced: { bar: styles.synced, color: colors.status.success },
  notSynced: { bar: styles.notSynced, color: colors.status.danger },
} as const;
