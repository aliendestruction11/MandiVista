import { Feather, Ionicons } from "@/src/ui/icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { AppHeader } from "@/src/components/AppHeader";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { Sparkline } from "@/src/components/Sparkline";
import { useToast } from "@/src/components/Toast";
import { useAuth } from "@/src/context/AuthContext";
import { openWhatsApp } from "@/src/utils/whatsapp";
import { useI18n } from "@/src/i18n";
import { placeName } from "@/src/utils/places";
import { ScalePage, useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, shadow, spacing, type } from "@/src/theme/tokens";
import { DeltaPill } from "@/src/ui/DeltaPill";

type TopMarket = { market_name: string; state: string | null; price: number | null };

type Item = {
  id: string;
  slug: string;
  name: string;
  name_hi: string | null;
  category: string;
  photo_url: string | null;
  price: number | null;
  change_pct: number | null;
  sparkline: number[];
  top_markets: TopMarket[];
  in_watchlist?: boolean;
};

type Category = { key: string; label: string; count: number };

type Payload = {
  watchlist: Item[];
  items: Item[];
  categories: Category[];
  total: number;
};

const CATEGORY_TINT: Record<string, string> = {
  all: colors.brand,
  spices: colors.brandLight,
  oilseeds: "#E08A1E",
  pulses: "#B5651D",
  grains: colors.gold,
  cotton: "#7C8794",
};

const CATEGORY_ICON: Record<string, React.ComponentProps<typeof Feather>["name"]> = {
  all: "grid",
  spices: "feather",
  oilseeds: "droplet",
  pulses: "circle",
  grains: "sun",
  cotton: "cloud",
};

/** Mockup order (design-references/07-commodities.png); anything unlisted follows. */
const CATEGORY_ORDER = ["all", "spices", "oilseeds", "pulses", "grains", "cotton"];

const money = (value: number | null | undefined) =>
  value === null || value === undefined
    ? "—"
    : `₹${Math.round(value).toLocaleString("en-IN")}`;

