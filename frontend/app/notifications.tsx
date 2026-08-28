import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { useAuth } from "@/src/context/AuthContext";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

type Item = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  read: boolean;
  created_at: string;
};

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { refreshMe } = useAuth();

  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<{ items: Item[] }>("/notifications", { auth: true });
      setItems(data.items);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markAll = async () => {
    await api("/notifications/read-all", { method: "POST", auth: true });
    setItems((prev) => prev.map((item) => ({ ...item, read: true })));
    refreshMe();
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable testID="notif-back" onPress={() => router.back()} hitSlop={10} style={styles.iconButton}>
          <Feather name="arrow-left" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{t("notif.title")}</Text>
        {items.some((i) => !i.read) ? (
          <Pressable testID="notif-mark-all" onPress={markAll} hitSlop={8}>
            <Text style={styles.markAll}>{t("notif.markRead")}</Text>
          </Pressable>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.brand} />
        </View>
      ) : items.length === 0 ? (
        <View testID="notif-empty" style={styles.center}>
          <Feather name="bell-off" size={22} color={colors.textMuted} />
          <Text style={styles.muted}>{t("notif.empty")}</Text>
        </View>
      ) : (
        <ScrollView
          testID="notifications-screen"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        >
          {items.map((item) => (
            <View key={item.id} testID={`notif-${item.id}`} style={styles.card}>
              <View style={[styles.dot, item.read && styles.dotRead]} />
              <View style={styles.meta}>
                <Text style={styles.title}>{item.title}</Text>
                {item.body ? <Text style={styles.body}>{item.body}</Text> : null}
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  markAll: { fontFamily: fonts.semibold, fontSize: 13, color: colors.brand, paddingRight: spacing.md },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  muted: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary },
  content: { padding: spacing.lg, gap: spacing.md },
  card: {
    flexDirection: "row",
    gap: spacing.md,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.lg,
    ...shadow.card,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.brandLight, marginTop: 6 },
  dotRead: { backgroundColor: colors.border },
  meta: { flex: 1 },
  title: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.textSecondary, marginTop: 2 },
});
