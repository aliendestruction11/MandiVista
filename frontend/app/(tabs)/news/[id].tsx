import { Feather } from "@/src/ui/icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { ScalePage, useScaledStyles } from "@/src/theme/scale";
import { colors, control, radius, shadow, spacing, type } from "@/src/theme/tokens";
import { DeltaPill } from "@/src/ui/DeltaPill";
import { timeAgo } from "@/src/utils/time";

type RelatedCommodity = {
  id: string;
  slug: string;
  name: string;
  name_hi: string | null;
  photo_url: string | null;
  category: string;
  price: number | null;
  change_pct: number | null;
};

type RelatedNews = {
  id: string;
  headline: string;
  headline_hi: string | null;
  image_url: string | null;
  published_at: string | null;
};

type Payload = {
  id: string;
  headline: string;
  headline_hi: string | null;
  category: string | null;
  is_top: boolean;
  source_name: string | null;
  image_url: string | null;
  views: number;
  published_at: string | null;
  bookmarked: boolean;
  paragraphs: string[];
  paragraphs_hi: string[];
  takeaways: string[];
  takeaways_hi: string[];
  related_commodities: RelatedCommodity[];
  related_news: RelatedNews[];
};

const money = (value: number | null) =>
  value === null || value === undefined ? "—" : `₹${Math.round(value).toLocaleString("en-IN")}`;

