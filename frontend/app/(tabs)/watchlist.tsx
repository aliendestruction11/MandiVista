import { Feather } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { Sparkline } from "@/src/components/Sparkline";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, control, fonts, radius, shadow, spacing, type } from "@/src/theme/tokens";
import { AppHeader } from "@/src/components/AppHeader";

type Item = {
  id: string;
  slug: string;
  name: string;
  name_hi: string | null;
  category: string;
  photo_url: string | null;
  market_name: string | null;
  reference_market: string | null;
  price: number | null;
  change: number | null;
  change_pct: number | null;
  sparkline: number[];
  last_updated: string | null;
};

const money = (value: number | null) =>
  value === null || value === undefined ? "—" : `₹${Math.round(value).toLocaleString("en-IN")}`;

const updatedLabel = (iso: string | null) => {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

export default function WatchlistScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { t, lang } = useI18n();

  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showTip, setShowTip] = useState(true);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setFailed(false);
    try {
      const data = await api<{ items: Item[] }>("/watchlist", { auth: true });
      setItems(data.items);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const label = (item: Item) => (lang === "hi" && item.name_hi ? item.name_hi : item.name);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(term) ||
        (item.name_hi ?? "").toLowerCase().includes(term),
    );
  }, [items, query]);

  const up = items.filter((item) => (item.change_pct ?? 0) > 0).length;
  const down = items.filter((item) => (item.change_pct ?? 0) < 0).length;
  const lastUpdated = items.find((item) => item.last_updated)?.last_updated ?? null;

  const remove = async (item: Item) => {
    try {
      await api(`/watchlist/${item.id}`, { method: "DELETE", auth: true });
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      toast.show(`${label(item)} ${t("commodities.removed")}`, "success");
    } catch (e: any) {
      toast.show(e?.message ?? t("common.error"), "error");
    }
  };

  return (
    <View style={styles.root}>
      <AppHeader onBack={() => router.replace("/profile")} backTestID="watchlist-back" />
      <View style={styles.header}>

        <View style={styles.headerTitles}>
          <Text testID="watchlist-title" style={styles.title}>
            {t("home.myWatchlist")}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {t("watchlist.subtitle")}
          </Text>
        </View>
        <Pressable
          testID="watchlist-search-toggle"
          accessibilityRole="button"
          accessibilityLabel={t("watchlist.searchPlaceholder")}
          onPress={() => {
            setSearching((prev) => !prev);
            setQuery("");
          }}
          style={styles.iconButton}
        >
          <Feather name={searching ? "x" : "search"} size={22} color={colors.text} />
        </Pressable>
      </View>

      {searching ? (
        <View style={styles.searchWrap}>
          <View style={styles.search}>
            <Feather name="search" size={18} color={colors.textMuted} />
            <TextInput
              testID="watchlist-search-input"
              value={query}
              onChangeText={setQuery}
              placeholder={t("watchlist.searchPlaceholder")}
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
              autoFocus
              returnKeyType="search"
            />
          </View>
        </View>
      ) : null}

      <ScrollView
        testID="watchlist-screen"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.brand} />
        }
      >
        <View style={styles.summaryCard}>
          <View style={styles.statRow}>
            <Stat value={items.length} label={t("watchlist.commodities")} caption={t("watchlist.inYourWatchlist")} tone="brand" />
            <View style={styles.statDivider} />
            <Stat value={up} label={t("watchlist.up")} caption={t("watchlist.today")} tone="up" />
            <View style={styles.statDivider} />
            <Stat value={down} label={t("watchlist.down")} caption={t("watchlist.today")} tone="down" />
          </View>

          <AppButton
            testID="watchlist-add"
            label={t("watchlist.addCommodity")}
            leadingIcon="plus"
            onPress={() => router.push("/commodities")}
          />

          <View style={styles.updatedRow}>
            <Feather name="refresh-cw" size={14} color={colors.textMuted} />
            <Text style={styles.updatedText} numberOfLines={1}>
              {t("watchlist.pricesUpdated")} {updatedLabel(lastUpdated)}
            </Text>
            <Text style={styles.pullHint}>{t("watchlist.pullToRefresh")}</Text>
          </View>
        </View>

        {loading ? (
          <ActivityIndicator testID="watchlist-loading" color={colors.brand} style={styles.loading} />
        ) : failed ? (
          <View testID="watchlist-error" style={[styles.card, styles.empty]}>
            <Feather name="wifi-off" size={24} color={colors.error} />
            <Text style={styles.emptyBody}>{t("common.error")}</Text>
            <AppButton testID="watchlist-retry" label={t("common.retry")} onPress={() => load()} />
          </View>
        ) : visible.length === 0 ? (
          <View testID="watchlist-empty" style={[styles.card, styles.empty]}>
            <Feather name="bookmark" size={26} color={colors.inkFaint} />
            <Text style={styles.emptyTitle}>{t("home.emptyWatchlist")}</Text>
            <Text style={styles.emptyBody}>{t("home.emptyWatchlistCta")}</Text>
          </View>
        ) : (
          <View style={styles.card}>
            {visible.map((item, index) => (
              <Pressable
                key={item.id}
                testID={`watchlist-${item.slug}`}
                accessibilityRole="button"
                onPress={() => router.push(`/commodity/${item.id}`)}
                style={({ pressed }) => [styles.row, index > 0 && styles.divided, pressed && styles.pressed]}
              >
                <CommodityThumb
                  photoUrl={item.photo_url}
                  slug={item.slug}
                  category={item.category}
                  name={item.name}
                  size={48}
                />
                <View style={styles.rowBody}>
                  {/* Two lines rather than an ellipsis: at 390px this column cannot
                      hold "Coriander Seeds" on one line beside price and sparkline. */}
                  <Text style={styles.name} numberOfLines={2}>
                    {label(item)}
                  </Text>
                  <Text style={styles.mandi} numberOfLines={1}>
                    {item.market_name ?? item.reference_market ?? "—"}
                  </Text>
                </View>
                <View style={styles.priceCol}>
                  <Text style={styles.price}>{money(item.price)}</Text>
                  <Text
                    style={[
                      styles.change,
                      { color: (item.change_pct ?? 0) < 0 ? colors.downInk : colors.upInk },
                    ]}
                  >
                    {item.change_pct === null
                      ? "—"
                      : `${item.change_pct > 0 ? "+" : "−"}${Math.abs(
                          Math.round(item.change ?? 0),
                        )} (${Math.abs(item.change_pct).toFixed(2)}%)`}
                  </Text>
                </View>
                <Sparkline
                  values={item.sparkline}
                  width={56}
                  height={34}
                  positive={(item.change_pct ?? 0) >= 0}
                />
                <Pressable
                  testID={`watchlist-remove-${item.slug}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: true }}
                  accessibilityLabel={`${t("commodities.removed")} ${label(item)}`}
                  onPress={() => remove(item)}
                  hitSlop={8}
                  style={styles.starBox}
                >
                  <Feather name="star" size={20} color={colors.brand} />
                </Pressable>
              </Pressable>
            ))}
          </View>
        )}

        {showTip ? (
          <View testID="watchlist-tip" style={styles.tip}>
            <View style={styles.tipIcon}>
              <Feather name="zap" size={18} color={colors.brand} />
            </View>
            <View style={styles.tipBody}>
              <Text style={styles.tipTitle}>{t("watchlist.tipTitle")}</Text>
              <Text style={styles.tipText}>{t("watchlist.tipBody")}</Text>
            </View>
            <Pressable
              testID="watchlist-tip-dismiss"
              accessibilityRole="button"
              accessibilityLabel={t("common.clear")}
              onPress={() => setShowTip(false)}
              hitSlop={10}
            >
              <Feather name="x" size={20} color={colors.textMuted} />
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Stat({
  value,
  label,
  caption,
  tone,
}: {
  value: number;
  label: string;
  caption: string;
  tone: "brand" | "up" | "down";
}) {
  const colour = tone === "up" ? colors.upInk : tone === "down" ? colors.downInk : colors.brand;
  return (
    <View style={styles.stat}>
      <Text style={styles.statTop} numberOfLines={1}>
        <Text style={[styles.statValue, { color: colour }]}>{value} </Text>
        <Text style={[styles.statLabel, { color: colour }]}>{label}</Text>
      </Text>
      <Text style={styles.statCaption} numberOfLines={1}>
        {caption}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.md,
    backgroundColor: colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitles: { flex: 1, minWidth: 0 },
  title: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 26, color: colors.text },
  subtitle: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },

  searchWrap: { paddingHorizontal: control.screenPadding, paddingTop: spacing.md, backgroundColor: colors.surfaceCard },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    height: 48,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
  },
  searchInput: { flex: 1, ...type.body, fontSize: 15.5, lineHeight: 21, color: colors.text, paddingVertical: 0 },

  content: { padding: control.screenPadding, gap: spacing.md },
  loading: { marginTop: spacing.xxl },

  summaryCard: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadow.card,
  },
  statRow: { flexDirection: "row", alignItems: "center" },
  stat: { flex: 1, minWidth: 0, alignItems: "center", gap: 2 },
  statDivider: { width: 1, height: 34, backgroundColor: colors.divider },
  statTop: { textAlign: "center" },
  statValue: { ...type.numMd, fontSize: 17.5, lineHeight: 24 },
  statLabel: { ...type.h3, fontSize: 13.5, lineHeight: 18 },
  statCaption: { ...type.caption, fontSize: 11.5, lineHeight: 16, color: colors.textMuted },

  updatedRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  updatedText: { ...type.caption, fontSize: 13.5, lineHeight: 18, color: colors.textMuted, flex: 1, minWidth: 0 },
  pullHint: { ...type.caption, fontSize: 13.5, lineHeight: 18, color: colors.brand },

  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    ...shadow.card,
  },
  pressed: { backgroundColor: colors.surface },
  divided: { borderTopWidth: 1, borderTopColor: colors.divider },
  row: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: spacing.md, paddingHorizontal: spacing.md, minHeight: 84 },
  rowBody: { flex: 1, minWidth: 0, gap: 1 },
  name: { ...type.h3, fontSize: 15.5, lineHeight: 21, color: colors.text },
  mandi: { ...type.caption, fontSize: 13.5, lineHeight: 18, color: colors.textMuted },
  priceCol: { alignItems: "flex-end", gap: 1 },
  price: { ...type.numMd, fontSize: 15.5, lineHeight: 21, color: colors.text },
  change: { ...type.caption, fontSize: 11.5, lineHeight: 16 },
  starBox: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },

  empty: { alignItems: "center", gap: spacing.sm, padding: spacing.xxl },
  emptyTitle: { ...type.h3, color: colors.text },
  emptyBody: { ...type.body, color: colors.textMuted, textAlign: "center" },

  tip: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  tipIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.brandTint,
    alignItems: "center",
    justifyContent: "center",
  },
  tipBody: { flex: 1, minWidth: 0, gap: 2 },
  tipTitle: { ...type.h3, fontSize: 15.5, lineHeight: 21, color: colors.text },
  tipText: { ...type.caption, color: colors.textSecondary },
});
