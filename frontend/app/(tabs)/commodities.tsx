import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { Sparkline } from "@/src/components/Sparkline";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

const money = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : `₹${Math.round(v).toLocaleString("en-IN")}`;

export default function CommoditiesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, p, lang } = useI18n();

  const [data, setData] = useState<any>(null);
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (cat: string, q: string, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setFailed(false);
    try {
      const params = new URLSearchParams({ category: cat });
      if (q.trim()) params.append("q", q.trim());
      setData(await api(`/commodities?${params.toString()}`, { auth: true }));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const handle = setTimeout(() => load(category, query), query ? 300 : 0);
    return () => clearTimeout(handle);
  }, [load, category, query]);

  const toggleWatch = async (item: any) => {
    const next = !item.in_watchlist;
    try {
      await api(`/watchlist/${item.id}`, { method: next ? "POST" : "DELETE", auth: true });
      toast.show(
        next ? `${item.name} added to watchlist` : `${item.name} removed from watchlist`,
        "success",
      );
      load(category, query, true);
    } catch {
      toast.show(t("common.error"), "error");
    }
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <View style={styles.headerRow}>
          <View style={styles.headerTexts}>
            <Text testID="commodities-title" style={styles.title}>{t("nav.commodities")}</Text>
            <Text style={styles.subtitle}>{p("Explore, analyse and track major commodities")}</Text>
          </View>
          <Pressable
            testID="commodities-notifications"
            onPress={() => router.push("/notifications?from=commodities")}
            hitSlop={10}
          >
            <Feather name="bell" size={21} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.searchRow}>
          <Feather name="search" size={18} color={colors.textMuted} />
          <TextInput
            testID="commodities-search-input"
            value={query}
            onChangeText={setQuery}
            placeholder={p("Search commodities…")}
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {query ? (
            <Pressable testID="commodities-search-clear" onPress={() => setQuery("")} hitSlop={8}>
              <Feather name="x" size={16} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        {data ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
            testID="commodities-category-row"
          >
            {data.categories.map((c: any) => {
              const active = c.key === category;
              return (
                <Pressable
                  key={c.key}
                  testID={`commodities-category-${c.key}`}
                  onPress={() => setCategory(c.key)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {c.label} ({c.count})
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      {loading ? (
        <View testID="commodities-loading" style={styles.center}><ActivityIndicator color={colors.brand} /></View>
      ) : failed || !data ? (
        <View testID="commodities-error" style={styles.center}>
          <Feather name="wifi-off" size={22} color={colors.error} />
          <Text style={styles.muted}>{t("common.error")}</Text>
          <AppButton
            testID="commodities-retry"
            label={t("common.retry")}
            onPress={() => load(category, query)}
          />
        </View>
      ) : (
        <ScrollView
          testID="commodities-screen"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load(category, query, true)}
              tintColor={colors.brand}
            />
          }
        >
          {data.watchlist.length ? (
            <>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>{p("My Watchlist")}</Text>
                <Text style={styles.sectionCount}>{data.watchlist.length} tracked</Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hScroll}
                testID="commodities-watchlist-row"
              >
                {data.watchlist.map((item: any) => {
                  const up = (item.change_pct ?? 0) >= 0;
                  return (
                    <Pressable
                      key={item.id}
                      testID={`watch-card-${item.slug}`}
                      onPress={() => router.push(`/encyclopedia/${item.id}`)}
                      style={({ pressed }) => [styles.watchCard, pressed && styles.pressed]}
                    >
                      <View style={styles.watchTop}>
                        <CommodityThumb
                          photoUrl={item.photo_url}
                          category={item.category}
                          name={item.name}
                          size={40}
                        />
                        <Pressable
                          testID={`watch-star-${item.slug}`}
                          onPress={() => toggleWatch(item)}
                          hitSlop={8}
                        >
                          <Feather name="star" size={16} color={colors.brand} />
                        </Pressable>
                      </View>
                      <Text style={styles.watchName} numberOfLines={1}>{lang === "hi" && item.name_hi ? item.name_hi : item.name}</Text>
                      <Text style={styles.watchPrice}>{money(item.price)} <Text style={styles.unit}>/qtl</Text></Text>
                      <Text style={[styles.watchChange, { color: up ? colors.priceUp : colors.priceDown }]}>
                        {up ? "+" : ""}{item.change_pct}%
                      </Text>
                      <Sparkline values={item.sparkline} width={136} height={38} positive={up} />
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          ) : (
            <View testID="commodities-watchlist-empty" style={styles.emptyCard}>
              <Feather name="star" size={20} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>{t("home.emptyWatchlist")}</Text>
              <Text style={styles.emptyBody}>Tap the star on any commodity below to track it.</Text>
            </View>
          )}

          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>{p("All Commodities")}</Text>
            <Text style={styles.sectionCount}>{data.items.length} of {data.total}</Text>
          </View>

          {data.items.length === 0 ? (
            <View testID="commodities-empty" style={styles.emptyCard}>
              <Feather name="search" size={20} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>No commodity matched “{query}”</Text>
            </View>
          ) : (
            <View style={styles.listCard}>
              <View style={styles.tableHead}>
                <Text style={[styles.tableHeadText, styles.colName]}>{p("Commodity")}</Text>
                <Text style={[styles.tableHeadText, styles.colPrice]}>₹/qtl</Text>
                <Text style={[styles.tableHeadText, styles.colChange]}>{p("Change")}</Text>
                <View style={styles.colTrend} />
              </View>
              {data.items.map((item: any, index: number) => {
                const up = (item.change_pct ?? 0) >= 0;
                return (
                  <Pressable
                    key={item.id}
                    testID={`commodity-row-${item.slug}`}
                    onPress={() => router.push(`/encyclopedia/${item.id}`)}
                    style={({ pressed }) => [
                      styles.row,
                      index < data.items.length - 1 && styles.rowBorder,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={[styles.rowName, styles.colName]}>
                      <CommodityThumb
                        photoUrl={item.photo_url}
                        category={item.category}
                        name={item.name}
                        size={34}
                      />
                      <View style={styles.rowNameTexts}>
                        <Text style={styles.rowTitle} numberOfLines={1}>{lang === "hi" && item.name_hi ? item.name_hi : item.name}</Text>
                        {item.name_hi && lang !== "hi" ? (
                          <Text style={styles.rowSub} numberOfLines={1}>{item.name_hi}</Text>
                        ) : item.name_hi && lang === "hi" ? (
                          <Text style={styles.rowSub} numberOfLines={1}>{item.name}</Text>
                        ) : null}
                      </View>
                    </View>
                    <Text style={[styles.rowPrice, styles.colPrice]}>{money(item.price)}</Text>
                    <Text
                      style={[
                        styles.rowChange,
                        styles.colChange,
                        { color: up ? colors.priceUp : colors.priceDown },
                      ]}
                    >
                      {item.change_pct === null ? "—" : `${up ? "+" : ""}${item.change_pct}%`}
                    </Text>
                    <View style={styles.colTrend}>
                      <Sparkline values={item.sparkline} width={44} height={24} positive={up} />
                    </View>
                    <Pressable
                      testID={`commodity-row-star-${item.slug}`}
                      onPress={() => toggleWatch(item)}
                      hitSlop={8}
                      style={styles.rowStar}
                    >
                      <Feather
                        name="star"
                        size={15}
                        color={item.in_watchlist ? colors.brand : colors.textMuted}
                      />
                    </Pressable>
                  </Pressable>
                );
              })}
            </View>
          )}

          <View testID="commodities-plans-card" style={styles.planCard}>
            <View style={styles.planIcon}>
              <Feather name="trending-up" size={18} color={colors.brand} />
            </View>
            <View style={styles.planTexts}>
              <Text style={styles.planTitle}>{p("Track. Analyse. Grow.")}</Text>
              <Text style={styles.planBody}>
                Pro unlocks longer history, unlimited alerts and deeper analysis.
              </Text>
            </View>
            <AppButton
              testID="commodities-go-premium"
              label={p("Plans")}
              variant="outline"
              onPress={() => toast.show("Plans and billing arrive in Batch 5", "info")}
            />
          </View>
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
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  headerRow: { flexDirection: "row", alignItems: "flex-start" },
  headerTexts: { flex: 1 },
  title: { fontFamily: fonts.extrabold, fontSize: 26, color: colors.text },
  subtitle: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    height: 46,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
  },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 14, color: colors.text, outlineStyle: "none" } as any,
  chipRow: { gap: spacing.sm, paddingRight: spacing.lg },
  chip: {
    height: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textSecondary },
  chipTextActive: { color: colors.onBrand },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  muted: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary },
  content: { paddingVertical: spacing.lg, gap: spacing.md },
  sectionHead: {
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  sectionCount: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
  hScroll: { paddingHorizontal: spacing.lg, gap: spacing.md },
  pressed: { opacity: 0.9 },
  watchCard: {
    width: 152,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 2,
    ...shadow.card,
  },
  watchTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  watchName: { fontFamily: fonts.bold, fontSize: 13, color: colors.text, marginTop: spacing.sm },
  watchPrice: { fontFamily: fonts.extrabold, fontSize: 17, color: colors.text },
  unit: { fontFamily: fonts.regular, fontSize: 10, color: colors.textSecondary },
  watchChange: { fontFamily: fonts.semibold, fontSize: 12 },
  listCard: {
    marginHorizontal: spacing.lg,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    ...shadow.card,
  },
  tableHead: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  tableHeadText: { fontFamily: fonts.semibold, fontSize: 10, color: colors.textMuted },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowName: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  rowNameTexts: { flex: 1 },
  rowTitle: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  rowSub: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  rowPrice: { fontFamily: fonts.bold, fontSize: 13, color: colors.text, textAlign: "right" },
  rowChange: { fontFamily: fonts.semibold, fontSize: 12, textAlign: "right" },
  rowStar: { width: 26, alignItems: "flex-end" },
  colName: { flex: 1 },
  colPrice: { width: 66 },
  colChange: { width: 60 },
  colTrend: { width: 52, alignItems: "flex-end" },
  emptyCard: {
    marginHorizontal: spacing.lg,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.lg,
    alignItems: "center",
    gap: spacing.sm,
    ...shadow.card,
  },
  emptyTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text, textAlign: "center" },
  emptyBody: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary, textAlign: "center" },
  planCard: {
    marginHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.brandTint,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  planIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
  },
  planTexts: { flex: 1 },
  planTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  planBody: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.textSecondary },
});