function NewsDetailScreen() {
  const styles = useScaledStyles(baseStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { p, lang } = useI18n();

  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await api<Payload>(`/news/${id}`, { auth: true }));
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
    try {
      await api(`/news/${id}/bookmark`, {
        method: data.bookmarked ? "DELETE" : "POST",
        auth: true,
      });
      setData({ ...data, bookmarked: !data.bookmarked });
    } catch {
      toast.show(p("Could not update saved news"), "error");
    }
  };

  if (loading) {
    return (
      <View testID="news-detail-loading" style={[styles.root, styles.center]}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  if (failed || !data) {
    return (
      <View testID="news-detail-error" style={[styles.root, styles.center]}>
        <Feather name="wifi-off" size={24} color={colors.error} />
        <Text style={styles.muted}>{p("Could not load this article")}</Text>
        <AppButton testID="news-detail-retry" label={p("Retry")} onPress={load} />
      </View>
    );
  }

  const paragraphs =
    lang === "hi" && data.paragraphs_hi.length > 0 ? data.paragraphs_hi : data.paragraphs;
  const takeaways =
    lang === "hi" && data.takeaways_hi.length > 0 ? data.takeaways_hi : data.takeaways;

  return (
    <View style={styles.root}>
      <View style={[styles.hero, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          testID="news-detail-back"
          accessibilityRole="button"
          accessibilityLabel={p("Back")}
          onPress={() => router.back()}
          style={styles.heroIcon}
        >
          <Feather name="arrow-left" size={22} color={colors.onBrand} />
        </Pressable>
        <View style={styles.spacer} />
        <Pressable
          testID="news-detail-share"
          accessibilityRole="button"
          accessibilityLabel={p("Share")}
          onPress={() => Share.share({ message: data.headline })}
          style={styles.heroIcon}
        >
          <Feather name="share-2" size={20} color={colors.onBrand} />
        </Pressable>
        <Pressable
          testID="news-detail-bookmark"
          accessibilityRole="button"
          accessibilityState={{ selected: data.bookmarked }}
          onPress={toggleBookmark}
          style={styles.heroIcon}
        >
          <Feather
            name="bookmark"
            size={22}
            color={data.bookmarked ? colors.gold : colors.onBrand}
          />
        </Pressable>
      </View>

      <ScrollView
        testID="news-detail-screen"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.tagRow}>
          {data.category ? (
            <View style={styles.categoryTag}>
              <Text style={styles.categoryTagText}>{p(data.category)}</Text>
            </View>
          ) : null}
          {data.is_top ? (
            <View style={styles.topTag}>
              <Feather name="zap" size={12} color={colors.goldInk} />
              <Text style={styles.topTagText}>{p("Top News")}</Text>
            </View>
          ) : null}
        </View>

        <Text testID="news-detail-headline" style={styles.headline}>
          {lang === "hi" && data.headline_hi ? data.headline_hi : data.headline}
        </Text>

        <View style={styles.metaRow}>
          <Feather name="clock" size={14} color={colors.textMuted} />
          <Text style={styles.metaText}>
            {data.published_at ? timeAgo(data.published_at) : ""}
          </Text>
          {data.views > 0 ? (
            <>
              <Feather name="eye" size={14} color={colors.textMuted} />
              <Text style={styles.metaText}>{data.views}</Text>
            </>
          ) : null}
        </View>

        <CommodityThumb
          photoUrl={data.image_url}
          category="news"
          name={data.headline}
          size={120}
          style={styles.heroImage}
        />

        <View style={styles.body}>
          {paragraphs.map((paragraph, index) => (
            <Text key={index} style={styles.paragraph}>
              {paragraph}
            </Text>
          ))}
        </View>

        {takeaways.length > 0 ? (
          <View style={styles.takeawayCard}>
            <View style={styles.takeawayHead}>
              <Feather name="target" size={18} color={colors.brand} />
              <Text style={styles.takeawayTitle}>{p("Key Takeaways")}</Text>
            </View>
            {takeaways.map((takeaway, index) => (
              <View key={index} style={styles.takeawayRow}>
                <Feather name="check-circle" size={17} color={colors.brand} />
                <Text style={styles.takeawayText}>{takeaway}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {data.source_name ? (
          <Text style={styles.source}>
            {p("Source")}: {data.source_name}
          </Text>
        ) : null}

        {data.related_commodities.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{p("Related Commodities")}</Text>
            <View style={styles.card}>
              {data.related_commodities.map((commodity, index) => (
                <Pressable
                  key={commodity.id}
                  testID={`news-related-commodity-${commodity.id}`}
                  accessibilityRole="button"
                  onPress={() => router.push(`/commodity/${commodity.id}`)}
                  style={({ pressed }) => [
                    styles.relatedRow,
                    index > 0 && styles.divided,
                    pressed && styles.pressed,
                  ]}
                >
                  <CommodityThumb
                    photoUrl={commodity.photo_url}
                    slug={commodity.slug}
                    category={commodity.category}
                    name={commodity.name}
                    size={48}
                    rounded="circle"
                  />
                  <View style={styles.relatedBody}>
                    <Text style={styles.relatedName} numberOfLines={1}>
                      {lang === "hi" && commodity.name_hi ? commodity.name_hi : commodity.name}
                    </Text>
                    <Text style={styles.relatedPrice}>
                      {money(commodity.price)}
                      <Text style={styles.unit}> /qtl</Text>
                    </Text>
                  </View>
                  <DeltaPill changePct={commodity.change_pct} size="sm" />
                  <Feather name="chevron-right" size={18} color={colors.inkFaint} />
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {data.related_news.length > 0 ? (
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>{p("More Related News")}</Text>
              <Pressable
                testID="news-detail-view-all"
                accessibilityRole="button"
                onPress={() => router.push("/news")}
                hitSlop={8}
              >
                <Text style={styles.viewAll}>{p("View All")}</Text>
              </Pressable>
            </View>
            <View style={styles.card}>
              {data.related_news.map((item, index) => (
                <Pressable
                  key={item.id}
                  testID={`news-related-${item.id}`}
                  accessibilityRole="button"
                  onPress={() => router.replace(`/news/${item.id}`)}
                  style={({ pressed }) => [
                    styles.relatedRow,
                    index > 0 && styles.divided,
                    pressed && styles.pressed,
                  ]}
                >
                  <CommodityThumb
                    photoUrl={item.image_url}
                    category="news"
                    name={item.headline}
                    size={56}
                  />
                  <View style={styles.relatedBody}>
                    <Text style={styles.relatedHeadline} numberOfLines={2}>
                      {lang === "hi" && item.headline_hi ? item.headline_hi : item.headline}
                    </Text>
                    <Text style={styles.metaText}>
                      {item.published_at ? timeAgo(item.published_at) : ""}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  center: { alignItems: "center", justifyContent: "center", gap: spacing.md },
  muted: { ...type.body, color: colors.textMuted },
  spacer: { flex: 1 },

  hero: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.brand,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  heroIcon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },

  content: { padding: control.screenPadding },
  tagRow: { flexDirection: "row", gap: spacing.sm },
  categoryTag: { backgroundColor: colors.brandTint, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 4 },
  categoryTagText: { ...type.tiny, fontSize: 10.5, color: colors.brand },
  topTag: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.goldTint, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 4 },
  topTagText: { ...type.tiny, fontSize: 10.5, color: colors.goldInk },

  headline: { ...type.h1, fontSize: 19, lineHeight: 25, color: colors.text, marginTop: spacing.md },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: spacing.sm },
  metaText: { ...type.caption, color: colors.textMuted, marginRight: spacing.sm },

  heroImage: { width: "100%", height: 190, marginTop: spacing.md, borderRadius: radius.lg },

  body: { gap: spacing.md, marginTop: spacing.lg },
  paragraph: { ...type.body, color: colors.text },

  takeawayCard: {
    marginTop: spacing.xl,
    backgroundColor: colors.brandTint,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  takeawayHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  takeawayTitle: { ...type.h2, fontSize: 14.5, color: colors.text },
  takeawayRow: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" },
  takeawayText: { ...type.body, fontSize: 12, color: colors.text, flex: 1 },

  source: { ...type.caption, color: colors.textMuted, marginTop: spacing.lg },

  section: { marginTop: spacing.xl, gap: spacing.md },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionTitle: { ...type.h2, color: colors.text },
  viewAll: { ...type.label, color: colors.brand },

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
  relatedRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md },
  relatedBody: { flex: 1, minWidth: 0, gap: 2 },
  relatedName: { ...type.h3, fontSize: 13, color: colors.text },
  relatedPrice: { ...type.numMd, fontSize: 13, color: colors.text },
  relatedHeadline: { ...type.h3, fontSize: 12.5, lineHeight: 17, color: colors.text },
  unit: { ...type.caption, color: colors.textMuted },
});


export default function NewsDetailScreenPage() {
  return (
    <ScalePage page="home">
      <NewsDetailScreen />
    </ScalePage>
  );
}
