import { Feather } from "@/src/ui/icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { AppHeader } from "@/src/components/AppHeader";
import { useI18n } from "@/src/i18n";
import { ScalePage, useScaledStyles } from "@/src/theme/scale";
import { colors, control, fonts, radius, shadow, spacing, type } from "@/src/theme/tokens";
import { BusinessCard, BusinessTile, TILE_WIDTH, type Business, type BusinessCommodity } from "@/src/ui/BusinessCard";

type BusinessType = { key: string; label: string; label_hi: string; count: number };

type Payload = {
  business_types: BusinessType[];
  recommended: Business[];
  featured: Business[];
};

const compact = (value: number) =>
  value >= 1000 ? `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}K` : String(value);

function ConnectScreen() {
  const styles = useScaledStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t, lang } = useI18n();

  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [typeKey, setTypeKey] = useState("all");
  const [commoditySlug, setCommoditySlug] = useState("all");
  const [query, setQuery] = useState("");

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setFailed(false);
    try {
      setData(await api<Payload>("/connect/home", { auth: true }));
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

  const typeChips = useMemo(() => {
    const types = data?.business_types ?? [];
    const total = types.reduce((sum, entry) => sum + entry.count, 0);
    return [{ key: "all", label: t("connect.allTypes"), label_hi: "सभी", count: total }, ...types];
  }, [data, t]);

  /** Commodity chips are built from whatever the listed businesses actually deal in. */
  const commodityChips = useMemo(() => {
    const seen = new Map<string, BusinessCommodity>();
    [...(data?.recommended ?? []), ...(data?.featured ?? [])].forEach((business) =>
      business.commodities.forEach((commodity) => {
        if (!seen.has(commodity.slug)) seen.set(commodity.slug, commodity);
      }),
    );
    return [...seen.values()].slice(0, 8);
  }, [data]);

  const matches = useCallback(
    (business: Business) => {
      if (typeKey !== "all") {
        const labels = business.business_type_labels.map((entry) => entry.toLowerCase());
        const wanted = (data?.business_types ?? []).find((entry) => entry.key === typeKey);
        if (wanted && !labels.includes(wanted.label.toLowerCase())) return false;
      }
      if (commoditySlug !== "all") {
        if (!business.commodities.some((commodity) => commodity.slug === commoditySlug)) return false;
      }
      const term = query.trim().toLowerCase();
      if (!term) return true;
      return (
        business.business_name.toLowerCase().includes(term) ||
        (business.city ?? "").toLowerCase().includes(term) ||
        (business.state ?? "").toLowerCase().includes(term) ||
        business.commodities.some((commodity) => commodity.name.toLowerCase().includes(term))
      );
    },
    [typeKey, commoditySlug, query, data],
  );

  const recommended = (data?.recommended ?? []).filter(matches);
  const featured = (data?.featured ?? []).filter(matches);

  if (loading) {
    return (
      <View style={styles.root}>
        <AppHeader />
        <View testID="connect-loading" style={styles.center}>
          <ActivityIndicator color={colors.brand} />
        </View>
      </View>
    );
  }

  if (failed || !data) {
    return (
      <View style={styles.root}>
        <AppHeader />
        <View testID="connect-error" style={styles.center}>
          <Feather name="wifi-off" size={24} color={colors.error} />
          <Text style={styles.muted}>{t("common.error")}</Text>
          <AppButton testID="connect-retry" label={t("common.retry")} onPress={() => load()} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <AppHeader />
      <ScrollView
        testID="connect-screen"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.brand} />
        }
      >
        <View style={styles.searchRow}>
          <View style={styles.search}>
            <Feather name="search" size={15} color={colors.text} />
            <TextInput
              testID="connect-search-input"
              value={query}
              onChangeText={setQuery}
              placeholder={t("connect.searchPlaceholder")}
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
              returnKeyType="search"
            />
          </View>
          <Pressable
            testID="connect-filters"
            accessibilityRole="button"
            onPress={() => router.push("/connect/filters" as any)}
            style={styles.filterButton}
          >
            <Feather name="sliders" size={14} color={colors.brand} />
            <Text style={styles.filterText}>{t("connect.filters")}</Text>
          </Pressable>
        </View>

        <ChipRow
          testID="connect-type-row"
          icon="users"
          items={typeChips.map((entry) => ({
            key: entry.key,
            label: lang === "hi" && entry.label_hi ? entry.label_hi : entry.label,
            meta: compact(entry.count),
          }))}
          active={typeKey}
          onSelect={setTypeKey}
        />

        {commodityChips.length > 0 ? (
          <ChipRow
            testID="connect-commodity-row"
            icon="feather"
            items={[
              { key: "all", label: t("connect.allTypes") },
              ...commodityChips.map((commodity) => ({
                key: commodity.slug,
                label: lang === "hi" && commodity.name_hi ? commodity.name_hi : commodity.name,
              })),
            ]}
            active={commoditySlug}
            onSelect={setCommoditySlug}
          />
        ) : null}

        <View style={styles.listHead}>
          <Text style={styles.listTitle}>{t("connect.businessesForYou")}</Text>
          <Text style={styles.listCount}>
            {recommended.length + featured.length} {t("connect.businessCount")}
          </Text>
        </View>

        {recommended.length === 0 && featured.length === 0 ? (
          <View testID="connect-empty" style={[styles.card, styles.empty]}>
            <Feather name="search" size={24} color={colors.inkFaint} />
            <Text style={styles.emptyBody}>{t("connect.noResults")}</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {recommended.map((business) => (
              <BusinessCard
                key={business.id}
                business={business}
                onPress={() => router.push(`/business/${business.id}`)}
                mutualLabel={t("connect.mutualConnections")}
              />
            ))}
          </View>
        )}

        {featured.length > 0 ? (
          <View style={styles.featuredBlock}>
            <Text style={styles.featuredHeading}>{t("connect.featured")}</Text>
            <ScrollView
              testID="featured-slider"
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={TILE_WIDTH + 8}
              decelerationRate="fast"
              contentContainerStyle={styles.slider}
            >
              {featured.map((business) => (
                <BusinessTile
                  key={business.id}
                  business={business}
                  featured
                  onPress={() => router.push(`/business/${business.id}`)}
                  mutualLabel={t("connect.mutualConnections")}
                />
              ))}
            </ScrollView>
            <Text style={styles.featuredNote}>{t("connect.featuredNote")}</Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function ChipRow({
  items,
  active,
  onSelect,
  icon,
  testID,
}: {
  items: { key: string; label: string; meta?: string }[];
  active: string;
  onSelect: (key: string) => void;
  icon: React.ComponentProps<typeof Feather>["name"];
  testID: string;
}) {
  const styles = useScaledStyles(baseStyles);
  return (
    <View style={styles.chipRowWrap}>
      <View style={styles.chipLead}>
        <Feather name={icon} size={18} color={colors.brand} />
      </View>
      <ScrollView
        testID={testID}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
      >
        {items.map((item) => {
          const selected = item.key === active;
          return (
            <Pressable
              key={item.key}
              testID={`${testID}-${item.key}`}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onSelect(item.key)}
              style={[item.meta ? styles.chip : styles.chipPill, selected && styles.chipActive]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextActive]} numberOfLines={1}>
                {item.label}
              </Text>
              {item.meta ? (
                <View style={selected ? undefined : styles.chipMetaPill}>
                  <Text style={[styles.chipMeta, selected && styles.chipTextActive]}>{item.meta}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  content: { paddingHorizontal: control.screenPadding, paddingTop: 6 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.xl },
  muted: { ...type.body, color: colors.textMuted },

  searchRow: { flexDirection: "row", gap: 7, alignItems: "center" },
  search: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    height: 30,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceCard,
    paddingHorizontal: 9,
  },
  searchInput: { flex: 1, ...type.body, fontSize: 10, lineHeight: 14, color: colors.text, paddingVertical: 0 },
  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    height: 30,
    width: 70,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.brand,
    backgroundColor: colors.surfaceCard,
  },
  filterText: { ...type.label, fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.brand },

  chipRowWrap: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  chipLead: {
    width: 35,
    height: 35,
    borderRadius: 8,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  chipRow: { gap: 6, paddingRight: 4, paddingVertical: 2 },
  chip: {
    minHeight: 35,
    paddingHorizontal: 11,
    borderRadius: 8,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
    ...shadow.card,
  },
  chipPill: {
    height: 26,
    paddingHorizontal: 12,
    borderRadius: 13,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  chipMetaPill: { backgroundColor: "#E8F6E8", borderRadius: 8, paddingHorizontal: 7, paddingVertical: 1 },
  chipActive: { backgroundColor: colors.brand },
  chipText: { ...type.label, fontFamily: fonts.medium, fontSize: 10, lineHeight: 14, color: colors.text },
  chipTextActive: { color: colors.onBrand },
  chipMeta: { ...type.tiny, fontFamily: fonts.medium, fontSize: 10, lineHeight: 14, color: colors.upInk },

  listHead: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginTop: 16,
    marginBottom: 8,
  },
  listTitle: { ...type.h2, fontFamily: fonts.extrabold, fontSize: 15.5, lineHeight: 21, color: colors.text, flexShrink: 1 },
  listCount: { ...type.caption, fontSize: 10, lineHeight: 14, color: colors.textSecondary },

  list: { gap: 6 },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    ...shadow.card,
  },
  featuredBlock: { marginTop: spacing.xl, gap: 6 },
  slider: { gap: 8, paddingRight: 8 },
  featuredHeading: { ...type.h2, fontFamily: fonts.extrabold, fontSize: 15.5, lineHeight: 21, color: colors.text },
  featuredNote: { ...type.caption, color: colors.textMuted },

  empty: { alignItems: "center", gap: spacing.md, padding: spacing.xxl },
  emptyBody: { ...type.body, color: colors.textMuted, textAlign: "center" },
});


export default function ConnectScreenPage() {
  return (
    <ScalePage page="connect">
      <ConnectScreen />
    </ScalePage>
  );
}
