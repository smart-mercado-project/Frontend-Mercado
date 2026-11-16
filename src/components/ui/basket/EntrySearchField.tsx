import Ionicons from '@react-native-vector-icons/ionicons';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import SearchIcon from '@assets/svg/basket/search.svg';
import { captureCopy } from '@/constants/captureCopy';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type EntrySearchFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  /** The keyboard's search key; it also closes the keyboard. */
  onSubmit: () => void;
  onClear: () => void;
  onFocus?: () => void;
  /** Takes the cursor on mount, for a search the shopper just asked for. */
  autoFocus?: boolean;
};

/**
 * The search at the head of the add screen's card. The keyboard's search key
 * runs it: a separate search button beside it was one more control, and one
 * shoppers took for something else.
 */
export function EntrySearchField({
  value,
  onChangeText,
  onSubmit,
  onClear,
  onFocus,
  autoFocus = false,
}: EntrySearchFieldProps) {
  return (
    <View style={styles.field}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={styles.lead}
      >
        <SearchIcon height={16} width={16} />
      </View>
      <TextInput
        accessibilityLabel={captureCopy.entry.search}
        autoCapitalize="none"
        autoFocus={autoFocus}
        autoCorrect={false}
        onChangeText={onChangeText}
        onFocus={onFocus}
        onSubmitEditing={onSubmit}
        placeholder={captureCopy.entry.search}
        placeholderTextColor={colors.text.placeholder}
        returnKeyType="search"
        selectionColor={colors.brand.secondary}
        style={[styles.input, !value && styles.inputEmpty]}
        value={value}
      />
      {value ? (
        <Pressable
          accessibilityLabel={captureCopy.entry.clear}
          accessibilityRole="button"
          hitSlop={8}
          onPress={onClear}
          style={({ pressed }) => [styles.clear, pressed && styles.pressed]}
        >
          <Ionicons color={colors.text.subtle} name="close" size={18} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { justifyContent: 'center' },
  lead: { left: spacing.md, position: 'absolute', zIndex: 1 },
  input: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.field,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
    minHeight: 48,
    paddingLeft: 40,
    paddingRight: 44,
  },
  inputEmpty: { fontWeight: typography.weight.regular },
  clear: {
    alignItems: 'center',
    height: 32,
    justifyContent: 'center',
    position: 'absolute',
    right: spacing.sm,
    width: 32,
  },
  pressed: { opacity: 0.7 },
});
