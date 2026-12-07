import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

/** Placeholder for a tab whose screens land in a later approved batch. */
export function TabStub({
  title,
  body,
  icon,
  testID,
}: {
  title: string;
  body: string;
  icon: keyof typeof Feather.glyphMap;
  testID: string;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View testID={testID} style={[styles.root, { paddingTop: insets.top + spacing.xxl }]}>
      <View style={styles.card}>
        <View style={styles.iconBadge}>
          <Feather name={icon} size={26} color={colors.brand} />
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>{body}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface, padding: spacing.xl, justifyContent: "center" },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.md,
    ...shadow.card,
  },
  iconBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.brandTint,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 26, color: colors.text, textAlign: "center" },
  body: {
    fontFamily: fonts.regular,
    fontSize: 13.5,
    lineHeight: 18,
    color: colors.textSecondary,
    textAlign: "center",
  },
});
