import { Feather } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { Sparkline } from "@/src/components/Sparkline";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";
import { timeAgo } from "@/src/utils/time";

const money = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : `₹${Math.round(v).toLocaleString("en-IN")}`;

export default function WatchlistScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t } = useI18n();

  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showTip, setShowTip] = useState(true);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setFailed(false);
    try {
      const data = await api<{ items: Record<string, any>[] }>("/watchlist", { auth: true });
      setItems(data.items);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const remove = async (item: any) => {
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    try {
      await api(`/watchlist/${item.id}`, { method: "DELETE", auth: true });
      toast.show(`${item.name} removed from watchlist`, "success");
    } catch {
      toast.show(t("common.error"), "error");
      load(true);
    }
  };

  const up = items.filter((i) => (i.change_pct ?? 0) > 0).length;
  const down = items.filter((i) => (i.change_pct ?? 0) < 0).length;
  const lastUpdated = items.reduce<string | null>(
    (acc, item) => (item.last_updated && (!acc || item.last_updated > acc) ? item.last_updated : acc),
    null,
  );

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          testID="wl-back"
          onPress={() => router.replace("/profile")}
          hitSlop={10}
          style={styles.iconButton}
        >
          <Feather name="arrow-left" size={22} color={colors.text} />
        </Pressable>
        <View style={styles.headerTexts}>
          <Text testID="wl-title" style={styles.headerTitle}>{t("watch.title")}</Text>
          <Text style={styles.headerSub}>{t("watch.subtitle")}</Text>
        </View>
        <Pressable testID="wl-add-icon" onPress={() => router.push("/commodities")} hitSlop={10} style={styles.iconButton}>
          <Feather name="search" size={20} color={colors.text} />
        </Pressable>
      </View>

      {loading ? (
        <View testID="wl-loading" style={styles.center}><ActivityIndicator color={colors.brand} /></View>
      ) : failed ? (
        <View testID="wl-error" style={styles.center}>
          <Text style={styles.muted}>{t("common.error")}</Text>
          <AppButton testID="wl-retry" label={t("common.retry")} onPress={() => load()} />
        </View>
      ) : (
        <ScrollView
          testID="watchlist-screen"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.brand} />}
        >
          <View testID="wl-summary-card" style={styles.card}>
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryValue}>{items.length}</Text>
                <Text style={styles.summaryLabel}>{t("watch.count")}</Text>
                <Text style={styles.summarySub}>{t("watch.inList")}</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryValue, { color: colors.priceUp }]}>{up}</Text>
                <Text style={styles.summaryLabel}>{t("watch.up")}</Text>
                <Text style={styles.summarySub}>{t("watch.today")}</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryValue, { color: colors.priceDown }]}>{down}</Text>
                <Text style={styles.summaryLabel}>{t("watch.down")}</Text>
                <Text style={styles.summarySub}>{t("watch.today")}</Text>
              </View>
            </View>
            <AppButton
              testID="wl-add-commodity"
              label={t("watch.add")}
              leadingIcon="plus"
              onPress={() => router.push("/commodities")}
            />
            <View style={styles.stampRow}>
              <View style={styles.rowGap}>
                <Feather name="refresh-cw" size={11} color={colors.textMuted} />
                <Text style={styles.stamp}>{t("watch.updated")} {timeAgo(lastUpdated)}</Text>
              </View>
              <Text style={styles.pull}>{t("watch.pull")}</Text>
            </View>
          </View>

          {items.length === 0 ? (
            <View testID="wl-empty" style={styles.emptyCard}>
              <Feather name="star" size={22} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>{t("watch.empty")}</Text>
              <Text style={styles.emptyBody}>{t("watch.tipBody")}</Text>
              <AppButton testID="wl-empty-cta" label={t("watch.add")} variant="outline" onPress={() => router.push("/commodities")} />
            </View>
          ) : (
            <View style={styles.listCard}>
              {items.map((item, index) => {
                const positive = (item.change_pct ?? 0) >= 0;
                return (
                  <Pressable
                    key={item.id}
                    testID={`wl-row-${item.slug}`}
                    onPress={() => router.push(`/commodity/${item.id}`)}
                    style={({ pressed }) => [styles.row, index < items.length - 1 && styles.rowBorder, pressed && styles.pressed]}
                  >
                    <CommodityThumb photoUrl={item.photo_url} category={item.category} name={item.name} size={44} />
                    <View style={styles.rowMeta}>
                      <Text style={styles.rowName} numberOfLines={1}>{item.name}</Text>
                      <Text style={styles.rowMarket} numberOfLines={1}>{item.market_name} Mandi</Text>
                      <Text style={styles.rowUnit}>₹/quintal</Text>
                    </View>
                    <View style={styles.rowPrices}>
                      <Text style={styles.rowPrice}>{money(item.price)}</Text>
                      <Text style={[styles.rowChange, { color: positive ? colors.priceUp : colors.priceDown }]}>
                        {positive ? "+" : ""}{item.change} ({item.change_pct}%)
                      </Text>
                    </View>
                    <Sparkline values={item.sparkline} width={52} height={30} positive={positive} />
                    <Pressable
                      testID={`wl-star-${item.slug}`}
                      onPress={() => remove(item)}
                      hitSlop={8}
                      style={styles.starButton}
                    >
                      <Feather name="star" size={17} color={colors.brand} />
                    </Pressable>
                  </Pressable>
                );
              })}
            </View>
          )}

          {items.length && showTip ? (
            <View testID="wl-tip" style={styles.tipCard}>
              <View style={styles.tipIcon}>
                <Feather name="zap" size={15} color={colors.brand} />
              </View>
              <View style={styles.tipTexts}>
                <Text style={styles.tipTitle}>{t("watch.tipTitle")}</Text>
                <Text style={styles.tipBody}>{t("watch.tipBody")}</Text>
              </View>
              <Pressable testID="wl-tip-dismiss" onPress={() => setShowTip(false)} hitSlop={10}>
                <Feather name="x" size={16} color={colors.textMuted} />
              </Pressable>
            </View>
          ) : null}

          {items.length ? (
            <AppButton
              testID="wl-open-alerts"
              label={t("alerts.title")}
              variant="outline"
              trailingIcon="arrow-right"
              onPress={() => router.push("/alerts")}
            />
          ) : null}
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
    backgroundColor: colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTexts: { flex: 1 },
  headerTitle: { fontFamily: fonts.bold, fontSize: 20, color: colors.text },
  headerSub: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  muted: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary },
  content: { padding: spacing.lg, gap: spacing.md },
  card: { backgroundColor: colors.surfaceCard, borderRadius: radius.md, padding: spacing.lg, gap: spacing.md, ...shadow.card },
  summaryRow: { flexDirection: "row", alignItems: "center" },
  summaryItem: { flex: 1, alignItems: "center" },
  summaryValue: { fontFamily: fonts.extrabold, fontSize: 22, color: colors.brand },
  summaryLabel: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  summarySub: { fontFamily: fonts.regular, fontSize: 10, color: colors.textSecondary },
  summaryDivider: { width: 1, height: 40, backgroundColor: colors.divider },
  stampRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  rowGap: { flexDirection: "row", alignItems: "center", gap: 5 },
  stamp: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted },
  pull: { fontFamily: fonts.semibold, fontSize: 11, color: colors.brand },
  listCard: { backgroundColor: colors.surfaceCard, borderRadius: radius.md, ...shadow.card },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowMeta: { flex: 1 },
  rowName: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  rowMarket: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  rowUnit: { fontFamily: fonts.regular, fontSize: 10, color: colors.textMuted },
  rowPrices: { alignItems: "flex-end" },
  rowPrice: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  rowChange: { fontFamily: fonts.semibold, fontSize: 11 },
  starButton: { width: 30, alignItems: "flex-end" },
  pressed: { opacity: 0.9 },
  emptyCard: { backgroundColor: colors.surfaceCard, borderRadius: radius.md, padding: spacing.lg, alignItems: "center", gap: spacing.sm, ...shadow.card },
  emptyTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  emptyBody: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.textSecondary, textAlign: "center" },
  tipCard: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, backgroundColor: colors.brandTint, borderRadius: radius.md, padding: spacing.md },
  tipIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceCard, alignItems: "center", justifyContent: "center" },
  tipTexts: { flex: 1 },
  tipTitle: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  tipBody: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 17, color: colors.textSecondary },
});
