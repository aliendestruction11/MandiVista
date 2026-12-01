import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { PriceChart, type ChartPoint } from "@/src/components/PriceChart";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, control, radius, shadow, spacing, type } from "@/src/theme/tokens";
import { DeltaPill } from "@/src/ui/DeltaPill";

type Tab = "overview" | "intelligence" | "guide";
type Unit = "quintal" | "ton";

type Mandi = {
  market_name: string;
  state: string | null;
  price: number | null;
  yesterday_price: number | null;
  change_pct: number | null;
  arrivals: number | null;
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
  signal: "bullish" | "bearish" | "neutral" | "unavailable";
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
  uses?: { title: string; detail: string }[];
  grades?: { id: string; grade_name: string; description?: string; colour?: string }[];
  trade_export?: { available: boolean; reason?: string; hsn_heading?: string };
  nutrition?: { available: boolean; reason?: string };
};

const money = (value: number | null | undefined, unit: Unit = "quintal") => {
  if (value === null || value === undefined) return "—";
  const scaled = unit === "ton" ? value * 10 : value;
  return `₹${Math.round(scaled).toLocaleString("en-IN")}`;
};

const titleCase = (key: string) =>
  key.replace(/_/g, " ").replace(/^\w/, (ch) => ch.toUpperCase());

