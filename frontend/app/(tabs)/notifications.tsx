import { Feather } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";
import { timeAgo } from "@/src/utils/time";
import { AppHeader } from "@/src/components/AppHeader";

const CATEGORIES = [
  { key: "all", label: "notif.all", icon: "inbox" },
  { key: "price_alerts", label: "notif.priceAlerts", icon: "bell" },
  { key: "market", label: "notif.market", icon: "trending-up" },
  { key: "contacts", label: "notif.contacts", icon: "users" },
  { key: "system", label: "notif.system", icon: "settings" },
] as const;

const TINT: Record<string, string> = {
  price_alert: colors.goldTint,
  market_update: colors.brandTint,
  news: colors.brandTint,
  mutual_contact: colors.brandTint,
  saved_trader: colors.goldTint,
  verification: colors.brandTint,
  welcome: colors.brandTint,
  system: colors.surfaceMuted,
};

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  // Tab screens share one history stack, so router.back() would drop the user on Home.
  const { from } = useLocalSearchParams<{ from?: string }>();
  const backTo = `/${from ?? "profile"}`;

  const [data, setData] = useState<any>(null);
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (cat: string, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setFailed(false);
    try {
      setData(await api(`/notifications?category=${cat}`, { auth: true }));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load(category);
    }, [load, category]),
  );

  const markAll = async () => {
    await api("/notifications/read-all", { method: "POST", auth: true });
    load(category, true);
  };

  const open = async (item: any) => {
    if (!item.read) {
      api(`/notifications/${item.id}/read`, { method: "POST", auth: true }).catch(() => {});
      setData((prev: any) =>
        !prev
          ? prev
          : {
              ...prev,
              unread: Math.max(0, prev.unread - 1),
              groups: prev.groups.map((g: any) => ({
                ...g,
                items: g.items.map((i: any) => (i.id === item.id ? { ...i, read: true } : i)),
              })),
            },
      );
    }
    if (item.commodity_id) {
      router.push(item.type === "price_alert" ? "/alerts" : `/commodity/${item.commodity_id}`);
    }
  };

  return (
    <View style={styles.root}>
      <AppHeader onBack={() => router.replace(backTo as any)} backTestID="notif-back" />
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={styles.headerTexts}>
            <Text testID="notif-title" style={styles.headerTitle}>{t("notif.title")}</Text>
            <Text style={styles.headerSub}>{t("notif.subtitle")}</Text>
          </View>
          {data?.unread ? (
            <Pressable testID="notif-mark-all" onPress={markAll} hitSlop={8} style={styles.markAll}>
              <Feather name="check-circle" size={16} color={colors.brand} />
              <Text style={styles.markAllText}>{t("notif.markAll")}</Text>
            </Pressable>
          ) : null}
        </View>

        {data ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} testID="notif-category-row">
            {CATEGORIES.map((c) => {
              const count = data.counts[c.key] ?? 0;
              if (c.key !== "all" && count === 0) return null;
              const active = c.key === category;
              return (
                <Pressable
                  key={c.key}
                  testID={`notif-category-${c.key}`}
                  onPress={() => setCategory(c.key)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Feather name={c.icon} size={13} color={active ? colors.onBrand : colors.textSecondary} />
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {t(c.label as any)} {count}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      {loading ? (
        <View testID="notif-loading" style={styles.center}><ActivityIndicator color={colors.brand} /></View>
      ) : failed || !data ? (
        <View testID="notif-error" style={styles.center}>
          <Text style={styles.muted}>{t("common.error")}</Text>
          <AppButton testID="notif-retry" label={t("common.retry")} onPress={() => load(category)} />
        </View>
      ) : (
        <ScrollView
          testID="notifications-screen"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(category, true)} tintColor={colors.brand} />}
        >
          {data.groups.length === 0 ? (
            <View testID="notif-empty" style={styles.emptyCard}>
              <Feather name="inbox" size={22} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>{t("notif.empty")}</Text>
              <Text style={styles.emptyBody}>{t("notif.emptyBody")}</Text>
            </View>
          ) : (
            data.groups.map((group: any) => (
              <View key={group.label} style={styles.group}>
                <Text style={styles.groupLabel}>{group.label}</Text>
                <View style={styles.listCard}>
                  {group.items.map((item: any, index: number) => (
                    <Pressable
                      key={item.id}
                      testID={`notif-${item.id}`}
                      onPress={() => open(item)}
                      style={({ pressed }) => [
                        styles.row,
                        index < group.items.length - 1 && styles.rowBorder,
                        pressed && styles.pressed,
                      ]}
                    >
                      {!item.read ? <View style={styles.unreadDot} /> : <View style={styles.dotSpacer} />}
                      <View style={[styles.rowIcon, { backgroundColor: TINT[item.type] ?? colors.surfaceMuted }]}>
                        <Feather name={item.icon} size={16} color={colors.brand} />
                      </View>
                      <View style={styles.rowTexts}>
                        <Text style={[styles.rowTitle, !item.read && styles.rowTitleUnread]}>{item.title}</Text>
                        {item.body ? <Text style={styles.rowBody}>{item.body}</Text> : null}
                      </View>
                      <View style={styles.rowRight}>
                        <Text style={styles.rowTime}>{timeAgo(item.created_at)}</Text>
                        <Feather name="chevron-right" size={16} color={colors.textMuted} />
                      </View>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))
          )}

          {data.groups.length ? (
            <View style={styles.endRow}>
              <Feather name="inbox" size={14} color={colors.textMuted} />
              <Text style={styles.endText}>{t("notif.end")}</Text>
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: {
    backgroundColor: colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
  },
  headerRow: { flexDirection: "row", alignItems: "center" },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTexts: { flex: 1 },
  headerTitle: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 26, color: colors.text },
  headerSub: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  markAll: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: spacing.sm, minHeight: 44 },
  markAllText: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.brand },
  chipRow: { paddingHorizontal: spacing.sm, gap: spacing.sm },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  chipTextActive: { color: colors.onBrand },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  muted: { fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
  content: { padding: spacing.lg, gap: spacing.lg },
  group: { gap: spacing.sm },
  groupLabel: { fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
  listCard: { backgroundColor: colors.surfaceCard, borderRadius: radius.md, ...shadow.card },
  row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, padding: spacing.md },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  unreadDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.brand, marginTop: 14 },
  dotSpacer: { width: 7 },
  rowIcon: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  rowTexts: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  rowTitleUnread: { fontFamily: fonts.bold },
  rowBody: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  rowRight: { alignItems: "flex-end", gap: 4 },
  rowTime: { fontFamily: fonts.regular, fontSize: 10, lineHeight: 14, color: colors.textMuted },
  pressed: { opacity: 0.9 },
  emptyCard: { backgroundColor: colors.surfaceCard, borderRadius: radius.md, padding: spacing.lg, alignItems: "center", gap: spacing.sm, ...shadow.card },
  emptyTitle: { fontFamily: fonts.semibold, fontSize: 15.5, lineHeight: 21, color: colors.text },
  emptyBody: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary, textAlign: "center" },
  endRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  endText: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textMuted },
});
