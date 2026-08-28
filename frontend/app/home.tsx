import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BrandMark } from "@/src/components/BrandLogo";
import { useAuth } from "@/src/context/AuthContext";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

/**
 * Batch 1 landing surface. The real Home / Connect / Market / Commodities /
 * Profile tabs arrive in Batch 2 onward — this screen only confirms that auth,
 * onboarding and entitlements resolved correctly.
 */
export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { user, business, entitlements, mutualContactsCount, signOut } = useAuth();

  const onSignOut = async () => {
    await signOut();
    router.replace("/login");
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <View style={styles.headerRow}>
          <BrandMark size={34} />
          <Text style={styles.headerTitle}>MandiVista</Text>
          <Pressable testID="home-signout-button" onPress={onSignOut} hitSlop={8}>
            <Feather name="log-out" size={20} color={colors.textSecondary} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        testID="home-screen"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <View testID="home-user-card" style={styles.card}>
          <View style={styles.initialsBadge}>
            <Text style={styles.initials}>{business?.initials ?? "MV"}</Text>
          </View>
          <View style={styles.meta}>
            <Text style={styles.name} numberOfLines={1}>
              {business?.business_name ?? user?.name ?? "MandiVista"}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              {business ? `${business.city}, ${business.state}` : user?.mobile}
            </Text>
          </View>
        </View>

        <View style={styles.statRow}>
          <View testID="home-plan-stat" style={styles.statCard}>
            <Text style={styles.statLabel}>Plan</Text>
            <Text style={styles.statValue}>{(entitlements?.plan ?? "free").toUpperCase()}</Text>
          </View>
          <View testID="home-verification-stat" style={styles.statCard}>
            <Text style={styles.statLabel}>{t("home.verification")}</Text>
            <Text style={styles.statValue}>
              {business?.verification_status === "verified" ? "Verified" : "Pending"}
            </Text>
          </View>
          <View testID="home-mutual-stat" style={styles.statCard}>
            <Text style={styles.statLabel}>Mutual</Text>
            <Text style={styles.statValue}>{mutualContactsCount}</Text>
          </View>
        </View>

        {business?.commodities?.length ? (
          <View testID="home-watchlist-card" style={styles.block}>
            <Text style={styles.blockTitle}>Your watchlist</Text>
            <View style={styles.tagWrap}>
              {business.commodities.map((commodity) => (
                <View key={commodity.id} style={styles.tag}>
                  <Text style={styles.tagText}>{commodity.name}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <View testID="home-batch-note" style={styles.note}>
          <Feather name="layers" size={16} color={colors.brand} />
          <Text style={styles.noteText}>{t("home.batch")}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: {
    backgroundColor: colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  headerRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  headerTitle: { flex: 1, fontFamily: fonts.extrabold, fontSize: 19, color: colors.brand },
  content: { padding: spacing.lg, gap: spacing.lg },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.lg,
    ...shadow.card,
  },
  initialsBadge: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    backgroundColor: colors.brandTint,
    alignItems: "center",
    justifyContent: "center",
  },
  initials: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.brand },
  meta: { flex: 1 },
  name: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  sub: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  statRow: { flexDirection: "row", gap: spacing.md },
  statCard: {
    flex: 1,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.lg,
    ...shadow.card,
  },
  statLabel: { fontFamily: fonts.medium, fontSize: 11, color: colors.textMuted },
  statValue: { fontFamily: fonts.bold, fontSize: 16, color: colors.text, marginTop: spacing.xs },
  block: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.lg,
    ...shadow.card,
  },
  blockTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text, marginBottom: spacing.md },
  tagWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tag: {
    backgroundColor: colors.brandTint,
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
  },
  tagText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
  note: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.brandTint,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  noteText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 19,
    color: colors.text,
  },
});