export default function CommodityDetailScreen() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { t, lang } = useI18n();

  const [active, setActive] = useState<Tab>(
    tab === "intelligence" || tab === "guide" ? (tab as Tab) : "overview",
  );
  const [period, setPeriod] = useState("3M");
  const [unit, setUnit] = useState<Unit>("quintal");

  const [market, setMarket] = useState<MarketPayload | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisPayload | null>(null);
  const [guide, setGuide] = useState<GuidePayload | null>(null);
  const [loading, setLoading] = useState(true);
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
  const unitLabel = unit === "ton" ? "₹/Ton" : "₹/Quintal";

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          testID="commodity-back"
          accessibilityRole="button"
          accessibilityLabel={t("common.back")}
          onPress={() => router.back()}
          style={styles.iconButton}
        >
          <Feather name="arrow-left" size={22} color={colors.text} />
        </Pressable>
        <View style={styles.headerHead}>
          <CommodityThumb
            photoUrl={market.photo_url}
            slug={market.slug}
            category={market.category}
            name={market.name}
            size={44}
          />
          <View style={styles.headerNames}>
            <Text style={styles.headerName} numberOfLines={1}>
              {name}
            </Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {market.category}
              {market.name_hi ? ` · ${market.name_hi}` : ""}
            </Text>
          </View>
        </View>
        <Pressable
          testID="commodity-bookmark"
          accessibilityRole="button"
          accessibilityState={{ selected: market.in_watchlist }}
          onPress={toggleWatch}
          style={styles.iconButton}
        >
          <Feather
            name="bookmark"
            size={22}
            color={market.in_watchlist ? colors.brand : colors.inkFaint}
          />
        </Pressable>
        <Pressable
          testID="commodity-share"
          accessibilityRole="button"
          accessibilityLabel={t("common.share")}
          onPress={() => Share.share({ message: `${market.name} — ${money(market.price)}/qtl` })}
          style={styles.iconButton}
        >
          <Feather name="share-2" size={20} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabStrip}
        contentContainerStyle={styles.tabStripContent}
      >
        {(
          [
            ["overview", t("detail.overview")],
            ["intelligence", t("detail.intelligence")],
            ["guide", t("detail.guide")],
          ] as [Tab, string][]
        ).map(([key, title]) => (
          <Pressable
            key={key}
            testID={`commodity-tab-${key}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: active === key }}
            onPress={() => setActive(key)}
            style={[styles.tab, active === key && styles.tabActive]}
          >
            <Text style={[styles.tabText, active === key && styles.tabTextActive]}>{title}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView
        testID="commodity-screen"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        {active === "overview" ? (
          <>
            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>{t("detail.pricesArrivals")}</Text>
                <View style={styles.unitToggle}>
                  {(["quintal", "ton"] as Unit[]).map((option) => (
                    <Pressable
                      key={option}
                      testID={`unit-${option}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected: unit === option }}
                      onPress={() => setUnit(option)}
                      style={[styles.unitChip, unit === option && styles.unitChipActive]}
                    >
                      <Text
                        style={[styles.unitText, unit === option && styles.unitTextActive]}
                      >
                        {option === "ton" ? "₹/Ton" : "₹/Quintal"}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.tableHead}>
                <Text style={[styles.th, styles.colMarket]}>{t("detail.market")}</Text>
                <Text style={[styles.th, styles.colNum]}>{t("detail.yesterday")}</Text>
                <Text style={[styles.th, styles.colNum]}>{t("detail.today")}</Text>
                <Text style={[styles.th, styles.colNum]}>{t("detail.arrivalsToday")}</Text>
              </View>
              {market.mandis.map((mandi) => (
                <View key={mandi.market_name} testID={`mandi-${mandi.market_name}`} style={styles.tr}>
                  <View style={styles.colMarket}>
                    <Text style={styles.tdMarket} numberOfLines={1}>
                      {mandi.market_name}
                    </Text>
                    {mandi.state ? (
                      <Text style={styles.tdState} numberOfLines={1}>
                        {mandi.state}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={[styles.td, styles.colNum, styles.tdMuted]}>
                    {money(mandi.yesterday_price, unit)}
                  </Text>
                  <View style={styles.colNum}>
                    <Text style={styles.tdStrong}>{money(mandi.price, unit)}</Text>
                    <DeltaPill changePct={mandi.change_pct} size="sm" />
                  </View>
                  <Text style={[styles.td, styles.colNum]}>
                    {mandi.arrivals === null ? "—" : `${Math.round(mandi.arrivals).toLocaleString("en-IN")}`}
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>{t("detail.priceHistory")}</Text>
                <Text style={styles.cardUnit}>{unitLabel}</Text>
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
                testID="commodity-chart"
                points={market.chart}
                valueKey="price"
                positive={(market.stats.period_change_pct ?? 0) >= 0}
              />
              <View style={styles.statRow}>
                <Stat label={`${t("detail.highest")} (${market.period})`} value={money(market.stats.period_high, unit)} />
                <Stat label={`${t("detail.lowest")} (${market.period})`} value={money(market.stats.period_low, unit)} />
                <Stat label={`${t("detail.average")} (${market.period})`} value={money(market.stats.period_average, unit)} />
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

            <BrokerageBanner commodity={name} />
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
                {analysis.summary?.body ? (
                  <Text style={styles.outlookBody}>{analysis.summary.body}</Text>
                ) : null}
                {analysis.outlook.basis ? (
                  <Text style={styles.provenance}>{analysis.outlook.basis}</Text>
                ) : null}
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>{t("detail.keyFactors")}</Text>
                {analysis.factors.map((factor) => (
                  <View key={factor.key} testID={`factor-${factor.key}`} style={styles.factorRow}>
                    <View style={styles.factorBody}>
                      <Text style={styles.factorLabel}>{factor.label}</Text>
                      <Text style={styles.factorDetail}>{factor.detail}</Text>
                    </View>
                    <SignalPill signal={factor.signal} t={t} />
                  </View>
                ))}
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>{t("detail.priceForecast")}</Text>
                <View style={styles.notice}>
                  <Feather name="info" size={18} color={colors.textMuted} />
                  <Text style={styles.noticeText}>{t("detail.forecastUnavailable")}</Text>
                </View>
              </View>

              {analysis.watch_next.length > 0 ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>{t("detail.risks")}</Text>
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

              <BrokerageBanner commodity={name} />
            </>
          )
        ) : null}

        {active === "guide" ? (
          !guide ? (
            <ActivityIndicator color={colors.brand} style={styles.tabLoading} />
          ) : (
            <>
              {guide.about ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>{t("detail.about")}</Text>
                  <Text style={styles.bodyText}>{guide.about}</Text>
                  {guide.botanical_name ? (
                    <Text style={styles.provenance}>
                      {guide.botanical_name}
                      {guide.family ? ` · ${guide.family}` : ""}
                      {guide.origin ? ` · ${guide.origin}` : ""}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {guide.quick_facts && Object.keys(guide.quick_facts).length > 0 ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>{t("detail.quickFacts")}</Text>
                  {Object.entries(guide.quick_facts).map(([key, value]) => (
                    <View key={key} style={styles.factRow}>
                      <Text style={styles.factKey}>{titleCase(key)}</Text>
                      <Text style={styles.factValue}>{String(value)}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {guide.grades && guide.grades.length > 0 ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>{t("detail.varieties")}</Text>
                  {guide.grades.map((grade) => (
                    <View key={grade.id} style={styles.gradeRow}>
                      <Text style={styles.gradeName}>{grade.grade_name}</Text>
                      {grade.description ? (
                        <Text style={styles.factorDetail}>{grade.description}</Text>
                      ) : null}
                    </View>
                  ))}
                </View>
              ) : null}

              {guide.cultivation && Object.keys(guide.cultivation).length > 0 ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>{t("detail.cultivation")}</Text>
                  {Object.entries(guide.cultivation).map(([key, value]) => (
                    <View key={key} style={styles.factRow}>
                      <Text style={styles.factKey}>{titleCase(key)}</Text>
                      <Text style={styles.factValue}>{String(value)}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {guide.uses && guide.uses.length > 0 ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>{t("detail.usesTitle")}</Text>
                  {guide.uses.map((use) => (
                    <View key={use.title} style={styles.gradeRow}>
                      <Text style={styles.gradeName}>{use.title}</Text>
                      <Text style={styles.factorDetail}>{use.detail}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={styles.card}>
                <Text style={styles.cardTitle}>{t("detail.tradeExport")}</Text>
                <View style={styles.notice}>
                  <Feather name="info" size={18} color={colors.textMuted} />
                  <Text style={styles.noticeText}>
                    {guide.trade_export?.reason ?? t("detail.notConnected")}
                  </Text>
                </View>
              </View>
            </>
          )
        ) : null}
      </ScrollView>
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
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit>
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
  const map = {
    bullish: { label: t("detail.supportive"), bg: colors.upTint, fg: colors.upInk },
    bearish: { label: t("detail.negative"), bg: colors.downTint, fg: colors.downInk },
    neutral: { label: t("detail.neutral"), bg: colors.surfaceMuted, fg: colors.textSecondary },
    unavailable: { label: t("detail.unavailable"), bg: colors.surfaceMuted, fg: colors.textMuted },
  }[signal];
  return (
    <View style={[styles.signal, { backgroundColor: map.bg }]}>
      <Text style={[styles.signalText, { color: map.fg }]}>{map.label}</Text>
    </View>
  );
}

function BrokerageBanner({ commodity }: { commodity: string }) {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <Pressable
      testID="brokerage-banner"
      accessibilityRole="button"
      onPress={() => router.push("/connect")}
      style={styles.brokerage}
    >
      <View style={styles.brokerageIcon}>
        <Feather name="users" size={20} color={colors.brand} />
      </View>
      <View style={styles.brokerageBody}>
        <Text style={styles.brokerageKicker}>{t("detail.brokerageKicker")}</Text>
        <Text style={styles.brokerageTitle}>{t("detail.brokerageTitle")}</Text>
        <Text style={styles.brokerageText}>{t("detail.brokerageBody")}</Text>
      </View>
      <Feather name="chevron-right" size={20} color={colors.brand} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  center: { alignItems: "center", justifyContent: "center", gap: spacing.md },
  muted: { ...type.body, color: colors.textMuted },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerHead: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  headerNames: { flex: 1, minWidth: 0 },
  headerName: { ...type.h3, fontSize: 18, color: colors.text },
  headerSub: { ...type.caption, color: colors.textMuted, textTransform: "capitalize" },

  tabStrip: { flexGrow: 0, backgroundColor: colors.surfaceCard },
  tabStripContent: { gap: spacing.sm, paddingHorizontal: control.screenPadding, paddingBottom: spacing.md },
  tab: {
    height: 42,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  tabActive: { backgroundColor: colors.brand },
  tabText: { ...type.label, color: colors.textSecondary },
  tabTextActive: { color: colors.onBrand },
  tabLoading: { marginTop: spacing.xxl },

  content: { padding: control.screenPadding, gap: spacing.md },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadow.card,
  },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  cardTitle: { ...type.h2, fontSize: 18, color: colors.text, flexShrink: 1 },
  cardUnit: { ...type.caption, color: colors.textMuted },

  unitToggle: { flexDirection: "row", backgroundColor: colors.surfaceMuted, borderRadius: radius.pill, padding: 3, flexShrink: 0 },
  unitChip: { paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill },
  unitChipActive: { backgroundColor: colors.brand },
  unitText: { ...type.tiny, color: colors.textSecondary },
  unitTextActive: { color: colors.onBrand },

  tableHead: { flexDirection: "row", gap: spacing.sm, paddingBottom: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  th: { ...type.tiny, color: colors.textMuted },
  tr: { flexDirection: "row", gap: spacing.sm, alignItems: "center", paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  colMarket: { flex: 1.4, minWidth: 0 },
  colNum: { flex: 1, minWidth: 0, alignItems: "flex-end" },
  td: { ...type.numSm, fontSize: 14, color: colors.text },
  tdMuted: { color: colors.textMuted },
  tdStrong: { ...type.numSm, fontSize: 15, color: colors.text },
  tdMarket: { ...type.label, color: colors.text },
  tdState: { ...type.tiny, color: colors.textMuted },

  periodRow: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  period: { minWidth: 46, height: 36, paddingHorizontal: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted, alignItems: "center", justifyContent: "center" },
  periodActive: { backgroundColor: colors.brand },
  periodText: { ...type.label, fontSize: 13, color: colors.textSecondary },
  periodTextActive: { color: colors.onBrand },

  statRow: { flexDirection: "row", gap: 6 },
  stat: { flex: 1, minWidth: 0, backgroundColor: colors.surface, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: 6, gap: 2 },
  statLabel: { ...type.tiny, fontSize: 10, color: colors.textMuted },
  statValue: { ...type.numSm, fontSize: 13, color: colors.text },

  outlookCard: { backgroundColor: colors.upTint, borderColor: "#CDE9DA" },
  outlookCardDown: { backgroundColor: colors.downTint, borderColor: "#F6D4D4" },
  outlookCardFlat: { backgroundColor: colors.goldTint, borderColor: "#F0DFB4" },
  outlookDirection: { ...type.display, fontSize: 30, color: colors.brand, textTransform: "capitalize" },
  outlookBody: { ...type.body, color: colors.text },
  provenance: { ...type.caption, color: colors.textMuted },

  factorRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  factorBody: { flex: 1, minWidth: 0, gap: 2 },
  factorLabel: { ...type.h3, fontSize: 16, color: colors.text },
  factorDetail: { ...type.caption, color: colors.textSecondary },
  signal: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6 },
  signalText: { ...type.tiny },

  notice: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start", backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md },
  noticeText: { ...type.caption, color: colors.textSecondary, flex: 1 },

  bulletRow: { flexDirection: "row", gap: spacing.md, alignItems: "center", paddingVertical: 6 },
  bullet: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.downInk },
  bulletText: { ...type.body, color: colors.text, flex: 1 },
  disclaimer: { ...type.caption, color: colors.textMuted },

  bodyText: { ...type.body, color: colors.text },
  factRow: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.divider },
  factKey: { ...type.caption, color: colors.textMuted, flex: 1 },
  factValue: { ...type.label, color: colors.text, flex: 1.3, textAlign: "right" },
  gradeRow: { gap: 2, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  gradeName: { ...type.h3, fontSize: 16, color: colors.text },

  brokerage: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.brandTint,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  brokerageIcon: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.surfaceCard, alignItems: "center", justifyContent: "center" },
  brokerageBody: { flex: 1, minWidth: 0, gap: 1 },
  brokerageKicker: { ...type.tiny, fontSize: 11, color: colors.brand, letterSpacing: 0.6 },
  brokerageTitle: { ...type.h3, fontSize: 17, color: colors.text },
  brokerageText: { ...type.caption, color: colors.textSecondary },
});
