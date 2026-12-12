import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { placeName } from "@/src/utils/places";
import { Feather, Ionicons } from "@/src/ui/icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, mediaUrl } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { PriceChart, type ChartPoint } from "@/src/components/PriceChart";
import { useToast } from "@/src/components/Toast";
import { useAuth } from "@/src/context/AuthContext";
import { useI18n } from "@/src/i18n";
import { ScalePage, useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, radius, shadow, spacing, type } from "@/src/theme/tokens";
import { DeltaPill } from "@/src/ui/DeltaPill";

type Tab = "overview" | "intelligence" | "guide";
type Unit = "quintal" | "ton";

type ExportPrice = {
  product: string;
  basis: "FAS" | "FOR";
  unit: string;
  port: string | null;
  price: number | null;
  change_week_pct: number | null;
  change_month_pct: number | null;
  change_year_pct: number | null;
  as_of: string;
  source: string;
};

type Future = {
  contract: string;
  close: number;
  change: number | null;
  observed_on: string;
  source: string;
};

type Mandi = {
  market_name: string;
  state: string | null;
  price: number | null;
  yesterday_price: number | null;
  change_pct: number | null;
  arrivals: number | null;
  arrivals_unit: "bags" | "quintal" | "ton" | null;
  grades?: { grade: string; price: number; change_pct: number | null }[];
};

type MarketPayload = {
  id: string;
  slug: string;
  name: string;
  name_hi: string | null;
  category: string;
  photo_url: string | null;
  price: number | null;
  change_pct: number | null;
  in_watchlist: boolean;
  period: string;
  available_periods: string[];
  chart: ChartPoint[];
  mandis: Mandi[];
  export_prices?: ExportPrice[];
  futures?: Future[];
  price_unit?: Unit;
  stats: {
    period_high: number | null;
    period_low: number | null;
    period_average: number | null;
    period_change_pct: number | null;
  };
};

type Factor = {
  key: string;
  label: string;
  signal: "bullish" | "bearish" | "neutral" | "context" | "unavailable";
  detail: string;
};

type AnalysisPayload = {
  available: boolean;
  message?: string;
  summary?: {
    available: boolean;
    headline?: string;
    body?: string;
    generated_at?: string;
    source?: string;
  };
  factors: Factor[];
  outlook: {
    direction: string;
    basis?: string;
    as_of?: string | null;
    observed_range?: { low: number | null; high: number | null };
    days_of_history?: number;
  };
  watch_next: { key: string; label: string }[];
  ai_commentary?: { available: boolean; reason?: string; commentary?: string };
  disclaimer?: string;
};

type GuidePayload = {
  about?: string;
  botanical_name?: string;
  family?: string;
  origin?: string;
  major_producers?: string[];
  highlights?: string[];
  quick_facts?: Record<string, string>;
  cultivation?: Record<string, string>;
  uses?: { title?: string | null; detail?: string | null }[];
  grades?: { id: string; grade_name: string; description?: string; colour?: string }[];
  varieties?: { name: string; qualifier?: string | null; description?: string | null; use?: string | null; photo_url?: string | null }[];
  cultivar_groups?: CultivarGroup[];
  storage?: string[];
  trade_export?: { available: boolean; reason?: string; hsn_heading?: string };
  nutrition?: { available: boolean; reason?: string };
  reference?: GuideReference | null;
};

type GuideShare = { state?: string; country?: string; share_pct: number };
type CultivarGroup = { label?: string | null; codes: string[]; notes: string[] };
type SpecBlock =
  | { kind: "table"; title?: string | null; columns: string[]; rows: { label: string; qualifier?: string | null; values: string[] }[]; notes: string[] }
  | { kind: "list"; label?: string | null; items: string[] };
type GuideReference = {
  local_name?: string;
  hs_code?: string;
  futures?: string;
  benchmark_markets?: { market: string; state?: string; note?: string }[];
  grade_specs?: SpecBlock[];
  producing_regions?: string;
  top_states?: GuideShare[];
  top_states_basis?: string;
  top_states_confidence?: string;
  top_countries?: GuideShare[];
  top_countries_basis?: string;
  top_countries_confidence?: string;
  calendar?: { season?: string; sowing?: string; harvesting?: string; arrivals?: string };
};

const money = (value: number | null | undefined, unit: Unit = "quintal", already: Unit = "quintal") => {
  if (value === null || value === undefined) return "—";
  const scaled = unit === "ton" && already !== "ton" ? value * 10 : value;
  return `₹${Math.round(scaled).toLocaleString("en-IN")}`;
};

const STATE_SHORT: Record<string, string> = {
  Rajasthan: "Raj.",
  Gujarat: "Guj.",
  "Madhya Pradesh": "MP",
  Maharashtra: "Mah.",
  Karnataka: "Kar.",
  "Tamil Nadu": "TN",
  "Uttar Pradesh": "UP",
  "Andhra Pradesh": "AP",
  Telangana: "Tel.",
  Punjab: "Pun.",
  Haryana: "Har.",
  Bihar: "Bih.",
  "West Bengal": "WB",
  Odisha: "Odi.",
  Kerala: "Ker.",
  Assam: "Ass.",
  Delhi: "Del.",
};
const shortState = (state: string | null) =>
  state ? STATE_SHORT[state] ?? `${state.slice(0, 3)}.` : "";

const FACTOR_ICON: Record<string, React.ComponentProps<typeof Ionicons>["name"]> = {
  price: "trending-up-outline",
  position: "swap-vertical-outline",
  arrivals: "cube-outline",
  supply: "cube-outline",
  demand: "cart-outline",
  weather: "cloud-outline",
  export: "boat-outline",
  global: "globe-outline",
  policy: "business-outline",
};

const titleCase = (key: string) =>
  key.replace(/_/g, " ").replace(/^\w/, (ch) => ch.toUpperCase());

