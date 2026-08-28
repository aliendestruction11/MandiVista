import { Feather } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import {
  BusinessAvatar,
  CommodityTag,
  TrustedPill,
  VerifiedPill,
  VerifiedTick,
} from "@/src/components/BusinessBits";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

type Profile = {
  id: string;
  business_name: string;
  business_type_labels: string[];
  city: string;
  state: string;
  address: string | null;
  business_since: number | null;
  overview: string | null;
  initials: string | null;
  website: string | null;
  is_verified: boolean;
  trusted_by_mandivista: boolean;
  gst_masked: string | null;
  gst_verified: boolean;
  iec_number: string | null;
  commodities: { id: string; name: string; slug: string; photo_url: string | null }[];
  contacts: { label: string; type: string; masked_mobile: string; whatsapp_enabled: boolean }[];
  mutual_contacts: { count: number; identities_visible: boolean; items: any[] };
  related: any[];
  saved: boolean;
  contact_access: { plan: string; remaining_today: number | null; unlimited: boolean };
};

export default function BusinessProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t } = useI18n();

  const [data, setData] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [contacting, setContacting] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      setData(await api<Profile>(`/businesses/${id}`, { auth: true }));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleSave = async () => {
    if (!data) return;
    try {
      const res = await api<{ saved: boolean }>(`/businesses/${data.id}/save`, {
        method: "POST",
        auth: true,
      });
      setData({ ...data, saved: res.saved });
      toast.show(res.saved ? t("bp.saved") : t("bp.save"), "success");
    } catch (e: any) {
      toast.show(e?.message ?? t("common.error"), "error");
    }
  };

  const contact = async (channel: "call" | "whatsapp") => {
    if (!data) return;
    setContacting(channel);
    try {
      const res = await api<{ link: string; web_link: string | null; remaining_today: number | null }>(
        `/businesses/${data.id}/contact`,
        {
          method: "POST",
          auth: true,
          body: { channel, commodity: data.commodities[0]?.name ?? null },
        },
      );
      const target = res.web_link ?? res.link;
      const opened = await Linking.canOpenURL(target).catch(() => false);
      if (opened) Linking.openURL(target);
      else toast.show(res.link, "info");
      setData({
        ...data,
        contact_access: { ...data.contact_access, remaining_today: res.remaining_today },
      });
    } catch (e: any) {
      toast.show(e?.message ?? t("common.error"), "error");
    } finally {
      setContacting(null);
    }
  };

  const openMap = () => {
    if (!data) return;
    const q = encodeURIComponent(`${data.business_name}, ${data.address ?? data.city}`);
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${q}`);
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable testID="bp-back-button" onPress={() => router.back()} hitSlop={10} style={styles.iconButton}>
          <Feather name="arrow-left" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{t("bp.title")}</Text>
        <Pressable testID="bp-save-icon" onPress={toggleSave} hitSlop={10} style={styles.iconButton}>
          <Feather
            name="bookmark"
            size={20}
            color={data?.saved ? colors.brand : colors.textSecondary}
          />
        </Pressable>
      </View>

      {loading ? (
        <View testID="bp-loading" style={styles.center}>
          <ActivityIndicator color={colors.brand} />
        </View>
      ) : failed || !data ? (
        <View testID="bp-error" style={styles.center}>
          <Feather name="alert-circle" size={22} color={colors.error} />
          <Text style={styles.muted}>{t("bp.notFound")}</Text>
          <AppButton testID="bp-retry" label={t("common.retry")} onPress={load} />
        </View>
      ) : (
        <ScrollView
          testID="business-profile-screen"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Identity */}
          <View style={styles.card}>
            <View style={styles.identityRow}>
              <BusinessAvatar initials={data.initials} size={72} />
              <View style={styles.identityMeta}>
                <View style={styles.pillRow}>
                  {data.is_verified ? <VerifiedPill label={t("bp.verified")} /> : null}
                  {data.trusted_by_mandivista ? <TrustedPill label={t("bp.trusted")} /> : null}
                </View>
                <Text testID="bp-business-name" style={styles.bizName}>
                  {data.business_name}
                </Text>
                <View style={styles.metaRow}>
                  <Text style={styles.metaText} numberOfLines={2}>
                    {data.business_type_labels.join(" • ")}
                  </Text>
                </View>
                <View style={styles.metaRow}>
                  <Feather name="map-pin" size={13} color={colors.textSecondary} />
                  <Text style={styles.metaText}>
                    {data.city}, {data.state}
                  </Text>
                  {data.business_since ? (
                    <View style={styles.sinceChip}>
                      <Feather name="calendar" size={11} color={colors.textSecondary} />
                      <Text style={styles.sinceText}>
                        {t("bp.since")} {data.business_since}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>

            <View style={styles.tagRow}>
              {data.commodities.map((c) => (
                <CommodityTag key={c.id} label={c.name} />
              ))}
            </View>

            {data.overview ? (
              <View>
                <Text style={styles.overview} numberOfLines={expanded ? undefined : 2}>
                  {data.overview}
                </Text>
                <Pressable testID="bp-read-more" onPress={() => setExpanded(!expanded)} hitSlop={6}>
                  <Text style={styles.readMore}>
                    {expanded ? t("bp.readLess") : t("bp.readMore")}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          {/* Mutual Contacts */}
          <View testID="bp-mutual-card" style={[styles.card, styles.mutualCard]}>
            <View style={styles.mutualHead}>
              <Feather name="users" size={16} color={colors.brand} />
              <Text style={styles.mutualTitle}>{t("bp.mutualTitle")}</Text>
            </View>
            <Text testID="bp-mutual-count" style={styles.mutualCount}>
              {data.mutual_contacts.count}
            </Text>
            <Text style={styles.mutualNote}>
              {data.mutual_contacts.count === 0
                ? t("bp.mutualNone")
                : data.mutual_contacts.identities_visible
                  ? data.mutual_contacts.items.map((i) => i.name).filter(Boolean).join(", ")
                  : t("bp.mutualLocked")}
            </Text>
          </View>

          {/* About */}
          {data.overview ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t("bp.about")}</Text>
              <Text style={styles.bodyText}>{data.overview}</Text>
            </View>
          ) : null}

          {/* Contact Information */}
          <View testID="bp-contact-card" style={styles.card}>
            <Text style={styles.sectionTitle}>{t("bp.contactInfo")}</Text>
            {data.contacts.map((c, index) => (
              <View key={index} style={styles.detailRow}>
                <Feather name="phone" size={15} color={colors.brand} />
                <Text testID={`bp-masked-mobile-${index}`} style={styles.detailValue}>
                  {c.masked_mobile}
                </Text>
              </View>
            ))}
            {data.website ? (
              <View style={styles.detailRow}>
                <Feather name="globe" size={15} color={colors.brand} />
                <Text style={styles.detailValue}>{data.website}</Text>
              </View>
            ) : null}
            <Text style={styles.privacyNote}>{t("bp.numbersHidden")}</Text>

            <AppButton
              testID="bp-call-button"
              label={t("bp.call")}
              leadingIcon="phone"
              onPress={() => contact("call")}
              loading={contacting === "call"}
            />
            <AppButton
              testID="bp-whatsapp-button"
              label={t("bp.whatsapp")}
              variant="outline"
              leadingIcon="message-circle"
              onPress={() => contact("whatsapp")}
              loading={contacting === "whatsapp"}
              style={styles.whatsappButton}
            />
            {!data.contact_access.unlimited ? (
              <Text testID="bp-contacts-left" style={styles.quotaNote}>
                {data.contact_access.remaining_today} {t("bp.contactsLeft")}
              </Text>
            ) : null}
          </View>

          {/* Business Details */}
          <View testID="bp-details-card" style={styles.card}>
            <Text style={styles.sectionTitle}>{t("bp.details")}</Text>
            <DetailLine icon="calendar" label={t("bp.established")} value={String(data.business_since ?? "—")} />
            <DetailLine
              icon="file-text"
              label={t("bp.gstin")}
              value={data.gst_masked ?? "—"}
              suffix={data.gst_verified ? <VerifiedTick size={11} /> : null}
            />
            <DetailLine icon="globe" label={t("bp.iec")} value={data.iec_number ?? "—"} />
            <DetailLine
              icon="briefcase"
              label={t("bp.businessType")}
              value={data.business_type_labels.join(", ")}
            />
          </View>

          {/* Top Commodities */}
          {data.commodities.length ? (
            <View style={styles.blockNoPad}>
              <Text style={[styles.sectionTitle, styles.blockTitle]}>{t("bp.topCommodities")}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hScroll}
                testID="bp-commodities-row"
              >
                {data.commodities.map((c) => (
                  <View key={c.id} testID={`bp-commodity-${c.slug}`} style={styles.commodityCard}>
                    <CommodityThumb
                      photoUrl={c.photo_url}
                      name={c.name}
                      size={128}
                      rounded="card"
                      style={styles.commodityImage}
                    />
                    <Text style={styles.commodityName} numberOfLines={1}>
                      {c.name}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* Related Businesses */}
          {data.related.length ? (
            <View style={styles.blockNoPad}>
              <Text style={[styles.sectionTitle, styles.blockTitle]}>{t("bp.related")}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hScroll}
                testID="bp-related-row"
              >
                {data.related.map((item) => (
                  <Pressable
                    key={item.id}
                    testID={`bp-related-${item.id}`}
                    onPress={() => router.push(`/business/${item.id}`)}
                    style={({ pressed }) => [styles.relatedCard, pressed && styles.pressed]}
                  >
                    <BusinessAvatar initials={item.initials} size={40} />
                    <View style={styles.nameRow}>
                      <Text style={styles.relatedName} numberOfLines={1}>
                        {item.business_name}
                      </Text>
                      {item.is_verified ? <VerifiedTick size={11} /> : null}
                    </View>
                    <Text style={styles.relatedMeta} numberOfLines={1}>
                      {item.business_type_labels[0]} • {item.city}
                    </Text>
                    <View style={styles.tagRow}>
                      {item.commodities.slice(0, 2).map((c: any) => (
                        <CommodityTag key={c.id} label={c.name} />
                      ))}
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* Save Trader */}
          <Pressable
            testID="bp-save-row"
            onPress={toggleSave}
            style={({ pressed }) => [styles.saveRow, pressed && styles.pressed]}
          >
            <Feather name="bookmark" size={18} color={data.saved ? colors.brand : colors.textSecondary} />
            <View style={styles.saveTexts}>
              <Text style={styles.saveTitle}>{data.saved ? t("bp.saved") : t("bp.save")}</Text>
              <Text style={styles.saveSub}>{t("bp.saveSub")}</Text>
            </View>
            <Feather
              name={data.saved ? "check" : "chevron-right"}
              size={18}
              color={colors.textMuted}
            />
          </Pressable>

          {/* Location */}
          <View testID="bp-location-card" style={styles.card}>
            <Text style={styles.sectionTitle}>{t("bp.location")}</Text>
            <View style={styles.detailRow}>
              <Feather name="map-pin" size={15} color={colors.brand} />
              <Text style={styles.detailValue}>{data.address ?? `${data.city}, ${data.state}`}</Text>
            </View>
            <Pressable testID="bp-view-on-map" onPress={openMap} hitSlop={6}>
              <Text style={styles.readMore}>{t("bp.viewOnMap")} →</Text>
            </Pressable>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

function DetailLine({
  icon,
  label,
  value,
  suffix,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value: string;
  suffix?: React.ReactNode;
}) {
  return (
    <View style={styles.detailLine}>
      <Feather name={icon} size={15} color={colors.brand} />
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailLineValue} numberOfLines={2}>
        {value}
      </Text>
      {suffix}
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
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.xl },
  muted: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary, textAlign: "center" },
  content: { padding: spacing.lg, gap: spacing.lg },
  pressed: { opacity: 0.88 },

  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadow.card,
  },
  identityRow: { flexDirection: "row", gap: spacing.md },
  identityMeta: { flex: 1, gap: 4 },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  bizName: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 27, color: colors.text },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  metaText: { fontFamily: fonts.medium, fontSize: 12, color: colors.textSecondary },
  sinceChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  sinceText: { fontFamily: fonts.semibold, fontSize: 10, color: colors.textSecondary },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  overview: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.textSecondary },
  readMore: { fontFamily: fonts.semibold, fontSize: 13, color: colors.brand, marginTop: 4 },

  mutualCard: { backgroundColor: colors.brandTint, gap: spacing.sm },
  mutualHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  mutualTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.brand },
  mutualCount: { fontFamily: fonts.extrabold, fontSize: 30, color: colors.brand },
  mutualNote: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 18, color: colors.text },

  sectionTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  bodyText: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 21, color: colors.textSecondary },
  detailRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  detailValue: { flex: 1, fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  privacyNote: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted },
  whatsappButton: { marginTop: -spacing.xs },
  quotaNote: { fontFamily: fonts.medium, fontSize: 11, color: colors.textSecondary, textAlign: "center" },
  detailLine: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  detailLabel: { width: 96, fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
  detailLineValue: { flex: 1, fontFamily: fonts.semibold, fontSize: 12, color: colors.text },

  blockNoPad: { gap: spacing.md, marginHorizontal: -spacing.lg },
  blockTitle: { paddingHorizontal: spacing.lg },
  hScroll: { paddingHorizontal: spacing.lg, gap: spacing.md },
  commodityCard: { width: 128, gap: spacing.sm },
  commodityImage: { width: 128, height: 96 },
  commodityName: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  relatedCard: {
    width: 172,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 4,
  },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  relatedName: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  relatedMeta: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },

  saveRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  saveTexts: { flex: 1 },
  saveTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  saveSub: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
});
