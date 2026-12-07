import { Feather } from "@/src/ui/icons";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { useScaledStyles } from "@/src/theme/scale";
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
  const styles = useScaledStyles(baseStyles);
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

const baseStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginBottom: 6,
  },
  title: { ...type.h2, fontFamily: fonts.extrabold, fontSize: 15.5, lineHeight: 21, color: colors.text, flexShrink: 1 },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingLeft: spacing.sm,
  },
  actionText: { ...type.label, fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.brand },
});
