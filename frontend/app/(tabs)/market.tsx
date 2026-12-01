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
import { useI18n } from "@/src/i18n";
import { colors, control, radius, shadow, spacing, type } from "@/src/theme/tokens";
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

export default function MarketScreen() {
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
        <Text testID="market-title" style={styles.title}>
          {t("nav.market")}
        </Text>
        <Text style={styles.subtitle}>
          {t("market.yourWatchlist")} ({rows.length})
        </Text>

        <View style={styles.freshness}>
          <Feather name="calendar" size={15} color={colors.textMuted} />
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
                <View style={styles.cardTop}>
                  <CommodityThumb
                    photoUrl={item.photo_url}
                    slug={item.slug}
                    category={item.category}
                    name={item.name}
                    size={56}
                  />
                  <Text style={styles.name} numberOfLines={1}>
                    {label(item)}
                  </Text>
                  <Feather name="chevron-right" size={20} color={colors.inkFaint} />
                </View>

                <View style={styles.cardBody}>
                  <View style={styles.markets}>
                    {item.top_markets.length === 0 ? (
                      <Text style={styles.noMarket}>—</Text>
                    ) : (
                      item.top_markets.map((market) => (
                        <View key={market.market_name} style={styles.marketChip}>
                          <View style={styles.marketNameRow}>
                            <Feather name="map-pin" size={12} color={colors.textMuted} />
                            <Text style={styles.marketName} numberOfLines={1}>
                              {market.market_name}
                            </Text>
                          </View>
                          <Text style={styles.marketPrice}>{money(market.price)}</Text>
                        </View>
                      ))
                    )}
                  </View>

                  <View style={styles.rightCol}>
                    <Text style={styles.price}>
                      {money(item.price)}
                      <Text style={styles.unit}> /qtl</Text>
                    </Text>
                    <DeltaPill changePct={item.change_pct} change={item.change} size="sm" />
                    <Sparkline
                      values={item.sparkline}
                      width={116}
                      height={34}
                      positive={(item.change_pct ?? 0) >= 0}
                    />
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  content: { padding: control.screenPadding },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.xl },
  muted: { ...type.body, color: colors.textMuted, textAlign: "center" },

  title: { ...type.h1, color: colors.text },
  subtitle: { ...type.body, color: colors.textSecondary, marginTop: 2 },

  freshness: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  freshnessText: { ...type.caption, color: colors.textMuted },
  freshnessDivider: { width: 1, height: 14, backgroundColor: colors.borderStrong },
  liveRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.brandLight },
  liveText: { ...type.caption, color: colors.brand, fontFamily: type.label.fontFamily },

  list: { gap: spacing.md },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  commodityCard: { padding: spacing.lg, gap: spacing.md },
  pressed: { backgroundColor: colors.surface },
  cardTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  name: { ...type.h2, fontSize: 20, color: colors.text, flex: 1, minWidth: 0 },

  cardBody: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  markets: { flex: 1, minWidth: 0, gap: spacing.sm },
  marketChip: {
    backgroundColor: colors.brandTint,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    gap: 2,
  },
  marketNameRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  marketName: { ...type.caption, color: colors.textSecondary, flexShrink: 1 },
  marketPrice: { ...type.numSm, color: colors.text },
  noMarket: { ...type.body, color: colors.textMuted },

  rightCol: { alignItems: "flex-end", gap: 6 },
  price: { ...type.numLg, fontSize: 22, color: colors.text },
  unit: { ...type.caption, color: colors.textMuted },

  empty: { alignItems: "center", gap: spacing.md, padding: spacing.xxl },
  emptyTitle: { ...type.h3, color: colors.text },
  emptyBody: { ...type.body, color: colors.textMuted, textAlign: "center" },
});
