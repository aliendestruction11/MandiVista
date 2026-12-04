import { Feather } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, spacing, type, fonts } from "@/src/theme/tokens";

/** Section title with an optional action. The action keeps a 48px tap target. */
export function SectionHeader({
  title,
  count,
  actionLabel,
  onAction,
  testID,
}: {
  title: string;
  count?: number | null;
  actionLabel?: string;
  onAction?: () => void;
  testID?: string;
}) {
  return (
    <View testID={testID} style={styles.row}>
      <Text style={styles.title} numberOfLines={1}>
        {title}
        {count === null || count === undefined ? "" : ` (${count})`}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          testID={testID ? `${testID}-action` : undefined}
          accessibilityRole="button"
          onPress={onAction}
          hitSlop={8}
          style={styles.action}
        >
          <Text style={styles.actionText}>{actionLabel}</Text>
          <Feather name="arrow-right" size={15} color={colors.brand} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginBottom: 6,
  },
  title: { ...type.h2, fontFamily: fonts.extrabold, fontSize: 16, color: colors.text, flexShrink: 1 },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingLeft: spacing.sm,
  },
  actionText: { ...type.label, fontFamily: fonts.bold, fontSize: 11.5, color: colors.brand },
});
