import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { Sparkline } from "@/src/components/Sparkline";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

const money = (v: number | null) => (v === null ? "—" : `₹${Math.round(v).toLocaleString("en-IN")}`);
const TREND_LABEL: Record<string, string> = {
  bullish: "Bullish",
  bearish: "Bearish",
  neutral: "Neutral",
};
const trendColor = (x: string) =>
  x === "bullish" ? colors.priceUp : x === "bearish" ? colors.priceDown : colors.gold;

export default function MarketScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t, p, lang } = useI18n();
  const hn = (name: string, name_hi?: string | null) =>
    lang === "hi" && name_hi ? name_hi : name;
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setFailed(false);
    try {
      setData(await api("/market", { auth: true }));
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

  if (loading) {
    return (
      <View testID="market-loading" style={styles.center}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }
  if (failed || !data) {
    return (
      <View testID="market-error" style={styles.center}>
        <Feather name="wifi-off" size={22} color={colors.error} />
        <Text style={styles.muted}>{t("common.error")}</Text>
        <AppButton testID="market-retry" label={t("common.retry")} onPress={() => load()} />
      </View>
    );
  }

  const gainer = data.movers.gainers[0];
  const loser = data.movers.losers[0];

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <View style={styles.headerRow}>
          <View style={styles.headerTexts}>
            <Text testID="market-title" style={styles.title}>{t("nav.market")}</Text>
            <Text style={styles.subtitle}>{p("Real prices. Real data. Real insights.")}</Text>
          </View>
          <Pressable testID="market-notifications" onPress={() => router.push("/notifications?from=market")} hitSlop={10}>
            <Feather name="bell" size={21} color={colors.text} />
          </Pressable>
        </View>
        <View style={styles.liveRow}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>Live · updated {data.last_updated ?? "—"}</Text>
        </View>
      </View>

      <ScrollView
        testID="market-screen"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.brand} />}
      >
        {/* Market Pulse */}
        <View style={styles.sectionHead}>
          <Text style={styles.sectionKicker}>{p("MARKET PULSE")}</Text>
        </View>
        {data.watchlist_empty ? (
          <View testID="market-pulse-empty" style={styles.card}>
            <Text style={styles.emptyTitle}>{t("home.emptyWatchlist")}</Text>
            <Text style={styles.emptyBody}>{t("home.emptyWatchlistCta")}</Text>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll} testID="market-pulse-row">
            {data.pulse.map((item: any) => {
              const up = (item.change_pct ?? 0) >= 0;
              return (
                <Pressable
                  key={item.id}
                  testID={`pulse-${item.slug}`}
                  onPress={() => router.push(`/commodity/${item.id}`)}
                  style={({ pressed }) => [styles.pulseCard, pressed && styles.pressed]}
                >
                  <CommodityThumb photoUrl={item.photo_url} category={item.category} name={item.name} size={148} rounded="card" style={styles.pulseImage} />
                  <Text style={styles.pulseName} numberOfLines={1}>{hn(item.name, item.name_hi)}</Text>
                  <Text style={styles.pulsePrice}>{money(item.price)} <Text style={styles.unit}>/qtl</Text></Text>
                  <Text style={[styles.pulseChange, { color: up ? colors.priceUp : colors.priceDown }]}>
                    {up ? "+" : ""}{item.change} ({item.change_pct}%)
                  </Text>
                  <Sparkline values={item.sparkline} width={148} height={44} positive={up} />
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* Movers */}
        <View testID="market-movers-card" style={[styles.card, styles.moversCard]}>
          <View style={styles.moverHalf}>
            <View style={[styles.moverIcon, { backgroundColor: colors.brand }]}>
              <Feather name="trending-up" size={15} color={colors.onBrand} />
            </View>
            <View style={styles.moverTexts}>
              <Text style={styles.moverKicker}>{t("home.topGainers")}</Text>
              <Text style={styles.moverName} numberOfLines={1}>{gainer ? hn(gainer.name, gainer.name_hi) : "—"}</Text>
            </View>
            <Text style={[styles.moverPct, { color: colors.priceUp }]}>{gainer ? `+${gainer.change_pct}%` : "—"}</Text>
          </View>
          <View style={styles.moverDivider} />
          <View style={styles.moverHalf}>
            <View style={[styles.moverIcon, { backgroundColor: colors.error }]}>
              <Feather name="trending-down" size={15} color={colors.onBrand} />
            </View>
            <View style={styles.moverTexts}>
              <Text style={styles.moverKicker}>{t("home.topLosers")}</Text>
              <Text style={styles.moverName} numberOfLines={1}>{loser ? hn(loser.name, loser.name_hi) : "—"}</Text>
            </View>
            <Text style={[styles.moverPct, { color: colors.priceDown }]}>{loser ? `${loser.change_pct}%` : "—"}</Text>
          </View>
        </View>

        {/* Market Summary */}
        <View testID="market-summary-card" style={[styles.card, styles.summaryCard]}>
          <View style={styles.rowBetween}>
            <View style={styles.rowGap}>
              <Feather name="zap" size={16} color={colors.brand} />
              <Text style={styles.cardTitle}>{t("home.aiSummary")}</Text>
            </View>
            {data.insights ? (
              <Pressable testID="market-summary-read-more" onPress={() => router.push(`/analysis/${data.insights.commodity.id}`)} hitSlop={8}>
                <Text style={styles.link}>{t("home.readFull")} →</Text>
              </Pressable>
            ) : null}
          </View>
          <Text style={styles.body}>{data.summary.body}</Text>
        </View>

        {/* Market Insights */}
        {data.insights ? (
          <>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>{p("Market Insights")}</Text>
              <Pressable testID="insights-view-all" onPress={() => router.push(`/commodity/${data.insights.commodity.id}`)} hitSlop={8}>
                <Text style={styles.link}>{t("home.viewAll")} →</Text>
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll} testID="insights-row">
              <View style={[styles.insightCard, { backgroundColor: colors.brandTint }]}>
                <Text style={styles.insightKicker}>{p("Price Trend (7 days)")}</Text>
                <Text style={styles.insightSub}>{hn(data.insights.commodity.name, data.insights.commodity.name_hi)}</Text>
                <Sparkline values={data.insights.price_trend_series} width={132} height={40} positive={(data.insights.price_trend_pct ?? 0) >= 0} />
                <Text style={[styles.insightValue, { color: (data.insights.price_trend_pct ?? 0) >= 0 ? colors.priceUp : colors.priceDown }]}>
                  {data.insights.price_trend_pct > 0 ? "+" : ""}{data.insights.price_trend_pct}%
                </Text>
              </View>
              <View style={[styles.insightCard, { backgroundColor: colors.goldTint }]}>
                <Text style={styles.insightKicker}>{p("Arrivals (Today)")}</Text>
                <Text style={styles.insightSub}>{data.insights.market_name} Mandi</Text>
                <Text style={styles.insightBig}>{Math.round(data.insights.arrivals_today ?? 0).toLocaleString("en-IN")}</Text>
                <Text style={styles.insightSub}>{p("Bags")}</Text>
                <Text style={[styles.insightValue, { color: (data.insights.arrivals_change_pct ?? 0) >= 0 ? colors.priceUp : colors.priceDown }]}>
                  {data.insights.arrivals_change_pct}%
                </Text>
              </View>
              <View style={[styles.insightCard, { backgroundColor: colors.surfaceMuted }]}>
                <Text style={styles.insightKicker}>{p("Trend Signal")}</Text>
                <Text style={styles.insightSub}>{hn(data.insights.commodity.name, data.insights.commodity.name_hi)}</Text>
                <Text style={[styles.insightBig, { color: trendColor(data.insights.outlook) }]}>
                  {p(TREND_LABEL[data.insights.outlook] ?? "No signal")}
                </Text>
                <Text style={styles.insightSub}>{p("From observed price momentum")}</Text>
              </View>
            </ScrollView>
          </>
        ) : null}

        {/* Market News */}
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>{p("Market News")}</Text>
          <Pressable testID="market-news-view-all" onPress={() => router.push("/news")} hitSlop={8}>
            <Text style={styles.link}>{t("home.viewAll")} →</Text>
          </Pressable>
        </View>
        <View style={styles.listCard}>
          {data.news.map((item: any, index: number) => (
            <Pressable
              key={item.id}
              testID={`market-news-${item.id}`}
              onPress={() => router.push(`/news/${item.id}`)}
              style={[styles.newsRow, index < data.news.length - 1 && styles.newsBorder]}
            >
              <View style={styles.newsMeta}>
                <Text style={styles.newsHeadline}>{lang === "hi" && item.headline_hi ? item.headline_hi : item.headline}</Text>
                <View style={styles.rowGap}>
                  {item.category ? (
                    <View style={styles.newsTag}><Text style={styles.newsTagText}>{item.category}</Text></View>
                  ) : null}
                  <Text style={styles.newsSource}>{item.source_name}</Text>
                </View>
              </View>
              <Feather name="chevron-right" size={18} color={colors.textMuted} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, backgroundColor: colors.surface },
  muted: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary },
  header: { backgroundColor: colors.surfaceCard, borderBottomWidth: 1, borderBottomColor: colors.divider, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  headerRow: { flexDirection: "row", alignItems: "flex-start" },
  headerTexts: { flex: 1 },
  title: { fontFamily: fonts.extrabold, fontSize: 28, color: colors.text },
  subtitle: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary },
  liveRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: spacing.sm },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.brandLight },
  liveText: { fontFamily: fonts.medium, fontSize: 11, color: colors.textSecondary },
  content: { paddingTop: spacing.lg, gap: spacing.lg },
  sectionHead: { paddingHorizontal: spacing.lg, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionKicker: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1, color: colors.brand },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  link: { fontFamily: fonts.semibold, fontSize: 13, color: colors.brand },
  hScroll: { paddingHorizontal: spacing.lg, gap: spacing.md },
  pressed: { opacity: 0.88 },
  pulseCard: { width: 164, backgroundColor: colors.surfaceCard, borderRadius: radius.md, padding: spacing.sm, gap: 2, ...shadow.card },
  pulseImage: { width: 148, height: 88, marginBottom: spacing.sm },
  pulseName: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  pulsePrice: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.text },
  unit: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  pulseChange: { fontFamily: fonts.semibold, fontSize: 12 },
  card: { marginHorizontal: spacing.lg, backgroundColor: colors.surfaceCard, borderRadius: radius.md, padding: spacing.lg, gap: spacing.sm, ...shadow.card },
  moversCard: { gap: spacing.md },
  moverHalf: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  moverIcon: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  moverTexts: { flex: 1 },
  moverKicker: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textSecondary },
  moverName: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  moverPct: { fontFamily: fonts.bold, fontSize: 14 },
  moverDivider: { height: 1, backgroundColor: colors.divider },
  summaryCard: { backgroundColor: colors.brandTint },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  rowGap: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  cardTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.brand },
  body: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.text },
  insightCard: { width: 158, borderRadius: radius.md, padding: spacing.md, gap: 3 },
  insightKicker: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  insightSub: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  insightBig: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.text, marginTop: 2 },
  insightValue: { fontFamily: fonts.bold, fontSize: 14, marginTop: 2 },
  listCard: { marginHorizontal: spacing.lg, backgroundColor: colors.surfaceCard, borderRadius: radius.md, ...shadow.card },
  newsRow: { flexDirection: "row", gap: spacing.md, padding: spacing.md },
  newsBorder: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  newsMeta: { flex: 1, gap: 6 },
  newsHeadline: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: colors.text },
  newsTag: { backgroundColor: colors.brandTint, borderRadius: radius.sm, paddingVertical: 3, paddingHorizontal: 8 },
  newsTagText: { fontFamily: fonts.semibold, fontSize: 10, color: colors.brand },
  newsSource: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted },
  emptyTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text, textAlign: "center" },
  emptyBody: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary, textAlign: "center" },
});
