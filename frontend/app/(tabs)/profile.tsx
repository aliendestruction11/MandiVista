import { Feather } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { useToast } from "@/src/components/Toast";
import { useAuth } from "@/src/context/AuthContext";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

const PLAN_LABEL: Record<string, string> = { free: "profile.planFree", pro: "profile.planPro", elite: "profile.planElite" };

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t } = useI18n();
  const { signOut, user } = useAuth();

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [startingTrial, setStartingTrial] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setFailed(false);
    try {
      setData(await api("/profile", { auth: true }));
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

  const startTrial = async () => {
    setStartingTrial(true);
    try {
      await api("/plans/trial", { method: "POST", auth: true });
      toast.show("Your 7-day Pro trial has started", "success");
      load(true);
    } catch (error: any) {
      toast.show(error?.message ?? t("common.error"), "error");
    } finally {
      setStartingTrial(false);
    }
  };

  if (loading) {
    return (
      <View testID="profile-loading" style={styles.center}><ActivityIndicator color={colors.brand} /></View>
    );
  }
  if (failed || !data) {
    return (
      <View testID="profile-error" style={styles.center}>
        <Feather name="wifi-off" size={22} color={colors.error} />
        <Text style={styles.muted}>{t("common.error")}</Text>
        <AppButton testID="profile-retry" label={t("common.retry")} onPress={() => load()} />
      </View>
    );
  }

  const business = data.business;
  const verified = business?.verification_status === "verified";
  const plan = data.plan.plan as string;
  const onTrial = data.plan.trial_status === "active";

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <View style={styles.headerTexts}>
          <Text testID="profile-title" style={styles.title}>{t("profile.title")}</Text>
          <Text style={styles.subtitle}>{t("profile.subtitle")}</Text>
        </View>
        <Pressable testID="profile-notifications" onPress={() => router.push("/notifications?from=profile")} hitSlop={10} style={styles.bellWrap}>
          <Feather name="bell" size={21} color={colors.text} />
          {data.unread_notifications ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{Math.min(data.unread_notifications, 9)}</Text>
            </View>
          ) : null}
        </Pressable>
        <Pressable testID="profile-preferences-shortcut" onPress={() => router.push("/settings/preferences")} hitSlop={10} style={styles.gearWrap}>
          <Feather name="settings" size={20} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView
        testID="profile-screen"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.brand} />}
      >
        <View testID="profile-identity-card" style={styles.card}>
          <View style={styles.identityRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{data.user.initials}</Text>
            </View>
            <View style={styles.identityMeta}>
              <View style={styles.nameRow}>
                <Text testID="profile-name" style={styles.name} numberOfLines={1}>{data.user.name}</Text>
                {verified ? <Feather name="check-circle" size={16} color={colors.brand} /> : null}
              </View>
              <Text style={styles.businessName} numberOfLines={1}>
                {business?.business_name ?? "—"}
              </Text>
              {business?.city ? (
                <View style={styles.rowGap}>
                  <Feather name="map-pin" size={12} color={colors.textSecondary} />
                  <Text style={styles.location}>{business.city}, {business.state}</Text>
                </View>
              ) : null}
            </View>
          </View>

          {business?.is_published ? (
            <Pressable testID="profile-view-public" onPress={() => router.push(`/business/${business.id}`)} style={styles.publicButton}>
              <Text style={styles.publicButtonText}>{t("profile.viewPublic")}</Text>
              <Feather name="chevron-right" size={16} color={colors.brand} />
            </Pressable>
          ) : (
            <View testID="profile-pending-note" style={styles.pendingNote}>
              <Feather name="clock" size={13} color={colors.gold} />
              <Text style={styles.pendingText}>
                Your business appears in Connect once the MandiVista team approves it.
              </Text>
            </View>
          )}

          <View style={styles.statsRow}>
            <Pressable testID="profile-mutual-contacts" onPress={() => router.push("/settings/mutual-contacts")} style={styles.statHalf}>
              <Feather name="users" size={18} color={colors.brand} />
              <View style={styles.statTexts}>
                <Text style={styles.statValue}>{data.mutual_contacts} {t("profile.mutualContacts")}</Text>
                <Text style={styles.statSub}>{t("profile.mutualSub")}</Text>
              </View>
              <Feather name="chevron-right" size={16} color={colors.textMuted} />
            </Pressable>
            <View style={styles.statDivider} />
            <Pressable testID="profile-saved-traders" onPress={() => router.push("/saved-traders")} style={styles.statHalf}>
              <Feather name="bookmark" size={18} color={colors.brand} />
              <View style={styles.statTexts}>
                <Text style={styles.statValue}>{t("profile.savedTraders")}</Text>
                <Text style={styles.statSub}>{data.quick_access.saved_traders} {t("profile.traders")}</Text>
              </View>
              <Feather name="chevron-right" size={16} color={colors.textMuted} />
            </Pressable>
          </View>
        </View>

        <View testID="profile-plan-card" style={[styles.card, styles.planCard]}>
          <View style={styles.planTopRow}>
            <View style={styles.planIcon}>
              <Feather name="award" size={20} color={colors.onBrand} />
            </View>
            <View style={styles.planTexts}>
            <View style={styles.rowGap}>
              <Text style={styles.planName}>{t(PLAN_LABEL[plan] as any)}</Text>
              <View style={styles.planTag}>
                <Text style={styles.planTagText}>
                  {onTrial ? t("profile.planTrial") : t("profile.planActive")}
                </Text>
              </View>
            </View>
              <Text style={styles.planMeta}>
                {data.plan.days_left !== null
                  ? `${data.plan.days_left} ${t("profile.daysLeft")}`
                  : "Free forever · upgrade any time"}
              </Text>
            </View>
            <Pressable testID="profile-manage-plan" onPress={() => router.push("/settings/plans")} hitSlop={8} style={styles.manageButton}>
              <Text style={styles.manageText}>{t("profile.managePlan")}</Text>
              <Feather name="chevron-right" size={15} color={colors.onBrand} />
            </Pressable>
          </View>
          {plan === "free" && data.plan.trial_status === "eligible" ? (
            <AppButton
              testID="profile-start-trial"
              label={t("profile.startTrial")}
              loading={startingTrial}
              onPress={startTrial}
            />
          ) : null}
        </View>

        <View testID="profile-quick-access" style={styles.card}>
          <Text style={styles.cardTitle}>{t("profile.quickAccess")}</Text>
          <View style={styles.quickRow}>
            <QuickTile
              testID="quick-watchlist"
              icon="star"
              title={t("profile.watchlist")}
              sub={`${data.quick_access.watchlist} ${t("profile.commodities")}`}
              onPress={() => router.push("/watchlist")}
            />
            <QuickTile
              testID="quick-alerts"
              icon="bell"
              title={t("profile.priceAlerts")}
              sub={`${data.quick_access.active_alerts} ${t("profile.activeAlerts")}`}
              onPress={() => router.push("/alerts")}
            />
            <QuickTile
              testID="quick-saved-news"
              icon="bookmark"
              title={t("profile.savedNews")}
              sub={`${data.quick_access.saved_news} ${t("profile.items")}`}
              onPress={() => router.push("/settings/saved-news")}
            />
          </View>
        </View>

        <Section title={t("profile.account")}>
          <Row testID="row-personal" icon="user" title={t("profile.personal")} sub={t("profile.personalSub")} onPress={() => router.push("/settings/personal")} />
          <Row testID="row-business" icon="home" title={t("profile.business")} sub={t("profile.businessSub")} onPress={() => router.push("/settings/business")} />
          <Row testID="row-preferences" icon="sliders" title={t("profile.preferences")} sub={t("profile.preferencesSub")} onPress={() => router.push("/settings/preferences")} />
          <Row
            testID="row-language"
            icon="globe"
            title={t("profile.language")}
            sub={t("profile.languageSub")}
            trailing={t("common.language")}
            onPress={() => router.push("/settings/language")}
            last
          />
        </Section>

        <Section title={t("profile.appSettings")}>
          <Row testID="row-notif-settings" icon="bell" title={t("profile.notifSettings")} sub={t("profile.notifSettingsSub")} onPress={() => router.push("/settings/preferences")} />
          <Row testID="row-appearance" icon="moon" title={t("settings.appearance")} sub={`${t("settings.themeLight")} / ${t("settings.themeDark")}`} onPress={() => router.push("/settings/appearance")} last />
        </Section>

        <Section title={t("profile.support")}>
          <Row testID="row-help" icon="help-circle" title={t("profile.help")} sub={t("profile.helpSub")} onPress={() => router.push("/settings/help")} />
          <Row testID="row-privacy" icon="shield" title={t("profile.privacy")} sub={t("profile.privacySub")} onPress={() => router.push("/settings/privacy")} last />
        </Section>

        {user && user.role !== "user" ? (
          <Section title={t("profile.adminTitle")}>
            <Row
              testID="row-admin-panel"
              icon="grid"
              title={t("profile.adminPanel")}
              sub={t("profile.adminPanelSub")}
              onPress={() => router.replace("/admin")}
              last
            />
          </Section>
        ) : null}

        <AppButton testID="profile-sign-out" label={t("profile.signOut")} variant="outline" onPress={signOut} />
        <Text style={styles.version}>MandiVista · preview build</Text>
      </ScrollView>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      <View>{children}</View>
    </View>
  );
}

