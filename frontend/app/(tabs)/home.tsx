import { Feather } from "@/src/ui/icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { AppHeader } from "@/src/components/AppHeader";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { placeName } from "@/src/utils/places";
import { ScalePage, useScaledStyles } from "@/src/theme/scale";
import { colors, control, radius, shadow, spacing, type, fonts } from "@/src/theme/tokens";
import { DeltaPill } from "@/src/ui/DeltaPill";
import { SectionHeader } from "@/src/ui/SectionHeader";
import { timeAgo } from "@/src/utils/time";

type Snapshot = {
  id: string;
  slug: string;
  name: string;
  name_hi: string | null;
  category: string;
  photo_url: string | null;
  reference_market: string | null;
  market_name?: string | null;
  has_data: boolean;
  price: number | null;
  change: number | null;
  change_pct: number | null;
  arrivals: number | null;
  sparkline: number[];
  trend: string;
};

type NewsRow = {
  id: string;
  headline: string;
  headline_hi: string | null;
  category: string | null;
  source_name: string | null;
  image_url: string | null;
  published_at: string | null;
  bookmarked?: boolean;
};

type HomePayload = {
  snapshot: Snapshot[];
  movers: { gainers: Snapshot[]; losers: Snapshot[] };
  explore: Snapshot[];
  news: NewsRow[];
  last_updated: string | null;
};

/** Indian digit grouping: 7,125 then 1,24,500. */
const money = (value: number | null) =>
  value === null || value === undefined
    ? "—"
    : `₹${Math.round(value).toLocaleString("en-IN")}`;

