import React from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/src/ui/Text";

import { AppButton } from "@/src/components/AppButton";
import { useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

/** A yes/no sheet. React Native's Alert does nothing on web, so the app asks with this. */
export function ConfirmSheet({
  visible,
  title,
  body,
  confirmLabel,
  destructive = false,
  working = false,
  onConfirm,
  onCancel,
  testID = "confirm",
}: {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  destructive?: boolean;
  working?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  testID?: string;
}) {
  const styles = useScaledStyles(baseStyles);
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel} />
      <View style={styles.centre} pointerEvents="box-none">
        <View testID={testID} style={[styles.card, { marginBottom: insets.bottom }]}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
          <AppButton
            testID={`${testID}-yes`}
            label={confirmLabel}
            loading={working}
            onPress={onConfirm}
            style={destructive ? styles.danger : undefined}
          />
          <Pressable testID={`${testID}-no`} onPress={onCancel} disabled={working} style={styles.cancel}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const baseStyles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(11,31,58,0.35)" },
  centre: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  card: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: { fontFamily: fonts.extrabold, fontSize: 16, lineHeight: 22, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.textSecondary, marginBottom: spacing.xs },
  danger: { backgroundColor: colors.downInk },
  cancel: { alignItems: "center", paddingVertical: spacing.sm },
  cancelText: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
});
