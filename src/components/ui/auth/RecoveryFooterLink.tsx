import { StyleSheet, Text } from 'react-native';

import { colors } from '@/theme/colors';
import { typography } from '@/theme/tokens';

type RecoveryFooterLinkProps = {
  question: string;
  actionLabel: string;
  onPress: () => void;
};

export function RecoveryFooterLink({
  question,
  actionLabel,
  onPress,
}: RecoveryFooterLinkProps) {
  return (
    <Text style={styles.text}>
      {question}{' '}
      <Text accessibilityRole="link" onPress={onPress} style={styles.link}>
        {actionLabel}
      </Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    color: colors.gold.champagne,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  link: { fontWeight: typography.weight.bold },
});
