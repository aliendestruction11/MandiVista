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
import { Sparkline } from "@/src/components/Sparkline";
import { useI18n } from "@/src/i18n";
import { placeName } from "@/src/utils/places";
import { ScalePage, useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, shadow, spacing, type } from "@/src/theme/tokens";
import { DeltaPill } from "@/src/ui/DeltaPill";

type TopMarket = { market_name: string; state: string | null; price: number | null };

type Snapshot = {
  id: string;
  slug: string;
  name: string;
  name_hi: string | null;
  category: string;
  photo_url: string | null;
  has_data: boolean;
  price: number | null;
  change: number | null;
  change_pct: number | null;
  sparkline: number[];
  top_markets: TopMarket[];
  last_updated: string | null;
};

type MarketPayload = {
  pulse: Snapshot[];
  last_updated: string | null;
  watchlist_empty: boolean;
};

const money = (value: number | null | undefined) =>
  value === null || value === undefined
    ? "—"
    : `₹${Math.round(value).toLocaleString("en-IN")}`;

const today = () => new Date().toISOString().slice(0, 10);

const longDate = (iso: string | null) => {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

function MarketScreen() {
  const styles = useScaledStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t, lang } = useI18n();

  const [data, setData] = useState<MarketPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setFailed(false);
    try {
      setData(await api<MarketPayload>("/market", { auth: true }));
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

  const label = (item: Snapshot) => (lang === "hi" && item.name_hi ? item.name_hi : item.name);

  if (loading) {
    return (
      <View style={styles.root}>
        <AppHeader />
        <View testID="market-loading" style={styles.center}>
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
        <View testID="market-error" style={styles.center}>
          <Feather name="wifi-off" size={24} color={colors.error} />
          <Text style={styles.muted}>{t("common.error")}</Text>
          <AppButton testID="market-retry" label={t("common.retry")} onPress={() => load()} />
        </View>
      </View>
    );
  }

  const rows = data.pulse;
  // Observations are dated, not timestamped, so "Live" can only honestly mean
  // "today's prices are in". Anything older shows its date instead.
  const isLive = Boolean(data.last_updated && data.last_updated >= today());

  return (
    <View style={styles.root}>
      <AppHeader />
      <ScrollView
        testID="market-screen"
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
        <Text style={styles.subtitle}>
          {t("market.yourWatchlist")} ({rows.length})
        </Text>

        <View style={styles.freshness}>
          <Feather name="calendar" size={15} color={colors.text} />
          <Text style={styles.freshnessText}>{longDate(data.last_updated)}</Text>
          <View style={styles.freshnessDivider} />
          {isLive ? (
            <View testID="market-live" style={styles.liveRow}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>{t("market.live")}</Text>
            </View>
          ) : (
            <Text style={styles.freshnessText}>
              {t("market.updated")} {longDate(data.last_updated)}
            </Text>
          )}
        </View>

        {rows.length === 0 ? (
          <View testID="market-pulse-empty" style={[styles.card, styles.empty]}>
            <Feather name="bookmark" size={26} color={colors.inkFaint} />
            <Text style={styles.emptyTitle}>{t("market.emptyTitle")}</Text>
            <Text style={styles.emptyBody}>{t("market.emptyBody")}</Text>
            <AppButton
              testID="market-browse"
              label={t("market.browse")}
              variant="outline"
              onPress={() => router.push("/commodities")}
            />
          </View>
        ) : (
          <View testID="market-pulse-row" style={styles.list}>
            {rows.map((item) => (
              <Pressable
                key={item.id}
                testID={`market-card-${item.slug}`}
                accessibilityRole="button"
                onPress={() => router.push(`/commodity/${item.id}`)}
                style={({ pressed }) => [styles.card, styles.commodityCard, pressed && styles.pressed]}
              >
                <CommodityThumb
                  photoUrl={item.photo_url}
                  slug={item.slug}
                  category={item.category}
                  name={item.name}
                  size={50}
                />

                <View style={styles.left}>
                  <Text style={styles.name} numberOfLines={1}>
                    {label(item)}
                  </Text>
                  <View style={styles.markets}>
                    {item.top_markets.length === 0 ? (
                      <Text style={styles.noMarket}>—</Text>
                    ) : (
                      item.top_markets.slice(0, 1).map((market) => (
                        <View key={market.market_name} style={styles.marketChip}>
                          <View style={styles.marketNameRow}>
                            <Feather name="map-pin" size={9} color={colors.textSecondary} />
                            <Text style={styles.marketName} numberOfLines={1}>
                              {placeName(market.market_name, lang)}
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.marketPrice,
                              { color: (item.change ?? 0) < 0 ? colors.downInk : colors.upInk },
                            ]}
                          >
                            {item.change === null || item.change === undefined
                              ? "—"
                              : `${item.change < 0 ? "−" : "+"}₹${Math.abs(Math.round(item.change)).toLocaleString("en-IN")}`}
                          </Text>
                        </View>
                      ))
                    )}
                  </View>
                </View>

                <View style={styles.rule} />

                <View style={styles.rightCol}>
                  <Text style={styles.price} numberOfLines={1}>
                    {money(item.price)}
                    <Text style={styles.unit}> {item.category === "meals" ? "/ton" : "/qtl"}</Text>
                  </Text>
                  <DeltaPill
                    changePct={item.change_pct}
                    style={styles.delta}
                  />
                  <Sparkline
                    values={item.sparkline}
                    width={104}
                    height={20}
                    positive={(item.change_pct ?? 0) >= 0}
                  />
                </View>

                <Feather name="chevron-right" size={15} color={colors.text} />
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  // The mockup runs cards nearly edge to edge on this screen; headings sit further in.
  content: { paddingHorizontal: 6, paddingTop: 4 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.xl },
  muted: { ...type.body, color: colors.textMuted, textAlign: "center" },

  title: { ...type.h1, fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 32, color: colors.text, marginHorizontal: 11 },
  subtitle: { ...type.body, fontSize: 13.5, lineHeight: 18, color: colors.text, marginTop: 1, marginHorizontal: 11 },

  freshness: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 9,
    marginBottom: 9,
    marginHorizontal: 11,
  },
  freshnessText: { ...type.caption, fontSize: 11.5, lineHeight: 16, color: colors.text },
  freshnessDivider: { width: 1, height: 14, backgroundColor: colors.borderStrong },
  liveRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.success },
  liveText: { ...type.caption, fontSize: 11.5, lineHeight: 16, color: colors.upInk, fontFamily: fonts.bold },

  list: { gap: 6 },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.divider,
    ...shadow.card,
  },
  commodityCard: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, paddingHorizontal: 9 },
  pressed: { backgroundColor: colors.surface },

  left: { flex: 1, minWidth: 0, gap: 4 },
  name: { ...type.h2, fontSize: 13.5, lineHeight: 18, color: colors.text },
  markets: { flexDirection: "row", gap: 6 },
  marketChip: {
    flex: 1,
    minWidth: 0,
    backgroundColor: "#EAF3EA",
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 7,
    gap: 1,
  },
  marketNameRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  marketName: { ...type.caption, fontSize: 10, lineHeight: 14, color: colors.text, flexShrink: 1 },
  marketPrice: { ...type.numSm, fontSize: 11.5, lineHeight: 16, color: colors.text },
  noMarket: { ...type.body, color: colors.textMuted },

  rule: { alignSelf: "stretch", width: 1, backgroundColor: colors.divider, marginVertical: 2 },
  rightCol: { width: 108, alignItems: "flex-start", gap: 2 },
  price: { ...type.numLg, fontSize: 17.5, lineHeight: 24, color: colors.text },
  unit: { ...type.caption, fontSize: 10, lineHeight: 14, color: colors.textSecondary },
  delta: { borderRadius: 8, alignSelf: "stretch", justifyContent: "center" },

  empty: { alignItems: "center", gap: spacing.md, padding: spacing.xxl },
  emptyTitle: { ...type.h3, color: colors.text },
  emptyBody: { ...type.body, color: colors.textMuted, textAlign: "center" },
});


export default function MarketScreenPage() {
  return (
    <ScalePage page="market">
      <MarketScreen />
    </ScalePage>
  );
}