function CommodityDetailScreen() {
  const styles = useScaledStyles(baseStyles);
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { t, lang } = useI18n();

  const [active, setActive] = useState<Tab>(
    tab === "intelligence" || tab === "guide" ? (tab as Tab) : "overview",
  );
  const [period, setPeriod] = useState("3M");
  const [rawUnit, setUnit] = useState<Unit>("quintal");

  const [market, setMarket] = useState<MarketPayload | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisPayload | null>(null);
  const [guide, setGuide] = useState<GuidePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [openGrades, setOpenGrades] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const loadMarket = useCallback(async () => {
    setFailed(false);
    try {
      setMarket(
        await api<MarketPayload>(`/commodities/${id}/market?period=${period}`, { auth: true }),
      );
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [id, period]);

  // The tab stack reuses this screen when a trader opens a different commodity, so state from the
  // previous one (open tab, cached analysis and guide, period) must not carry over.
  useEffect(() => {
    setActive(tab === "intelligence" || tab === "guide" ? (tab as Tab) : "overview");
    setAnalysis(null);
    setGuide(null);
    setMarket(null);
    setPeriod("3M");
    setLoading(true);
  }, [id, tab]);

  useEffect(() => {
    loadMarket();
  }, [loadMarket]);

  // The other two tabs fetch only once, and only if the trader opens them.
  useEffect(() => {
    if (active === "intelligence" && !analysis) {
      api<AnalysisPayload>(`/commodities/${id}/analysis`, { auth: true })
        .then(setAnalysis)
        .catch(() => toast.show(t("common.error"), "error"));
    }
    if (active === "guide" && !guide) {
      api<GuidePayload>(`/commodities/${id}/encyclopedia`, { auth: true })
        .then(setGuide)
        .catch(() => toast.show(t("common.error"), "error"));
    }
  }, [active, analysis, guide, id, t, toast]);

  const toggleWatch = async () => {
    if (!market) return;
    try {
      await api(`/watchlist/${id}`, {
        method: market.in_watchlist ? "DELETE" : "POST",
        auth: true,
      });
      setMarket({ ...market, in_watchlist: !market.in_watchlist });
    } catch (e: any) {
      toast.show(e?.message ?? t("common.error"), "error");
    }
  };

  if (loading) {
    return (
      <View testID="commodity-loading" style={[styles.root, styles.center]}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  if (failed || !market) {
    return (
      <View testID="commodity-error" style={[styles.root, styles.center]}>
        <Feather name="wifi-off" size={24} color={colors.error} />
        <Text style={styles.muted}>{t("common.error")}</Text>
        <AppButton testID="commodity-retry" label={t("common.retry")} onPress={loadMarket} />
      </View>
    );
  }

  const name = lang === "hi" && market.name_hi ? market.name_hi : market.name;
  const perTon = market.price_unit === "ton";
  const unit: Unit = perTon ? "ton" : rawUnit;
  const already: Unit = perTon ? "ton" : "quintal";
  const byPlant = market.category === "meals" || market.category === "oils";
  const unitLabel = unit === "ton" ? "₹/Ton" : "₹/Quintal";

  return (
    <View style={styles.root}>
      <View style={[styles.titleBlock, { paddingTop: insets.top + 8 }]}>
        <Pressable
          testID="commodity-back"
          accessibilityRole="button"
          accessibilityLabel={t("common.back")}
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.backButton}
        >
          <Feather name="arrow-left" size={22} color={colors.text} />
        </Pressable>
        <CommodityThumb
          photoUrl={market.photo_url}
          slug={market.slug}
          category={market.category}
          name={market.name}
          size={56}
        />
        <View style={styles.headerNames}>
          <Text style={styles.headerName} numberOfLines={1}>
            {name}
          </Text>
          <View style={styles.headerSubRow}>
            <Text style={styles.headerSub} numberOfLines={1}>
              {market.category}
            </Text>
            {market.name_hi ? (
              <>
                <Text style={styles.headerDot}>•</Text>
                <Text style={styles.headerSub} numberOfLines={1}>
                  {market.name_hi}
                </Text>
              </>
            ) : null}
          </View>
        </View>
        <Pressable
          testID="commodity-bookmark"
          accessibilityRole="button"
          accessibilityState={{ selected: market.in_watchlist }}
          onPress={toggleWatch}
          style={styles.iconButton}
        >
          <Ionicons
            name={market.in_watchlist ? "bookmark" : "bookmark-outline"}
            size={22}
            color={colors.upInk}
          />
        </Pressable>
        <Pressable
          testID="commodity-share"
          accessibilityRole="button"
          accessibilityLabel={t("common.share")}
          onPress={() => Share.share({ message: `${market.name} — ${money(market.price, unit, already)}/${unit}` })}
          style={styles.iconButton}
        >
          <Feather name="share-2" size={20} color={colors.text} />
        </Pressable>
      </View>

      <View style={styles.tabStrip}>
        {(
          [
            ["overview", t("detail.tabOverview"), "grid-outline"],
            ["intelligence", t("detail.tabIntelligence"), "analytics-outline"],
            ["guide", t("detail.tabGuide"), "book-outline"],
          ] as [Tab, string, React.ComponentProps<typeof Ionicons>["name"]][]
        ).map(([key, title, icon]) => {
          const on = active === key;
          return (
            <Pressable
              key={key}
              testID={`commodity-tab-${key}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => setActive(key)}
              style={[styles.tab, on && styles.tabActive]}
            >
              <Ionicons name={icon} size={20} color={on ? colors.onBrand : colors.upInk} />
              <Text style={[styles.tabText, on && styles.tabTextActive]} numberOfLines={1}>
                {title}
              </Text>
                          </Pressable>
          );
        })}
      </View>

      <ScrollView
        testID="commodity-screen"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        {active === "overview" ? (
          <>
            <View style={styles.card}>
              <View style={styles.cardHead}>
                <View style={styles.titleWithIcon}>
                  <Text style={styles.cardTitle}>{t("detail.pricesArrivals")}</Text>
                  <Feather name="info" size={14} color={colors.textSecondary} />
                </View>
                <Text style={styles.cardUnit}>{unitLabel.replace("/", " / ")}</Text>
              </View>

              <View style={styles.tableHead}>
                <Text style={styles.th}>{byPlant ? t("detail.plant") : t("detail.market")}</Text>
                <Text style={styles.th}>{t("detail.today")}</Text>
              </View>
              {market.mandis.map((mandi) => {
                const up = (mandi.change_pct ?? 0) > 0;
                const down = (mandi.change_pct ?? 0) < 0;
                const tone = up ? colors.upInk : down ? colors.downInk : colors.textMuted;
                return (
                  <View key={mandi.market_name} testID={`mandi-${mandi.market_name}`} style={styles.mrow}>
                    <View style={styles.mtop}>
                      <View style={styles.marketCell}>
                        <Ionicons name="location-outline" size={15} color={colors.upInk} />
                        <Text style={styles.mName} numberOfLines={1}>
                          {placeName(mandi.market_name, lang)}
                        </Text>
                        {mandi.state && mandi.state !== mandi.market_name ? (
                          <Text style={styles.mState} numberOfLines={1}>
                            {placeName(mandi.state, lang)}
                          </Text>
                        ) : null}
                      </View>
                      <Text style={styles.mPrice} numberOfLines={1}>
                        {money(mandi.price, unit, already)}
                      </Text>
                    </View>
                    <View style={styles.mbottom}>
                      <View style={styles.arrPill}>
                        <Ionicons name="cube-outline" size={13} color={colors.upInk} />
                        <Text style={styles.arrText} numberOfLines={1}>
                          {mandi.arrivals === null || !mandi.arrivals_unit
                            ? "—"
                            : `${Math.round(mandi.arrivals).toLocaleString("en-IN")} ${t(`measure.${mandi.arrivals_unit}` as any)}`}
                        </Text>
                      </View>
                      <Text style={styles.mYest} numberOfLines={1}>
                        {t("detail.yesterday")} {money(mandi.yesterday_price, unit, already)}
                      </Text>
                      <View style={[styles.chg, { backgroundColor: up ? colors.upTint : down ? colors.downTint : colors.surfaceMuted }]}>
                        <Text style={[styles.chgText, { color: tone }]} numberOfLines={1}>
                          {mandi.change_pct === null
                            ? "—"
                            : `${up ? "+" : down ? "−" : ""}${
                                mandi.price !== null && mandi.yesterday_price !== null
                                  ? `₹${Math.abs(Math.round(mandi.price - mandi.yesterday_price)).toLocaleString("en-IN")} (`
                                  : "("
                              }${Math.abs(mandi.change_pct).toFixed(2)}%)${up ? " ↗" : down ? " ↘" : ""}`}
                        </Text>
                      </View>
                    </View>
                    {mandi.grades && mandi.grades.length > 1 ? (
                      <>
                        <Pressable
                          testID={`grades-toggle-${mandi.market_name}`}
                          accessibilityRole="button"
                          onPress={() => setOpenGrades(openGrades === mandi.market_name ? null : mandi.market_name)}
                          style={styles.gradeToggle}
                        >
                          <Text style={styles.gradeToggleText}>
                            {openGrades === mandi.market_name ? "Hide" : "See"} {mandi.grades.length} grades
                          </Text>
                          <Ionicons name={openGrades === mandi.market_name ? "chevron-up" : "chevron-down"} size={14} color={colors.brand} />
                        </Pressable>
                        {openGrades === mandi.market_name
                          ? mandi.grades.map((g) => {
                              const gUp = (g.change_pct ?? 0) > 0;
                              const gDown = (g.change_pct ?? 0) < 0;
                              return (
                                <View key={g.grade} testID={`grade-${g.grade}`} style={styles.gRow}>
                                  <Text style={styles.gName} numberOfLines={1}>{g.grade}</Text>
                                  <Text style={[styles.gChg, { color: gUp ? colors.upInk : gDown ? colors.downInk : colors.textMuted }]}>
                                    {g.change_pct === null ? "" : `${gUp ? "+" : gDown ? "−" : ""}${Math.abs(g.change_pct).toFixed(1)}%`}
                                  </Text>
                                  <Text style={styles.gPrice}>{money(g.price, unit, already)}</Text>
                                </View>
                              );
                            })
                          : null}
                      </>
                    ) : null}
                  </View>
                );
              })}
              {(market.futures ?? []).map((row) => {
                const ch = row.change;
                const up = (ch ?? 0) > 0;
                const down = (ch ?? 0) < 0;
                return (
                  <View key={row.contract} testID={`ncdex-${row.contract}`} style={styles.mrow}>
                    <View style={styles.mtop}>
                      <View style={styles.marketCell}>
                        <Ionicons name="trending-up-outline" size={15} color={colors.gold} />
                        <Text style={styles.mName} numberOfLines={1}>NCDEX</Text>
                        <Text style={styles.mState} numberOfLines={1}>{row.contract}</Text>
                      </View>
                      <Text style={styles.mPrice} numberOfLines={1}>{money(row.close, unit, already)}</Text>
                    </View>
                    <View style={styles.mbottom}>
                      <View style={styles.arrPill}>
                        <Text style={styles.arrText} numberOfLines={1}>{t("detail.futures")}</Text>
                      </View>
                      <Text style={styles.mYest} numberOfLines={1}>{row.observed_on}</Text>
                      <View style={[styles.chg, { backgroundColor: up ? colors.upTint : down ? colors.downTint : colors.surfaceMuted }]}>
                        <Text style={[styles.chgText, { color: up ? colors.upInk : down ? colors.downInk : colors.textMuted }]} numberOfLines={1}>
                          {ch === null ? "—" : `${up ? "+" : down ? "−" : ""}₹${Math.abs(Math.round(ch)).toLocaleString("en-IN")}`}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}
              {(market.export_prices ?? []).map((row) => (
                <View key={`${row.basis}-${row.product}`} testID={`export-${row.basis}`} style={styles.mrow}>
                  <View style={styles.mtop}>
                    <View style={styles.marketCell}>
                      <Ionicons name="boat-outline" size={15} color={colors.gold} />
                      <Text style={styles.mName} numberOfLines={1}>
                        {t("detail.export")} {row.basis}
                      </Text>
                      {row.port ? (
                        <Text style={styles.mState} numberOfLines={1}>
                          {placeName(row.port, lang)}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={styles.mPrice} numberOfLines={1}>
                      {row.unit.startsWith("US") ? "US$ " : "₹"}
                      {(row.price ?? 0).toLocaleString("en-IN")} /{t("detail.ton")}
                    </Text>
                  </View>
                  <View style={styles.mbottom}>
                    <View style={styles.arrPill}>
                      <Text style={styles.arrText} numberOfLines={1}>{row.source}</Text>
                    </View>
                    <Text style={styles.mYest} numberOfLines={1}>{row.as_of}</Text>
                    <View style={[styles.chg, { backgroundColor: (row.change_week_pct ?? 0) > 0 ? colors.upTint : (row.change_week_pct ?? 0) < 0 ? colors.downTint : colors.surfaceMuted }]}>
                      <Text style={[styles.chgText, { color: (row.change_week_pct ?? 0) > 0 ? colors.upInk : (row.change_week_pct ?? 0) < 0 ? colors.downInk : colors.textMuted }]} numberOfLines={1}>
                        {row.change_week_pct === null
                          ? "—"
                          : `${row.change_week_pct > 0 ? "+" : row.change_week_pct < 0 ? "−" : ""}${Math.abs(row.change_week_pct).toFixed(2)}%`}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <View style={styles.cardHead}>
                <View style={styles.titleWithIcon}>
                  <Ionicons name="stats-chart" size={17} color={colors.upInk} />
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {t("detail.priceHistory")}
                    <Text style={styles.cardUnit}> ({unitLabel})</Text>
                  </Text>
                </View>
              </View>
              <View style={styles.periodRow}>
                {market.available_periods.map((option) => (
                  <Pressable
                    key={option}
                    testID={`period-${option}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: option === market.period }}
                    onPress={() => setPeriod(option)}
                    style={[styles.period, option === market.period && styles.periodActive]}
                  >
                    <Text
                      style={[
                        styles.periodText,
                        option === market.period && styles.periodTextActive,
                      ]}
                    >
                      {option}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <PriceChart
                unitSuffix={perTon ? "/ton" : "/qtl"}
                testID="commodity-chart"
                points={market.chart}
                valueKey="price"
                positive={(market.stats.period_change_pct ?? 0) >= 0}
              />
              <View style={styles.statRow}>
                <Stat label={`${t("detail.highest")} (${market.period})`} value={money(market.stats.period_high, unit, already)} />
                <Stat label={`${t("detail.lowest")} (${market.period})`} value={money(market.stats.period_low, unit, already)} />
                <Stat label={`${t("detail.average")} (${market.period})`} value={money(market.stats.period_average, unit, already)} />
                <Stat
                  label={`${t("detail.change")} (${market.period})`}
                  value={
                    market.stats.period_change_pct === null
                      ? "—"
                      : `${market.stats.period_change_pct > 0 ? "+" : "−"}${Math.abs(
                          market.stats.period_change_pct,
                        ).toFixed(2)}%`
                  }
                  tone={
                    market.stats.period_change_pct === null
                      ? undefined
                      : market.stats.period_change_pct >= 0
                        ? "up"
                        : "down"
                  }
                />
              </View>
            </View>

            <BrokerageBanner commodity={name} photoUrl={market.photo_url} slug={market.slug} category={market.category} />
          </>
        ) : null}

        {active === "intelligence" ? (
          !analysis ? (
            <ActivityIndicator color={colors.brand} style={styles.tabLoading} />
          ) : (
            <>
              <View
                style={[
                  styles.card,
                  styles.outlookCard,
                  analysis.outlook.direction === "bearish" && styles.outlookCardDown,
                  analysis.outlook.direction === "neutral" && styles.outlookCardFlat,
                ]}
              >
                <Text style={styles.cardTitle}>{t("detail.marketOutlook")}</Text>
                <View style={styles.outlookRow}>
                  <View style={styles.outlookText}>
                    <Text
                      style={[
                        styles.outlookDirection,
                        analysis.outlook.direction === "bearish" && { color: colors.downInk },
                        analysis.outlook.direction === "neutral" && { color: colors.goldInk },
                        analysis.outlook.direction === "unavailable" && { color: colors.textMuted },
                      ]}
                    >
                      {t(`trend.${analysis.outlook.direction}` as any)}
                    </Text>
                    <Text style={styles.outlookBody}>{t("detail.outlookBasis")}</Text>
                  </View>
                  <OutlookArt direction={analysis.outlook.direction} />
                </View>
                {analysis.outlook.basis ? (
                  <Text style={styles.provenance}>{analysis.outlook.basis}</Text>
                ) : null}
                {analysis.outlook.as_of ? (
                  <Text style={styles.provenance} testID="outlook-asof">
                    {t("detail.readingsTo")} {analysis.outlook.as_of}
                  </Text>
                ) : null}
              </View>

              {analysis.ai_commentary?.available && analysis.ai_commentary.commentary ? (
                <View style={styles.card} testID="ai-commentary">
                  <View style={styles.titleWithIcon}>
                    <Ionicons name="sparkles-outline" size={18} color={colors.upInk} />
                    <Text style={styles.cardTitle}>{t("detail.commentary")}</Text>
                  </View>
                  <Text style={styles.outlookBody}>{analysis.ai_commentary.commentary}</Text>
                </View>
              ) : null}

              <View style={styles.card}>
                <Text style={styles.cardTitle}>{t("detail.keyFactors")}</Text>
                {analysis.factors.map((factor, index) => (
                  <View
                    key={factor.key}
                    testID={`factor-${factor.key}`}
                    style={[styles.factorRow, index === 0 && styles.factorRowFirst]}
                  >
                    <View style={styles.factorIcon}>
                      <Ionicons
                        name={FACTOR_ICON[factor.key] ?? "ellipse-outline"}
                        size={20}
                        color={colors.upInk}
                      />
                    </View>
                    <Text style={styles.factorLabel} numberOfLines={3}>
                      {factor.label}
                    </Text>
                    <View style={styles.factorRule} />
                    <Text style={styles.factorDetail}>{factor.detail}</Text>
                    <SignalPill signal={factor.signal} t={t} />
                  </View>
                ))}
              </View>

              <View style={styles.card}>
                <View style={styles.titleWithIcon}>
                  <Ionicons name="trending-up" size={18} color={colors.upInk} />
                  <Text style={styles.cardTitle}>{t("detail.priceForecast")}</Text>
                </View>
                <View style={styles.notice}>
                  <Feather name="info" size={18} color={colors.textMuted} />
                  <Text style={styles.noticeText}>{t("detail.forecastUnavailable")}</Text>
                </View>
              </View>

              {analysis.watch_next.length > 0 ? (
                <View style={[styles.card, styles.riskCard]}>
                  <View style={styles.titleWithIcon}>
                    <Ionicons name="warning-outline" size={19} color={colors.downInk} />
                    <Text style={styles.cardTitle}>{t("detail.risks")}</Text>
                  </View>
                  {analysis.watch_next.map((item) => (
                    <View key={item.key} style={styles.bulletRow}>
                      <View style={styles.bullet} />
                      <Text style={styles.bulletText}>{item.label}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {analysis.disclaimer ? (
                <Text style={styles.disclaimer}>{analysis.disclaimer}</Text>
              ) : null}

              <BrokerageBanner commodity={name} photoUrl={market.photo_url} slug={market.slug} category={market.category} />
            </>
          )
        ) : null}

        {active === "guide" ? (
          !guide ? (
            <ActivityIndicator color={colors.brand} style={styles.tabLoading} />
          ) : (
            <GuideView guide={guide} market={market} />
          )
        ) : null}
      </ScrollView>
    </View>
  );
}

const USE_ICONS: [RegExp, keyof typeof Feather.glyphMap][] = [
  [/culinar|food|cook|spice|masala|sweet|baker|snack|beverage|confection/i, "coffee"],
  [/medic|health|ayurved|pharma|cosmetic/i, "heart"],
  [/export|import|shipment/i, "globe"],
  [/feed|fodder|poultry|cattle|aqua|stover|meal|cake|doc\b/i, "package"],
  [/oil|oleoresin|extract|ethanol|biodiesel/i, "droplet"],
  [/fibre|fiber|textile|yarn|cloth|lint/i, "layers"],
  [/industr|process|manufact|starch|dye|paint|soap/i, "settings"],
];
const useIcon = (title: string): keyof typeof Feather.glyphMap =>
  USE_ICONS.find(([re]) => re.test(title))?.[1] ?? "check-circle";

const splitList = (value?: string) =>
  (value ?? "")
    .split(/,|;| and /i)
    .map((s) => s.trim())
    .filter(Boolean);

const FLAGS: Record<string, string> = {
  India: "🇮🇳", Russia: "🇷🇺", Morocco: "🇲🇦", Bulgaria: "🇧🇬", Syria: "🇸🇾", Turkey: "🇹🇷", Iran: "🇮🇷",
  Bangladesh: "🇧🇩", Myanmar: "🇲🇲", Indonesia: "🇮🇩", China: "🇨🇳", Peru: "🇵🇪", Egypt: "🇪🇬",
  "United States": "🇺🇸", Brazil: "🇧🇷", France: "🇫🇷", Germany: "🇩🇪", Australia: "🇦🇺", Malawi: "🇲🇼",
  Tanzania: "🇹🇿", Argentina: "🇦🇷", Canada: "🇨🇦", Nigeria: "🇳🇬",
};
// Bars show the order of importance, not a measured share.
const BAR_STEPS = [100, 80, 62, 48, 38, 30, 24];

function RankBars({ rows, flags, shares }: { rows: string[]; flags?: boolean; shares?: number[] }) {
  const styles = useScaledStyles(baseStyles);
  const { lang } = useI18n();
  return (
    <View style={styles.rankList}>
      {rows.map((name, i) => (
        <View key={name} style={styles.rankLine}>
          {flags ? (
            <Text style={styles.rankFlag}>{FLAGS[name] ?? "🌍"}</Text>
          ) : (
            <View style={styles.rankBadge}><Text style={styles.rankText}>{i + 1}</Text></View>
          )}
          <View style={styles.rankBody}>
            <View style={styles.rankHead}>
              <Text style={[styles.rankName, styles.rankNameFlex]} numberOfLines={1}>{flags ? name : placeName(name, lang)}</Text>
              {shares ? <Text style={styles.rankShare}>{`${shares[i]}%`}</Text> : null}
            </View>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.barFill,
                  i === 0 && styles.barFillTop,
                  { width: `${shares ? Math.max(4, Math.round((shares[i] / Math.max(shares[0], 1)) * 100)) : BAR_STEPS[Math.min(i, BAR_STEPS.length - 1)]}%` },
                ]}
              />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

/** A graded-range table, or a labelled list — whichever shape the guide line carries. */
function SpecBlockView({ block }: { block: SpecBlock }) {
  const styles = useScaledStyles(baseStyles);
  if (block.kind === "table") {
    return (
      <View style={styles.specBlock}>
        {block.title ? <Text style={styles.subHead}>{block.title}</Text> : null}
        <View style={styles.table}>
          <View style={styles.specHead}>
            <Text style={[styles.tableParam, styles.specHeadText]}>{" "}</Text>
            {block.columns.map((c) => (
              <Text key={c} style={[styles.tableCell, styles.specHeadText]} numberOfLines={2}>{c}</Text>
            ))}
          </View>
          {block.rows.map((row, i) => (
            <View key={row.label} style={[styles.tableRow, i % 2 === 1 && styles.tableRowAlt]}>
              <Text style={styles.tableParam}>
                {row.label}
                {row.qualifier ? <Text style={styles.tableQual}>{` ${row.qualifier}`}</Text> : null}
              </Text>
              {row.values.map((v, j) => (
                <Text key={j} style={styles.tableCell}>{v}</Text>
              ))}
            </View>
          ))}
        </View>
        {block.notes.map((n) => (
          <Text key={n} style={styles.specNote}>{n}</Text>
        ))}
      </View>
    );
  }
  return (
    <View style={styles.specBlock}>
      {block.label ? <Text style={styles.subHead}>{block.label}</Text> : null}
      {block.items.map((item) => (
        <View key={item} style={styles.gBulletRow}>
          <View style={styles.bulletDot} />
          <Text style={styles.gBulletText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

function GuideView({ guide, market }: { guide: GuidePayload; market: MarketPayload | null }) {
  const styles = useScaledStyles(baseStyles);
  const { p } = useI18n();
  const name = market?.name ?? "";
  const ref = guide.reference ?? null;
  const stateShares = (ref?.top_states ?? []).filter((r) => r.state);
  const countryShares = (ref?.top_countries ?? []).filter((r) => r.country);
  const states = stateShares.length ? stateShares.map((r) => r.state as string) : splitList(guide.quick_facts?.growing_states);
  const countries = countryShares.length ? countryShares.map((r) => r.country as string) : guide.major_producers ?? [];
  const confidence = (c?: string) => (c ? ` · ${c}` : "");
  const sowing = ref?.calendar?.sowing ?? guide.cultivation?.sowing_season;
  const harvest = ref?.calendar?.harvesting ?? guide.cultivation?.harvesting ?? guide.quick_facts?.harvest_season;
  const shelf = guide.quick_facts?.shelf_life;
  const cycle = [
    { icon: "droplet" as const, label: p("Sowing"), value: sowing },
    { icon: "scissors" as const, label: p("Harvesting"), value: harvest },
    { icon: "truck" as const, label: p("Arrivals"), value: ref?.calendar?.arrivals },
  ].filter((s) => s.value);
  const varieties = guide.varieties ?? [];
  const cultivars = guide.cultivar_groups ?? [];
  const specs = ref?.grade_specs ?? [];
  return (
    <>
      <View testID="guide-hero" style={styles.guideHero}>
        <LinearGradient
          colors={["#DDF1DE", "#EFF7E4", "#FFF4D6"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.guideHeroText}>
          <Text style={styles.guideHeroTitle}>{p("Commodity Guide")}</Text>
          <Text style={styles.guideHeroBody}>
            {p("A complete reference on")} {name} {p("covering varieties, production, uses and trade.")}
          </Text>
        </View>
        {market ? (
          <CommodityThumb
            photoUrl={market.photo_url}
            slug={market.slug}
            category={market.category}
            name={market.name}
            size={84}
            rounded="circle"
          />
        ) : null}
      </View>

      {varieties.length > 0 || cultivars.length > 0 ? (
        <View testID="guide-varieties" style={styles.guideSection}>
          <SectionTitle>{p("Varieties & Grades")}</SectionTitle>
          {varieties.length > 0 ? (
            <Text style={styles.guideLead}>
              {p("These are the types you will hear traders ask for. Price depends on the grade.")}
            </Text>
          ) : null}
          {varieties.map((v, i) => (
            <View key={v.name} testID={`guide-variety-${i}`} style={[styles.varietyCard, i > 0 && styles.varietyGap]}>
              {v.photo_url ? (
                <Image source={{ uri: mediaUrl(v.photo_url) }} style={styles.varietyPhoto} contentFit="cover" />
              ) : (
                <View style={styles.varietyBadge}>
                  <Text style={styles.varietyBadgeText}>{v.name.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase()}</Text>
                </View>
              )}
              <View style={styles.varietyBody}>
                <View style={styles.varietyHead}>
                  <Text style={styles.varietyName}>{v.name}</Text>
                  {v.qualifier ? <Text style={styles.varietyTag}>{v.qualifier}</Text> : null}
                </View>
                {v.description ? <Text style={styles.varietyText}>{v.description}</Text> : null}
                {v.use ? (
                  <View style={styles.useTag}>
                    <Feather name="arrow-right-circle" size={12} color={colors.brand} />
                    <Text style={styles.useTagText}>{v.use}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          ))}
          {cultivars.length > 0 ? (
            <View testID="guide-cultivars" style={styles.chipBlock}>
              <Text style={styles.subHead}>{p("Seed varieties")}</Text>
              {cultivars.map((group, gi) => (
                <View key={group.label ?? gi} style={styles.chipGroup}>
                  {group.label ? <Text style={styles.chipGroupLabel}>{group.label}</Text> : null}
                  <View style={styles.chipWrap}>
                    {group.codes.map((code) => (
                      <View key={code} style={styles.chip}>
                        <Text style={styles.chipText}>{code}</Text>
                      </View>
                    ))}
                  </View>
                  {group.notes.map((note) => (
                    <Text key={note} style={styles.chipNote}>{note}</Text>
                  ))}
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {states.length > 0 ? (
        <View testID="guide-states" style={styles.guideSection}>
          <SectionTitle>{p("Producing Regions in India")}</SectionTitle>
          <RankBars rows={states} shares={stateShares.length ? stateShares.map((r) => r.share_pct) : undefined} />
          <Text style={styles.guideFoot}>
            {stateShares.length
              ? `${ref?.top_states_basis ?? ""}${confidence(ref?.top_states_confidence)}`
              : p("Ordered by importance. Exact production shares are not shown.")}
          </Text>
        </View>
      ) : null}

      {countries.length > 0 ? (
        <View testID="guide-countries" style={styles.guideSection}>
          <SectionTitle>{p("Major Producing Countries")}</SectionTitle>
          <RankBars rows={countries} flags shares={countryShares.length ? countryShares.map((r) => r.share_pct) : undefined} />
          <Text style={styles.guideFoot}>
            {countryShares.length
              ? `${ref?.top_countries_basis ?? ""}${confidence(ref?.top_countries_confidence)}`
              : p("Ordered by importance. Exact production shares are not shown.")}
          </Text>
        </View>
      ) : null}

      {cycle.length > 0 ? (
        <View testID="guide-cycle" style={styles.guideSection}>
          <SectionTitle>{p("Crop Cycle")}</SectionTitle>
          {ref?.calendar?.season ? (
            <View style={styles.seasonPill}>
              <Feather name="sun" size={12} color={colors.upInk} />
              <Text style={styles.seasonText}>{ref.calendar.season}</Text>
            </View>
          ) : null}
          <View>
            {cycle.map((step, i) => (
              <View key={step.label} style={styles.stepRow}>
                <View style={styles.stepRail}>
                  <View style={styles.cycleIcon}>
                    <Feather name={step.icon} size={14} color={colors.brand} />
                  </View>
                  {i < cycle.length - 1 ? <View style={styles.stepLine} /> : null}
                </View>
                <View style={styles.stepBody}>
                  <Text style={styles.cycleLabel}>{step.label}</Text>
                  <Text style={styles.cycleValue}>{step.value}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {specs.length > 0 ? (
        <View testID="guide-specs" style={styles.guideSection}>
          <SectionTitle>{p("Grades & Quality Specs")}</SectionTitle>
          {specs.map((block, bi) => (
            <SpecBlockView key={bi} block={block} />
          ))}
        </View>
      ) : null}

      {(ref?.benchmark_markets?.length ?? 0) > 0 || ref?.futures ? (
        <View testID="guide-markets" style={styles.guideSection}>
          <SectionTitle>{p("Key Markets & Futures")}</SectionTitle>
          {(ref?.benchmark_markets ?? []).map((m) => (
            <View key={m.market} style={styles.refRow}>
              <Text style={styles.refTitle}>{m.market}{m.state ? `, ${m.state}` : ""}</Text>
              {m.note ? <Text style={styles.refNote}>{m.note}</Text> : null}
            </View>
          ))}
          {ref?.futures ? (
            <View style={styles.refRow}>
              <Text style={styles.refTitle}>{p("Futures")}</Text>
              <Text style={styles.refNote}>{ref.futures}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {(guide.storage?.length ?? 0) > 0 || shelf ? (
        <View testID="guide-storage" style={styles.guideSection}>
          <SectionTitle>{p("Storage & Handling")}</SectionTitle>
          {shelf ? (
            <View style={styles.shelfRow}>
              <Feather name="archive" size={16} color={colors.brand} />
              <Text style={styles.shelfText}>
                {p("Shelf life")}: <Text style={styles.shelfValue}>{shelf}</Text>
              </Text>
            </View>
          ) : null}
          {(guide.storage ?? []).map((tip) => (
            <View key={tip} style={styles.gBulletRow}>
              <Feather name="check-circle" size={14} color={colors.brand} style={styles.tipIcon} />
              <Text style={styles.gBulletText}>{tip}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {guide.uses && guide.uses.length > 0 ? (
        <View testID="guide-uses" style={styles.guideSection}>
          <SectionTitle>{p("Uses & Applications")}</SectionTitle>
          <View>
            {guide.uses.map((use, i) => (
              <View key={`${use.title ?? ""}-${i}`} style={[styles.useRow, i > 0 && styles.useRowGap]}>
                <View style={styles.useIcon}>
                  <Feather name={useIcon(use.title ?? use.detail ?? "")} size={14} color={colors.brand} />
                </View>
                <View style={styles.useBody}>
                  {use.title ? <Text style={styles.useTitle}>{use.title}</Text> : null}
                  {use.detail ? <Text style={use.title ? styles.useText : styles.useLine}>{use.detail}</Text> : null}
                </View>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {guide.about ? (
        <View testID="guide-about" style={[styles.guideSection, styles.aboutCard]}>
          <SectionTitle>{`${p("About")} ${name}`}</SectionTitle>
          <Text style={styles.bodyText}>{guide.about}</Text>
          {guide.botanical_name ? (
            <Text style={styles.provenance}>
              {guide.botanical_name}
              {guide.family ? ` · ${guide.family}` : ""}
              {ref?.hs_code || guide.quick_facts?.hsn_heading ? ` · HSN ${ref?.hs_code ?? guide.quick_facts?.hsn_heading}` : ""}
            </Text>
          ) : null}
        </View>
      ) : null}
    </>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  const styles = useScaledStyles(baseStyles);
  return (
    <View style={styles.sectionTitle}>
      <View style={styles.sectionBar} />
      <Text style={styles.cardTitle}>{children}</Text>
    </View>
  );
}

/** Ascending bars with an arrow for bullish, descending for bearish, flat bars otherwise. */
function OutlookArt({ direction }: { direction: string }) {
  const styles = useScaledStyles(baseStyles);
  const tone =
    direction === "bearish" ? colors.downInk : direction === "neutral" ? colors.goldInk : colors.priceUp;
  const heights =
    direction === "bearish" ? [38, 32, 26, 20, 14] : direction === "neutral" ? [24, 26, 24, 26, 24] : [14, 20, 26, 32, 38];
  const arrow =
    direction === "bearish" ? "arrow-down-right" : direction === "neutral" ? "arrow-right" : "arrow-up-right";
  return (
    <View style={styles.art} pointerEvents="none">
      <Feather name={arrow} size={26} color={tone} style={styles.artArrow} />
      <View style={styles.artBars}>
        {heights.map((h, i) => (
          <View key={i} style={[styles.artBar, { height: h, backgroundColor: tone, opacity: 0.45 + i * 0.1 }]} />
        ))}
      </View>
    </View>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "up" | "down";
}) {
  const styles = useScaledStyles(baseStyles);
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text
        numberOfLines={1}
        style={[
          styles.statValue,
          tone === "up" && { color: colors.upInk },
          tone === "down" && { color: colors.downInk },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

function SignalPill({ signal, t }: { signal: Factor["signal"]; t: (key: any) => string }) {
  const styles = useScaledStyles(baseStyles);
  const map = {
    bullish: { label: t("detail.supportive"), bg: colors.upTint, fg: colors.upInk },
    bearish: { label: t("detail.negative"), bg: colors.downTint, fg: colors.downInk },
    neutral: { label: t("detail.neutral"), bg: colors.surfaceMuted, fg: colors.textSecondary },
    context: { label: t("detail.context"), bg: colors.surfaceMuted, fg: colors.textSecondary },
    unavailable: { label: t("detail.unavailable"), bg: colors.surfaceMuted, fg: colors.textMuted },
  }[signal];
  return (
    <View style={[styles.signal, { backgroundColor: map.bg }]}>
      <Text style={[styles.signalText, { color: map.fg }]}>{map.label}</Text>
    </View>
  );
}

function BrokerageBanner({
  commodity,
  photoUrl,
  slug,
  category,
}: {
  commodity: string;
  photoUrl: string | null;
  slug: string;
  category: string;
}) {
  const styles = useScaledStyles(baseStyles);
  const { t } = useI18n();
  const router = useRouter();
  const send = () => router.push({ pathname: "/request", params: { kind: "brokerage", commodity } } as any);
  return (
    <Pressable testID="brokerage-banner" accessibilityRole="button" onPress={send} style={styles.brokerage}>
      <LinearGradient
        colors={["#E3F4E6", "#F3F8E8", "#FFF1CC"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.brokeragePhoto} pointerEvents="none">
        <CommodityThumb photoUrl={photoUrl} slug={slug} category={category} name={commodity} size={118} />
      </View>
      <LinearGradient
        colors={["rgba(243,248,232,1)", "rgba(243,248,232,0.85)", "rgba(243,248,232,0)"]}
        start={{ x: 0.35, y: 0 }}
        end={{ x: 0.8, y: 0 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.brokerageIcon}>
        <MaterialCommunityIcons name="handshake-outline" size={30} color={colors.upInk} />
      </View>
      <View style={styles.brokerageBody}>
        <Text style={styles.brokerageKicker}>{t("detail.brokerageKicker")}</Text>
        <Text style={styles.brokerageTitle}>{t("detail.brokerageTitle")}</Text>
        <Text style={styles.brokerageText} numberOfLines={3}>
          {t("detail.brokerageBody")}
        </Text>
      </View>
    </Pressable>
  );
}

const baseStyles = StyleSheet.create({
  backButton: { width: 32, height: 40, alignItems: "center", justifyContent: "center", marginLeft: -4 },
  gradeToggle: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", paddingVertical: 2 },
  gradeToggleText: { ...type.caption, fontFamily: fonts.semibold, color: colors.brand },
  gRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 5, paddingLeft: 21, borderTopWidth: 1, borderTopColor: colors.divider },
  gName: { ...type.caption, color: colors.text, flex: 1 },
  gChg: { ...type.caption, fontFamily: fonts.semibold, minWidth: 46, textAlign: "right" },
  gPrice: { ...type.caption, fontFamily: fonts.semibold, color: colors.text, minWidth: 70, textAlign: "right" },
  mrow: { paddingVertical: 9, gap: 6, borderTopWidth: 1, borderTopColor: colors.divider },
  mtop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  // Wraps on a narrow phone: the yesterday price used to be given whatever width was
  // left after the two pills, which on a 360pt screen cut it to "Yesterday ...".
  mbottom: { flexDirection: "row", alignItems: "center", gap: 8, rowGap: 6, flexWrap: "wrap" },
  mName: { ...type.h3, fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 18, color: colors.text, flexShrink: 1 },
  mState: { ...type.caption, fontSize: 10, lineHeight: 14, color: colors.textSecondary, flexShrink: 1 },
  mPrice: { ...type.numMd, fontFamily: fonts.extrabold, fontSize: 15.5, lineHeight: 21, color: colors.text, flexShrink: 0 },
  mYest: { ...type.caption, fontSize: 10, lineHeight: 14, color: colors.textSecondary, flexShrink: 0 },
  chg: { borderRadius: 10, paddingHorizontal: 7, paddingVertical: 3 },
  chgText: { ...type.tiny, fontFamily: fonts.bold, fontSize: 10, lineHeight: 14 },
  root: { flex: 1, backgroundColor: colors.surface },
  center: { alignItems: "center", justifyContent: "center", gap: spacing.md },
  muted: { ...type.body, color: colors.textMuted },

  titleBlock: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingTop: 2, paddingBottom: 8, backgroundColor: colors.surfaceCard },
  iconButton: { width: 34, height: 40, alignItems: "center", justifyContent: "center" },
  headerNames: { flex: 1, minWidth: 0, gap: 1 },
  headerName: { ...type.h1, fontFamily: fonts.extrabold, fontSize: 19, lineHeight: 26, color: colors.text },
  headerSubRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  headerSub: { ...type.body, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary, textTransform: "capitalize" },
  headerDot: { fontSize: 10, lineHeight: 14, color: colors.textSecondary },

  tabStrip: { flexDirection: "row", gap: 7, paddingHorizontal: 10, paddingBottom: 10, backgroundColor: colors.surfaceCard },
  tab: {
    flex: 1,
    minWidth: 0,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    borderRadius: 14,
    backgroundColor: "#E9F1EB",
  },
  tabActive: { backgroundColor: colors.upInk },
  tabText: { ...type.label, fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.text, flexShrink: 1 },
  tabTextActive: { color: colors.onBrand },
  tabNotch: {
    position: "absolute",
    bottom: -5,
    alignSelf: "center",
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 6,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: colors.upInk,
  },
  tabLoading: { marginTop: spacing.xxl },

  content: { paddingHorizontal: 8, paddingTop: 12, gap: 10 },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.divider,
    paddingVertical: 12,
    paddingHorizontal: 12,
    gap: 8,
    ...shadow.card,
  },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  titleWithIcon: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  cardTitle: { ...type.h2, fontFamily: fonts.extrabold, fontSize: 15.5, lineHeight: 21, color: colors.text, flexShrink: 1 },
  cardUnit: { ...type.caption, fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  sectionTitle: { flexDirection: "row", alignItems: "center", gap: 7 },
  sectionBar: { width: 4, height: 18, borderRadius: 2, backgroundColor: colors.priceUp },

  unitToggle: { flexDirection: "row", backgroundColor: "#EEF1EF", borderRadius: 16, padding: 2, flexShrink: 0 },
  unitChip: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 14 },
  unitChipActive: { backgroundColor: colors.upInk },
  unitText: { ...type.tiny, fontFamily: fonts.semibold, fontSize: 10, lineHeight: 14, color: colors.textSecondary },
  unitTextActive: { color: colors.onBrand },

  tableHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingBottom: 6, marginTop: 4 },
  th: { ...type.tiny, fontFamily: fonts.medium, fontSize: 10, lineHeight: 14, color: colors.text },
  tr: { flexDirection: "row", alignItems: "center", minHeight: 33, borderTopWidth: 1, borderTopColor: colors.divider },
  colMarket: { flex: 1.45, minWidth: 0 },
  colYest: { flex: 1, minWidth: 0, textAlign: "right", paddingRight: 4 },
  colToday: { flex: 1.05, minWidth: 0, textAlign: "center" },
  colChange: { flex: 1.1, minWidth: 0, textAlign: "center" },
  colArr: { flex: 1.3, minWidth: 0, alignItems: "flex-end" },
  marketCell: { flexDirection: "row", alignItems: "center", gap: 3 },
  todayCell: { alignSelf: "stretch", alignItems: "center", justifyContent: "center", backgroundColor: "#F0F7F0" },
  td: { ...type.numSm, fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.text },
  tdMuted: { color: colors.textSecondary },
  tdStrong: { ...type.numSm, fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.text },
  tdMarket: { ...type.label, fontFamily: fonts.bold, fontSize: 10, lineHeight: 14, color: colors.text, flexShrink: 1 },
  arrPill: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "#E8F4E8", borderRadius: 8, paddingHorizontal: 5, paddingVertical: 3 },
  arrText: { ...type.numSm, fontFamily: fonts.bold, fontSize: 10, lineHeight: 14, color: colors.text },

  periodRow: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  period: { minWidth: 36, height: 26, paddingHorizontal: 9, borderRadius: 13, backgroundColor: "#EEF1EF", alignItems: "center", justifyContent: "center" },
  periodActive: { backgroundColor: colors.upInk },
  periodText: { ...type.label, fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  periodTextActive: { color: colors.onBrand },

  statRow: { flexDirection: "row", backgroundColor: "#F3F7F3", borderRadius: 10, paddingVertical: 8 },
  stat: { flex: 1, minWidth: 0, alignItems: "center", gap: 3, borderRightWidth: 1, borderRightColor: colors.divider, paddingHorizontal: 2 },
  statLabel: { ...type.tiny, fontFamily: fonts.medium, fontSize: 10, lineHeight: 14, color: colors.text, textAlign: "center" },
  statValue: { ...type.numSm, fontFamily: fonts.extrabold, fontSize: 13.5, lineHeight: 18, color: colors.text },

  outlookCard: { backgroundColor: "#F1F8F1", borderColor: "#DDEEDD" },
  outlookCardDown: { backgroundColor: colors.downTint, borderColor: "#F6D4D4" },
  outlookCardFlat: { backgroundColor: colors.goldTint, borderColor: "#F0DFB4" },
  outlookRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  outlookText: { flex: 1, minWidth: 0, gap: 3 },
  outlookDirection: { ...type.display, fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 32, color: colors.upInk, textTransform: "capitalize" },
  outlookBody: { ...type.body, fontSize: 11.5, lineHeight: 16, color: colors.text },
  provenance: { ...type.caption, fontSize: 10, lineHeight: 14, color: colors.textSecondary },
  art: { width: 92, height: 74, justifyContent: "flex-end", alignItems: "flex-end" },
  artArrow: { position: "absolute", top: 0, right: 0 },
  artBars: { flexDirection: "row", alignItems: "flex-end", gap: 5 },
  artBar: { width: 12, borderTopLeftRadius: 3, borderTopRightRadius: 3 },

  factorRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.divider },
  factorRowFirst: { borderTopWidth: 0 },
  factorIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: "#E8F4E8", alignItems: "center", justifyContent: "center" },
  factorLabel: { ...type.h3, fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.text, width: 70 },
  factorRule: { width: 1, alignSelf: "stretch", backgroundColor: colors.divider },
  factorDetail: { ...type.caption, fontSize: 11.5, lineHeight: 16, color: colors.text, flex: 1, minWidth: 0 },
  signal: { borderRadius: 14, paddingHorizontal: 9, paddingVertical: 5, minWidth: 66, alignItems: "center" },
  signalText: { ...type.tiny, fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16 },

  notice: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start", backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md },
  noticeText: { ...type.caption, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary, flex: 1 },

  riskCard: { backgroundColor: "#FDF3F2", borderColor: "#F7DEDC" },
  bulletRow: { flexDirection: "row", gap: spacing.md, alignItems: "center", paddingVertical: 7, borderTopWidth: 1, borderTopColor: "#F3DAD7" },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#E5452B" },
  bulletText: { ...type.body, fontSize: 11.5, lineHeight: 16, color: colors.text, flex: 1 },
  disclaimer: { ...type.caption, fontSize: 10, lineHeight: 14, color: colors.textMuted },

  bodyText: { ...type.body, fontSize: 11.5, lineHeight: 16, color: colors.text },
  guideHero: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderRadius: radius.lg,
    padding: spacing.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#CFE6D2",
  },
  guideHeroText: { flex: 1, minWidth: 0, gap: 4 },
  guideHeroTitle: { fontFamily: fonts.extrabold, fontSize: 19, lineHeight: 26, color: colors.upInk },
  guideHeroBody: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.text },
  guideSection: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    padding: spacing.lg,
    gap: spacing.sm,
    ...shadow.card,
  },
  aboutCard: { backgroundColor: "#F1F8EE", borderColor: "#CFE6D2" },
  guideLead: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  guideFoot: { fontFamily: fonts.regular, fontSize: 10, lineHeight: 14, color: colors.textMuted },
  varietyCard: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" },
  varietyGap: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.sm },
  varietyPhoto: { width: 64, height: 64, borderRadius: 12, backgroundColor: "#DDEFDD" },
  varietyBadge: { width: 38, height: 38, borderRadius: 19, backgroundColor: "#DDEFDD", alignItems: "center", justifyContent: "center" },
  varietyBadgeText: { fontFamily: fonts.extrabold, fontSize: 11.5, lineHeight: 16, color: colors.upInk },
  varietyBody: { flex: 1, minWidth: 0, gap: 2 },
  varietyName: { fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  varietyText: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.text },
  useTag: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", backgroundColor: "#EAF6EA", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, marginTop: 2 },
  useTagText: { fontFamily: fonts.semibold, fontSize: 10, lineHeight: 14, color: colors.upInk },
  rankList: { gap: spacing.sm },
  rankLine: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  rankFlag: { width: 26, fontSize: 17.5, lineHeight: 24, textAlign: "center" },
  rankBody: { flex: 1, minWidth: 0, gap: 3 },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: "#E6EBF0", overflow: "hidden" },
  barFill: { height: 8, borderRadius: 4, backgroundColor: "#7CC47F" },
  barFillTop: { backgroundColor: colors.brand },
  shelfRow: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#EAF6EA", borderRadius: radius.md, padding: spacing.sm },
  shelfText: { flex: 1, fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.text },
  shelfValue: { fontFamily: fonts.bold },
  tipIcon: { marginTop: 1 },
  guideSub: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  guideSubGap: { marginTop: spacing.sm },
  gradeScroll: { gap: spacing.sm, paddingRight: spacing.sm },
  gradeCard: {
    width: 130,
    gap: 4,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  gradeBadge: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#DDEFDD", alignItems: "center", justifyContent: "center" },
  gradeBadgeText: { fontFamily: fonts.extrabold, fontSize: 11.5, lineHeight: 16, color: colors.upInk },
  gradeCardName: { fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.text },
  gradeCardText: { fontFamily: fonts.regular, fontSize: 10, lineHeight: 14, color: colors.textSecondary },
  guideNote: { flexDirection: "row", gap: 6, alignItems: "flex-start", backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.sm },
  guideNoteText: { flex: 1, fontFamily: fonts.regular, fontSize: 10, lineHeight: 14, color: colors.textSecondary },
  rankBadge: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#DDEFDD", alignItems: "center", justifyContent: "center" },
  rankText: { fontFamily: fonts.bold, fontSize: 10, lineHeight: 14, color: colors.upInk },
  rankHead: { flexDirection: "row", alignItems: "center" },
  rankNameFlex: { flex: 1 },
  rankShare: { fontFamily: fonts.semibold, fontSize: 12.5, lineHeight: 18, color: colors.textMuted },
  refRow: { paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  refTitle: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  refNote: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.textMuted },
  rankName: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  countryWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  countryChip: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#EAF6EA", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  countryText: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.upInk },
  subHead: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 17, color: colors.text },
  varietyHead: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  varietyTag: { fontFamily: fonts.semibold, fontSize: 10, lineHeight: 15, color: colors.textSecondary, backgroundColor: colors.surfaceMuted, borderRadius: 6, paddingHorizontal: 6, overflow: "hidden" },
  chipBlock: { gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.sm },
  chipGroup: { gap: 6 },
  chipGroupLabel: { fontFamily: fonts.semibold, fontSize: 10, lineHeight: 14, letterSpacing: 0.6, color: colors.textMuted, textTransform: "uppercase" },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { backgroundColor: "#EEF5EF", borderWidth: 1, borderColor: "#DCE9DD", borderRadius: 7, paddingHorizontal: 8, paddingVertical: 3 },
  chipText: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 15, color: colors.upInk },
  chipNote: { fontFamily: fonts.regular, fontSize: 10.5, lineHeight: 15, color: colors.textMuted },
  specBlock: { gap: 6 },
  table: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.md, overflow: "hidden" },
  specHead: { flexDirection: "row", alignItems: "flex-end", backgroundColor: "#EEF5EF", paddingVertical: 5, paddingHorizontal: 8 },
  specHeadText: { fontFamily: fonts.semibold, fontSize: 9.5, lineHeight: 13, color: colors.textMuted, letterSpacing: 0.4, textTransform: "uppercase" },
  tableRow: { flexDirection: "row", alignItems: "center", paddingVertical: 6, paddingHorizontal: 8 },
  tableRowAlt: { backgroundColor: "#FAFBFA" },
  tableParam: { flex: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 11, lineHeight: 15, color: colors.text },
  tableQual: { fontFamily: fonts.regular, fontSize: 9.5, color: colors.textMuted },
  tableCell: { width: 54, textAlign: "center", fontFamily: fonts.semibold, fontSize: 11, lineHeight: 15, color: colors.text },
  specNote: { fontFamily: fonts.regular, fontSize: 10.5, lineHeight: 15, color: colors.textMuted },
  bulletDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.brand, marginTop: 6 },
  seasonPill: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", backgroundColor: "#EAF6EA", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  seasonText: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 15, color: colors.upInk },
  stepRow: { flexDirection: "row", gap: spacing.sm },
  stepRail: { width: 28, alignItems: "center" },
  stepLine: { flex: 1, width: 1.5, backgroundColor: colors.divider, marginVertical: 2 },
  stepBody: { flex: 1, minWidth: 0, paddingBottom: spacing.sm, gap: 1 },
  useRow: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start", paddingVertical: 7 },
  useRowGap: { borderTopWidth: 1, borderTopColor: colors.divider },
  useBody: { flex: 1, minWidth: 0, gap: 1 },
  useLine: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.text },
  cycleRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  cycleStep: { flex: 1, minWidth: 0, alignItems: "center", gap: 3, backgroundColor: "#EAF6EA", borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: 4 },
  cycleStepGap: {},
  cycleIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: "#EAF6EA", alignItems: "center", justifyContent: "center" },
  cycleLabel: { fontFamily: fonts.semibold, fontSize: 10, lineHeight: 14, letterSpacing: 0.6, color: colors.textMuted, textTransform: "uppercase" },
  cycleValue: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 17, color: colors.text },
  useGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  useCard: { width: "48%", flexGrow: 1, gap: 3, backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.sm, borderWidth: 1, borderColor: colors.divider },
  useIcon: { width: 26, height: 26, borderRadius: 13, backgroundColor: "#EAF6EA", alignItems: "center", justifyContent: "center" },
  useTitle: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 17, color: colors.text },
  useText: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 15, color: colors.textSecondary },
  gBulletRow: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  gBullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.brand, marginTop: 6 },
  gBulletText: { flex: 1, fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.text },
  factRowFirst: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md },
  factRow: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.divider },
  factKey: { ...type.caption, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary, flex: 1 },
  factValue: { ...type.label, fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.text, flex: 1.3, textAlign: "right" },
  gradeRow: { gap: 2, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  gradeName: { ...type.h3, fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.text },

  brokerage: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#EBDDB0",
    overflow: "hidden",
    minHeight: 104,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  brokeragePhoto: { position: "absolute", right: -22, top: -6 },
  brokerageIcon: { width: 50, alignItems: "center", justifyContent: "center", paddingRight: 8, borderRightWidth: 1, borderRightColor: "rgba(7,63,39,0.18)" },
  brokerageBody: { flex: 1, minWidth: 0, gap: 1, paddingRight: 56 },
  brokerageKicker: { ...type.tiny, fontFamily: fonts.extrabold, fontSize: 10, lineHeight: 14, color: "#B07A00", letterSpacing: 0.8 },
  brokerageTitle: { ...type.h2, fontFamily: fonts.extrabold, fontSize: 17.5, lineHeight: 24, color: colors.logoGreen },
  brokerageText: { ...type.caption, fontSize: 11.5, lineHeight: 16, color: colors.text },
});


export default function CommodityDetailScreenPage() {
  return (
    <ScalePage page="commodities">
      <CommodityDetailScreen />
    </ScalePage>
  );
}
