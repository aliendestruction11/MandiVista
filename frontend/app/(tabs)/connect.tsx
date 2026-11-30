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
import { useI18n } from "@/src/i18n";
import { colors, control, radius, shadow, spacing, type } from "@/src/theme/tokens";
import { BusinessCard, type Business, type BusinessCommodity } from "@/src/ui/BusinessCard";

type BusinessType = { key: string; label: string; label_hi: string; count: number };

type Payload = {
  business_types: BusinessType[];
  recommended: Business[];
  featured: Business[];
};

const compact = (value: number) =>
  value >= 1000 ? `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}K` : String(value);

export default function ConnectScreen() {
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
            <Feather name="search" size={20} color={colors.textMuted} />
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
            <Feather name="sliders" size={18} color={colors.brand} />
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
            <View style={styles.list}>
              {featured.map((business) => (
                <BusinessCard
                  key={business.id}
                  business={business}
                  featured
                  onPress={() => router.push(`/business/${business.id}`)}
                  mutualLabel={t("connect.mutualConnections")}
                />
              ))}
            </View>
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
              style={[styles.chip, selected && styles.chipActive]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextActive]} numberOfLines={1}>
                {item.label}
              </Text>
              {item.meta ? (
                <Text style={[styles.chipMeta, selected && styles.chipTextActive]}>{item.meta}</Text>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  content: { padding: control.screenPadding },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.xl },
  muted: { ...type.body, color: colors.textMuted },

  searchRow: { flexDirection: "row", gap: spacing.sm, alignItems: "center" },
  search: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    height: 52,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
    paddingHorizontal: spacing.lg,
  },
  searchInput: { flex: 1, ...type.body, fontSize: 15, color: colors.text, paddingVertical: 0 },
  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 52,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.brand,
    backgroundColor: colors.surfaceCard,
  },
  filterText: { ...type.label, color: colors.brand },

  chipRowWrap: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.md },
  chipLead: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceCard,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  chipRow: { gap: spacing.sm, paddingRight: spacing.xs },
  chip: {
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
  },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { ...type.label, fontSize: 14, color: colors.text },
  chipTextActive: { color: colors.onBrand },
  chipMeta: { ...type.tiny, color: colors.brand },

  listHead: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  listTitle: { ...type.h2, color: colors.text, flexShrink: 1 },
  listCount: { ...type.caption, color: colors.textMuted },

  list: { gap: spacing.md },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  pressed: { backgroundColor: colors.surface },
  logo: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.brandTint,
    alignItems: "center",
    justifyContent: "center",
  },
  logoFeatured: { backgroundColor: colors.goldTint },
  logoText: { ...type.h3, fontSize: 17, color: colors.brand },
  logoTextFeatured: { color: colors.goldInk },

  businessBody: { flex: 1, minWidth: 0, gap: 4 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  businessName: { ...type.h3, fontSize: 17, color: colors.text, flexShrink: 1 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { ...type.caption, color: colors.textMuted, flexShrink: 1 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 },
  tag: { backgroundColor: colors.brandTint, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  tagText: { ...type.tiny, color: colors.brand },
  mutualRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: 4 },
  mutualText: { ...type.caption, color: colors.textSecondary, flexShrink: 1 },

  featuredBlock: { marginTop: spacing.xl, gap: spacing.md },
  featuredHeading: { ...type.h2, color: colors.text },
  featuredNote: { ...type.caption, color: colors.textMuted },

  empty: { alignItems: "center", gap: spacing.md, padding: spacing.xxl },
  emptyBody: { ...type.body, color: colors.textMuted, textAlign: "center" },
});
