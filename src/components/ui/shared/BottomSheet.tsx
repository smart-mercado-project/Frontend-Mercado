import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ModalProps,
  type ViewProps,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import type { ReactNode } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme/colors';
import {
  borderWidths,
  radii,
  shadows,
  spacing,
  typography,
} from '@/theme/tokens';

type BottomSheetProps = Omit<ViewProps, 'children'> & {
  visible: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  dismissible?: boolean;
  presentationStyle?: ModalProps['presentationStyle'];
};

export function BottomSheet({
  visible,
  title,
  description,
  onClose,
  children,
  footer,
  dismissible = true,
  presentationStyle = 'overFullScreen',
  style,
  ...viewProps
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      animationType="slide"
      onRequestClose={dismissible ? onClose : undefined}
      presentationStyle={presentationStyle}
      // Drawn under the navigation bar too, so the window and the layout
      // agree on its size; the sheet pads itself by that bar below.
      navigationBarTranslucent
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        {dismissible ? (
          <Pressable
            accessibilityLabel="Fechar painel"
            accessibilityRole="button"
            onPress={onClose}
            style={styles.backdrop}
          />
        ) : (
          <View accessibilityElementsHidden style={styles.backdrop} />
        )}
        {/* A Modal is a window of its own that the keyboard never resizes,
            so the sheet rises with it here, on both platforms. Only the
            sheet makes room: a keyboard-aware scroll inside it would make
            room again, and push the focused field out of sight. */}
        <KeyboardAvoidingView behavior="padding" style={styles.keyboardArea}>
          <View style={styles.safeArea}>
            {/* The sheet runs under the navigation bar and adds its height
                below the content, so nothing ends up behind it. */}
            <View
              {...viewProps}
              style={[
                styles.sheet,
                { paddingBottom: spacing['2xl'] + insets.bottom },
                style,
              ]}
            >
              <View style={styles.handle} />
              <View style={styles.header}>
                <View style={styles.heading}>
                  <Text accessibilityRole="header" style={styles.title}>
                    {title}
                  </Text>
                  {description ? (
                    <Text style={styles.description}>{description}</Text>
                  ) : null}
                </View>
                {dismissible ? (
                  <Pressable
                    accessibilityLabel="Fechar"
                    accessibilityRole="button"
                    hitSlop={8}
                    onPress={onClose}
                    style={({ pressed }) => [
                      styles.closeButton,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.closeLabel}>Fechar</Text>
                  </Pressable>
                ) : null}
              </View>
              <ScrollView
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {children}
              </ScrollView>
              {footer ? <View style={styles.footer}>{footer}</View> : null}
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.surface.overlay,
  },
  keyboardArea: { justifyContent: 'flex-end', maxHeight: '94%' },
  safeArea: { justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.default,
    borderTopLeftRadius: radii['2xl'],
    borderTopRightRadius: radii['2xl'],
    borderWidth: borderWidths.thin,
    maxHeight: '94%',
    paddingBottom: spacing.lg,
    ...shadows.sheet,
  },
  handle: {
    alignSelf: 'center',
    backgroundColor: colors.border.strong,
    borderRadius: radii.pill,
    height: 5,
    marginBottom: spacing.md,
    marginTop: spacing.sm,
    width: 44,
  },
  header: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
  },
  heading: { flex: 1, gap: spacing.xs },
  title: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.title,
    fontWeight: typography.weight.heavy,
  },
  description: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.bodySmall,
  },
  closeButton: {
    alignItems: 'center',
    backgroundColor: colors.surface.muted,
    borderRadius: radii.pill,
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: spacing.md,
  },
  closeLabel: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  content: {
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
  },
  footer: {
    borderTopColor: colors.border.default,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
  },
  pressed: { opacity: 0.7 },
});
