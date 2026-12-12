import { Feather } from "@/src/ui/icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { placeName } from "@/src/utils/places";
import { ScalePage, useScaledStyles } from "@/src/theme/scale";
import { colors, control, fonts, radius, shadow, spacing, type } from "@/src/theme/tokens";
import { BusinessTile, TILE_WIDTH, type Business } from "@/src/ui/BusinessCard";
import { DoodleAvatar } from "@/src/ui/DoodleAvatar";
import { MutualAvatars } from "@/src/ui/MutualAvatars";
import { AppHeader } from "@/src/components/AppHeader";

type Contact = {
  label: string | null;
  type: string | null;
  masked_mobile: string | null;
  // Both are absent unless the viewer is entitled to full contacts.
  mobile?: string | null;
  email?: string | null;
  whatsapp_enabled: boolean;
};

type Payload = {
  id: string;
  business_name: string;
  business_type_labels: string[];
  city: string | null;
  state: string | null;
  country?: string | null;
  address: string | null;
  business_since: number | null;
  overview: string | null;
  initials: string | null;
  verification_status: string;
  is_verified: boolean;
  trusted_by_mandivista: boolean;
  gst_masked: string | null;
  gst_number: string | null;
  gst_verified: boolean;
  iec_number: string | null;
  contacts_visible: boolean;
  commodities: { id: string; slug: string; name: string; name_hi: string | null; photo_url: string | null }[];
  contacts: Contact[];
  mutual_contacts: { count: number; identities_visible: boolean; items: { name?: string | null; initials?: string; source?: string }[] };
  contact_mutuals?: { count: number; identities_visible: boolean; items: { name?: string | null; initials?: string; source?: string }[] }[];
  related: Business[];
  saved: boolean;
  contact_access: { plan: string; remaining_today: number | null; unlimited: boolean };
};

