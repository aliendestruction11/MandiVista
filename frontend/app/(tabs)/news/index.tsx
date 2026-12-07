import { Feather } from "@/src/ui/icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { AppHeader } from "@/src/components/AppHeader";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { ScalePage, useScaledStyles } from "@/src/theme/scale";
import { colors, control, fonts, radius, shadow, spacing, type } from "@/src/theme/tokens";
import { timeAgo } from "@/src/utils/time";

type NewsItem = {
  id: string;
  headline: string;
  headline_hi: string | null;
  summary: string | null;
  summary_hi: string | null;
  category: string | null;
  is_top: boolean;
  source_name: string | null;
  image_url: string | null;
  views: number;
  published_at: string | null;
  bookmarked: boolean;
};

type Payload = {
  items: NewsItem[];
  categories: { label: string; count: number }[];
};

function NewsListScreen() {
  const styles = useScaledStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { p, t, lang } = useI18n();

  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [category, setCategory] = useState("All News");
  const [query, setQuery] = useState("");

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setFailed(false);
    try {
      setData(await api<Payload>("/news", { auth: true }));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (data?.items ?? []).filter((item) => {
      if (category !== "All News" && item.category !== category) return false;
      if (!term) return true;
      return (
        item.headline.toLowerCase().includes(term) ||
        (item.summary ?? "").toLowerCase().includes(term)
      );
    });
  }, [data, category, query]);

  const toggleBookmark = async (item: NewsItem) => {
    try {
      await api(`/news/${item.id}/bookmark`, {
        method: item.bookmarked ? "DELETE" : "POST",
        auth: true,
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((row) =>
                row.id === item.id ? { ...row, bookmarked: !row.bookmarked } : row,
              ),
            }
          : prev,
      );
    } catch {
      toast.show(p("Could not update saved news"), "error");
    }
  };

  const headline = (item: NewsItem) =>
    lang === "hi" && item.headline_hi ? item.headline_hi : item.headline;
  const summary = (item: NewsItem) =>
    lang === "hi" && item.summary_hi ? item.summary_hi : item.summary;

  return (
    <View style={styles.root}>
      <AppHeader onBack={() => router.back()} backTestID="news-back" />

      <View style={styles.pageHeader}>
        <Text testID="news-title" style={styles.pageTitle}>{t("home.marketNews")}</Text>
        <Text style={styles.pageSub}>
          {p("Latest updates on commodities, trade, policy and global markets.")}
        </Text>
      </View>
      <ScrollView
        testID="news-screen"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.brand} />
        }
      >
        <View style={styles.search}>
          <Feather name="search" size={17} color={colors.textMuted} />
          <TextInput
            testID="news-search-input"
            value={query}
            onChangeText={setQuery}
            placeholder={p("Search news, e.g. coriander, export…")}
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {query ? (
            <Pressable
              testID="news-search-clear"
              accessibilityRole="button"
              onPress={() => setQuery("")}
              hitSlop={10}
            >
              <Feather name="x" size={20} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          testID="news-category-row"
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {(data?.categories ?? []).map((entry) => {
            const active = entry.label === category;
            return (
              <Pressable
                key={entry.label}
                testID={`news-category-${entry.label}`}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setCategory(entry.label)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {p(entry.label)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading ? (
          <ActivityIndicator testID="news-loading" color={colors.brand} style={styles.loading} />
        ) : failed ? (
          <View testID="news-error" style={[styles.card, styles.empty]}>
            <Feather name="wifi-off" size={24} color={colors.error} />
            <Text style={styles.emptyBody}>{p("Could not load the news")}</Text>
            <AppButton testID="news-retry" label={p("Retry")} onPress={() => load()} />
          </View>
        ) : visible.length === 0 ? (
          <View testID="news-empty" style={[styles.card, styles.empty]}>
            <Feather name="search" size={24} color={colors.inkFaint} />
            <Text style={styles.emptyBody}>{p("No news matches that search.")}</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {visible.map((item) => (
              <Pressable
                key={item.id}
                testID={`news-card-${item.id}`}
                accessibilityRole="button"
                onPress={() => router.push(`/news/${item.id}`)}
                style={({ pressed }) => [styles.card, styles.newsCard, pressed && styles.pressed]}
              >
                <CommodityThumb
                  photoUrl={item.image_url}
                  category="news"
                  name={item.headline}
                  size={84}
                  rounded="card"
                />
                <View style={styles.newsBody}>
                  <View style={styles.newsTop}>
                    {item.category ? (
                      <View style={styles.categoryTag}>
                        <Text style={styles.categoryTagText}>{p(item.category)}</Text>
                      </View>
                    ) : null}
                    {item.is_top ? (
                      <View style={styles.topTag}>
                        <Feather name="zap" size={11} color={colors.goldInk} />
                        <Text style={styles.topTagText}>{p("Top News")}</Text>
                      </View>
                    ) : null}
                    <View style={styles.spacer} />
                    <Pressable
                      testID={`news-bookmark-${item.id}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected: item.bookmarked }}
                      onPress={() => toggleBookmark(item)}
                      hitSlop={10}
                    >
                      <Feather
                        name="bookmark"
                        size={18}
                        color={item.bookmarked ? colors.brand : colors.inkFaint}
                      />
                    </Pressable>
                  </View>
                  <Text style={styles.newsHeadline} numberOfLines={2}>
                    {headline(item)}
                  </Text>
                  {summary(item) ? (
                    <Text style={styles.newsSummary} numberOfLines={2}>
                      {summary(item)}
                    </Text>
                  ) : null}
                  <View style={styles.newsMeta}>
                    <Feather name="clock" size={12} color={colors.textMuted} />
                    <Text style={styles.newsMetaText}>
                      {item.published_at ? timeAgo(item.published_at) : ""}
                    </Text>
                    {item.views > 0 ? (
                      <>
                        <Feather name="eye" size={12} color={colors.textMuted} />
                        <Text style={styles.newsMetaText}>{item.views}</Text>
                      </>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  hero: {
    backgroundColor: colors.brand,
    paddingHorizontal: control.screenPadding,
    paddingBottom: spacing.xxl,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  heroBrand: { flex: 1, flexDirection: "row", alignItems: "center", gap: 4, marginLeft: 4 },
  heroIcon: { width: 40, height: 40, alignItems: "center", justifyContent: "center", marginHorizontal: -spacing.sm },
  heroTitle: { ...type.display, fontFamily: "Inter-800", color: colors.onBrand, marginTop: spacing.sm },
  heroSubtitle: { ...type.body, fontSize: 11.5, lineHeight: 16, color: "rgba(255,255,255,0.86)", marginTop: 2 },

  content: { padding: control.screenPadding },
  loading: { marginTop: spacing.xxl },

  pageHeader: {
    backgroundColor: colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.md,
  },
  pageTitle: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 26, color: colors.text },
  pageSub: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  pageSubtitle: { ...type.body, color: colors.textSecondary, marginBottom: 8 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
    paddingHorizontal: spacing.lg,
  },
  searchInput: { flex: 1, ...type.body, fontSize: 11.5, lineHeight: 16, color: colors.text, paddingVertical: 0 },

  chipRow: { gap: 7, paddingVertical: 10, paddingRight: spacing.xs },
  chip: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
  },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { ...type.label, fontFamily: "Inter-600", color: colors.text },
  chipTextActive: { color: colors.onBrand },

  list: { gap: 9 },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  pressed: { backgroundColor: colors.surface },
  newsCard: { flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 9, minHeight: 112 },
  newsBody: { flex: 1, minWidth: 0, gap: 3 },
  newsTop: { flexDirection: "row", alignItems: "center", gap: 6 },
  spacer: { flex: 1 },
  categoryTag: { backgroundColor: colors.brandTint, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  categoryTagText: { ...type.tiny, fontFamily: "Inter-600", fontSize: 10, lineHeight: 14, color: colors.brand },
  topTag: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: colors.goldTint, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  topTagText: { ...type.tiny, fontSize: 10, lineHeight: 14, color: colors.goldInk },
  newsHeadline: { ...type.h3, fontSize: 13.5, lineHeight: 18, color: colors.text },
  newsSummary: { ...type.caption, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  newsMeta: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  newsMetaText: { ...type.caption, fontSize: 11.5, lineHeight: 16, color: colors.textMuted, marginRight: spacing.sm },

  empty: { alignItems: "center", gap: spacing.md, padding: spacing.xxl },
  emptyBody: { ...type.body, color: colors.textMuted, textAlign: "center" },
});


export default function NewsListScreenPage() {
  return (
    <ScalePage page="news">
      <NewsListScreen />
    </ScalePage>
  );
}
