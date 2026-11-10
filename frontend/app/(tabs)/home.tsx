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
import { Sparkline } from "@/src/components/Sparkline";
import { useToast } from "@/src/components/Toast";
import { useI18n, type TKey } from "@/src/i18n";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

type Snapshot = {
  id: string;
  slug: string;
  name: string;
  name_hi: string | null;
  category: string;
  photo_url: string | null;
  reference_market: string | null;
  has_data: boolean;
  price: number | null;
  change: number | null;
  change_pct: number | null;
  arrivals: number | null;
  sparkline: number[];
  trend: string;
  last_updated: string | null;
};

type HomePayload = {
  pulse: {
    headline: string;
    watchlist_up: number;
    watchlist_down: number;
    updates_count: number;
    market_positive_pct: number;
    outlook: { id: string; name: string; name_hi?: string | null; trend: string; slug: string }[];
  };
  snapshot: Snapshot[];
  summary: { available: boolean; headline: string; body: string };
  movers: { gainers: Snapshot[]; losers: Snapshot[] };
  explore: Snapshot[];
  last_updated: string | null;
};

const money = (value: number | null) =>
  value === null ? "—" : `₹${Math.round(value).toLocaleString("en-IN")}`;

const trendKey = (trend: string): TKey =>
  trend === "bullish"
    ? "trend.bullish"
    : trend === "bearish"
      ? "trend.bearish"
      : trend === "neutral"
        ? "trend.neutral"
        : "trend.unavailable";