function Row({
  testID,
  icon,
  title,
  sub,
  trailing,
  onPress,
  last = false,
}: {
  testID: string;
  icon: keyof typeof Feather.glyphMap;
  title: string;
  sub: string;
  trailing?: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable testID={testID} onPress={onPress} style={({ pressed }) => [styles.row, !last && styles.rowBorder, pressed && styles.pressed]}>
      <View style={styles.rowIcon}>
        <Feather name={icon} size={17} color={colors.brand} />
      </View>
      <View style={styles.rowTexts}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSub}>{sub}</Text>
      </View>
      {trailing ? <Text style={styles.rowTrailing}>{trailing}</Text> : null}
      <Feather name="chevron-right" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

function QuickTile({
  testID,
  icon,
  title,
  sub,
  onPress,
}: {
  testID: string;
  icon: keyof typeof Feather.glyphMap;
  title: string;
  sub: string;
  onPress: () => void;
}) {
  return (
    <Pressable testID={testID} onPress={onPress} style={({ pressed }) => [styles.quickTile, pressed && styles.pressed]}>
      <View style={styles.quickIcon}>
        <Feather name={icon} size={16} color={colors.brand} />
      </View>
      <Text style={styles.quickTitle} numberOfLines={1}>{title}</Text>
      <Text style={styles.quickSub} numberOfLines={1}>{sub}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, backgroundColor: colors.surface },
  muted: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    backgroundColor: colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  headerTexts: { flex: 1 },
  title: { fontFamily: fonts.extrabold, fontSize: 26, color: colors.text },
  subtitle: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
  bellWrap: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  gearWrap: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  badge: {
    position: "absolute",
    top: 0,
    right: 0,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.error,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeText: { fontFamily: fonts.bold, fontSize: 9, color: colors.onBrand },
  content: { padding: spacing.lg, gap: spacing.md },
  card: { backgroundColor: colors.surfaceCard, borderRadius: radius.md, padding: spacing.lg, gap: spacing.md, ...shadow.card },
  identityRow: { flexDirection: "row", gap: spacing.md, alignItems: "center" },
  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.onBrand },
  identityMeta: { flex: 1, gap: 2 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { fontFamily: fonts.bold, fontSize: 19, color: colors.text },
  businessName: { fontFamily: fonts.semibold, fontSize: 13, color: colors.brand },
  rowGap: { flexDirection: "row", alignItems: "center", gap: 5 },
  location: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
  publicButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: colors.brand,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
  },
  publicButtonText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.brand },
  pendingNote: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, backgroundColor: colors.goldTint, borderRadius: radius.sm, padding: spacing.md },
  pendingText: { flex: 1, fontFamily: fonts.regular, fontSize: 11, lineHeight: 17, color: colors.textSecondary },
  statsRow: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.md, gap: spacing.sm },
  statHalf: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  statTexts: { flex: 1 },
  statValue: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  statSub: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  statDivider: { height: 1, backgroundColor: colors.divider },
  planCard: { backgroundColor: colors.brandTint },
  planTopRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  planIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  planTexts: { flex: 1, gap: 2 },
  planName: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  planTag: { backgroundColor: colors.brand, borderRadius: radius.pill, paddingVertical: 2, paddingHorizontal: 8 },
  planTagText: { fontFamily: fonts.semibold, fontSize: 9, color: colors.onBrand },
  planMeta: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  manageButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    backgroundColor: colors.brand,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  manageText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.onBrand },
  cardTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  quickRow: { flexDirection: "row", gap: spacing.sm },
  quickTile: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: spacing.md, gap: 4 },
  quickIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.brandTint, alignItems: "center", justifyContent: "center" },
  quickTitle: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  quickSub: { fontFamily: fonts.regular, fontSize: 10, color: colors.textSecondary },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowIcon: { width: 38, height: 38, borderRadius: radius.sm, backgroundColor: colors.brandTint, alignItems: "center", justifyContent: "center" },
  rowTexts: { flex: 1 },
  rowTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  rowSub: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  rowTrailing: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
  pressed: { opacity: 0.85 },
  version: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted, textAlign: "center" },
});
