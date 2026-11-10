import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { PriceChart } from "@/src/components/PriceChart";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

const money = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : `₹${Math.round(v).toLocaleString("en-IN")}`;
const PERIODS = ["7D", "1M", "3M", "1Y", "ALL"];

export default function CommodityMarketScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, p, lang } = useI18n();

  const [data, setData] = useState<any>(null);
  const [period, setPeriod] = useState("1M");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [showArrivals, setShowArrivals] = useState(false);
  const [grade, setGrade] = useState(0);

  const load = useCallback(async (p: string) => {
    setLoading(true);
    setFailed(false);
    try {
      setData(await api(`/commodities/${id}/market?period=${p}`, { auth: true }));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load(period);
  }, [load, period]);

  const toggleWatch = async () => {
    if (!data) return;
    const method = data.in_watchlist ? "DELETE" : "POST";
    await api(`/watchlist/${id}`, { method, auth: true });
    setData({ ...data, in_watchlist: !data.in_watchlist });
    toast.show(data.in_watchlist ? "Removed from watchlist" : p("Added to watchlist"), "success");
  };

  const up = (data?.change_pct ?? 0) >= 0;
  const chartPoints = showArrivals ? (data?.arrivals_chart ?? []) : (data?.chart ?? []);

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable testID="cm-back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/market"))} hitSlop={10} style={styles.iconButton}>
          <Feather name="arrow-left" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>{(lang === "hi" && data?.name_hi ? data.name_hi : data?.name) ?? t("nav.market")}</Text>
      </View>

      {loading ? (
        <View testID="cm-loading" style={styles.center}><ActivityIndicator color={colors.brand} /></View>
      ) : failed || !data ? (
        <View testID="cm-error" style={styles.center}>
          <Text style={styles.muted}>{t("common.error")}</Text>
          <AppButton testID="cm-retry" label={t("common.retry")} onPress={() => load(period)} />
        </View>
      ) : (
        <ScrollView
          testID="commodity-market-screen"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <View style={styles.identity}>
              <CommodityThumb photoUrl={data.photo_url} category={data.category} name={data.name} size={92} rounded="card" />
              <View style={styles.identityMeta}>
                <Text testID="cm-name" style={styles.name}>{lang === "hi" && data.name_hi ? data.name_hi : data.name}</Text>
                <Text style={styles.sub}>{lang === "hi" ? data.category : (data.name_hi ? `${data.name_hi} · ${data.category}` : data.category)}</Text>
                <View style={styles.actionRow}>
                  <Pressable testID="cm-watchlist-toggle" onPress={toggleWatch} style={[styles.chipButton, data.in_watchlist && styles.chipButtonActive]}>
                    <Feather name="star" size={13} color={data.in_watchlist ? colors.onBrand : colors.brand} />
                    <Text style={[styles.chipButtonText, data.in_watchlist && styles.chipButtonTextActive]}>
                      {data.in_watchlist ? "In Watchlist" : p("Add to Watchlist")}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>

          <View testID="cm-price-card" style={styles.card}>
            <Text style={styles.kicker}>{p("Current Price (reference mandi)")}</Text>
            <Text testID="cm-price" style={styles.price}>{money(data.price)} <Text style={styles.unit}>/qtl</Text></Text>
            <Text style={[styles.change, { color: up ? colors.priceUp : colors.priceDown }]}>
              {up ? "+" : ""}{data.change} ({data.change_pct}%)
            </Text>
            <Text style={styles.stamp}>Last update: {data.last_updated ?? "—"}</Text>

            <View style={styles.periodRow}>
              {PERIODS.map((p) => (
                <Pressable key={p} testID={`cm-period-${p}`} onPress={() => setPeriod(p)} style={[styles.periodChip, period === p && styles.periodChipActive]}>
                  <Text style={[styles.periodText, period === p && styles.periodTextActive]}>{p}</Text>
                </Pressable>
              ))}
            </View>

            <PriceChart
              points={chartPoints}
              valueKey={showArrivals ? "arrivals" : "price"}
              width={318}
              height={170}
              positive={showArrivals ? true : up}
              testID="cm-chart"
            />
            <Pressable testID="cm-arrivals-toggle" onPress={() => setShowArrivals(!showArrivals)} hitSlop={8}>
              <Text style={styles.link}>{showArrivals ? "Show price chart" : p("Show arrivals chart")} →</Text>
            </Pressable>

            <View style={styles.statGrid}>
              <Stat label={p("Day High")} value={money(data.stats.day_high)} />
              <Stat label={p("Day Low")} value={money(data.stats.day_low)} />
              <Stat label={p("Period High")} value={money(data.stats.period_high)} />
              <Stat label={p("Period Low")} value={money(data.stats.period_low)} />
              <Stat label={p("Prev Close")} value={money(data.stats.prev_close)} />
              <Stat label={p("Observations")} value={String(data.stats.observations)} />
            </View>
          </View>

          <View testID="cm-arrivals-card" style={styles.card}>
            <Text style={styles.cardTitle}>{p("Arrivals")}</Text>
            <Text style={styles.big}>{Math.round(data.arrivals.today ?? 0).toLocaleString("en-IN")} <Text style={styles.unit}>bags</Text></Text>
            <Text style={styles.sub}>Yesterday: {Math.round(data.arrivals.yesterday ?? 0).toLocaleString("en-IN")} bags</Text>
          </View>

          <View testID="cm-mandis-card" style={styles.card}>
            <Text style={styles.cardTitle}>{p("Major Mandi Prices")}</Text>
            {data.mandis.map((m: any) => (
              <View key={m.market_name} style={styles.mandiRow}>
                <Text style={styles.mandiName}>{m.market_name} ({m.state})</Text>
                <Text style={styles.mandiPrice}>{money(m.price)}</Text>
              </View>
            ))}
            <Pressable testID="cm-view-all-mandis" onPress={() => router.push(`/mandis/${id}`)} hitSlop={8}>
              <Text style={styles.link}>{p("Major Mandi Prices")} →</Text>
            </Pressable>
            {data.mandis.length < 2 ? (
              <Text style={styles.note}>Only one mandi is reporting for this commodity right now. More appear as additional sources connect.</Text>
            ) : null}
          </View>

          {data.grades.length ? (
            <View testID="cm-grades-card" style={styles.card}>
              <Text style={styles.cardTitle}>{p("Grades & Quality")}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gradeRow} testID="cm-grade-chips">
                {data.grades.map((g: any, i: number) => (
                  <Pressable key={g.id} testID={`cm-grade-${i}`} onPress={() => setGrade(i)} style={[styles.periodChip, grade === i && styles.periodChipActive]}>
                    <Text style={[styles.periodText, grade === i && styles.periodTextActive]}>{g.grade_name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Text style={styles.body}>{data.grades[grade]?.description}</Text>
              <Text style={styles.sub}>Colour: {data.grades[grade]?.colour ?? "—"}</Text>
              <Text style={styles.note}>Grade-wise prices appear once graded observations are ingested.</Text>
            </View>
          ) : null}

          <View testID="cm-export-card" style={styles.card}>
            <Text style={styles.cardTitle}>{p("Export Snapshot")}</Text>
            <Text style={styles.note}>{data.export_snapshot.reason}. Connect a TRADESTAT / DGCI&S feed to enable this section.</Text>
            <Pressable testID="cm-open-export" onPress={() => router.push(`/mandis/${id}`)} hitSlop={8}>
              <Text style={styles.link}>{p("Export Snapshot")} →</Text>
            </Pressable>
          </View>

          <View testID="cm-summary-card" style={[styles.card, styles.summaryCard]}>
            <View style={styles.rowGap}>
              <Feather name="zap" size={16} color={colors.brand} />
              <Text style={styles.cardTitle}>{t("home.aiSummary")}</Text>
            </View>
            <Text style={styles.body}>{data.summary.body}</Text>
            <AppButton testID="cm-analysis-cta" label={p("Read Full Analysis")} variant="outline" trailingIcon="arrow-right" onPress={() => router.push(`/analysis/${id}`)} />
          </View>

          {data.news.length ? (
            <View testID="cm-news-card" style={styles.card}>
              <Text style={styles.cardTitle}>{p("Market News")}</Text>
              {data.news.map((n: any) => (
                <Text key={n.id} style={styles.newsHeadline}>• {lang === "hi" && n.headline_hi ? n.headline_hi : n.headline}</Text>
              ))}
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surfaceCard, borderBottomWidth: 1, borderBottomColor: colors.divider, paddingBottom: spacing.md, paddingHorizontal: spacing.sm },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  muted: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary },
  content: { padding: spacing.lg, gap: spacing.lg },
  card: { backgroundColor: colors.surfaceCard, borderRadius: radius.md, padding: spacing.lg, gap: spacing.sm, ...shadow.card },
  identity: { flexDirection: "row", gap: spacing.md },
  identityMeta: { flex: 1, gap: 4 },
  name: { fontFamily: fonts.bold, fontSize: 21, color: colors.text },
  sub: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, textTransform: "capitalize" },
  actionRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  chipButton: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.sm, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  chipButtonActive: { backgroundColor: colors.brand },
  chipButtonText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
  chipButtonTextActive: { color: colors.onBrand },
  kicker: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textSecondary },
  price: { fontFamily: fonts.extrabold, fontSize: 30, color: colors.text },
  unit: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
  change: { fontFamily: fonts.bold, fontSize: 15 },
  stamp: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted },
  periodRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm, flexWrap: "wrap" },
  gradeRow: { gap: spacing.sm },
  periodChip: { flexShrink: 0, height: 34, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  periodChipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  periodText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textSecondary },
  periodTextActive: { color: colors.onBrand },
  link: { fontFamily: fonts.semibold, fontSize: 13, color: colors.brand },
  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginTop: spacing.sm },
  stat: { width: "29%" },
  statLabel: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  statValue: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  cardTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  big: { fontFamily: fonts.extrabold, fontSize: 24, color: colors.text },
  mandiRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  mandiName: { fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  mandiPrice: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  note: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 17, color: colors.textMuted },
  summaryCard: { backgroundColor: colors.brandTint },
  rowGap: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  body: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.text },
  newsHeadline: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 20, color: colors.text },
});
