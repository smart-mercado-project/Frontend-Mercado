import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { BottomSheet, Button } from '@/components/ui/shared';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/tokens';

/**
 * Explains why the app wants to send notifications before the system asks.
 * Mounted once for signed-in users. Declining never blocks the app.
 */
export function NotificationPrompt() {
  const { permission, ready, enable } = usePushNotifications();
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);

  const visible = ready && permission === 'undetermined' && !dismissed;

  const handleEnable = async () => {
    setBusy(true);
    try {
      await enable();
    } finally {
      setBusy(false);
      setDismissed(true);
    }
  };

  return (
    <BottomSheet
      description="O Mercadô avisa quando você deixa uma compra em andamento."
      dismissible={!busy}
      footer={
        <>
          <Button
            fullWidth
            loading={busy}
            onPress={handleEnable}
            title="Ativar notificações"
          />
          <Button
            disabled={busy}
            fullWidth
            onPress={() => setDismissed(true)}
            title="Agora não"
            variant="subtle"
          />
        </>
      }
      onClose={() => setDismissed(true)}
      title="Ativar notificações?"
      visible={visible}
    >
      <Text style={styles.note}>
        Você pode mudar isso depois nas configurações do celular.
      </Text>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  note: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
});
