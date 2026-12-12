import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";
import { AppHeader } from "@/src/components/AppHeader";

const money = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : `₹${Math.round(v).toLocaleString("en-IN")}`;

const SORTS = [
  { key: "price", label: "Highest price" },
  { key: "arrivals", label: "Most arrivals" },
  { key: "name", label: "A–Z" },
] as const;

export default function MandiPricesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, p } = useI18n();

  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<"mandis" | "export">("mandis");
  const [sort, setSort] = useState<string>("price");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(
    async (order: string) => {
      setLoading(true);
      setFailed(false);
      try {
        setData(await api(`/commodities/${id}/mandis?sort=${order}`, { auth: true }));
      } catch {
        setFailed(true);
      } finally {
        setLoading(false);
      }
    },
    [id],
  );

  useEffect(() => {
    load(sort);
  }, [load, sort]);

  return (
    <View style={styles.root}>
      <AppHeader onBack={() => (router.canGoBack() ? router.back() : router.replace(`/commodity/${id}`))} backTestID="mp-back" />
      <View style={styles.header}>

        <View style={styles.headerTexts}>
          <Text testID="mp-title" style={styles.headerTitle}>{p("Major Mandi Prices")}</Text>
          <Text style={styles.headerSub}>{data?.commodity?.name ?? ""}</Text>
        </View>
      </View>

      <View style={styles.tabRow}>
        {(["mandis", "export"] as const).map((key) => (
          <Pressable
            key={key}
            testID={`mp-tab-${key}`}
            onPress={() => setTab(key)}
            style={[styles.tab, tab === key && styles.tabActive]}
          >
            <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>
              {key === "mandis" ? p("Major Mandi Prices") : p("Export Snapshot")}
            </Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View testID="mp-loading" style={styles.center}><ActivityIndicator color={colors.brand} /></View>
      ) : failed || !data ? (
        <View testID="mp-error" style={styles.center}>
          <Text style={styles.muted}>{t("common.error")}</Text>
          <AppButton testID="mp-retry" label={t("common.retry")} onPress={() => load(sort)} />
        </View>
      ) : (
        <ScrollView
          testID="mandi-prices-screen"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
          showsVerticalScrollIndicator={false}
        >
          {tab === "mandis" ? (
            <>
              <View testID="mp-summary" style={styles.card}>
                <View style={styles.summaryRow}>
                  {[
                    [p("Reporting mandis"), data.summary.markets],
                    ["Highest", money(data.summary.highest)],
                    ["Lowest", money(data.summary.lowest)],
                    ["Average", money(data.summary.average)],
                  ].map(([label, value]: any, index) => (
                    <View key={index} style={styles.summaryItem}>
                      <Text style={styles.summaryValue}>{value}</Text>
                      <Text style={styles.summaryLabel} numberOfLines={1}>{label}</Text>
                    </View>
                  ))}
                </View>
                {data.summary.spread ? (
                  <Text style={styles.note}>
                    Spread between the highest and lowest reporting mandi: {money(data.summary.spread)} per quintal.
                  </Text>
                ) : null}
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {SORTS.map((option) => (
                  <Pressable
                    key={option.key}
                    testID={`mp-sort-${option.key}`}
                    onPress={() => setSort(option.key)}
                    style={[styles.chip, sort === option.key && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, sort === option.key && styles.chipTextActive]}>{option.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              <View style={styles.listCard}>
                {data.rows.length === 0 ? (
                  <Text style={styles.note}>
                    No mandi has reported reviewed prices for this commodity yet.
                  </Text>
                ) : (
                  data.rows.map((row: any, index: number) => (
                    <View
                      key={row.market_name}
                      testID={`mp-row-${row.market_name}`}
                      style={[styles.row, index < data.rows.length - 1 && styles.rowBorder]}
                    >
                      <View style={styles.rowMeta}>
                        <Text style={styles.rowMarket}>{row.market_name}</Text>
                        <Text style={styles.rowState}>
                          {row.state ?? "—"}{row.grade ? ` · ${row.grade}` : ""}
                        </Text>
                        <Text style={styles.rowStamp}>
                          {row.observed_on}
                          {row.arrivals && row.arrivals_unit
                            ? ` · ${Math.round(row.arrivals).toLocaleString("en-IN")} ${t(`measure.${row.arrivals_unit}` as any)}`
                            : ""}
                        </Text>
                      </View>
                      <View style={styles.rowPrices}>
                        <Text style={styles.rowPrice}>{money(row.price)}</Text>
                        {row.min_price ? (
                          <Text style={styles.rowBand}>
                            {money(row.min_price)} – {money(row.max_price)}
                          </Text>
                        ) : null}
                        {row.change_pct !== null && row.change_pct !== undefined ? (
                          <Text style={[styles.rowChange, { color: row.change_pct >= 0 ? colors.priceUp : colors.priceDown }]}>
                            {row.change_pct >= 0 ? "+" : ""}{row.change_pct}%
                          </Text>
                        ) : (
                          <Text style={styles.rowStamp}>first report</Text>
                        )}
                      </View>
                    </View>
                  ))
                )}
              </View>

              <Text style={styles.note}>
                Only admin-reviewed observations are shown. A mandi appears here the day it starts
                reporting through an ingestion source.
              </Text>
            </>
          ) : (
            <View testID="mp-export-card" style={styles.card}>
              <View style={styles.rowGap}>
                <Feather name="anchor" size={18} color={colors.gold} />
                <Text style={styles.exportTitle}>{p("Export Snapshot")}</Text>
              </View>
              <Text style={styles.exportBody}>
                Export volumes, destination countries and FOB prices are not shown because no licensed
                trade-data feed is connected yet.
              </Text>
              {data.export.hsn_heading ? (
                <View style={styles.hsnRow}>
                  <Text style={styles.summaryLabel}>{p("HSN heading")}</Text>
                  <Text style={styles.summaryValue}>{data.export.hsn_heading}</Text>
                </View>
              ) : null}
              <Text style={styles.note}>
                Connect DGCI&amp;S / TRADESTAT or APEDA and this tab fills with monthly export volumes,
                top destinations and price realisation for {data.commodity.name}.
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceCard,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTexts: { flex: 1 },
  headerTitle: { fontFamily: fonts.bold, fontSize: 17.5, lineHeight: 24, color: colors.text },
  headerSub: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  tabRow: { flexDirection: "row", backgroundColor: colors.surfaceCard, borderBottomWidth: 1, borderBottomColor: colors.divider },
  tab: { flex: 1, alignItems: "center", paddingVertical: spacing.sm, borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabActive: { borderBottomColor: colors.brand },
  tabText: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  tabTextActive: { color: colors.brand },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  muted: { fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
  content: { padding: spacing.lg, gap: spacing.md },
  card: { backgroundColor: colors.surfaceCard, borderRadius: radius.md, padding: spacing.lg, gap: spacing.sm, ...shadow.card },
  summaryRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  summaryItem: { flexGrow: 1, minWidth: 70 },
  summaryValue: { fontFamily: fonts.extrabold, fontSize: 15.5, lineHeight: 21, color: colors.text },
  summaryLabel: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  chipRow: { gap: spacing.sm },
  chip: { minHeight: 34, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  chipTextActive: { color: colors.onBrand },
  listCard: { backgroundColor: colors.surfaceCard, borderRadius: radius.md, ...shadow.card },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowMeta: { flex: 1 },
  rowMarket: { fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  rowState: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  rowStamp: { fontFamily: fonts.regular, fontSize: 10, lineHeight: 14, color: colors.textMuted },
  rowPrices: { alignItems: "flex-end" },
  rowPrice: { fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 21, color: colors.text },
  rowBand: { fontFamily: fonts.regular, fontSize: 10, lineHeight: 14, color: colors.textSecondary },
  rowChange: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16 },
  rowGap: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  exportTitle: { fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 21, color: colors.text },
  exportBody: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 18, color: colors.text },
  hsnRow: { backgroundColor: colors.surfaceMuted, borderRadius: radius.sm, padding: spacing.md },
  note: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textMuted },
});
