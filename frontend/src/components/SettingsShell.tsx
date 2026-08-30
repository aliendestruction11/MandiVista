import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

/** Shared chrome for every Profile → sub-screen (back header + padded body). */
export function SettingsShell({
  title,
  subtitle,
  testID,
  loading = false,
  keyboardAware = false,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  testID: string;
  loading?: boolean;
  keyboardAware?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const Scroller: any = keyboardAware ? KeyboardAwareScrollView : ScrollView;

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          testID={`${testID}-back`}
          // Tab routes share one history stack, so back() would land on Home.
          onPress={() => router.replace("/profile")}
          hitSlop={10}
          style={styles.iconButton}
        >
          <Feather name="arrow-left" size={22} color={colors.text} />
        </Pressable>
        <View style={styles.headerTexts}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      </View>

      {loading ? (
        <View testID={`${testID}-loading`} style={styles.center}>
          <ActivityIndicator color={colors.brand} />
        </View>
      ) : (
        <Scroller
          testID={testID}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bottomOffset={keyboardAware ? 24 : undefined}
        >
          {children}
        </Scroller>
      )}
      {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>{footer}</View> : null}
    </View>
  );
}

export function SettingsCard({
  title,
  children,
  testID,
}: {
  title?: string;
  children: React.ReactNode;
  testID?: string;
}) {
  return (
    <View testID={testID} style={styles.card}>
      {title ? <Text style={styles.cardTitle}>{title}</Text> : null}
      {children}
    </View>
  );
}

export function SettingsNote({ text, testID }: { text: string; testID?: string }) {
  return (
    <View testID={testID} style={styles.note}>
      <Feather name="info" size={14} color={colors.textSecondary} />
      <Text style={styles.noteText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTexts: { flex: 1 },
  title: { fontFamily: fonts.bold, fontSize: 19, color: colors.text },
  subtitle: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { padding: spacing.lg, gap: spacing.md },
  card: { backgroundColor: colors.surfaceCard, borderRadius: radius.md, padding: spacing.lg, gap: spacing.md, ...shadow.card },
  cardTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  note: { flexDirection: "row", gap: spacing.sm, backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md },
  noteText: { flex: 1, fontFamily: fonts.regular, fontSize: 11, lineHeight: 17, color: colors.textSecondary },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.surfaceCard,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
});
