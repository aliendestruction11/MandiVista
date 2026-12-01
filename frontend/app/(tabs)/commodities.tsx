import { Feather } from "@expo/vector-icons";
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
import { useI18n } from "@/src/i18n";
import { colors, control, radius, shadow, spacing, type } from "@/src/theme/tokens";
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

export default function CommoditiesScreen() {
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
        <AppHeader />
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
        <AppHeader />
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
      <AppHeader />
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
        <Text testID="commodities-title" style={styles.title}>
          {t("nav.commodities")}
        </Text>
        <Text style={styles.subtitle}>{t("commodities.subtitle")}</Text>

        <View style={styles.search}>
          <Feather name="search" size={20} color={colors.textMuted} />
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
              <Feather name="x" size={20} color={colors.textMuted} />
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
                <Feather
                  name={CATEGORY_ICON[entry.key] ?? "circle"}
                  size={15}
                  color={active ? colors.onBrand : colors.brand}
                />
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
                  <View style={styles.rowTop}>
                    <CommodityThumb
                      photoUrl={item.photo_url}
                      slug={item.slug}
                      category={item.category}
                      name={item.name}
                      size={52}
                    />
                    <View style={styles.rowNames}>
                      <Text style={styles.name} numberOfLines={1}>
                        {label(item)}
                      </Text>
                      <Text style={styles.categoryTag}>
                        {categories.find((c) => c.key === item.category)?.label ??
                          item.category}
                      </Text>
                    </View>
                    <DeltaPill changePct={item.change_pct} size="sm" />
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
                      <Feather
                        name="bookmark"
                        size={22}
                        color={watched ? colors.brand : colors.inkFaint}
                      />
                    </Pressable>
                  </View>

                  <View style={styles.rowBody}>
                    <View style={styles.markets}>
                      {item.top_markets.slice(0, 2).map((market) => (
                        <View key={market.market_name} style={styles.marketChip}>
                          <View style={styles.marketNameRow}>
                            <Feather name="map-pin" size={12} color={colors.textMuted} />
                            <Text style={styles.marketName} numberOfLines={1}>
                              {market.market_name}
                            </Text>
                          </View>
                          <Text style={styles.marketPrice}>{money(market.price)}</Text>
                        </View>
                      ))}
                    </View>
                    <Sparkline
                      values={item.sparkline}
                      width={120}
                      height={44}
                      positive={(item.change_pct ?? 0) >= 0}
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        <View testID="commodities-plans-card" style={styles.findCard}>
          <View style={styles.findIcon}>
            <Feather name="users" size={20} color={colors.brand} />
          </View>
          <View style={styles.findBody}>
            <Text style={styles.findTitle}>{t("commodities.findForMe")}</Text>
            <Text style={styles.findText}>{t("commodities.findForMeBody")}</Text>
          </View>
          <AppButton
            testID="commodities-go-premium"
            label={t("commodities.sendRequest")}
            trailingIcon="arrow-right"
            onPress={() => router.push("/connect?findForMe=1")}
            style={styles.findButton}
          />
        </View>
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

  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    height: control.inputHeight,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  searchInput: { flex: 1, ...type.body, color: colors.text, paddingVertical: 0 },

  chipRow: { gap: spacing.sm, paddingVertical: spacing.lg, paddingRight: spacing.xs },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
  },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { ...type.label, color: colors.text },
  chipTextActive: { color: colors.onBrand },

  list: { gap: spacing.md },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  pressed: { backgroundColor: colors.surface },
  row: { padding: spacing.lg, gap: spacing.md },
  rowTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  rowNames: { flex: 1, minWidth: 0 },
  name: { ...type.h3, fontSize: 17, color: colors.text },
  categoryTag: { ...type.caption, color: colors.textMuted },
  bookmark: { width: 40, height: 40, alignItems: "center", justifyContent: "center", marginRight: -spacing.sm },

  rowBody: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  markets: { flex: 1, minWidth: 0, gap: spacing.sm },
  marketChip: {
    backgroundColor: colors.brandTint,
    borderRadius: radius.md,
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    gap: 1,
  },
  marketNameRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  marketName: { ...type.caption, fontSize: 13, color: colors.textSecondary, flexShrink: 1 },
  marketPrice: { ...type.numSm, color: colors.text },

  empty: { alignItems: "center", gap: spacing.md, padding: spacing.xxl },
  emptyBody: { ...type.body, color: colors.textMuted, textAlign: "center" },

  findCard: {
    marginTop: spacing.xl,
    backgroundColor: colors.brandTint,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  findIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
  },
  findBody: { gap: 2 },
  findTitle: { ...type.h2, fontSize: 19, color: colors.brand },
  findText: { ...type.caption, color: colors.textSecondary },
  findButton: { alignSelf: "flex-start" },
});
