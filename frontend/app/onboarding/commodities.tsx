import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { OnboardingStep } from "@/src/components/OnboardingStep";
import { SelectChip } from "@/src/components/SelectChip";
import { ONBOARDING_STEPS, useOnboarding } from "@/src/context/OnboardingContext";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { useI18n } from "@/src/i18n";
import { useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

type Commodity = {
  id: string;
  slug: string;
  name: string;
  name_hi: string | null;
  category: string;
  photo_url?: string | null;
};

type Category = { key: string; label: string; label_hi: string };

export default function OnboardingCommodities() {
  const styles = useScaledStyles(baseStyles);
  const router = useRouter();
  const { t, lang } = useI18n();
  const { draft, update } = useOnboarding();

  const [commodities, setCommodities] = useState<Commodity[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = async () => {
    setLoading(true);
    setFailed(false);
    try {
      const data = await api<{ commodities: Commodity[]; categories: Category[] }>(
        "/reference/commodities",
      );
      setCommodities(data.commodities);
      setCategories(data.categories);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return commodities.filter((item) => {
      const matchesCategory = activeCategory === "all" || item.category === activeCategory;
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        (item.name_hi ?? "").toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [commodities, activeCategory, query]);

  const toggle = (id: string) => {
    const next = draft.commodityIds.includes(id)
      ? draft.commodityIds.filter((item) => item !== id)
      : [...draft.commodityIds, id];
    update({ commodityIds: next });
  };

  const chips: Category[] = [
    { key: "all", label: "All", label_hi: "सभी" },
    ...categories,
  ];

  return (
    <OnboardingStep
      testID="onboarding-commodities"
      step={2}
      totalSteps={ONBOARDING_STEPS}
      title={t("onb.commodities.title")}
      subtitle={t("onb.commodities.subtitle")}
      ctaDisabled={draft.commodityIds.length === 0}
      onContinue={() => router.push("/onboarding/contacts")}
      stickyContent={
        <>
          <View style={styles.searchRow}>
            <Feather name="search" size={18} color={colors.textMuted} />
            <TextInput
              testID="commodity-search-input"
              value={query}
              onChangeText={setQuery}
              placeholder={t("onb.commodities.searchPh")}
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
            />
            {query ? (
              <Pressable testID="commodity-search-clear" onPress={() => setQuery("")} hitSlop={8}>
                <Feather name="x" size={16} color={colors.textSecondary} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.chipRowWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRowContent}
              testID="commodity-category-row"
            >
              {chips.map((category) => {
                const selected = activeCategory === category.key;
                return (
                  <Pressable
                    key={category.key}
                    testID={`commodity-category-${category.key}`}
                    onPress={() => setActiveCategory(category.key)}
                    style={[styles.categoryChip, selected && styles.categoryChipActive]}
                  >
                    <Text style={[styles.categoryText, selected && styles.categoryTextActive]}>
                      {lang === "hi" ? category.label_hi : category.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <Text testID="commodity-selected-count" style={styles.count}>
            {draft.commodityIds.length} {t("onb.commodities.selected")}
          </Text>
        </>
      }
    >
      {loading ? (
        <View testID="commodity-loading" style={styles.stateBlock}>
          <ActivityIndicator color={colors.brand} />
          <Text style={styles.stateText}>{t("common.loading")}</Text>
        </View>
      ) : failed ? (
        <View testID="commodity-error" style={styles.stateBlock}>
          <Feather name="alert-circle" size={20} color={colors.error} />
          <Text style={styles.stateText}>{t("common.error")}</Text>
          <Text testID="commodity-retry" onPress={load} style={styles.retry}>
            {t("common.retry")}
          </Text>
        </View>
      ) : visible.length === 0 ? (
        <View testID="commodity-empty" style={styles.stateBlock}>
          <Feather name="search" size={20} color={colors.textMuted} />
          <Text style={styles.stateText}>{t("onb.commodities.empty")}</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {visible.map((item) => (
            <SelectChip
              key={item.id}
              testID={`commodity-${item.slug}`}
              label={lang === "hi" && item.name_hi ? item.name_hi : item.name}
              sublabel={lang === "hi" ? item.name : (item.name_hi ?? undefined)}
              selected={draft.commodityIds.includes(item.id)}
              onPress={() => toggle(item.id)}
              leading={
                <View style={styles.leadRow}>
                  <View style={[styles.checkbox, draft.commodityIds.includes(item.id) && styles.checkboxOn]}>
                    {draft.commodityIds.includes(item.id) ? <Feather name="check" size={14} color={colors.onBrand} /> : null}
                  </View>
                  <CommodityThumb
                    photoUrl={item.photo_url ?? null}
                    slug={item.slug}
                    category={item.category}
                    name={item.name}
                    size={48}
                    rounded="circle"
                  />
                </View>
              }
            />
          ))}
        </View>
      )}
    </OnboardingStep>
  );
}

const baseStyles = StyleSheet.create({
  leadRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.borderStrong, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceCard },
  checkboxOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
    paddingHorizontal: spacing.lg,
  },
  searchInput: { flex: 1, fontFamily: fonts.medium, fontSize: 15.5, lineHeight: 21, color: colors.text, padding: 0 },
  chipRowWrap: { height: 44, marginHorizontal: -spacing.xl, marginTop: -spacing.sm },
  chipRowContent: {
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
    alignItems: "center",
  },
  categoryChip: {
    flexShrink: 0,
    height: 36,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryChipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  categoryText: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
  categoryTextActive: { color: colors.onBrand },
  count: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.brand },
  list: { gap: spacing.md },
  stateBlock: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xxl },
  stateText: {
    fontFamily: fonts.medium,
    fontSize: 13.5, lineHeight: 18,
    color: colors.textSecondary,
    textAlign: "center",
  },
  retry: { fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 18, color: colors.brand, paddingVertical: spacing.sm },
});
