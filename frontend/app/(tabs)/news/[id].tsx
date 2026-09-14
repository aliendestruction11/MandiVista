import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";
import { longDate, timeAgo } from "@/src/utils/time";

const money = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : `₹${Math.round(v).toLocaleString("en-IN")}`;

export default function NewsDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, p, lang } = useI18n();

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      setData(await api(`/news/${id}`, { auth: true }));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleBookmark = async () => {
    if (!data) return;
    const next = !data.bookmarked;
    setData({ ...data, bookmarked: next });
    try {
      await api(`/news/${id}/bookmark`, { method: next ? "POST" : "DELETE", auth: true });
      toast.show(next ? "Saved to your reading list" : p("Removed from saved news"), "success");
    } catch {
      setData({ ...data, bookmarked: !next });
      toast.show(t("common.error"), "error");
    }
  };

  const share = async () => {
    if (!data) return;
    try {
      await Share.share({ message: `${data.headline}\n\n${data.summary ?? ""}\n— MandiVista` });
    } catch {
      toast.show("Sharing is not available here", "info");
    }
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          testID="nd-back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/news"))}
          hitSlop={10}
          style={styles.iconButton}
        >
          <Feather name="arrow-left" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{p("News Detail")}</Text>
        <Pressable testID="nd-share" onPress={share} hitSlop={10} style={styles.iconButton}>
          <Feather name="share-2" size={19} color={colors.text} />
        </Pressable>
        <Pressable testID="nd-bookmark" onPress={toggleBookmark} hitSlop={10} style={styles.iconButton}>
          <Feather name="bookmark" size={19} color={data?.bookmarked ? colors.brand : colors.text} />
        </Pressable>
      </View>

      {loading ? (
        <View testID="nd-loading" style={styles.center}><ActivityIndicator color={colors.brand} /></View>
      ) : failed || !data ? (
        <View testID="nd-error" style={styles.center}>
          <Text style={styles.muted}>{t("common.error")}</Text>
          <AppButton testID="nd-retry" label={t("common.retry")} onPress={load} />
        </View>
      ) : (
        <ScrollView
          testID="news-detail-screen"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.tagRow}>
            {data.category ? (
              <View style={styles.tag}><Text style={styles.tagText}>{data.category}</Text></View>
            ) : null}
            {data.is_top ? (
              <View style={styles.topTag}>
                <Feather name="star" size={11} color={colors.brand} />
                <Text style={styles.topTagText}>{p("Top News")}</Text>
              </View>
            ) : null}
          </View>

          <Text testID="nd-headline" style={styles.headline}>
            {lang === "hi" && data.headline_hi ? data.headline_hi : data.headline}
          </Text>
          <View style={styles.metaRow}>
            <Text style={styles.metaText}>{longDate(data.published_at)}</Text>
            <View style={styles.rowGap}>
              <Feather name="clock" size={11} color={colors.textMuted} />
              <Text style={styles.metaText}>{timeAgo(data.published_at)}</Text>
            </View>
          </View>

          {(lang === "hi" && data.paragraphs_hi?.length ? data.paragraphs_hi : data.paragraphs).map(
            (p: string, index: number) => (
              <Text key={index} style={styles.body}>{p}</Text>
            ),
          )}

          {(lang === "hi" && data.takeaways_hi?.length ? data.takeaways_hi : data.takeaways).length ? (
            <View testID="nd-takeaways" style={styles.takeawayCard}>
              <Text style={styles.takeawayTitle}>{p("Key Takeaways")}</Text>
              {(lang === "hi" && data.takeaways_hi?.length ? data.takeaways_hi : data.takeaways).map(
                (takeaway: string) => (
                  <View key={takeaway} style={styles.takeawayRow}>
                    <Feather name="check-circle" size={14} color={colors.brand} />
                    <Text style={styles.takeawayText}>{takeaway}</Text>
                  </View>
                ),
              )}
            </View>
          ) : null}

          <Text style={styles.source}>Source: {data.source_name}</Text>
          {data.is_sample ? (
            <Text style={styles.note}>
              Preview build — MandiVista desk copy, not a licensed wire feed.
            </Text>
          ) : null}

          {data.related_commodities.length ? (
            <>
              <Text style={styles.sectionTitle}>{p("Related Commodities")}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hScroll}
                testID="nd-related-commodities"
              >
                {data.related_commodities.map((c: any) => {
                  const up = (c.change_pct ?? 0) >= 0;
                  return (
                    <Pressable
                      key={c.id}
                      testID={`nd-commodity-${c.slug}`}
                      onPress={() => router.push(`/commodity/${c.id}`)}
                      style={styles.commodityCard}
                    >
                      <CommodityThumb photoUrl={c.photo_url} category={c.category} name={c.name} size={38} />
                      <View style={styles.commodityMeta}>
                        <Text style={styles.commodityName} numberOfLines={1}>{lang === "hi" && c.name_hi ? c.name_hi : c.name}</Text>
                        <Text style={styles.commodityPrice}>{money(c.price)} <Text style={styles.unit}>/qtl</Text></Text>
                        <Text style={[styles.commodityChange, { color: up ? colors.priceUp : colors.priceDown }]}>
                          {up ? "+" : ""}{c.change_pct}%
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          ) : null}

          {data.related_news.length ? (
            <>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>{p("More Related News")}</Text>
                <Pressable testID="nd-view-all-news" onPress={() => router.replace("/news")} hitSlop={8}>
                  <Text style={styles.link}>View All →</Text>
                </Pressable>
              </View>
              <View style={styles.relatedCard}>
                {data.related_news.map((n: any, index: number) => (
                  <Pressable
                    key={n.id}
                    testID={`nd-related-${n.id}`}
                    onPress={() => router.push(`/news/${n.id}`)}
                    style={[styles.relatedRow, index < data.related_news.length - 1 && styles.relatedBorder]}
                  >
                    <View style={styles.relatedMeta}>
                      {n.category ? (
                        <View style={styles.tag}><Text style={styles.tagText}>{n.category}</Text></View>
                      ) : null}
                      <Text style={styles.relatedHeadline}>
                        {lang === "hi" && n.headline_hi ? n.headline_hi : n.headline}
                      </Text>
                      <Text style={styles.metaText}>{timeAgo(n.published_at)}</Text>
                    </View>
                    <Feather name="chevron-right" size={18} color={colors.textMuted} />
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}

          {data.related_commodities.length ? (
            <Pressable
              testID="nd-analysis-cta"
              onPress={() => router.push(`/analysis/${data.related_commodities[0].id}`)}
              style={styles.ctaCard}
            >
              <Feather name="zap" size={18} color={colors.brand} />
              <View style={styles.ctaTexts}>
                <Text style={styles.ctaTitle}>
                  Want deeper insight on {lang === "hi" && data.related_commodities[0].name_hi ? data.related_commodities[0].name_hi : data.related_commodities[0].name}?
                </Text>
                <Text style={styles.ctaSub}>{p("Open the factor-by-factor market analysis")}</Text>
              </View>
              <Feather name="chevron-right" size={20} color={colors.brand} />
            </Pressable>
          ) : null}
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
  headerTitle: { flex: 1, fontFamily: fonts.bold, fontSize: 17, color: colors.text, textAlign: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  muted: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary },
  content: { padding: spacing.lg, gap: spacing.md },
  tagRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  tag: { alignSelf: "flex-start", backgroundColor: colors.brandTint, borderRadius: radius.sm, paddingVertical: 3, paddingHorizontal: 8 },
  tagText: { fontFamily: fonts.semibold, fontSize: 10, color: colors.brand },
  topTag: { flexDirection: "row", alignItems: "center", gap: 4 },
  topTagText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.brand },
  headline: { fontFamily: fonts.extrabold, fontSize: 23, lineHeight: 30, color: colors.text },
  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  rowGap: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted },
  body: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 23, color: colors.text },
  takeawayCard: { backgroundColor: colors.brandTint, borderRadius: radius.md, padding: spacing.lg, gap: spacing.sm },
  takeawayTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.brand },
  takeawayRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  takeawayText: { flex: 1, fontFamily: fonts.medium, fontSize: 13, lineHeight: 19, color: colors.text },
  source: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted },
  note: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.text, marginTop: spacing.sm },
  link: { fontFamily: fonts.semibold, fontSize: 13, color: colors.brand, marginTop: spacing.sm },
  hScroll: { gap: spacing.md, paddingRight: spacing.md },
  commodityCard: {
    width: 168,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.md,
    ...shadow.card,
  },
  commodityMeta: { flex: 1 },
  commodityName: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  commodityPrice: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  unit: { fontFamily: fonts.regular, fontSize: 10, color: colors.textSecondary },
  commodityChange: { fontFamily: fonts.semibold, fontSize: 11 },
  relatedCard: { backgroundColor: colors.surfaceCard, borderRadius: radius.md, ...shadow.card },
  relatedRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md },
  relatedBorder: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  relatedMeta: { flex: 1, gap: 4 },
  relatedHeadline: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 19, color: colors.text },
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
