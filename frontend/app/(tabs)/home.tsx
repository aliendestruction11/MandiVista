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
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { AppHeader } from "@/src/components/AppHeader";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, control, radius, shadow, spacing, type } from "@/src/theme/tokens";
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

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { t, lang } = useI18n();

  const [data, setData] = useState<HomePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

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

  const watchlist = data.snapshot;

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
            count={watchlist.length}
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
                    size={48}
                    rounded="circle"
                  />
                  <View style={styles.watchNames}>
                    <Text style={styles.watchName} numberOfLines={1}>
                      {label(item)}
                    </Text>
                    <View style={styles.marketRow}>
                      <Feather name="map-pin" size={13} color={colors.textMuted} />
                      <Text style={styles.marketText} numberOfLines={1}>
                        {item.market_name ?? item.reference_market ?? "—"}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.watchPrice}>
                    <Text style={styles.priceText}>
                      {money(item.price)}
                      <Text style={styles.unit}> /qtl</Text>
                    </Text>
                    <DeltaPill changePct={item.change_pct} size="sm" />
                  </View>
                  <Feather name="chevron-right" size={18} color={colors.inkFaint} />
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
                    size={64}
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
                <Feather name="feather" size={18} color={colors.brand} />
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
                <Feather name="arrow-right" size={16} color={colors.brand} />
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
                      <Feather name="bookmark" size={18} color={colors.inkFaint} />
                    </Pressable>
                    <CommodityThumb
                      photoUrl={item.photo_url}
                      slug={item.slug}
                      category={item.category}
                      name={item.name}
                      size={56}
                      rounded="circle"
                    />
                    <Text style={styles.exploreName} numberOfLines={1}>
                      {label(item)}
                    </Text>
                    <Text style={styles.exploreMarket} numberOfLines={1}>
                      {item.market_name ?? item.reference_market ?? "—"}
                    </Text>
                    <Text style={styles.explorePrice}>{money(item.price)}</Text>
                    <DeltaPill changePct={item.change_pct} size="sm" />
                  </Pressable>
                ))}
              </ScrollView>
            )}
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
  const up = tone === "up";
  return (
    <View testID={testID} style={[styles.moverCard, up ? styles.moverUp : styles.moverDown]}>
      <View style={styles.moverHead}>
        <Feather
          name={up ? "trending-up" : "trending-down"}
          size={16}
          color={up ? colors.upInk : colors.downInk}
        />
        <Text style={[styles.moverTitle, { color: up ? colors.upInk : colors.downInk }]}>
          {title}
        </Text>
      </View>
      {items.length === 0 ? (
        <Text style={styles.moverEmpty}>—</Text>
      ) : (
        items.map((item) => (
          <Pressable
            key={item.id}
            testID={`${testID}-${item.slug}`}
            accessibilityRole="button"
            onPress={() => onPress(item.id)}
            style={styles.moverRow}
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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  content: { padding: control.screenPadding, gap: 0 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.xl },
  muted: { ...type.body, color: colors.textMuted, textAlign: "center" },
  section: { marginTop: spacing.xxl },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    ...shadow.card,
  },
  pressed: { backgroundColor: colors.surface },
  divided: { borderTopWidth: 1, borderTopColor: colors.divider },

  // movers
  moversRow: { flexDirection: "row", gap: spacing.md },
  moverCard: { flex: 1, minWidth: 0, borderRadius: radius.lg, padding: spacing.md, gap: 2 },
  moverUp: { backgroundColor: colors.upTint },
  moverDown: { backgroundColor: colors.downTint },
  moverHead: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: spacing.sm },
  moverTitle: { ...type.h3, fontSize: 16, flexShrink: 1 },
  moverRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    paddingVertical: 5,
  },
  moverName: { ...type.bodyMedium, fontSize: 14, color: colors.text, flexShrink: 1 },
  // The number is the data: it never shrinks or truncates. A long commodity
  // name gives way instead.
  moverPct: { ...type.numSm, fontSize: 14, flexShrink: 0 },
  moverEmpty: { ...type.body, color: colors.textMuted },

  // watchlist rows
  // Price sits above the change pill rather than beside it: at 390px with type this
  // size, a single row cannot fit the commodity name, price, pill and chevron, and the
  // name is what the trader reads first.
  watchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    minHeight: 76,
  },
  watchNames: { flex: 1, minWidth: 0, gap: 2 },
  watchName: { ...type.h3, fontSize: 17, color: colors.text },
  marketRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  marketText: { ...type.caption, color: colors.textMuted, flexShrink: 1 },
  watchPrice: { alignItems: "flex-end", gap: 4 },
  priceText: { ...type.numMd, fontSize: 18, color: colors.text },
  unit: { ...type.caption, color: colors.textMuted },

  // empty
  empty: { alignItems: "center", gap: spacing.sm, padding: spacing.xxl },
  emptyTitle: { ...type.h3, color: colors.text },
  emptyBody: { ...type.body, color: colors.textMuted, textAlign: "center" },

  // news
  newsRow: {
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.lg,
    alignItems: "flex-start",
  },
  newsBody: { flex: 1, minWidth: 0, gap: spacing.sm },
  newsHeadline: { ...type.h3, color: colors.text },
  newsMeta: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  tag: {
    backgroundColor: colors.brandTint,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  tagText: { ...type.tiny, color: colors.brand },
  newsSource: { ...type.caption, color: colors.textMuted, flexShrink: 1 },

  // explore
  exploreCard: {
    backgroundColor: colors.brandTint,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  exploreHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  exploreIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
  },
  // 17px: at 19px "Explore Commodities" does not fit beside the View All action.
  exploreTitle: { ...type.h2, fontSize: 17, color: colors.text, flex: 1, minWidth: 0 },
  exploreSub: { ...type.caption, color: colors.textSecondary, marginTop: 2 },
  exploreAction: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: control.minTouch, paddingLeft: spacing.sm },
  exploreActionText: { ...type.label, color: colors.brand },
  exploreScroll: { gap: spacing.md, paddingTop: spacing.lg, paddingRight: spacing.xs },
  exploreItem: {
    width: 148,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
    alignItems: "flex-start",
  },
  exploreStar: { position: "absolute", top: 6, right: 6, padding: 6, zIndex: 2 },
  exploreName: { ...type.h3, fontSize: 16, color: colors.text, marginTop: spacing.sm },
  exploreMarket: { ...type.caption, color: colors.textMuted },
  explorePrice: { ...type.numMd, color: colors.text, marginTop: 2 },
});