function BusinessProfileScreen() {
  const styles = useScaledStyles(baseStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { t, lang } = useI18n();

  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [mutualOpen, setMutualOpen] = useState<Payload["mutual_contacts"] | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await api<Payload>(`/businesses/${id}`, { auth: true }));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const contact = async (channel: "call" | "whatsapp") => {
    try {
      const result = await api<{ link: string; web_link: string | null }>(
        `/businesses/${id}/contact`,
        { method: "POST", auth: true, body: { channel } },
      );
      const target = result.web_link ?? result.link;
      const supported = await Linking.canOpenURL(target).catch(() => false);
      if (supported) await Linking.openURL(target);
      else toast.show(t("common.error"), "error");
      load();
    } catch (e: any) {
      toast.show(e?.message ?? t("common.error"), "error");
    }
  };

  const toggleSave = async () => {
    try {
      const result = await api<{ saved: boolean }>(`/businesses/${id}/save`, {
        method: "POST",
        auth: true,
      });
      setData((prev) => (prev ? { ...prev, saved: result.saved } : prev));
    } catch (e: any) {
      toast.show(e?.message ?? t("common.error"), "error");
    }
  };

  if (loading) {
    return (
      <View testID="business-loading" style={[styles.root, styles.center]}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  if (failed || !data) {
    return (
      <View testID="business-error" style={[styles.root, styles.center]}>
        <Feather name="wifi-off" size={24} color={colors.error} />
        <Text style={styles.muted}>{t("common.error")}</Text>
        <AppButton testID="business-retry" label={t("common.retry")} onPress={load} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <AppHeader onBack={() => router.back()} backTestID="business-back" />
      <ScrollView
        testID="business-screen"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          {data.is_verified || data.trusted_by_mandivista ? (
            <View style={styles.verifiedPill}>
              <Feather
                name={data.trusted_by_mandivista ? "shield" : "check-circle"}
                size={14}
                color={data.trusted_by_mandivista ? colors.goldInk : colors.brand}
              />
              <Text
                style={[
                  styles.verifiedText,
                  { color: data.trusted_by_mandivista ? colors.goldInk : colors.brand },
                ]}
              >
                {t("business.verifiedBusiness")}
              </Text>
            </View>
          ) : null}

          <View style={styles.identityRow}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>{data.initials ?? "MV"}</Text>
            </View>
            <View style={styles.identityBody}>
              <Text style={styles.businessName}>{data.business_name}</Text>
              <View style={styles.metaRow}>
                <Text style={styles.metaType}>{data.business_type_labels[0] ?? ""}</Text>
                <Feather name="map-pin" size={13} color={colors.textMuted} />
                <Text style={styles.metaText} numberOfLines={1}>
                  {[
                    placeName(data.city, lang),
                    placeName(data.state, lang) ||
                      (data.country && data.country !== "India" ? data.country : null),
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </Text>
              </View>
              {data.business_since ? (
                <Text style={styles.sinceText}>
                  {t("business.since")} {data.business_since}
                </Text>
              ) : null}
            </View>
            <View style={styles.smallActions}>
              <Pressable
                testID="business-save"
                accessibilityRole="button"
                accessibilityLabel="Save"
                accessibilityState={{ selected: data.saved }}
                onPress={toggleSave}
                hitSlop={6}
                style={[styles.smallAction, data.saved && styles.smallActionOn]}
              >
                <Feather name="bookmark" size={15} color={data.saved ? colors.onBrand : colors.brand} />
              </Pressable>
              <Pressable
                testID="business-share"
                accessibilityRole="button"
                accessibilityLabel={t("common.share")}
                onPress={() => Share.share({ message: data.business_name })}
                hitSlop={6}
                style={styles.smallAction}
              >
                <Feather name="share-2" size={15} color={colors.brand} />
              </Pressable>
            </View>
          </View>

          <View style={styles.tagRow}>
            {data.commodities.slice(0, 5).map((commodity) => (
              <View key={commodity.id} style={styles.tag}>
                <Text style={styles.tagText}>
                  {lang === "hi" && commodity.name_hi ? commodity.name_hi : commodity.name}
                </Text>
              </View>
            ))}
          </View>

          {data.overview ? <Text style={styles.overview}>{data.overview}</Text> : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t("business.contact")}</Text>
          {data.contacts.map((entry, index) => {
            const mutual =
              data.contact_mutuals?.[index] ?? (index === 0 ? data.mutual_contacts : null);
            return (
              <View key={index} style={[styles.contactBlock, index > 0 && styles.divided]}>
                <View style={styles.contactBody}>
                  <Text style={styles.contactName}>{entry.label ?? "—"}</Text>
                  <View style={styles.contactLine}>
                    <Feather name="phone" size={13} color={colors.textMuted} />
                    <Text style={styles.contactValue}>
                      {entry.mobile ? `+91 ${entry.mobile}` : entry.masked_mobile}
                    </Text>
                  </View>
                  {entry.email ? (
                    <View style={styles.contactLine}>
                      <Feather name="mail" size={13} color={colors.textMuted} />
                      <Text style={styles.contactValue}>{entry.email}</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.contactActions}>
                  <Pressable
                    testID={index === 0 ? "business-call" : `business-call-${index}`}
                    accessibilityRole="button"
                    onPress={() => contact("call")}
                    style={styles.waButton}
                  >
                    <Feather name="phone" size={15} color={colors.brand} />
                    <Text style={styles.waText}>{t("bp.call")}</Text>
                  </Pressable>
                  {entry.whatsapp_enabled ? (
                    <Pressable
                      testID={`business-whatsapp-${index}`}
                      accessibilityRole="button"
                      onPress={() => contact("whatsapp")}
                      style={styles.waButton}
                    >
                      <Feather name="message-circle" size={15} color={colors.brand} />
                      <Text style={styles.waText}>WhatsApp</Text>
                    </Pressable>
                  ) : null}
                </View>

                <Pressable
                  testID={`business-mutual-${index}`}
                  accessibilityRole="button"
                  disabled={!mutual || mutual.count === 0}
                  onPress={() => setMutualOpen(mutual)}
                  style={styles.mutualStrip}
                >
                  <Feather name="users" size={14} color={colors.upInk} />
                  <Text style={styles.mutualStripText} numberOfLines={1}>
                    {mutual && mutual.count > 0
                      ? `${mutual.count} ${t("connect.mutualConnections")}`
                      : t("business.noMutual")}
                  </Text>
                  {mutual && mutual.count > 0 ? (
                    <MutualAvatars
                      count={mutual.count}
                      initials={mutual.items.map((item) => item.initials ?? "").filter(Boolean)}
                      size={22}
                    />
                  ) : null}
                  {mutual && mutual.count > 0 ? <Feather name="chevron-right" size={15} color={colors.upInk} /> : null}
                </Pressable>
              </View>
            );
          })}
        </View>

        {data.commodities.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t("business.commoditiesDealt")}</Text>
            <View style={styles.commodityGrid}>
              {data.commodities.map((commodity, index) => (
                <Pressable
                  key={commodity.id}
                  testID={`business-commodity-${commodity.slug}`}
                  accessibilityRole="button"
                  onPress={() => router.push(`/commodity/${commodity.id}`)}
                  style={styles.commodityTile}
                >
                  <CommodityThumb
                    photoUrl={commodity.photo_url}
                    slug={commodity.slug}
                    category="spices"
                    name={commodity.name}
                    size={58}
                  />
                  <Text style={styles.commodityName} numberOfLines={1}>
                    {lang === "hi" && commodity.name_hi ? commodity.name_hi : commodity.name}
                  </Text>
                  {index === 0 ? (
                    <View style={styles.mainTag}>
                      <Text style={styles.mainTagText}>{t("business.mainCommodity")}</Text>
                    </View>
                  ) : null}
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {data.address ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t("business.location")}</Text>
            <Text style={styles.bodyText}>{data.address}</Text>
            <Pressable
              testID="business-map"
              accessibilityRole="button"
              onPress={() =>
                Linking.openURL(
                  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(data.address ?? "")}`,
                )
              }
              style={styles.mapLink}
            >
              <Feather name="map-pin" size={16} color={colors.brand} />
              <Text style={styles.mapLinkText}>{t("business.viewOnMap")}</Text>
              <Feather name="arrow-right" size={16} color={colors.brand} />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t("business.verifications")}</Text>
          <Verification ok={data.is_verified} label={t("business.businessVerified")} />
          <Verification ok={data.gst_verified} label={t("business.gstVerified")} />
          {data.iec_number ? <Verification ok label={t("business.iecVerified")} /> : null}
        </View>

        {data.related.length > 0 ? (
          <View style={styles.relatedBlock}>
            <Text style={styles.cardTitle}>{t("business.related")}</Text>
            <ScrollView
              testID="related-slider"
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={TILE_WIDTH + 8}
              decelerationRate="fast"
              contentContainerStyle={styles.slider}
            >
              {data.related.map((business) => (
                <BusinessTile
                  key={business.id}
                  business={business}
                  mutualLabel={t("connect.mutualConnections")}
                  onPress={() => router.push(`/business/${business.id}`)}
                />
              ))}
            </ScrollView>
          </View>
        ) : null}
      </ScrollView>
      <Modal transparent animationType="slide" visible={!!mutualOpen} onRequestClose={() => setMutualOpen(null)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setMutualOpen(null)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={styles.cardTitle}>{t("bp.mutualTitle")}</Text>
            <Text style={styles.mutualLabel}>
              {mutualOpen?.count ?? 0} {t("connect.mutualConnections")} · from your phone contacts
            </Text>
            {(mutualOpen?.items ?? []).map((item, i) => (
              <View key={i} testID={`mutual-row-${i}`} style={styles.sheetRow}>
                <DoodleAvatar seed={item.initials ?? `p${i}`} size={40} />
                {mutualOpen?.identities_visible && item.name ? (
                  <Text style={styles.sheetName}>{item.name}</Text>
                ) : (
                  <View style={styles.sheetLocked}>
                    <Feather name="lock" size={12} color={colors.gold} />
                    <Text style={styles.sheetLockedText}>Name hidden</Text>
                  </View>
                )}
              </View>
            ))}
            {mutualOpen && !mutualOpen.identities_visible ? (
              <AppButton
                testID="mutual-sheet-upgrade"
                label="Upgrade to Pro to see names"
                onPress={() => { setMutualOpen(null); router.push("/settings/plans"); }}
              />
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function Fact({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  const styles = useScaledStyles(baseStyles);
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.factValue, mono && styles.factMono]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function Verification({ ok, label }: { ok: boolean; label: string }) {
  const styles = useScaledStyles(baseStyles);
  return (
    <View style={styles.verificationRow}>
      <Feather
        name={ok ? "check-circle" : "circle"}
        size={18}
        color={ok ? colors.brand : colors.inkFaint}
      />
      <Text style={[styles.verificationText, !ok && { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  center: { alignItems: "center", justifyContent: "center", gap: spacing.md },
  muted: { ...type.body, color: colors.textMuted },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { ...type.h3, fontSize: 15.5, lineHeight: 21, color: colors.text, flex: 1, minWidth: 0 },

  content: { padding: 8, gap: 9 },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
    ...shadow.card,
  },
  cardTitle: { ...type.h2, fontSize: 15.5, lineHeight: 21, color: colors.text },
  bodyText: { ...type.body, color: colors.text },
  divided: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.md },

  verifiedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    backgroundColor: colors.brandTint,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
  },
  verifiedText: { ...type.tiny },

  identityRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  logo: {
    width: 58,
    height: 58,
    borderRadius: radius.md,
    backgroundColor: colors.brandTint,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: { ...type.h2, fontSize: 17.5, lineHeight: 24, color: colors.brand },
  identityBody: { flex: 1, minWidth: 0, gap: 3 },
  businessName: { ...type.h2, fontSize: 15.5, lineHeight: 21, color: colors.text },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaType: { ...type.caption, color: colors.textMuted, flexShrink: 0 },
  metaText: { ...type.caption, color: colors.textMuted, flexShrink: 1 },
  sinceText: { ...type.caption, color: colors.textMuted },

  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: { backgroundColor: colors.brandTint, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 4 },
  tagText: { ...type.tiny, color: colors.brand },
  overview: { ...type.body, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },

  mutualCard: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
    ...shadow.card,
  },
  smallActions: { flexDirection: "row", gap: 6, alignSelf: "flex-start" },
  smallAction: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: colors.brandTint },
  smallActionOn: { backgroundColor: colors.brand },
  contactBlock: { gap: 8 },
  contactActions: { flexDirection: "row", gap: 8 },
  mutualStrip: { flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "#EAF3EA", borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 7 },
  mutualStripText: { ...type.caption, fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.upInk, flex: 1 },
  sheetBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.surfaceCard, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, gap: 10, maxHeight: "70%" },
  sheetRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.divider },
  sheetAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.brandTint, alignItems: "center", justifyContent: "center" },
  sheetInitials: { ...type.caption, fontFamily: fonts.semibold, color: colors.brand },
  sheetName: { ...type.body, flex: 1 },
  sheetLocked: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1 },
  sheetLockedText: { ...type.caption, color: colors.textMuted },
  mutualHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  mutualEmpty: { ...type.caption, color: colors.textMuted },
  mutualLabel: { ...type.caption, color: colors.textMuted },
  mutualCount: { ...type.numXl, fontSize: 19, lineHeight: 26, color: colors.text },

  factsRow: { flexDirection: "row", gap: spacing.md },
  fact: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 3,
  },
  factLabel: { ...type.tiny, color: colors.textMuted },
  factValue: { ...type.h3, fontSize: 13.5, lineHeight: 18, color: colors.brand },
  factMono: { ...type.numSm, fontSize: 11.5, lineHeight: 16, color: colors.text },

  contactRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  contactBody: { flex: 1, minWidth: 0, gap: 3 },
  contactName: { ...type.h3, fontSize: 13.5, lineHeight: 18, color: colors.text },
  contactLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  contactValue: { ...type.caption, color: colors.textSecondary, flexShrink: 1 },
  waButton: {
    flex: 1,
    justifyContent: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: control.minTouch,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.brand,
  },
  waText: { ...type.label, fontSize: 11.5, lineHeight: 16, color: colors.brand },

  upgradeStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.goldTint,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: control.minTouch,
  },
  upgradeText: { ...type.caption, color: colors.goldInk, flex: 1 },
  callRow: { flexDirection: "row", gap: spacing.md },
  flexButton: { flex: 1 },
  quota: { ...type.caption, color: colors.textMuted, textAlign: "center" },

  verificationRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  verificationText: { ...type.body, fontSize: 11.5, lineHeight: 16, color: colors.text },

  commodityGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  commodityTile: { width: 58, gap: 3, alignItems: "center" },
  commodityName: { ...type.caption, color: colors.text },
  mainTag: { backgroundColor: colors.brandTint, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2, alignSelf: "flex-start" },
  mainTagText: { ...type.tiny, fontSize: 10, lineHeight: 14, color: colors.brand },

  mapLink: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: control.minTouch },
  mapLinkText: { ...type.label, color: colors.brand },

  relatedBlock: { gap: spacing.md },
  slider: { gap: 8, paddingRight: 8 },
});


export default function BusinessProfileScreenPage() {
  return (
    <ScalePage page="connect">
      <BusinessProfileScreen />
    </ScalePage>
  );
}
