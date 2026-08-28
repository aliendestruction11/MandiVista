import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { AppHeader } from "@/src/components/AppHeader";
import {
  BusinessAvatar,
  CommodityTag,
  VerifiedTick,
} from "@/src/components/BusinessBits";
import { PickerField } from "@/src/components/PickerField";
import { SelectChip } from "@/src/components/SelectChip";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

export type BusinessCard = {
  id: string;
  business_name: string;
  business_types: string[];
  business_type_labels: string[];
  city: string;
  state: string;
  initials: string | null;
  is_verified: boolean;
  trusted_by_mandivista: boolean;
  featured: boolean;
  commodities: { id: string; name: string; slug: string }[];
  mutual_contacts: number;
};

type ConnectHome = {
  business_types: { key: string; label: string; label_hi: string; icon: any; count_label: string }[];
  recommended: BusinessCard[];
  featured: BusinessCard[];
};

export default function ConnectScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { t, lang } = useI18n();

  const [home, setHome] = useState<ConnectHome | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<BusinessCard[] | null>(null);
  const [searching, setSearching] = useState(false);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [states, setStates] = useState<string[]>([]);
  const [filterState, setFilterState] = useState("");
  const [filterType, setFilterType] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const [requestOpen, setRequestOpen] = useState(false);
  const [requestText, setRequestText] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      setHome(await api<ConnectHome>("/connect/home", { auth: true }));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    api<{ states: string[] }>("/reference/states")
      .then((d) => setStates(d.states))
      .catch(() => setStates([]));
  }, [load]);

  const activeFilters = Boolean(filterState || filterType || verifiedOnly);

  const runSearch = useCallback(
    async (term: string, state: string, type: string, verified: boolean) => {
      if (!term.trim() && !state && !type && !verified) {
        setResults(null);
        return;
      }
      setSearching(true);
      try {
        const params = new URLSearchParams({ q: term.trim() });
        if (state) params.append("state", state);
        if (type) params.append("business_type", type);
        if (verified) params.append("verified_only", "true");
        const data = await api<{ count: number; results: BusinessCard[] }>(
          `/connect/search?${params.toString()}`,
          { auth: true },
        );
        setResults(data.results);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    },
    [],
  );

  useEffect(() => {
    const handle = setTimeout(() => {
      runSearch(query, filterState, filterType, verifiedOnly);
    }, 320);
    return () => clearTimeout(handle);
  }, [query, filterState, filterType, verifiedOnly, runSearch]);

  const typeOptions = useMemo(
    () => (home?.business_types ?? []).map((bt) => ({ key: bt.key, label: bt.label, label_hi: bt.label_hi })),
    [home],
  );

  const sendRequest = async () => {
    setSending(true);
    try {
      const res = await api<{ success: boolean; detail?: string }>("/help-requests", {
        method: "POST",
        auth: true,
        body: { text: requestText },
      });
      if (res.success) {
        setRequestOpen(false);
        setRequestText("");
        toast.show(t("connect.requestSent"), "success");
      } else {
        toast.show(res.detail ?? t("common.error"), "error");
      }
    } catch (e: any) {
      toast.show(e?.message ?? t("common.error"), "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.root}>
      <AppHeader />

      <View style={styles.stickyBlock}>
        <Text testID="connect-title" style={styles.title}>
          {t("connect.title")}
        </Text>
        <Text style={styles.subtitle}>{t("connect.subtitle")}</Text>

        <View style={styles.searchRowWrap}>
          <View style={styles.searchRow}>
            <Feather name="search" size={18} color={colors.textMuted} />
            <TextInput
              testID="connect-search-input"
              value={query}
              onChangeText={setQuery}
              placeholder={t("connect.searchPh")}
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
            />
            {query ? (
              <Pressable testID="connect-search-clear" onPress={() => setQuery("")} hitSlop={8}>
                <Feather name="x" size={16} color={colors.textSecondary} />
              </Pressable>
            ) : null}
          </View>
          <Pressable
            testID="connect-filters-button"
            onPress={() => setFiltersOpen(true)}
            style={[styles.filterButton, activeFilters && styles.filterButtonActive]}
          >
            <Feather name="sliders" size={16} color={activeFilters ? colors.onBrand : colors.brand} />
            <Text style={[styles.filterLabel, activeFilters && styles.filterLabelActive]}>
              {t("connect.filters")}
            </Text>
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View testID="connect-loading" style={styles.center}>
          <ActivityIndicator color={colors.brand} />
          <Text style={styles.muted}>{t("common.loading")}</Text>
        </View>
      ) : failed || !home ? (
        <View testID="connect-error" style={styles.center}>
          <Feather name="wifi-off" size={22} color={colors.error} />
          <Text style={styles.muted}>{t("common.error")}</Text>
          <AppButton testID="connect-retry" label={t("common.retry")} onPress={load} />
        </View>
      ) : (
        <ScrollView
          testID="connect-screen"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {results !== null ? (
            <View style={styles.section}>
              <Text testID="connect-results-count" style={styles.resultsCount}>
                {searching ? t("common.loading") : `${results.length} ${t("connect.results")}`}
              </Text>
              {results.length === 0 && !searching ? (
                <View testID="connect-no-results" style={styles.emptyCard}>
                  <Feather name="search" size={20} color={colors.textMuted} />
                  <Text style={styles.emptyTitle}>{t("connect.noResults")}</Text>
                </View>
              ) : (
                <View style={styles.listCard}>
                  {results.map((item, index) => (
                    <BusinessRow
                      key={item.id}
                      business={item}
                      isLast={index === results.length - 1}
                      onPress={() => router.push(`/business/${item.id}`)}
                      t={t}
                    />
                  ))}
                </View>
              )}
            </View>
          ) : (
            <>
              <View style={styles.section}>
                <RowHeader
                  title={t("connect.findByType")}
                  actionLabel={t("home.viewAll")}
                  onAction={() => setFiltersOpen(true)}
                  testID="connect-types-header"
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.hScroll}
                  testID="business-type-row"
                >
                  {home.business_types.map((bt) => (
                    <Pressable
                      key={bt.key}
                      testID={`connect-type-${bt.key}`}
                      onPress={() => {
                        setFilterType(bt.key);
                      }}
                      style={({ pressed }) => [styles.typeCard, pressed && styles.pressed]}
                    >
                      <Feather name={bt.icon} size={22} color={colors.brand} />
                      <Text style={styles.typeName} numberOfLines={1}>
                        {lang === "hi" ? bt.label_hi : bt.label}
                      </Text>
                      <Text style={styles.typeCount}>{bt.count_label}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.section}>
                <RowHeader title={t("connect.recommended")} testID="connect-recommended-header" />
                <View style={styles.listCard}>
                  {home.recommended.map((item, index) => (
                    <BusinessRow
                      key={item.id}
                      business={item}
                      isLast={index === home.recommended.length - 1}
                      onPress={() => router.push(`/business/${item.id}`)}
                      t={t}
                    />
                  ))}
                </View>
              </View>

              {home.featured.length ? (
                <View style={styles.section}>
                  <RowHeader title={t("connect.featured")} testID="connect-featured-header" />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.hScroll}
                    testID="connect-featured-row"
                  >
                    {home.featured.map((item) => (
                      <Pressable
                        key={item.id}
                        testID={`featured-${item.id}`}
                        onPress={() => router.push(`/business/${item.id}`)}
                        style={({ pressed }) => [styles.featuredCard, pressed && styles.pressed]}
                      >
                        <View style={styles.featuredTop}>
                          <BusinessAvatar initials={item.initials} size={44} />
                          <View style={styles.featuredBadge}>
                            <Text style={styles.featuredBadgeText}>
                              {t("connect.featuredBadge")}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.nameRow}>
                          <Text style={styles.featuredName} numberOfLines={1}>
                            {item.business_name}
                          </Text>
                          {item.is_verified ? <VerifiedTick size={12} /> : null}
                        </View>
                        <Text style={styles.featuredMeta} numberOfLines={1}>
                          {item.business_type_labels[0]} • {item.city}
                        </Text>
                        <View style={styles.tagRow}>
                          {item.commodities.slice(0, 2).map((c) => (
                            <CommodityTag key={c.id} label={c.name} />
                          ))}
                        </View>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              <Pressable
                testID="connect-cant-find-card"
                onPress={() => setRequestOpen(true)}
                style={({ pressed }) => [styles.cantFindCard, pressed && styles.pressed]}
              >
                <View style={styles.cantFindIcon}>
                  <Feather name="search" size={20} color={colors.brand} />
                </View>
                <View style={styles.cantFindTexts}>
                  <Text style={styles.cantFindTitle}>{t("connect.cantFindTitle")}</Text>
                  <Text style={styles.cantFindBody}>{t("connect.cantFindBody")}</Text>
                </View>
                <View style={styles.findForMeButton}>
                  <Text style={styles.findForMeText}>{t("connect.findForMe")}</Text>
                </View>
              </Pressable>
            </>
          )}
        </ScrollView>
      )}

      {/* Filters sheet */}
      <Modal visible={filtersOpen} transparent animationType="slide" onRequestClose={() => setFiltersOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setFiltersOpen(false)} />
        <View testID="connect-filters-sheet" style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>{t("connect.filters")}</Text>
          <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheetContent}>
            <PickerField
              testID="filter-state-picker"
              label={t("connect.filterLocation")}
              placeholder={t("connect.anyState")}
              searchPlaceholder={t("onb.location.search")}
              value={filterState}
              options={states}
              onSelect={setFilterState}
            />
            <Text style={styles.filterSectionLabel}>{t("connect.filterType")}</Text>
            {typeOptions.map((option) => (
              <SelectChip
                key={option.key}
                testID={`filter-type-${option.key}`}
                label={lang === "hi" ? option.label_hi : option.label}
                selected={filterType === option.key}
                onPress={() => setFilterType(filterType === option.key ? "" : option.key)}
              />
            ))}
            <SelectChip
              testID="filter-verified-only"
              label={t("connect.verifiedOnly")}
              icon="shield"
              selected={verifiedOnly}
              onPress={() => setVerifiedOnly(!verifiedOnly)}
            />
          </ScrollView>
          <View style={styles.sheetActions}>
            <AppButton
              testID="filter-clear"
              label={t("connect.clear")}
              variant="outline"
              onPress={() => {
                setFilterState("");
                setFilterType("");
                setVerifiedOnly(false);
              }}
              style={styles.sheetButton}
            />
            <AppButton
              testID="filter-apply"
              label={t("connect.apply")}
              onPress={() => setFiltersOpen(false)}
              style={styles.sheetButton}
            />
          </View>
        </View>
      </Modal>

      {/* Private request sheet (PRD §20) */}
      <Modal visible={requestOpen} transparent animationType="slide" onRequestClose={() => setRequestOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setRequestOpen(false)} />
        <KeyboardAwareScrollView
          style={styles.requestWrap}
          contentContainerStyle={styles.requestInner}
          bottomOffset={spacing.xl}
        >
          <View testID="connect-request-sheet" style={[styles.sheetStatic, { paddingBottom: insets.bottom + spacing.lg }]}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{t("connect.cantFindTitle")}</Text>
            <Text style={styles.sheetBody}>{t("connect.cantFindBody")}</Text>
            <TextInput
              testID="connect-request-input"
              value={requestText}
              onChangeText={setRequestText}
              placeholder={t("connect.requestPh")}
              placeholderTextColor={colors.textMuted}
              multiline
              style={styles.requestInput}
            />
            <AppButton
              testID="connect-request-send"
              label={t("connect.send")}
              onPress={sendRequest}
              loading={sending}
              disabled={requestText.trim().length < 8}
            />
          </View>
        </KeyboardAwareScrollView>
      </Modal>
    </View>
  );
}

function RowHeader({
  title,
  actionLabel,
  onAction,
  testID,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  testID: string;
}) {
  return (
    <View testID={testID} style={styles.rowHeader}>
      <Text style={styles.rowHeaderTitle}>{title}</Text>
      {actionLabel && onAction ? (
        <Pressable testID={`${testID}-action`} onPress={onAction} hitSlop={8}>
          <Text style={styles.rowHeaderAction}>{actionLabel} →</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function BusinessRow({
  business,
  onPress,
  isLast,
  t,
}: {
  business: BusinessCard;
  onPress: () => void;
  isLast?: boolean;
  t: (key: any) => string;
}) {
  return (
    <Pressable
      testID={`business-row-${business.id}`}
      onPress={onPress}
      style={({ pressed }) => [styles.bizRow, !isLast && styles.bizRowBorder, pressed && styles.pressed]}
    >
      <BusinessAvatar initials={business.initials} size={52} />
      <View style={styles.bizMeta}>
        <View style={styles.nameRow}>
          <Text style={styles.bizName} numberOfLines={1}>
            {business.business_name}
          </Text>
          {business.is_verified ? <VerifiedTick size={12} /> : null}
        </View>
        <Text style={styles.bizSub} numberOfLines={1}>
          {business.business_type_labels.join(" • ")} • {business.city}, {business.state}
        </Text>
        <View style={styles.tagRow}>
          {business.commodities.slice(0, 3).map((c) => (
            <CommodityTag key={c.id} label={c.name} />
          ))}
        </View>
        <Text style={styles.mutualText} numberOfLines={1}>
          {business.mutual_contacts > 0
            ? `${business.mutual_contacts} ${t("connect.mutual")}`
            : t("connect.mutualEnable")}
        </Text>
      </View>
      <View style={styles.viewProfileButton}>
        <Text style={styles.viewProfileText}>{t("connect.viewProfile")}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  stickyBlock: {
    backgroundColor: colors.surfaceCard,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    gap: spacing.xs,
  },
  title: { fontFamily: fonts.extrabold, fontSize: 27, color: colors.text },
  subtitle: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary },
  searchRowWrap: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  searchRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    height: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
    paddingHorizontal: spacing.md,
  },
  searchInput: { flex: 1, fontFamily: fonts.medium, fontSize: 14, color: colors.text, padding: 0 },
  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 50,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
  },
  filterButtonActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  filterLabel: { fontFamily: fonts.semibold, fontSize: 13, color: colors.brand },
  filterLabelActive: { color: colors.onBrand },

  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.xl },
  muted: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary, textAlign: "center" },
  content: { paddingTop: spacing.lg, gap: spacing.xl },
  section: { gap: spacing.md },
  pressed: { opacity: 0.88 },

  rowHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
  },
  rowHeaderTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  rowHeaderAction: { fontFamily: fonts.semibold, fontSize: 13, color: colors.brand },

  hScroll: { paddingHorizontal: spacing.lg, gap: spacing.md },
  typeCard: {
    width: 104,
    minHeight: 104,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  typeName: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text, textAlign: "center" },
  typeCount: { fontFamily: fonts.bold, fontSize: 13, color: colors.brand },

  listCard: {
    marginHorizontal: spacing.lg,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    ...shadow.card,
  },
  bizRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md },
  bizRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  bizMeta: { flex: 1, gap: 3 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  bizName: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  bizSub: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 },
  mutualText: { fontFamily: fonts.medium, fontSize: 11, color: colors.brand, marginTop: 2 },
  viewProfileButton: {
    borderWidth: 1,
    borderColor: colors.brand,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  viewProfileText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.brand },

  featuredCard: {
    width: 176,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 4,
  },
  featuredTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  featuredBadge: {
    backgroundColor: colors.brandTint,
    borderRadius: radius.sm,
    paddingVertical: 3,
    paddingHorizontal: 6,
  },
  featuredBadgeText: { fontFamily: fonts.bold, fontSize: 8, color: colors.brand, letterSpacing: 0.6 },
  featuredName: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  featuredMeta: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },

  cantFindCard: {
    marginHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  cantFindIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.brandTint,
    alignItems: "center",
    justifyContent: "center",
  },
  cantFindTexts: { flex: 1 },
  cantFindTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  cantFindBody: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 16, color: colors.textSecondary },
  findForMeButton: {
    backgroundColor: colors.brand,
    borderRadius: radius.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  findForMeText: { fontFamily: fonts.bold, fontSize: 12, color: colors.onBrand },

  resultsCount: { paddingHorizontal: spacing.lg, fontFamily: fonts.semibold, fontSize: 13, color: colors.textSecondary },
  emptyCard: {
    marginHorizontal: spacing.lg,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.sm,
    ...shadow.card,
  },
  emptyTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text, textAlign: "center" },

  backdrop: { flex: 1, backgroundColor: "rgba(11,31,58,0.32)" },
  sheet: {
    backgroundColor: colors.surfaceCard,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    maxHeight: "82%",
  },
  sheetStatic: {
    backgroundColor: colors.surfaceCard,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: spacing.md,
  },
  sheetTitle: { fontFamily: fonts.bold, fontSize: 18, color: colors.text },
  sheetBody: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  sheetScroll: { flexGrow: 0 },
  sheetContent: { gap: spacing.md, paddingBottom: spacing.md },
  filterSectionLabel: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  sheetActions: { flexDirection: "row", gap: spacing.md, paddingTop: spacing.md },
  sheetButton: { flex: 1 },
  requestWrap: { position: "absolute", left: 0, right: 0, bottom: 0 },
  requestInner: { justifyContent: "flex-end" },
  requestInput: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.text,
    textAlignVertical: "top",
  },
});