const trendColor = (trend: string) =>
  trend === "bullish" ? colors.priceUp : trend === "bearish" ? colors.priceDown : colors.gold;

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

  const toggleWatch = async (commodity: Snapshot) => {
    try {
      await api(`/watchlist/${commodity.id}`, { method: "POST", auth: true });
      toast.show(`${commodity.name} added to your watchlist`, "success");
      load(true);
    } catch (e: any) {
      toast.show(e?.message ?? t("common.error"), "error");
    }
  };

  const label = (item: { name: string; name_hi?: string | null }) =>
    lang === "hi" && item.name_hi ? item.name_hi : item.name;

  return (
    <View style={styles.root}>
      <AppHeader />

      {loading ? (
        <View testID="home-loading" style={styles.center}>
          <ActivityIndicator color={colors.brand} />
          <Text style={styles.muted}>{t("common.loading")}</Text>
        </View>
      ) : failed || !data ? (
        <View testID="home-error" style={styles.center}>
          <Feather name="wifi-off" size={22} color={colors.error} />
          <Text style={styles.muted}>{t("common.error")}</Text>
          <AppButton testID="home-retry" label={t("common.retry")} onPress={() => load()} />
        </View>
      ) : (
        <ScrollView
          testID="home-screen"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load(true)}
              tintColor={colors.brand}
            />
          }
        >
          {/* --- Market Pulse (AI Market Brief) --- */}
          <View testID="market-pulse-card" style={styles.pulseCard}>
            <View style={styles.pulseMain}>
              <Text style={styles.pulseKicker}>{t("home.pulseTitle")}</Text>
              <Text testID="market-pulse-headline" style={styles.pulseHeadline}>
                {data.pulse.headline}
              </Text>

              <View style={styles.statRow}>
                <Stat
                  icon="trending-up"
                  tone={colors.priceUp}
                  value={String(data.pulse.watchlist_up)}
                  label={t("home.watchUp")}
                  testID="pulse-stat-up"
                />
                <Stat
                  icon="trending-down"
                  tone={colors.priceDown}
                  value={String(data.pulse.watchlist_down)}
                  label={t("home.watchDown")}
                  testID="pulse-stat-down"
                />
                <Stat
                  icon="file-text"
                  tone={colors.gold}
                  value={String(data.pulse.updates_count)}
                  label={t("home.keyUpdates")}
                  testID="pulse-stat-updates"
                />
                <Stat
                  icon="pie-chart"
                  tone={colors.brand}
                  value={`${data.pulse.market_positive_pct}%`}
                  label={t("home.marketPositive")}
                  testID="pulse-stat-positive"
                />
              </View>

              <AppButton
                testID="pulse-view-market"
                label={t("home.viewMarket")}
                onPress={() => router.push("/market")}
                trailingIcon="arrow-right"
                style={styles.pulseCta}
              />
            </View>

            {data.pulse.outlook.length ? (
              <View testID="pulse-outlook" style={styles.outlookCard}>
                {data.pulse.outlook.map((item) => (
                  <View key={item.id} style={styles.outlookRow}>
                    <Feather name="feather" size={15} color={colors.brand} />
                    <View style={styles.outlookMeta}>
                      <Text style={styles.outlookName} numberOfLines={1}>
                        {label(item)}
                      </Text>
                      <Text style={[styles.outlookTrend, { color: trendColor(item.trend) }]}>
                        {t(trendKey(item.trend))}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
          </View>

          {/* --- Market Snapshot (watchlist) --- */}
          <SectionHeader
            icon="bar-chart"
            title={t("home.snapshotTitle")}
            suffix={t("home.watchlistSuffix")}
            actionLabel={t("home.viewAll")}
            onAction={() => router.push("/market")}
            testID="snapshot-header"
          />

          {data.snapshot.length === 0 ? (
            <View testID="snapshot-empty" style={styles.emptyCard}>
              <Feather name="star" size={20} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>{t("home.emptyWatchlist")}</Text>
              <Text style={styles.emptyBody}>{t("home.emptyWatchlistCta")}</Text>
            </View>
          ) : (
            <>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hScroll}
                testID="snapshot-row"
              >
                {data.snapshot.map((item) => {
                  const positive = (item.change_pct ?? 0) >= 0;
                  return (
                    <Pressable
                      key={item.id}
                      testID={`snapshot-${item.slug}`}
                      onPress={() => router.push(`/commodity/${item.id}`)}
                      style={({ pressed }) => [styles.snapCard, pressed && styles.pressed]}
                    >
                      <View style={styles.snapTop}>
                        <CommodityThumb
                          photoUrl={item.photo_url}
                          category={item.category}
                          name={item.name}
                          size={40}
                        />
                        <View style={styles.snapMeta}>
                          <Text style={styles.snapName} numberOfLines={1}>
                            {label(item)}
                          </Text>
                          <Text style={styles.snapSub} numberOfLines={1}>
                            {item.reference_market ?? "—"}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.snapPrice}>{money(item.price)}</Text>
                      <View style={styles.snapChangeRow}>
                        <Text
                          style={[
                            styles.snapChange,
                            { color: positive ? colors.priceUp : colors.priceDown },
                          ]}
                        >
                          {positive ? "+" : ""}
                          {item.change} ({item.change_pct}%)
                        </Text>
                        <Feather
                          name={positive ? "arrow-up-right" : "arrow-down-right"}
                          size={13}
                          color={positive ? colors.priceUp : colors.priceDown}
                        />
                      </View>
                      <Sparkline values={item.sparkline} width={148} height={40} positive={positive} />
                    </Pressable>
                  );
                })}
              </ScrollView>
              <View style={styles.swipeRow}>
                <Text style={styles.swipeText}>← {t("home.swipeMore")} →</Text>
                {data.last_updated ? (
                  <Text style={styles.swipeText}>
                    {t("home.pricesUpdated")}: {data.last_updated}
                  </Text>
                ) : null}
              </View>
            </>
          )}

          {/* --- Market Summary + Movers --- */}
          <View style={styles.summaryRow}>
            <View testID="market-summary-card" style={styles.summaryCard}>
              <View style={styles.summaryHead}>
                <View style={styles.aiBadge}>
                  <Text style={styles.aiBadgeText}>AI</Text>
                </View>
                <Text style={styles.summaryTitle}>{t("home.aiSummary")}</Text>
              </View>
              <Text style={styles.summaryBody}>{data.summary.body}</Text>
              <AppButton
                testID="summary-read-full"
                label={t("home.readFull")}
                variant="outline"
                trailingIcon="arrow-right"
                onPress={() => {
                  const lead = data.snapshot[0] ?? data.explore[0];
                  if (lead) router.push(`/analysis/${lead.id}`);
                  else toast.show(t("home.summaryPending"));
                }}
                style={styles.summaryCta}
              />
            </View>

            <View style={styles.moversColumn}>
              <MoversCard
                testID="top-gainers-card"
                title={t("home.topGainers")}
                icon="trending-up"
                tone={colors.priceUp}
                items={data.movers.gainers}
                onPress={() => router.push("/market")}
              />
              <MoversCard
                testID="top-losers-card"
                title={t("home.topLosers")}
                icon="trending-down"
                tone={colors.priceDown}
                items={data.movers.losers}
                onPress={() => router.push("/market")}
              />
            </View>
          </View>

          {/* --- Explore Commodities --- */}
          <SectionHeader
            icon="compass"
            title={t("home.explore")}
            subtitle={t("home.exploreSub")}
            actionLabel={t("home.viewAll")}
            onAction={() => router.push("/commodities")}
            testID="explore-header"
          />

          {data.explore.length === 0 ? (
            <View testID="explore-empty" style={styles.emptyCard}>
              <Feather name="check-circle" size={20} color={colors.success} />
              <Text style={styles.emptyTitle}>All tracked commodities are in your watchlist</Text>
            </View>
          ) : (
            <>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hScroll}
                testID="explore-row"
              >
                {data.explore.map((item) => {
                  const positive = (item.change_pct ?? 0) >= 0;
                  return (
                    <Pressable
                      key={item.id}
                      testID={`explore-${item.slug}`}
                      onPress={() => router.push(`/commodity/${item.id}`)}
                      style={styles.exploreCard}
                    >
                      <CommodityThumb
                        photoUrl={item.photo_url}
                        category={item.category}
                        name={item.name}
                        size={124}
                        rounded="card"
                        style={styles.exploreImage}
                      />
                      <Pressable
                        testID={`explore-star-${item.slug}`}
                        accessibilityRole="button"
                        onPress={() => toggleWatch(item)}
                        style={styles.starButton}
                        hitSlop={8}
                      >
                        <Feather name="star" size={15} color={colors.brand} />
                      </Pressable>
                      <Text style={styles.exploreName} numberOfLines={1}>
                        {label(item)}
                      </Text>
                      <Text style={styles.exploreSub} numberOfLines={1}>
                        {item.reference_market ?? "—"}
                      </Text>
                      <Text style={styles.explorePrice}>{money(item.price)}</Text>
                      <Text
                        style={[
                          styles.exploreChange,
                          { color: positive ? colors.priceUp : colors.priceDown },
                        ]}
                      >
                        {positive ? "+" : ""}
                        {item.change} ({item.change_pct}%)
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <Text style={[styles.swipeText, styles.centerText]}>
                ← {t("home.exploreSwipe")} →
              </Text>
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

function Stat({
  icon,
  tone,
  value,
  label,
  testID,
}: {
  icon: keyof typeof Feather.glyphMap;
  tone: string;
  value: string;
  label: string;
  testID: string;
}) {
  return (
    <View testID={testID} style={styles.stat}>
      <View style={styles.statTop}>
        <Feather name={icon} size={15} color={tone} />
        <Text style={styles.statValue}>{value}</Text>
      </View>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function SectionHeader({
  icon,
  title,
  suffix,
  subtitle,
  actionLabel,
  onAction,
  testID,
}: {
  icon: keyof typeof Feather.glyphMap;
  title: string;
  suffix?: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  testID: string;
}) {
  return (
    <View testID={testID} style={styles.sectionHeader}>
      <View style={styles.sectionTitleWrap}>
        <Feather name={icon} size={18} color={colors.brand} />
        <View style={styles.sectionTexts}>
          <Text style={styles.sectionTitle} numberOfLines={1}>
            {title} {suffix ? <Text style={styles.sectionSuffix}>{suffix}</Text> : null}
          </Text>
          {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
        </View>
      </View>
      {actionLabel && onAction ? (
        <Pressable testID={`${testID}-action`} onPress={onAction} hitSlop={8}>
          <Text style={styles.sectionAction}>{actionLabel} →</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function MoversCard({
  title,
  icon,
  tone,
  items,
  onPress,
  testID,
}: {
  title: string;
  icon: keyof typeof Feather.glyphMap;
  tone: string;
  items: Snapshot[];
  onPress: () => void;
  testID: string;
}) {
  const { lang } = useI18n();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [styles.moverCard, pressed && styles.pressed]}
    >
      <View style={styles.moverHead}>
        <Feather name={icon} size={15} color={tone} />
        <Text style={[styles.moverTitle, { color: tone }]}>{title}</Text>
      </View>
      {items.length === 0 ? (
        <Text style={styles.moverEmpty}>—</Text>
      ) : (
        items.map((item) => (
          <View key={item.id} style={styles.moverRow}>
            <Text style={styles.moverName} numberOfLines={1}>
              {lang === "hi" && item.name_hi ? item.name_hi : item.name}
            </Text>
            <Text style={[styles.moverPct, { color: tone }]}>
              {(item.change_pct ?? 0) > 0 ? "+" : ""}
              {item.change_pct}%
            </Text>
          </View>
        ))
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.xl },
  muted: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary, textAlign: "center" },
  content: { paddingTop: spacing.lg, gap: spacing.lg },

  pulseCard: {
    marginHorizontal: spacing.lg,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.lg,
    ...shadow.card,
  },
  pulseMain: { gap: spacing.md },
  pulseKicker: {
    fontFamily: fonts.bold,
    fontSize: 11,
    letterSpacing: 1,
    color: colors.brand,
  },
  pulseHeadline: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 28, color: colors.text },
  statRow: { flexDirection: "row", gap: spacing.md },
  stat: { flex: 1, gap: 2 },
  statTop: { flexDirection: "row", alignItems: "center", gap: 4 },
  statValue: { fontFamily: fonts.bold, fontSize: 18, color: colors.text },
  statLabel: { fontFamily: fonts.medium, fontSize: 10, lineHeight: 13, color: colors.textSecondary },
  pulseCta: { alignSelf: "flex-start", paddingHorizontal: spacing.xl, minWidth: 176 },
  outlookCard: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.sm,
    padding: spacing.md,
    gap: spacing.md,
  },
  outlookRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  outlookMeta: { flex: 1 },
  outlookName: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  outlookTrend: { fontFamily: fonts.semibold, fontSize: 12, marginTop: 1 },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  sectionTitleWrap: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  sectionTexts: { flex: 1 },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.brand },
  sectionSuffix: { fontFamily: fonts.medium, fontSize: 13, color: colors.textSecondary },
  sectionSubtitle: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  sectionAction: { fontFamily: fonts.semibold, fontSize: 13, color: colors.brand },

  hScroll: { paddingHorizontal: spacing.lg, gap: spacing.md },
  pressed: { opacity: 0.88 },
  snapCard: {
    width: 176,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
    ...shadow.card,
  },
  snapTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  snapMeta: { flex: 1 },
  snapName: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  snapSub: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  snapPrice: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.text },
  snapChangeRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  snapChange: { fontFamily: fonts.semibold, fontSize: 12 },
  swipeRow: {
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  swipeText: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted },
  centerText: { textAlign: "center" },

  summaryRow: { paddingHorizontal: spacing.lg, gap: spacing.md },
  summaryCard: {
    backgroundColor: colors.brandTint,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
  },
  summaryHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  aiBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
  },
  aiBadgeText: { fontFamily: fonts.extrabold, fontSize: 11, color: colors.brand },
  summaryTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.brand },
  summaryBody: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.text },
  summaryCta: { alignSelf: "flex-start", minWidth: 200, height: 48 },
  moversColumn: { gap: spacing.md },
  moverCard: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.sm,
    ...shadow.card,
  },
  moverHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  moverTitle: { fontFamily: fonts.bold, fontSize: 14 },
  moverRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  moverName: { flex: 1, fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  moverPct: { fontFamily: fonts.semibold, fontSize: 13 },
  moverEmpty: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },

  exploreCard: {
    width: 148,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: 2,
    ...shadow.card,
  },
  exploreImage: { width: "100%", height: 104, marginBottom: spacing.sm },
  starButton: {
    position: "absolute",
    top: spacing.md,
    right: spacing.md,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  exploreName: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  exploreSub: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  explorePrice: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.text, marginTop: 2 },
  exploreChange: { fontFamily: fonts.semibold, fontSize: 12 },

  emptyCard: {
    marginHorizontal: spacing.lg,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.sm,
    ...shadow.card,
  },
  emptyTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text, textAlign: "center" },
  emptyBody: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary, textAlign: "center" },
});