function CommoditiesScreen() {
  const { business } = useAuth();
  const styles = useScaledStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { t, lang } = useI18n();

  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setFailed(false);
    try {
      setData(await api<Payload>("/commodities", { auth: true }));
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

  const label = (item: Item) => (lang === "hi" && item.name_hi ? item.name_hi : item.name);

  const categories = useMemo(() => {
    const rank = (key: string) => {
      const index = CATEGORY_ORDER.indexOf(key);
      return index === -1 ? CATEGORY_ORDER.length : index;
    };
    return [...(data?.categories ?? [])].sort((a, b) => rank(a.key) - rank(b.key));
  }, [data]);

  const watchedIds = useMemo(
    () => new Set((data?.watchlist ?? []).map((item) => item.id)),
    [data],
  );

  /** Filtering stays on the client: the full list is 18 rows and already loaded. */
  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (data?.items ?? []).filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!term) return true;
      return (
        item.name.toLowerCase().includes(term) ||
        (item.name_hi ?? "").toLowerCase().includes(term) ||
        item.slug.includes(term)
      );
    });
  }, [data, category, query]);

  const toggleWatch = async (item: Item) => {
    const watched = watchedIds.has(item.id);
    try {
      await api(`/watchlist/${item.id}`, { method: watched ? "DELETE" : "POST", auth: true });
      toast.show(
        `${label(item)} ${watched ? t("commodities.removed") : t("home.addedToWatchlist")}`,
        "success",
      );
      load(true);
    } catch (e: any) {
      toast.show(e?.message ?? t("common.error"), "error");
    }
  };

  if (loading) {
    return (
      <View style={styles.root}>
        <AppHeader title={t("nav.commodities")} />
        <View testID="commodities-loading" style={styles.center}>
          <ActivityIndicator color={colors.brand} />
          <Text style={styles.muted}>{t("common.loading")}</Text>
        </View>
      </View>
    );
  }

  if (failed || !data) {
    return (
      <View style={styles.root}>
        <AppHeader title={t("nav.commodities")} />
        <View testID="commodities-error" style={styles.center}>
          <Feather name="wifi-off" size={24} color={colors.error} />
          <Text style={styles.muted}>{t("common.error")}</Text>
          <AppButton testID="commodities-retry" label={t("common.retry")} onPress={() => load()} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <AppHeader title={t("nav.commodities")} />
      <ScrollView
        testID="commodities-screen"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => load(true)}
            tintColor={colors.brand}
          />
        }
      >
        <Text style={styles.subtitle}>{t("commodities.subtitle")}</Text>

        <View style={styles.search}>
          <Feather name="search" size={16} color={colors.text} />
          <TextInput
            testID="commodities-search-input"
            value={query}
            onChangeText={setQuery}
            placeholder={t("commodities.searchPlaceholder")}
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {query ? (
            <Pressable
              testID="commodities-search-clear"
              accessibilityRole="button"
              accessibilityLabel={t("common.clear")}
              onPress={() => setQuery("")}
              hitSlop={10}
            >
              <Feather name="x" size={16} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          testID="commodities-category-row"
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {categories.map((entry) => {
            const active = entry.key === category;
            return (
              <Pressable
                key={entry.key}
                testID={`commodities-category-${entry.key}`}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setCategory(entry.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                {entry.key === "all" ? null : (
                  <Feather
                    name={CATEGORY_ICON[entry.key] ?? "circle"}
                    size={15}
                    color={CATEGORY_TINT[entry.key] ?? colors.brand}
                  />
                )}
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {entry.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {visible.length === 0 ? (
          <View testID="commodities-empty" style={[styles.card, styles.empty]}>
            <Feather name="search" size={24} color={colors.inkFaint} />
            <Text style={styles.emptyBody}>{t("commodities.noResults")}</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {visible.map((item) => {
              const watched = watchedIds.has(item.id);
              return (
                <Pressable
                  key={item.id}
                  testID={`commodity-${item.slug}`}
                  accessibilityRole="button"
                  onPress={() => router.push(`/commodity/${item.id}`)}
                  style={({ pressed }) => [styles.card, styles.row, pressed && styles.pressed]}
                >
                  <CommodityThumb
                    photoUrl={item.photo_url}
                    slug={item.slug}
                    category={item.category}
                    name={item.name}
                    size={52}
                  />

                  <View style={styles.rowLeft}>
                    <View style={styles.nameLine}>
                      <Text style={styles.name} numberOfLines={1}>
                        {label(item)}
                      </Text>
                      <Text style={styles.categoryTag} numberOfLines={1}>
                        {categories.find((c) => c.key === item.category)?.label ?? item.category}
                      </Text>
                    </View>
                    <View style={styles.markets}>
                      {item.top_markets.slice(0, 1).map((market) => (
                        <View key={market.market_name} style={styles.marketChip}>
                          <View style={styles.marketNameRow}>
                            <Feather name="map-pin" size={9} color={colors.textSecondary} />
                            <Text style={styles.marketName} numberOfLines={1}>
                              {placeName(market.market_name, lang)}
                            </Text>
                          </View>
                          <Text style={styles.marketPrice}>{money(market.price)}</Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  <View style={styles.rowRight}>
                    <DeltaPill changePct={item.change_pct} style={styles.delta} />
                    <Sparkline
                      values={item.sparkline}
                      width={86}
                      height={24}
                      positive={(item.change_pct ?? 0) >= 0}
                    />
                  </View>

                  <Pressable
                    testID={`commodity-bookmark-${item.slug}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: watched }}
                    accessibilityLabel={`${
                      watched ? t("commodities.removed") : t("home.addToWatchlist")
                    } ${label(item)}`}
                    onPress={() => toggleWatch(item)}
                    hitSlop={10}
                    style={styles.bookmark}
                  >
                    <Ionicons
                      name={watched ? "bookmark" : "bookmark-outline"}
                      size={20}
                      color={watched ? colors.brand : colors.text}
                    />
                  </Pressable>
                </Pressable>
              );
            })}
          </View>
        )}

        <View testID="commodities-plans-card" style={styles.findCard}>
          <View style={styles.findIcon}>
            <Feather name="users" size={22} color={colors.brand} />
          </View>
          <View style={styles.findBody}>
            <Text style={styles.findTitle}>{t("commodities.findForMe")}</Text>
            <Text style={styles.findText}>{t("commodities.findForMeBody")}</Text>
          </View>
          <AppButton
            testID="commodities-go-premium"
            label={t("commodities.sendRequest")}
            trailingIcon="arrow-right"
            onPress={() =>
              openWhatsApp(
                "Hello MandiVista, I am looking for a business connection (buyer / seller). " +
                  "Please help me find the right contacts." +
                  (business?.business_name ? `\n\n${business.business_name}` : ""),
              )
            }
            style={styles.findButton}
          />
        </View>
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

  title: { ...type.h1, fontFamily: fonts.extrabold, fontSize: 25, lineHeight: 31, color: colors.text, marginHorizontal: 11 },
  subtitle: { ...type.body, fontSize: 13.5, color: colors.text, marginTop: 1, marginHorizontal: 11 },

  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 33,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
    paddingHorizontal: 13,
    marginTop: 10,
    marginHorizontal: 5,
    ...shadow.card,
  },
  searchInput: { flex: 1, ...type.body, fontSize: 12.5, color: colors.text, paddingVertical: 0 },

  chipRow: { gap: 7, paddingVertical: 10, paddingHorizontal: 5 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 33,
    paddingHorizontal: 13,
    borderRadius: 17,
    backgroundColor: colors.surfaceCard,
    ...shadow.card,
  },
  chipActive: { borderWidth: 1.5, borderColor: colors.brand, backgroundColor: colors.surfaceCard },
  chipText: { ...type.label, fontFamily: fonts.medium, fontSize: 12.5, color: colors.text },
  chipTextActive: { color: colors.brand, fontFamily: fonts.bold },

  list: { gap: 6 },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.divider,
    ...shadow.card,
  },
  pressed: { backgroundColor: colors.surface },
  row: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 7, paddingHorizontal: 9 },
  rowLeft: { flex: 1, minWidth: 0, gap: 4 },
  nameLine: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  name: { ...type.h3, fontFamily: fonts.bold, fontSize: 14, lineHeight: 18, color: colors.text, flexShrink: 1 },
  categoryTag: { ...type.caption, fontSize: 11, color: colors.textSecondary, flexShrink: 0 },
  rowRight: { width: 88, alignItems: "flex-start", gap: 3 },
  delta: { borderRadius: 8, alignSelf: "stretch", justifyContent: "center" },
  bookmark: { width: 22, alignItems: "center", justifyContent: "center" },

  markets: { flexDirection: "row", gap: 6 },
  marketChip: {
    flex: 1,
    minWidth: 0,
    backgroundColor: "#EAF3EA",
    borderRadius: 8,
    paddingVertical: 3,
    paddingHorizontal: 7,
    gap: 0,
  },
  marketNameRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  marketName: { ...type.caption, fontSize: 9.5, color: colors.text, flexShrink: 1 },
  marketPrice: { ...type.numSm, fontSize: 12.5, lineHeight: 16, color: colors.text },

  empty: { alignItems: "center", gap: spacing.md, padding: spacing.xxl },
  emptyBody: { ...type.body, color: colors.textMuted, textAlign: "center" },

  // "Find for Me": icon tile | text | button, on a pale green wash.
  findCard: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: "#EAF6EA",
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  findIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
  },
  findBody: { flex: 1, minWidth: 0, gap: 1, paddingLeft: 9, borderLeftWidth: 1, borderLeftColor: colors.divider },
  findTitle: { ...type.h2, fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 22, color: colors.upInk },
  findText: { ...type.caption, fontSize: 10.5, lineHeight: 14, color: colors.text },
  findButton: { alignSelf: "center", minHeight: 34, height: 34, paddingHorizontal: 12 },
});


export default function CommoditiesScreenPage() {
  return (
    <ScalePage page="commodities">
      <CommoditiesScreen />
    </ScalePage>
  );
}
