import { Feather } from "@/src/ui/icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { AppHeader } from "@/src/components/AppHeader";
import { useAuth } from "@/src/context/AuthContext";
import { useI18n } from "@/src/i18n";
import { ScalePage, useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, radius, shadow, spacing, type } from "@/src/theme/tokens";

type ProfilePayload = {
  user: { id: string; name: string | null; initials: string | null; mobile_masked: string };
  business: {
    business_name: string | null;
    business_types: string[];
    city: string | null;
    state: string | null;
    verification_status: string;
    trusted_by_mandivista: boolean;
  } | null;
  plan: { plan: string; trial_status: string };
  quick_access: { watchlist: number; active_alerts: number; saved_traders: number };
  unread_notifications: number;
};

const TYPE_LABEL: Record<string, string> = {
  trader: "Trader",
  exporter: "Exporter",
  importer: "Importer",
  broker: "Broker",
  processor: "Processor",
  warehouse: "Warehouse",
};

function ProfileScreen() {
  const styles = useScaledStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useI18n();
  const { user, signOut } = useAuth();

  const [data, setData] = useState<ProfilePayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setData(await api<ProfilePayload>("/profile", { auth: true }));
    } catch {
      /* the screen still renders from auth context */
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const isAdmin = Boolean(user?.role && user.role !== "user");
  const business = data?.business;
  const verified = business?.verification_status === "verified";
  const isPro = data?.plan.plan === "pro";

  return (
    <View style={styles.root}>
      <AppHeader />
      <ScrollView
        testID="profile-screen"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
      >

        {loading && !data ? (
          <ActivityIndicator color={colors.brand} style={styles.loading} />
        ) : (
          <>
            <Pressable
              testID="profile-identity"
              accessibilityRole="button"
              onPress={() => router.push("/settings/personal")}
              style={({ pressed }) => [styles.identityCard, pressed && styles.pressed]}
            >
              <View style={styles.avatarWrap}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{data?.user.initials ?? "MV"}</Text>
                </View>
                <View style={styles.avatarEdit}>
                  <Feather name="edit-2" size={11} color={colors.onBrand} />
                </View>
              </View>

              <View style={styles.identityRule} />

              <View style={styles.identityBody}>
                <View style={styles.identityTop}>
                  <Text style={styles.identityName} numberOfLines={1}>
                    {data?.user.name ?? "—"}
                  </Text>
                  <View style={[styles.statusPill, verified ? styles.statusVerified : styles.statusPending]}>
                    <Feather
                      name={verified ? "check-circle" : "clock"}
                      size={10}
                      color={verified ? colors.upInk : colors.goldInk}
                    />
                    <Text style={[styles.statusText, { color: verified ? colors.brand : colors.goldInk }]}>
                      {verified ? t("profile.verified") : t("profile.pendingVerification")}
                    </Text>
                  </View>
                </View>
                <Text style={styles.identityBusiness} numberOfLines={1}>
                  {business?.business_name ?? "—"}
                </Text>
                <View style={styles.identityMeta}>
                  <Feather name="briefcase" size={12} color={colors.text} />
                  {/* The business type is short and identifying: the city truncates first. */}
                  <Text style={styles.identityMetaType} numberOfLines={1}>
                    {TYPE_LABEL[business?.business_types?.[0] ?? ""] ?? "—"}
                  </Text>
                  <View style={styles.metaDivider} />
                  <Feather name="map-pin" size={12} color={colors.text} />
                  <Text style={styles.identityMetaText} numberOfLines={1}>
                    {[business?.city, business?.state].filter(Boolean).join(", ") || "—"}
                  </Text>
                </View>
              </View>

              <Feather name="chevron-right" size={16} color={colors.text} />
            </Pressable>

            <View style={styles.rows}>
              <Row
                testID="row-business-profile"
                icon="home"
                title={t("profile.businessProfile")}
                subtitle={t("profile.businessProfileSub")}
                onPress={() => router.push("/settings/business")}
              />
              <Row
                testID="row-watchlist"
                icon="bookmark"
                title={t("home.myWatchlist")}
                subtitle={t("profile.watchlistSub")}
                badgeCount={data?.quick_access.watchlist}
                onPress={() => router.push("/watchlist")}
              />
              <Row
                testID="row-saved-contacts"
                icon="users"
                title={t("profile.savedContacts")}
                subtitle={t("profile.savedContactsSub")}
                badgeCount={data?.quick_access.saved_traders}
                onPress={() => router.push("/saved-traders")}
              />
              <Row
                testID="row-notifications"
                icon="bell"
                title={t("menu.notifications")}
                subtitle={t("profile.notificationsSub")}
                alertCount={data?.unread_notifications}
                onPress={() => router.push("/notifications?from=profile")}
              />
              <Row
                testID="row-account-settings"
                icon="settings"
                title={t("profile.accountSettings")}
                subtitle={t("profile.accountSettingsSub")}
                onPress={() => router.push("/settings/preferences")}
              />
              {isAdmin ? (
                <Row
                  testID="row-admin-panel"
                  icon="lock"
                  title="Admin Panel"
                  subtitle="Ingestion, verification and settings"
                  onPress={() => router.replace("/admin")}
                />
              ) : null}
            </View>

            {!isPro ? (
              <View testID="profile-upgrade" style={styles.upgrade}>
                <View style={styles.upgradeTop}>
                  <View style={styles.upgradeIcon}>
                    <Feather name="award" size={20} color={colors.goldInk} />
                  </View>
                  <View style={styles.upgradeBody}>
                    <Text style={styles.upgradeTitle}>{t("profile.upgradeTitle")}</Text>
                    <Text style={styles.upgradeText}>{t("profile.upgradeBody")}</Text>
                  </View>
                </View>
                <AppButton
                  testID="profile-upgrade-button"
                  label={t("profile.upgradeNow")}
                  trailingIcon="arrow-right"
                  onPress={() => router.push("/settings/plans")}
                  style={styles.upgradeButton}
                />
              </View>
            ) : null}

            <Pressable
              testID="profile-signout"
              accessibilityRole="button"
              onPress={async () => {
                await signOut();
                router.replace("/login");
              }}
              style={({ pressed }) => [styles.logout, pressed && styles.pressed]}
            >
              <Feather name="log-out" size={17} color={colors.error} />
              <Text style={styles.logoutText}>{t("profile.logOut")}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Row({
  icon,
  title,
  subtitle,
  onPress,
  badgeCount,
  alertCount,
  testID,
}: {
  icon: React.ComponentProps<typeof Feather>["name"];
  title: string;
  subtitle: string;
  onPress: () => void;
  badgeCount?: number;
  alertCount?: number;
  testID: string;
}) {
  const styles = useScaledStyles(baseStyles);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.rowIcon}>
        <Feather name={icon} size={19} color={colors.upInk} />
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.rowSubtitle} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
      {alertCount ? (
        <View style={styles.alertBadge}>
          <Text style={styles.alertBadgeText}>{alertCount > 9 ? "9+" : alertCount}</Text>
        </View>
      ) : badgeCount ? (
        <Text style={styles.countText}>{badgeCount}</Text>
      ) : null}
      <Feather name="chevron-right" size={16} color={colors.text} />
    </Pressable>
  );
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  content: { paddingHorizontal: 8, paddingTop: 2 },
  loading: { marginTop: spacing.xxl },
  title: { ...type.h1, fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 32, color: colors.text, marginBottom: 8, marginHorizontal: 9 },
  pressed: { backgroundColor: colors.surface },

  identityCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: "#EEF6EE",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.divider,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  avatarWrap: { width: 68, height: 68 },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "#DDEFDD",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { ...type.h2, fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 32, color: colors.upInk },
  avatarEdit: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.upInk,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#EEF6EE",
  },
  identityRule: { alignSelf: "stretch", width: 1, backgroundColor: colors.divider, marginVertical: 4 },
  identityBody: { flex: 1, minWidth: 0, gap: 3 },
  identityTop: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6, rowGap: 2 },
  identityName: { ...type.h2, fontFamily: fonts.extrabold, fontSize: 15.5, lineHeight: 21, color: colors.text },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
    flexShrink: 0,
  },
  statusVerified: { backgroundColor: "#DDEFDD" },
  statusPending: { backgroundColor: colors.goldTint },
  statusText: { ...type.tiny, fontFamily: fonts.bold, fontSize: 10, lineHeight: 14 },
  identityBusiness: { ...type.body, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  identityMeta: { flexDirection: "row", alignItems: "center", gap: 4 },
  identityMetaType: { ...type.caption, fontSize: 11.5, lineHeight: 16, color: colors.text, flexShrink: 0 },
  identityMetaText: { ...type.caption, fontSize: 11.5, lineHeight: 16, color: colors.text, flexShrink: 1 },
  metaDivider: { width: 1, height: 12, backgroundColor: colors.borderStrong, marginHorizontal: 4 },

  rows: { gap: 6, marginTop: 10 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: colors.surfaceCard,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.divider,
    paddingHorizontal: 10,
    paddingVertical: 9,
    minHeight: 57,
    ...shadow.card,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: "#E8F4E8",
    alignItems: "center",
    justifyContent: "center",
  },
  rowBody: { flex: 1, minWidth: 0, gap: 1 },
  rowTitle: { ...type.h3, fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  rowSubtitle: { ...type.caption, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  countText: { ...type.numSm, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  alertBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: "#D91E1E",
    alignItems: "center",
    justifyContent: "center",
  },
  alertBadgeText: { ...type.tiny, fontFamily: fonts.bold, fontSize: 10, lineHeight: 14, color: colors.onBrand },

  upgrade: {
    marginTop: 14,
    gap: 10,
    backgroundColor: "#EAF6EA",
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  upgradeTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  upgradeIcon: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: "#FBF0C8",
    alignItems: "center",
    justifyContent: "center",
  },
  upgradeBody: { flex: 1, minWidth: 0, gap: 1 },
  upgradeTitle: { ...type.h2, fontFamily: fonts.extrabold, fontSize: 15.5, lineHeight: 21, color: colors.upInk },
  upgradeText: { ...type.caption, fontSize: 11.5, lineHeight: 16, color: colors.text },
  upgradeButton: { alignSelf: "stretch", minHeight: 38, height: 38, borderRadius: 19 },

  logout: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    marginTop: 14,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceCard,
  },
  logoutText: { ...type.h3, fontFamily: fonts.medium, fontSize: 15.5, lineHeight: 21, color: "#D91E1E" },
});


export default function ProfileScreenPage() {
  return (
    <ScalePage page="profile">
      <ProfileScreen />
    </ScalePage>
  );
}