function HomeScreen() {
  const styles = useScaledStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { t, lang } = useI18n();

  const [data, setData] = useState<HomePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [explorePage, setExplorePage] = useState(0);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setFailed(false);
    try {
      setData(await api<HomePayload>("/home", { auth: true }));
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

  const label = (item: { name: string; name_hi?: string | null }) =>
    lang === "hi" && item.name_hi ? item.name_hi : item.name;

  const toggleWatch = async (commodity: Snapshot) => {
    try {
      await api(`/watchlist/${commodity.id}`, { method: "POST", auth: true });
      toast.show(`${label(commodity)} ${t("home.addedToWatchlist")}`, "success");
      load(true);
    } catch (e: any) {
      toast.show(e?.message ?? t("common.error"), "error");
    }
  };

  const toggleNews = async (item: NewsRow) => {
    const next = !item.bookmarked;
    setData((prev) =>
      prev
        ? { ...prev, news: prev.news.map((n) => (n.id === item.id ? { ...n, bookmarked: next } : n)) }
        : prev,
    );
    try {
      await api(`/news/${item.id}/bookmark`, { method: next ? "POST" : "DELETE", auth: true });
    } catch {
      setData((prev) =>
        prev
          ? { ...prev, news: prev.news.map((n) => (n.id === item.id ? { ...n, bookmarked: !next } : n)) }
          : prev,
      );
      toast.show(t("common.error"), "error");
    }
  };

  if (loading) {
    return (
      <View style={styles.root}>
        <AppHeader />
        <View testID="home-loading" style={styles.center}>
          <ActivityIndicator color={colors.brand} />
          <Text style={styles.muted}>{t("common.loading")}</Text>
        </View>
      </View>
    );
  }

  if (failed || !data) {
    return (
      <View style={styles.root}>
        <AppHeader />
        <View testID="home-error" style={styles.center}>
          <Feather name="wifi-off" size={24} color={colors.error} />
          <Text style={styles.muted}>{t("common.error")}</Text>
          <AppButton testID="home-retry" label={t("common.retry")} onPress={() => load()} />
        </View>
      </View>
    );
  }

  const watchlist = data.snapshot.slice(0, 4);

  return (
    <View style={styles.root}>
      <AppHeader />
      <ScrollView
        testID="home-screen"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => load(true)}
            tintColor={colors.brand}
          />
        }
      >
        {/* Movers: two tinted boxes, three rows each. */}
        <View style={styles.moversRow}>
          <MoversCard
            testID="top-gainers-card"
            title={t("home.topGainers")}
            tone="up"
            items={data.movers.gainers}
            label={label}
            onPress={(id) => router.push(`/commodity/${id}`)}
          />
          <MoversCard
            testID="top-losers-card"
            title={t("home.topLosers")}
            tone="down"
            items={data.movers.losers}
            label={label}
            onPress={(id) => router.push(`/commodity/${id}`)}
          />
        </View>

        {/* Watchlist */}
        <View style={styles.section}>
          <SectionHeader
            testID="snapshot-header"
            title={t("home.myWatchlist")}
            count={data.snapshot.length}
            actionLabel={t("home.viewAll")}
            onAction={() => router.push("/watchlist")}
          />
          {watchlist.length === 0 ? (
            <View testID="snapshot-empty" style={[styles.card, styles.empty]}>
              <Feather name="bookmark" size={26} color={colors.inkFaint} />
              <Text style={styles.emptyTitle}>{t("home.emptyWatchlist")}</Text>
              <Text style={styles.emptyBody}>{t("home.emptyWatchlistCta")}</Text>
            </View>
          ) : (
            <View testID="snapshot-row" style={styles.card}>
              {watchlist.map((item, index) => (
                <Pressable
                  key={item.id}
                  testID={`snapshot-${item.slug}`}
                  accessibilityRole="button"
                  onPress={() => router.push(`/commodity/${item.id}`)}
                  style={({ pressed }) => [
                    styles.watchRow,
                    index > 0 && styles.divided,
                    pressed && styles.pressed,
                  ]}
                >
                  <CommodityThumb
                    photoUrl={item.photo_url}
                    slug={item.slug}
                    category={item.category}
                    name={item.name}
                    size={31}
                    rounded="circle"
                  />
                  <View style={styles.watchNames}>
                    <Text style={styles.watchName} numberOfLines={1}>
                      {label(item)}
                    </Text>
                    <View style={styles.marketRow}>
                      <Feather name="map-pin" size={9} color={colors.textSecondary} />
                      <Text style={styles.marketText} numberOfLines={1}>
                        {placeName(item.market_name ?? item.reference_market, lang) || "—"}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.watchPrice}>
                    <Text style={styles.priceText} numberOfLines={1}>
                      {money(item.price)}
                      <Text style={styles.unit}> {item.category === "meals" ? "/ton" : "/qtl"}</Text>
                    </Text>
                    <DeltaPill changePct={item.change_pct} size="sm" style={styles.watchPill} />
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        {/* News */}
        {data.news.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader
              testID="home-news-header"
              title={t("home.marketNews")}
              actionLabel={t("home.viewAll")}
              onAction={() => router.push("/news")}
            />
            <View testID="home-news" style={styles.card}>
              {data.news.map((item, index) => (
                <Pressable
                  key={item.id}
                  testID={`home-news-${item.id}`}
                  accessibilityRole="button"
                  onPress={() => router.push(`/news/${item.id}`)}
                  style={({ pressed }) => [
                    styles.newsRow,
                    index > 0 && styles.divided,
                    pressed && styles.pressed,
                  ]}
                >
                  <CommodityThumb
                    photoUrl={item.image_url}
                    category="news"
                    name={item.headline}
                    size={40}
                    rounded="card"
                    style={{ width: 75, borderRadius: 6 }}
                  />
                  <View style={styles.newsBody}>
                    <Text style={styles.newsHeadline} numberOfLines={2}>
                      {lang === "hi" && item.headline_hi ? item.headline_hi : item.headline}
                    </Text>
                    <View style={styles.newsMeta}>
                      {item.category ? (
                        <View style={styles.tag}>
                          <Text style={styles.tagText}>{item.category}</Text>
                        </View>
                      ) : null}
                      <Text style={styles.newsSource} numberOfLines={1}>
                        {item.source_name}
                        {item.published_at ? ` · ${timeAgo(item.published_at)}` : ""}
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    testID={`home-news-bookmark-${item.id}`}
                    accessibilityRole="button"
                    accessibilityLabel="Save article"
                    accessibilityState={{ selected: !!item.bookmarked }}
                    onPress={() => toggleNews(item)}
                    hitSlop={10}
                    style={styles.newsSave}
                  >
                    <Feather
                      name="bookmark"
                      size={18}
                      color={item.bookmarked ? colors.brand : colors.text}
                    />
                  </Pressable>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {/* Explore */}
        <View style={styles.section}>
          <View style={styles.exploreCard}>
            <View style={styles.exploreHead}>
              <View style={styles.exploreIcon}>
                <Feather name="feather" size={20} color={colors.brand} />
              </View>
              <Text style={styles.exploreTitle} numberOfLines={1}>
                {t("home.explore")}
              </Text>
              <Pressable
                testID="explore-header-action"
                accessibilityRole="button"
                onPress={() => router.push("/commodities")}
                hitSlop={8}
                style={styles.exploreAction}
              >
                <Text style={styles.exploreActionText}>{t("home.viewAll")}</Text>
                <Feather name="arrow-right" size={14} color={colors.brand} />
              </Pressable>
            </View>
            <Text style={styles.exploreSub}>{t("home.exploreSub")}</Text>

            {data.explore.length === 0 ? (
              <Text testID="explore-empty" style={styles.emptyBody}>
                {t("home.exploreEmpty")}
              </Text>
            ) : (
              <ScrollView
                testID="explore-row"
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.exploreScroll}
                scrollEventThrottle={32}
                onScroll={(e) => {
                  const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
                  const span = Math.max(1, contentSize.width - layoutMeasurement.width);
                  const pages = Math.min(3, Math.max(1, Math.ceil(data.explore.length / 4)));
                  setExplorePage(Math.min(pages - 1, Math.round((contentOffset.x / span) * (pages - 1))));
                }}
              >
                {data.explore.map((item) => (
                  <Pressable
                    key={item.id}
                    testID={`explore-${item.slug}`}
                    accessibilityRole="button"
                    onPress={() => router.push(`/commodity/${item.id}`)}
                    style={({ pressed }) => [styles.exploreItem, pressed && styles.pressed]}
                  >
                    <Pressable
                      testID={`explore-star-${item.slug}`}
                      accessibilityRole="button"
                      accessibilityLabel={`${t("home.addToWatchlist")} ${label(item)}`}
                      onPress={() => toggleWatch(item)}
                      hitSlop={10}
                      style={styles.exploreStar}
                    >
                      <Feather name="star" size={13} color={colors.textSecondary} />
                    </Pressable>
                    <CommodityThumb
                      photoUrl={item.photo_url}
                      slug={item.slug}
                      category={item.category}
                      name={item.name}
                      size={38}
                      rounded="circle"
                      style={{ alignSelf: "center" }}
                    />
                    <Text style={styles.exploreName} numberOfLines={1}>
                      {label(item)}
                    </Text>
                    <Text style={styles.exploreMarket} numberOfLines={1}>
                      {placeName(item.market_name ?? item.reference_market, lang) || "—"}
                    </Text>
                    <Text style={styles.explorePrice}>{money(item.price)}</Text>
                    <Text
                      style={[
                        styles.exploreDelta,
                        {
                          color:
                            item.change_pct === null || item.change_pct === 0
                              ? colors.textMuted
                              : item.change_pct > 0
                                ? colors.upInk
                                : colors.downInk,
                        },
                      ]}
                    >
                      {item.change_pct === null
                        ? "—"
                        : `${item.change_pct > 0 ? "+" : item.change_pct < 0 ? "−" : ""}${Math.abs(item.change_pct).toFixed(2)}%`}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            {data.explore.length > 4 ? (
              <View testID="explore-dots" style={styles.dots}>
                {Array.from({ length: Math.min(3, Math.ceil(data.explore.length / 4)) }).map((_, i) => (
                  <View key={i} style={[styles.dot, i === explorePage && styles.dotActive]} />
                ))}
              </View>
            ) : null}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function MoversCard({
  title,
  tone,
  items,
  label,
  onPress,
  testID,
}: {
  title: string;
  tone: "up" | "down";
  items: Snapshot[];
  label: (item: Snapshot) => string;
  onPress: (id: string) => void;
  testID: string;
}) {
  const styles = useScaledStyles(baseStyles);
  const up = tone === "up";
  return (
    <View testID={testID} style={[styles.moverCard, up ? styles.moverUp : styles.moverDown]}>
      <View style={styles.moverHead}>
        <View style={styles.moverIcon}>
          <Feather
            name={up ? "trending-up" : "trending-down"}
            size={14}
            color={up ? colors.upInk : colors.downInk}
          />
        </View>
        <Text style={[styles.moverTitle, { color: up ? colors.upInk : colors.downInk }]}>
          {title}
        </Text>
      </View>
      {items.length === 0 ? (
        <Text style={styles.moverEmpty}>—</Text>
      ) : (
        items.map((item, index) => (
          <Pressable
            key={item.id}
            testID={`${testID}-${item.slug}`}
            accessibilityRole="button"
            onPress={() => onPress(item.id)}
            style={[styles.moverRow, index > 0 && (up ? styles.moverRuleUp : styles.moverRuleDown)]}
          >
            <Text style={styles.moverName} numberOfLines={1}>
              {label(item)}
            </Text>
            <Text
              style={[styles.moverPct, { color: up ? colors.upInk : colors.downInk }]}
              numberOfLines={1}
            >
              {item.change_pct === null
                ? "—"
                : `${item.change_pct > 0 ? "+" : "−"}${Math.abs(item.change_pct).toFixed(2)}%`}
            </Text>
          </Pressable>
        ))
      )}
    </View>
  );
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  content: { paddingHorizontal: control.screenPadding, paddingTop: 4, gap: 0 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.xl },
  muted: { ...type.body, color: colors.textMuted, textAlign: "center" },
  section: { marginTop: 9 },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    overflow: "hidden",
    ...shadow.card,
  },
  pressed: { backgroundColor: colors.surface },
  divided: { borderTopWidth: 1, borderTopColor: colors.divider },

  // movers
  moversRow: { flexDirection: "row", gap: 7 },
  moverCard: { flex: 1, minWidth: 0, borderRadius: radius.lg, paddingHorizontal: 11, paddingTop: 6, paddingBottom: 2 },
  moverUp: { backgroundColor: "#E8F6E8" },
  moverDown: { backgroundColor: "#FDEBEB" },
  moverHead: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 },
  moverIcon: { width: 20, height: 20, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.85)", alignItems: "center", justifyContent: "center" },
  moverRuleUp: { borderTopWidth: 1, borderTopColor: "rgba(14,122,71,0.14)" },
  moverRuleDown: { borderTopWidth: 1, borderTopColor: "rgba(198,40,40,0.14)" },
  moverTitle: { ...type.h3, fontFamily: fonts.extrabold, fontSize: 11.5, lineHeight: 16, flexShrink: 1 },
  moverRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
    paddingVertical: 3,
  },
  moverName: { ...type.body, fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.text, flexShrink: 1 },
  // The number is the data: it never shrinks or truncates. A long commodity
  // name gives way instead.
  moverPct: { ...type.numSm, fontSize: 11.5, lineHeight: 16, flexShrink: 0 },
  moverEmpty: { ...type.body, color: colors.textMuted },

  // watchlist rows (mockup: ~34pt rows, 32pt photo, price + fixed-width pill + chevron)
  watchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    minHeight: 44,
  },
  watchNames: { flex: 1, minWidth: 0, gap: 0 },
  watchName: { ...type.body, fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.text },
  marketRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  marketText: { ...type.caption, fontSize: 10, lineHeight: 14, color: colors.textSecondary, flexShrink: 1 },
  watchPrice: { alignItems: "flex-end", gap: 3, flexShrink: 0 },
  watchPill: { alignSelf: "flex-end", minWidth: 54 },
  priceText: { ...type.numMd, fontSize: 13.5, lineHeight: 18, color: colors.text },
  unit: { ...type.caption, fontSize: 10, lineHeight: 14, color: colors.textSecondary },

  // empty
  empty: { alignItems: "center", gap: spacing.sm, padding: spacing.xxl },
  emptyTitle: { ...type.h3, color: colors.text },
  emptyBody: { ...type.body, color: colors.textMuted, textAlign: "center" },

  // news (mockup: wide 76x42 thumbnail, bold two-line headline, tag + source, bookmark)
  newsRow: {
    flexDirection: "row",
    gap: 9,
    paddingVertical: 4,
    paddingHorizontal: 10,
    alignItems: "center",
  },
  newsBody: { flex: 1, minWidth: 0, gap: 3 },
  newsHeadline: { ...type.body, fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.text },
  newsMeta: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  newsSave: { alignSelf: "center", paddingHorizontal: 4 },
  tag: {
    backgroundColor: "#E8F6E8",
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  tagText: { ...type.tiny, fontFamily: fonts.bold, fontSize: 10, lineHeight: 14, color: colors.upInk },
  newsSource: { ...type.caption, fontSize: 10, lineHeight: 14, color: colors.textSecondary, flexShrink: 1 },

  // explore
  exploreCard: {
    marginTop: 5,
    backgroundColor: "#F1F6F1",
    borderRadius: radius.lg,
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 8,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  exploreHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  exploreIcon: { width: 24, height: 24, alignItems: "center", justifyContent: "center" },
  exploreTitle: { ...type.h2, fontSize: 13.5, lineHeight: 18, color: colors.text, flex: 1, minWidth: 0 },
  exploreSub: { ...type.caption, fontSize: 10, lineHeight: 14, color: colors.textSecondary, marginTop: -1, marginLeft: 30 },
  exploreAction: { flexDirection: "row", alignItems: "center", gap: 3, paddingLeft: 6 },
  exploreActionText: { ...type.label, fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.brand },
  exploreScroll: { gap: 7, paddingTop: 8, paddingRight: 4 },
  exploreItem: {
    width: 78,
    backgroundColor: colors.surfaceCard,
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingTop: 7,
    paddingBottom: 6,
    gap: 0,
    alignItems: "flex-start",
  },
  exploreStar: { position: "absolute", top: 4, right: 4, padding: 2, zIndex: 2 },
  exploreName: { ...type.body, fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.text, marginTop: 3 },
  exploreMarket: { ...type.caption, fontSize: 10, lineHeight: 14, color: colors.textSecondary },
  explorePrice: { ...type.numMd, fontSize: 11.5, lineHeight: 16, color: colors.text, marginTop: 1 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 7 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#D5DBD5" },
  dotActive: { backgroundColor: colors.brand },
  exploreDelta: { ...type.numSm, fontSize: 11.5, lineHeight: 16 },
});


export default function HomeScreenPage() {
  return (
    <ScalePage page="home">
      <HomeScreen />
    </ScalePage>
  );
}
