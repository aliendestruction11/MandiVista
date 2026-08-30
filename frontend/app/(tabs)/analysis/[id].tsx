import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

const money = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : `₹${Math.round(v).toLocaleString("en-IN")}`;

const SIGNAL: Record<string, { label: string; colour: string; icon: any }> = {
  bullish: { label: "Bullish", colour: colors.priceUp, icon: "arrow-up-right" },
  bearish: { label: "Bearish", colour: colors.priceDown, icon: "arrow-down-right" },
  neutral: { label: "Neutral", colour: colors.gold, icon: "minus" },
  unavailable: { label: "No data", colour: colors.textMuted, icon: "slash" },
};

const FACTOR_ICON: Record<string, any> = {
  price: "bar-chart-2",
  position: "activity",
  arrivals: "truck",
  demand: "shopping-bag",
  weather: "cloud-rain",
  policy: "home",
};

const WATCH_ICON: Record<string, any> = {
  arrivals: "truck",
  export: "anchor",
  weather: "cloud-drizzle",
  global: "globe",
  policy: "file-text",
};

export default function CommodityAnalysisScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, p } = useI18n();

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      setData(await api(`/commodities/${id}/analysis`, { auth: true }));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleWatch = async () => {
    if (!data) return;
    await api(`/watchlist/${id}`, { method: data.in_watchlist ? "DELETE" : "POST", auth: true });
    setData({ ...data, in_watchlist: !data.in_watchlist });
    toast.show(data.in_watchlist ? "Removed from watchlist" : p("Added to watchlist"), "success");
  };

  const up = (data?.change_pct ?? 0) >= 0;
  const outlook = data ? SIGNAL[data.outlook.direction] ?? SIGNAL.unavailable : SIGNAL.unavailable;

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable testID="an-back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/market"))} hitSlop={10} style={styles.iconButton}>
          <Feather name="arrow-left" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{p("Market Analysis")}</Text>
      </View>

      {loading ? (
        <View testID="an-loading" style={styles.center}><ActivityIndicator color={colors.brand} /></View>
      ) : failed || !data ? (
        <View testID="an-error" style={styles.center}>
          <Text style={styles.muted}>{t("common.error")}</Text>
          <AppButton testID="an-retry" label={t("common.retry")} onPress={load} />
        </View>
      ) : (
        <ScrollView
          testID="commodity-analysis-screen"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <View style={styles.identity}>
              <CommodityThumb photoUrl={data.photo_url} category={data.category} name={data.name} size={84} rounded="card" />
              <View style={styles.identityMeta}>
                <Text testID="an-name" style={styles.name}>{data.name}</Text>
                <Text style={styles.sub}>{data.name_hi ? `${data.name_hi} · ` : ""}{data.category}</Text>
                <Text style={styles.price}>{money(data.price)} <Text style={styles.unit}>/qtl</Text></Text>
                <Text style={[styles.change, { color: up ? colors.priceUp : colors.priceDown }]}>
                  {up ? "+" : ""}{data.change} ({data.change_pct}%)
                </Text>
              </View>
            </View>
            <Pressable testID="an-watchlist-toggle" onPress={toggleWatch} style={[styles.chipButton, data.in_watchlist && styles.chipButtonActive]}>
              <Feather name="star" size={13} color={data.in_watchlist ? colors.onBrand : colors.brand} />
              <Text style={[styles.chipButtonText, data.in_watchlist && styles.chipButtonTextActive]}>
                {data.in_watchlist ? "In Watchlist" : p("Add to Watchlist")}
              </Text>
            </Pressable>
          </View>

          {!data.available ? (
            <View testID="an-unavailable" style={styles.card}>
              <Feather name="info" size={20} color={colors.gold} />
              <Text style={styles.cardTitle}>{data.message}</Text>
              <Text style={styles.note}>
                Analysis needs at least 20 days of observations for this commodity. It appears
                automatically once enough price data is ingested.
              </Text>
            </View>
          ) : (
            <>
              <View testID="an-summary-card" style={[styles.card, styles.summaryCard]}>
                <View style={styles.rowGap}>
                  <Feather name="zap" size={16} color={colors.brand} />
                  <Text style={styles.cardTitle}>{p("Market Summary")}</Text>
                </View>
                <Text style={styles.body}>{data.summary.body}</Text>
              </View>

              <View testID="an-factors-card" style={styles.card}>
                <Text style={styles.cardTitle}>{p("Key Factors Affecting the Market")}</Text>
                {data.factors.map((f: any) => {
                  const s = SIGNAL[f.signal] ?? SIGNAL.unavailable;
                  return (
                    <View key={f.key} testID={`an-factor-${f.key}`} style={styles.factorRow}>
                      <View style={styles.factorIcon}>
                        <Feather name={FACTOR_ICON[f.key] ?? "circle"} size={16} color={colors.brand} />
                      </View>
                      <View style={styles.factorTexts}>
                        <Text style={styles.factorLabel}>{f.label}</Text>
                        <Text style={styles.factorDetail}>{f.detail}</Text>
                      </View>
                      <View style={[styles.signalPill, { backgroundColor: `${s.colour}1A` }]}>
                        <Text style={[styles.signalText, { color: s.colour }]}>{p(s.label)}</Text>
                        <Feather name={s.icon} size={11} color={s.colour} />
                      </View>
                    </View>
                  );
                })}
              </View>

              <View testID="an-outlook-card" style={styles.card}>
                <Text style={styles.cardTitle}>{p("Outlook")}</Text>
                <View style={styles.rowGap}>
                  <View style={[styles.outlookBadge, { backgroundColor: `${outlook.colour}1A` }]}>
                    <Feather name={outlook.icon} size={18} color={outlook.colour} />
                  </View>
                  <Text testID="an-outlook-direction" style={[styles.outlookText, { color: outlook.colour }]}>
                    {p(outlook.label)}
                  </Text>
                </View>
                <Text style={styles.body}>{data.outlook.basis}</Text>
                <View style={styles.rangeRow}>
                  <View>
                    <Text style={styles.statLabel}>{p("Observed low")}</Text>
                    <Text style={styles.statValue}>{money(data.outlook.observed_range.low)}</Text>
                  </View>
                  <View>
                    <Text style={styles.statLabel}>{p("Observed high")}</Text>
                    <Text style={styles.statValue}>{money(data.outlook.observed_range.high)}</Text>
                  </View>
                  <View>
                    <Text style={styles.statLabel}>{p("History")}</Text>
                    <Text style={styles.statValue}>{data.outlook.days_of_history} days</Text>
                  </View>
                </View>
                <Text style={styles.note}>
                  Observed range from stored data. MandiVista does not publish target prices.
                </Text>
              </View>

              <View testID="an-watch-card" style={styles.card}>
                <Text style={styles.cardTitle}>{p("What to Watch Next")}</Text>
                <View style={styles.watchGrid}>
                  {data.watch_next.map((w: any) => (
                    <View key={w.key} style={styles.watchItem}>
                      <Feather name={WATCH_ICON[w.key] ?? "circle"} size={16} color={colors.brand} />
                      <Text style={styles.watchLabel}>{w.label}</Text>
                    </View>
                  ))}
                </View>
              </View>

              <View testID="an-disclaimer" style={[styles.card, styles.disclaimerCard]}>
                <Feather name="info" size={15} color={colors.textSecondary} />
                <Text style={styles.note}>{data.disclaimer}</Text>
              </View>
            </>
          )}

          <AppButton testID="an-open-market" label={p("Open Market Page")} variant="outline" trailingIcon="arrow-right" onPress={() => router.push(`/commodity/${id}`)} />
        </ScrollView>
      )}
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
  identityMeta: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.bold, fontSize: 20, color: colors.text },
  sub: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, textTransform: "capitalize" },
  price: { fontFamily: fonts.extrabold, fontSize: 22, color: colors.text, marginTop: 4 },
  unit: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  change: { fontFamily: fonts.bold, fontSize: 13 },
  chipButton: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.sm, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  chipButtonActive: { backgroundColor: colors.brand },
  chipButtonText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
  chipButtonTextActive: { color: colors.onBrand },
  summaryCard: { backgroundColor: colors.brandTint },
  rowGap: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  cardTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.text },
  factorRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  factorIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.brandTint, alignItems: "center", justifyContent: "center" },
  factorTexts: { flex: 1, gap: 2 },
  factorLabel: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  factorDetail: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 16, color: colors.textSecondary },
  signalPill: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: radius.pill, paddingVertical: 4, paddingHorizontal: 8 },
  signalText: { fontFamily: fonts.semibold, fontSize: 11 },
  outlookBadge: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  outlookText: { fontFamily: fonts.extrabold, fontSize: 19 },
  rangeRow: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.sm },
  statLabel: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  statValue: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  note: { flex: 1, fontFamily: fonts.regular, fontSize: 11, lineHeight: 17, color: colors.textMuted },
  watchGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  watchItem: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.surfaceMuted, borderRadius: radius.sm, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  watchLabel: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  disclaimerCard: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, backgroundColor: colors.surfaceMuted },
});
