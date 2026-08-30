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

const SECTIONS = [
  { key: "overview", label: "Overview", icon: "book-open" },
  { key: "grades", label: "Varieties & Grades", icon: "layers" },
  { key: "cultivation", label: "Cultivation", icon: "sun" },
  { key: "quality", label: "Quality", icon: "shield" },
  { key: "uses", label: "Uses", icon: "coffee" },
  { key: "trade", label: "Trade & Export", icon: "truck" },
  { key: "nutrition", label: "Nutrition", icon: "heart" },
] as const;

const FACT_ICONS: Record<string, any> = {
  harvest_season: "calendar",
  growing_states: "map-pin",
  hsn_heading: "hash",
  shelf_life: "clock",
};

const FACT_LABELS: Record<string, string> = {
  harvest_season: "Harvest season",
  growing_states: "Major growing states",
  hsn_heading: "HSN heading",
  shelf_life: "Shelf life",
};

const CULTIVATION_LABELS: Record<string, string> = {
  sowing_season: "Sowing season",
  sowing_method: "Sowing method",
  soil_type: "Soil type",
  irrigation: "Irrigation",
  harvesting: "Harvesting",
};

export default function EncyclopediaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, p } = useI18n();

  const [data, setData] = useState<any>(null);
  const [section, setSection] = useState<string>("overview");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      setData(await api(`/commodities/${id}/encyclopedia`, { auth: true }));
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

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          testID="enc-back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/commodities"))}
          hitSlop={10}
          style={styles.iconButton}
        >
          <Feather name="arrow-left" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>{data?.name ?? p("Encyclopedia")}</Text>
        <Pressable testID="enc-watchlist-toggle" onPress={toggleWatch} hitSlop={10} style={styles.iconButton}>
          <Feather name="star" size={20} color={data?.in_watchlist ? colors.brand : colors.text} />
        </Pressable>
      </View>

      {loading ? (
        <View testID="enc-loading" style={styles.center}><ActivityIndicator color={colors.brand} /></View>
      ) : failed || !data ? (
        <View testID="enc-error" style={styles.center}>
          <Text style={styles.muted}>{t("common.error")}</Text>
          <AppButton testID="enc-retry" label={t("common.retry")} onPress={load} />
        </View>
      ) : (
        <ScrollView
          testID="encyclopedia-screen"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <View style={styles.identity}>
              <View style={styles.identityMeta}>
                <Text testID="enc-name" style={styles.name}>{data.name}</Text>
                {data.name_hi ? <Text style={styles.nameHi}>{data.name_hi}</Text> : null}
                {data.botanical_name ? (
                  <Text style={styles.botanical}>{data.botanical_name}</Text>
                ) : null}
              </View>
              <CommodityThumb
                photoUrl={data.photo_url}
                category={data.category}
                name={data.name}
                size={96}
                rounded="card"
              />
            </View>

            <View style={styles.toggleRow}>
              <View style={styles.toggleActive}>
                <Feather name="book-open" size={14} color={colors.onBrand} />
                <Text style={styles.toggleActiveText}>{p("Encyclopedia")}</Text>
              </View>
              <Pressable
                testID="enc-open-market"
                onPress={() => router.push(`/commodity/${id}`)}
                style={styles.toggleIdle}
              >
                <Feather name="bar-chart-2" size={14} color={colors.brand} />
                <Text style={styles.toggleIdleText}>{p("Market")}</Text>
                <Feather name="chevron-right" size={14} color={colors.brand} />
              </Pressable>
            </View>

            {data.about ? <Text style={styles.body}>{data.about}</Text> : null}

            <View style={styles.metaGrid}>
              {[
                [p("Family"), data.family],
                [p("Origin"), data.origin],
                [p("Type"), data.type],
                [p("Major producers"), (data.major_producers ?? []).join(", ")],
              ].map(([label, value]) => (
                <View key={label as string} style={styles.metaItem}>
                  <Text style={styles.metaLabel}>{label}</Text>
                  <Text style={styles.metaValue}>{value || "—"}</Text>
                </View>
              ))}
            </View>
          </View>

          {!data.has_encyclopedia ? (
            <View testID="enc-unavailable" style={styles.card}>
              <Feather name="info" size={18} color={colors.gold} />
              <Text style={styles.cardTitle}>{p("Encyclopedia entry not published yet")}</Text>
              <Text style={styles.note}>
                Live prices and arrivals for this commodity are already available on the market page.
              </Text>
              <AppButton
                testID="enc-market-fallback"
                label={p("Open Market Page")}
                variant="outline"
                trailingIcon="arrow-right"
                onPress={() => router.push(`/commodity/${id}`)}
              />
            </View>
          ) : (
            <>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tabRow}
                testID="enc-section-row"
              >
                {SECTIONS.map((s) => {
                  const active = s.key === section;
                  return (
                    <Pressable
                      key={s.key}
                      testID={`enc-tab-${s.key}`}
                      onPress={() => setSection(s.key)}
                      style={[styles.tab, active && styles.tabActive]}
                    >
                      <Feather
                        name={s.icon}
                        size={14}
                        color={active ? colors.brand : colors.textMuted}
                      />
                      <Text style={[styles.tabText, active && styles.tabTextActive]}>{p(s.label)}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {section === "overview" ? (
                <View testID="enc-section-overview" style={styles.card}>
                  <Text style={styles.cardTitle}>About {data.name}</Text>
                  <Text style={styles.body}>{data.about}</Text>
                  {(data.highlights ?? []).map((h: string) => (
                    <View key={h} style={styles.bulletRow}>
                      <Feather name="check-circle" size={14} color={colors.brand} />
                      <Text style={styles.bulletText}>{h}</Text>
                    </View>
                  ))}
                  <View style={styles.factCard}>
                    <Text style={styles.factTitle}>{p("Quick Facts")}</Text>
                    {Object.entries(data.quick_facts ?? {}).map(([key, value]) => (
                      <View key={key} style={styles.factRow}>
                        <Feather name={FACT_ICONS[key] ?? "circle"} size={14} color={colors.brand} />
                        <View style={styles.factTexts}>
                          <Text style={styles.factLabel}>{p(FACT_LABELS[key] ?? key)}</Text>
                          <Text style={styles.factValue}>{String(value)}</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              {section === "grades" ? (
                <View testID="enc-section-grades" style={styles.card}>
                  <Text style={styles.cardTitle}>{p("Varieties & Grades")}</Text>
                  {data.grades.length === 0 ? (
                    <Text style={styles.note}>
                      Grade standards for {data.name} are not published yet. Coriander is live today;
                      the rest follow as MandiVista publishes each standard.
                    </Text>
                  ) : (
                    data.grades.map((g: any, index: number) => (
                      <View key={g.id} testID={`enc-grade-${index}`} style={styles.gradeRow}>
                        <View style={styles.gradeHead}>
                          <Text style={styles.gradeName}>{g.grade_name}</Text>
                          {index === 0 ? (
                            <View style={styles.premiumTag}>
                              <Text style={styles.premiumText}>{p("Premium")}</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.body}>{g.description}</Text>
                        {g.characteristics.length ? (
                          <View style={styles.charRow}>
                            {g.characteristics.map((c: string) => (
                              <View key={c} style={styles.charChip}>
                                <Text style={styles.charText}>{c}</Text>
                              </View>
                            ))}
                          </View>
                        ) : null}
                        {g.commercial_use ? (
                          <Text style={styles.metaLabel}>Commercial use: {g.commercial_use}</Text>
                        ) : null}
                      </View>
                    ))
                  )}
                </View>
              ) : null}

              {section === "cultivation" ? (
                <View testID="enc-section-cultivation" style={styles.card}>
                  <Text style={styles.cardTitle}>{p("Cultivation")}</Text>
                  {Object.keys(data.cultivation ?? {}).length === 0 ? (
                    <Text style={styles.note}>{p("Cultivation guide not published yet.")}</Text>
                  ) : (
                    Object.entries(data.cultivation).map(([key, value]) => (
                      <View key={key} style={styles.factRow}>
                        <Feather name="feather" size={14} color={colors.brand} />
                        <View style={styles.factTexts}>
                          <Text style={styles.factLabel}>{p(CULTIVATION_LABELS[key] ?? key)}</Text>
                          <Text style={styles.factValue}>{String(value)}</Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              ) : null}

              {section === "quality" ? (
                <View testID="enc-section-quality" style={styles.card}>
                  <Text style={styles.cardTitle}>{p("Quality Parameters")}</Text>
                  {data.grades.length === 0 ? (
                    <Text style={styles.note}>Quality standards for {data.name} are not published yet.</Text>
                  ) : (
                    <>
                      {Object.keys(data.grades[0].quality_parameters ?? {}).map((param) => (
                        <View key={param} style={styles.paramRow}>
                          <Text style={styles.paramName}>{param}</Text>
                          <Text style={styles.paramValue}>{p("Standard not published")}</Text>
                        </View>
                      ))}
                      <Text style={styles.note}>
                        MandiVista publishes numeric limits only once each standard is signed off, so
                        no placeholder specification is shown here.
                      </Text>
                    </>
                  )}
                </View>
              ) : null}

              {section === "uses" ? (
                <View testID="enc-section-uses" style={styles.card}>
                  <Text style={styles.cardTitle}>{p("Major Uses")}</Text>
                  {(data.uses ?? []).length === 0 ? (
                    <Text style={styles.note}>{p("Use cases not published yet.")}</Text>
                  ) : (
                    data.uses.map((u: any) => (
                      <View key={u.title} style={styles.useRow}>
                        <Text style={styles.useTitle}>{u.title}</Text>
                        <Text style={styles.body}>{u.detail}</Text>
                      </View>
                    ))
                  )}
                </View>
              ) : null}

              {section === "trade" ? (
                <View testID="enc-section-trade" style={styles.card}>
                  <Text style={styles.cardTitle}>{p("Trade & Export")}</Text>
                  <View style={styles.factRow}>
                    <Feather name="hash" size={14} color={colors.brand} />
                    <View style={styles.factTexts}>
                      <Text style={styles.factLabel}>{p("HSN heading")}</Text>
                      <Text style={styles.factValue}>{data.trade_export.hsn_heading ?? "—"}</Text>
                    </View>
                  </View>
                  <Text style={styles.note}>
                    {data.trade_export.reason}. Export volumes, destinations and FOB prices appear
                    once a TRADESTAT / DGCI&S feed is connected.
                  </Text>
                </View>
              ) : null}

              {section === "nutrition" ? (
                <View testID="enc-section-nutrition" style={styles.card}>
                  <Text style={styles.cardTitle}>{p("Nutritional Information")}</Text>
                  <Text style={styles.note}>
                    {data.nutrition.reason}. A verified nutrition table is added rather than
                    approximate values, so this section stays empty until that source is in place.
                  </Text>
                </View>
              ) : null}
            </>
          )}

          <Pressable testID="enc-market-cta" onPress={() => router.push(`/commodity/${id}`)} style={styles.ctaCard}>
            <Feather name="bar-chart-2" size={18} color={colors.brand} />
            <View style={styles.ctaTexts}>
              <Text style={styles.ctaTitle}>Live prices and arrivals for {data.name}</Text>
              <Text style={styles.ctaSub}>{p("Open the market page")}</Text>
            </View>
            <Feather name="chevron-right" size={20} color={colors.brand} />
          </Pressable>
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
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  muted: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary },
  content: { padding: spacing.lg, gap: spacing.lg },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.sm,
    ...shadow.card,
  },
  identity: { flexDirection: "row", gap: spacing.md },
  identityMeta: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.extrabold, fontSize: 24, color: colors.text },
  nameHi: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary },
  botanical: { fontFamily: fonts.regular, fontSize: 12, fontStyle: "italic", color: colors.textMuted },
  toggleRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  toggleActive: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.brand,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  toggleActiveText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.onBrand },
  toggleIdle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.brand,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  toggleIdleText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
  body: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.text },
  metaGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginTop: spacing.sm },
  metaItem: { width: "45%" },
  metaLabel: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  metaValue: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  tabRow: { gap: spacing.sm, paddingRight: spacing.md },
  tab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
  },
  tabActive: { borderColor: colors.brand, backgroundColor: colors.brandTint },
  tabText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textSecondary },
  tabTextActive: { color: colors.brand },
  cardTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  bulletRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  bulletText: { flex: 1, fontFamily: fonts.medium, fontSize: 13, lineHeight: 19, color: colors.text },
  factCard: { backgroundColor: colors.brandTint, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm, marginTop: spacing.sm },
  factTitle: { fontFamily: fonts.bold, fontSize: 13, color: colors.brand },
  factRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, paddingVertical: 4 },
  factTexts: { flex: 1 },
  factLabel: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  factValue: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  gradeRow: { gap: 6, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  gradeHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  gradeName: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  premiumTag: { backgroundColor: colors.brand, borderRadius: radius.sm, paddingVertical: 2, paddingHorizontal: 7 },
  premiumText: { fontFamily: fonts.semibold, fontSize: 9, color: colors.onBrand },
  charRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  charChip: { backgroundColor: colors.surfaceMuted, borderRadius: radius.sm, paddingVertical: 3, paddingHorizontal: 8 },
  charText: { fontFamily: fonts.medium, fontSize: 11, color: colors.textSecondary },
  paramRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  paramName: { fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  paramValue: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  useRow: { gap: 2, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  useTitle: { fontFamily: fonts.semibold, fontSize: 13, color: colors.brand },
  note: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 17, color: colors.textMuted },
  ctaCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.brandTint,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  ctaTexts: { flex: 1 },
  ctaTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  ctaSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
});
