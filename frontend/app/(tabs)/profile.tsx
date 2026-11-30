import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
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
import { colors, control, radius, shadow, spacing, type } from "@/src/theme/tokens";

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

export default function ProfileScreen() {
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
        <Text style={styles.title}>{t("profile.myProfile")}</Text>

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

              <View style={styles.identityBody}>
                <Text style={styles.identityName} numberOfLines={1}>
                  {data?.user.name ?? "—"}
                </Text>
                <View style={styles.identityTop}>
                  <View style={[styles.statusPill, verified ? styles.statusVerified : styles.statusPending]}>
                    <Feather
                      name={verified ? "check-circle" : "clock"}
                      size={12}
                      color={verified ? colors.brand : colors.goldInk}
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
                  <Feather name="briefcase" size={13} color={colors.textMuted} />
                  {/* The business type is short and identifying: the city truncates first. */}
                  <Text style={styles.identityMetaType} numberOfLines={1}>
                    {TYPE_LABEL[business?.business_types?.[0] ?? ""] ?? "—"}
                  </Text>
                  <View style={styles.metaDivider} />
                  <Feather name="map-pin" size={13} color={colors.textMuted} />
                  <Text style={styles.identityMetaText} numberOfLines={1}>
                    {[business?.city, business?.state].filter(Boolean).join(", ") || "—"}
                  </Text>
                </View>
              </View>

              <Feather name="chevron-right" size={20} color={colors.inkFaint} />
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
                <View style={styles.upgradeIcon}>
                  <Feather name="award" size={22} color={colors.goldInk} />
                </View>
                <View style={styles.upgradeBody}>
                  <Text style={styles.upgradeTitle}>{t("profile.upgradeTitle")}</Text>
                  <Text style={styles.upgradeText}>{t("profile.upgradeBody")}</Text>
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
              <Feather name="log-out" size={20} color={colors.error} />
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
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.rowIcon}>
        <Feather name={icon} size={20} color={colors.brand} />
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
      <Feather name="chevron-right" size={20} color={colors.inkFaint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  content: { padding: control.screenPadding },
  loading: { marginTop: spacing.xxl },
  title: { ...type.h1, color: colors.text, marginBottom: spacing.lg },
  pressed: { backgroundColor: colors.surface },

  identityCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.brandTint,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  avatarWrap: { width: 64, height: 64 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { ...type.h2, fontSize: 22, color: colors.brand },
  avatarEdit: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.brandTint,
  },
  identityBody: { flex: 1, minWidth: 0, gap: 3 },
  identityTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm, alignSelf: "flex-start" },
  identityName: { ...type.h2, fontSize: 19, color: colors.text, flexShrink: 1 },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    flexShrink: 0,
  },
  statusVerified: { backgroundColor: colors.surfaceCard },
  statusPending: { backgroundColor: colors.goldTint },
  statusText: { ...type.tiny, fontSize: 11 },
  identityBusiness: { ...type.body, fontSize: 15, color: colors.textSecondary },
  identityMeta: { flexDirection: "row", alignItems: "center", gap: 4 },
  identityMetaType: { ...type.caption, color: colors.textMuted, flexShrink: 0 },
  identityMetaText: { ...type.caption, color: colors.textMuted, flexShrink: 1 },
  metaDivider: { width: 1, height: 12, backgroundColor: colors.borderStrong, marginHorizontal: 2 },

  rows: { gap: spacing.md, marginTop: spacing.lg },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    minHeight: 76,
    ...shadow.card,
  },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.brandTint,
    alignItems: "center",
    justifyContent: "center",
  },
  rowBody: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { ...type.h3, fontSize: 17, color: colors.text },
  rowSubtitle: { ...type.caption, color: colors.textMuted },
  countText: { ...type.numSm, color: colors.textMuted },
  alertBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 6,
    backgroundColor: colors.error,
    alignItems: "center",
    justifyContent: "center",
  },
  alertBadgeText: { ...type.tiny, color: colors.onBrand },

  upgrade: {
    marginTop: spacing.xl,
    backgroundColor: colors.brandTint,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  upgradeIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.goldTint,
    alignItems: "center",
    justifyContent: "center",
  },
  upgradeBody: { gap: 2 },
  upgradeTitle: { ...type.h2, fontSize: 19, color: colors.brand },
  upgradeText: { ...type.caption, color: colors.textSecondary },
  upgradeButton: { alignSelf: "flex-start" },

  logout: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    marginTop: spacing.xl,
    height: control.primaryButtonHeight,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
  },
  logoutText: { ...type.h3, fontSize: 17, color: colors.error },
});
