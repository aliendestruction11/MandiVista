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
import { useToast } from "@/src/components/Toast";
import { timeAgo } from "@/src/utils/time";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

export default function MarketNewsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, p, lang } = useI18n();

  const [data, setData] = useState<any>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(p("All News"));
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (cat: string, q: string, isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setFailed(false);
      try {
        const params = new URLSearchParams({ category: cat });
        if (q.trim()) params.append("q", q.trim());
        setData(await api(`/news?${params.toString()}`, { auth: true }));
      } catch {
        setFailed(true);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    const handle = setTimeout(() => load(category, query), query ? 350 : 0);
    return () => clearTimeout(handle);
  }, [load, category, query]);

  const toggleBookmark = async (item: any) => {
    const next = !item.bookmarked;
    setData({
      ...data,
      items: data.items.map((n: any) => (n.id === item.id ? { ...n, bookmarked: next } : n)),
    });
    try {
      await api(`/news/${item.id}/bookmark`, { method: next ? "POST" : "DELETE", auth: true });
      toast.show(next ? "Saved to your reading list" : p("Removed from saved news"), "success");
    } catch {
      setData({
        ...data,
        items: data.items.map((n: any) => (n.id === item.id ? { ...n, bookmarked: !next } : n)),
      });
      toast.show(t("common.error"), "error");
    }
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.headerRow}>
          <Pressable
            testID="news-back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/market"))}
            hitSlop={10}
            style={styles.iconButton}
          >
            <Feather name="arrow-left" size={22} color={colors.text} />
          </Pressable>
          <View style={styles.headerTexts}>
            <Text testID="news-title" style={styles.headerTitle}>{p("Market News")}</Text>
            <Text style={styles.headerSub}>{p("Stay updated with market developments")}</Text>
          </View>
          <Pressable
            testID="news-notifications"
            onPress={() => router.push("/notifications?from=news")}
            hitSlop={10}
            style={styles.iconButton}
          >
            <Feather name="bell" size={20} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.searchRow}>
          <Feather name="search" size={18} color={colors.textMuted} />
          <TextInput
            testID="news-search-input"
            value={query}
            onChangeText={setQuery}
            placeholder={p("Search news…")}
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {query ? (
            <Pressable testID="news-search-clear" onPress={() => setQuery("")} hitSlop={8}>
              <Feather name="x" size={16} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        {data ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
            testID="news-category-row"
          >
            {data.categories.map((c: any) => {
              const active = c.label === category;
              return (
                <Pressable
                  key={c.label}
                  testID={`news-category-${c.label.toLowerCase().replace(/\s+/g, "-")}`}
                  onPress={() => setCategory(c.label)}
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
        <View testID="news-loading" style={styles.center}><ActivityIndicator color={colors.brand} /></View>
      ) : failed || !data ? (
        <View testID="news-error" style={styles.center}>
          <Feather name="wifi-off" size={22} color={colors.error} />
          <Text style={styles.muted}>{t("common.error")}</Text>
          <AppButton testID="news-retry" label={t("common.retry")} onPress={() => load(category, query)} />
        </View>
      ) : (
        <ScrollView
          testID="news-screen"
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
          {data.items.length === 0 ? (
            <View testID="news-empty" style={styles.emptyCard}>
              <Feather name="file-text" size={20} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>No news matched “{query}”</Text>
              <Text style={styles.emptyBody}>{p("Try a commodity name like coriander or chana.")}</Text>
            </View>
          ) : (
            data.items.map((item: any) => (
              <Pressable
                key={item.id}
                testID={`news-item-${item.id}`}
                onPress={() => router.push(`/news/${item.id}`)}
                style={({ pressed }) => [styles.card, pressed && styles.pressed]}
              >
                <View style={styles.cardTop}>
                  <View style={styles.tagRow}>
                    {item.category ? (
                      <View style={styles.tag}>
                        <Text style={styles.tagText}>{item.category}</Text>
                      </View>
                    ) : null}
                    {item.is_top ? (
                      <View style={styles.topTag}>
                        <Feather name="star" size={10} color={colors.brand} />
                        <Text style={styles.topTagText}>{p("Top News")}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Pressable
                    testID={`news-bookmark-${item.id}`}
                    onPress={() => toggleBookmark(item)}
                    hitSlop={10}
                    style={styles.bookmarkButton}
                  >
                    <Feather
                      name="bookmark"
                      size={17}
                      color={item.bookmarked ? colors.brand : colors.textMuted}
                    />
                  </Pressable>
                </View>
                <Text style={styles.headline}>
                  {lang === "hi" && item.headline_hi ? item.headline_hi : item.headline}
                </Text>
                {item.summary || item.summary_hi ? (
                  <Text style={styles.summary}>
                    {lang === "hi" && item.summary_hi ? item.summary_hi : item.summary}
                  </Text>
                ) : null}
                <View style={styles.metaRow}>
                  <Feather name="clock" size={11} color={colors.textMuted} />
                  <Text style={styles.metaText}>{timeAgo(item.published_at)}</Text>
                  <Text style={styles.metaDot}>·</Text>
                  <Text style={styles.metaText}>{item.source_name}</Text>
                </View>
              </Pressable>
            ))
          )}

          <View testID="news-sample-note" style={styles.noteCard}>
            <Feather name="info" size={14} color={colors.textSecondary} />
            <Text style={styles.noteText}>
              Preview build: these stories are MandiVista desk copy. Connect a licensed news feed to
              publish live wire copy here.
            </Text>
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
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  headerRow: { flexDirection: "row", alignItems: "center" },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTexts: { flex: 1, alignItems: "center" },
  headerTitle: { fontFamily: fonts.bold, fontSize: 18, color: colors.text },
  headerSub: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginHorizontal: spacing.sm,
    height: 46,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
  },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 14, color: colors.text, outlineStyle: "none" } as any,
  chipRow: { paddingHorizontal: spacing.sm, gap: spacing.sm },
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
  content: { padding: spacing.lg, gap: spacing.md },
  pressed: { opacity: 0.9 },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 6,
    ...shadow.card,
  },
  cardTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  tagRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flex: 1, flexWrap: "wrap" },
  tag: { backgroundColor: colors.brandTint, borderRadius: radius.sm, paddingVertical: 3, paddingHorizontal: 8 },
  tagText: { fontFamily: fonts.semibold, fontSize: 10, color: colors.brand },
  topTag: { flexDirection: "row", alignItems: "center", gap: 4 },
  topTagText: { fontFamily: fonts.semibold, fontSize: 10, color: colors.brand },
  bookmarkButton: { width: 32, height: 32, alignItems: "flex-end", justifyContent: "flex-start" },
  headline: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 21, color: colors.text },
  summary: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  metaText: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted },
  metaDot: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted },
  emptyCard: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.lg,
    alignItems: "center",
    gap: spacing.sm,
    ...shadow.card,
  },
  emptyTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text, textAlign: "center" },
  emptyBody: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary, textAlign: "center" },
  noteCard: {
    flexDirection: "row",
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  noteText: { flex: 1, fontFamily: fonts.regular, fontSize: 11, lineHeight: 17, color: colors.textSecondary },
});
