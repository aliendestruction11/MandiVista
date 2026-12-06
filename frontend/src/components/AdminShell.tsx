import { Feather } from "@expo/vector-icons";
import { useRouter, useSegments } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

const NAV = [
  { key: "index", label: "Dashboard", icon: "grid", href: "/admin" },
  { key: "ingestion", label: "WhatsApp Ingestion", icon: "message-circle", href: "/admin/ingestion" },
  { key: "sources", label: "WhatsApp Connection", icon: "link", href: "/admin/sources" },
  { key: "reports", label: "Weekly Report", icon: "bar-chart-2", href: "/admin/reports" },
  { key: "requests", label: "Trade Requests", icon: "inbox", href: "/admin/requests" },
  { key: "verifications", label: "Traders & Verification", icon: "shield", href: "/admin/verifications" },
  { key: "businesses", label: "Businesses / Traders", icon: "briefcase", href: "/admin/businesses" },
  { key: "commodities", label: "Commodity Photos", icon: "image", href: "/admin/commodities" },
  { key: "subscriptions", label: "Subscriptions", icon: "credit-card", href: "/admin/subscriptions" },
  { key: "integrations", label: "Integrations", icon: "sliders", href: "/admin/integrations" },
  { key: "logs", label: "Logs & Activity", icon: "list", href: "/admin/logs" },
] as const;

/** Chrome for the admin dashboard: sidebar on desktop, top nav on phones. */
export function AdminShell({
  title,
  subtitle,
  actions,
  children,
  testID,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  testID: string;
}) {
  const router = useRouter();
  const segments = useSegments();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= 900;

  const [admin, setAdmin] = useState<any>(null);
  const [state, setState] = useState<"loading" | "ready" | "denied">("loading");

  useEffect(() => {
    (async () => {
      try {
        setAdmin(await api("/admin/me", { auth: true }));
        setState("ready");
      } catch {
        setState("denied");
      }
    })();
  }, []);

  // expo-router types `segments` as a tuple of known route literals, so a plain
  // includes() of a nested segment name does not narrow. Compare as strings.
  const parts: string[] = segments as unknown as string[];
  const last = parts[parts.length - 1];
  // Nested routes (integrations/[key]) should keep their parent highlighted.
  const active =
    last === "admin"
      ? "index"
      : parts.includes("integrations")
        ? "integrations"
        : parts.includes("businesses")
          ? "businesses"
          : last;

  if (state === "loading") {
    return (
      <View testID="admin-loading" style={styles.center}><ActivityIndicator color={colors.brand} /></View>
    );
  }

  if (state === "denied") {
    return (
      <View testID="admin-denied" style={styles.center}>
        <Feather name="lock" size={26} color={colors.gold} />
        <Text style={styles.deniedTitle}>Admin access required</Text>
        <Text style={styles.deniedBody}>
          Sign in with a MandiVista admin number to open the panel.
        </Text>
        <AppButton testID="admin-go-login" label="Go to sign in" onPress={() => router.replace("/login")} />
      </View>
    );
  }

  const nav = (
    <View style={wide ? styles.sidebarNav : styles.topNavRow}>
      {NAV.map((item) => {
        const isActive = item.key === active;
        return (
          <Pressable
            key={item.key}
            testID={`admin-nav-${item.key}`}
            onPress={() => router.replace(item.href as any)}
            style={[
              wide ? styles.navItem : styles.navChip,
              isActive && (wide ? styles.navItemActive : styles.navChipActive),
            ]}
          >
            <Feather name={item.icon} size={16} color={isActive ? colors.onBrand : "#CBD5E1"} />
            <Text style={[styles.navLabel, isActive && styles.navLabelActive]} numberOfLines={1}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={[styles.root, wide && styles.rootWide]}>
      {wide ? (
        <View style={[styles.sidebar, { paddingTop: insets.top + spacing.lg }]}>
          <Text style={styles.brand}>
            Mandi<Text style={styles.brandAccent}>Vista</Text>
          </Text>
          <Text style={styles.brandSub}>Admin</Text>
          {nav}
          <View style={styles.sidebarFooter}>
            <Text style={styles.adminName}>{admin?.name}</Text>
            <Text style={styles.adminRole}>{admin?.role?.replace(/_/g, " ")}</Text>
            <Pressable testID="admin-exit" onPress={() => router.replace("/home")}>
              <Text style={styles.exitText}>← Back to app</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <View style={styles.main}>
        <View style={[styles.header, { paddingTop: wide ? spacing.lg : insets.top + spacing.md }]}>
          <View style={styles.headerTexts}>
            <Text testID={`${testID}-title`} style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          {actions}
          {!wide ? (
            <Pressable testID="admin-exit-mobile" onPress={() => router.replace("/home")} hitSlop={8}>
              <Feather name="log-out" size={18} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>
        {!wide ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.topNav}>
            {nav}
          </ScrollView>
        ) : null}

        <ScrollView
          testID={testID}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </View>
    </View>
  );
}

export function StatCard({
  label,
  value,
  hint,
  footer,
  icon,
  tone = "brand",
  testID,
}: {
  label: string;
  value: string | number;
  hint?: string;
  footer?: React.ReactNode;
  icon: keyof typeof Feather.glyphMap;
  tone?: "brand" | "gold" | "error";
  testID?: string;
}) {
  const tint = tone === "gold" ? colors.goldTint : tone === "error" ? "#FEE2E2" : colors.brandTint;
  const colour = tone === "gold" ? colors.gold : tone === "error" ? colors.error : colors.brand;
  return (
    <View testID={testID} style={styles.statCard}>
      <View style={styles.statTop}>
        <Text style={styles.statLabel}>{label}</Text>
        <View style={[styles.statIcon, { backgroundColor: tint }]}>
          <Feather name={icon} size={16} color={colour} />
        </View>
      </View>
      <Text style={styles.statValue}>{value}</Text>
      {hint ? <Text style={styles.statHint}>{hint}</Text> : null}
      {footer}
    </View>
  );
}

export function Panel({
  title,
  actions,
  children,
  testID,
  flex,
}: {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  testID?: string;
  flex?: number;
}) {
  return (
    <View testID={testID} style={[styles.panel, flex ? { flex } : null]}>
      <View style={styles.panelHead}>
        <Text style={styles.panelTitle}>{title}</Text>
        {actions}
      </View>
      {children}
    </View>
  );
}

export const adminStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", paddingVertical: spacing.sm, gap: spacing.sm },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  headText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textMuted },
  cellText: { fontFamily: fonts.medium, fontSize: 12, color: colors.text },
  mutedText: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  pill: { borderRadius: radius.pill, paddingVertical: 3, paddingHorizontal: 8, alignSelf: "flex-start" },
  pillText: { fontFamily: fonts.semibold, fontSize: 10 },
  note: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 17, color: colors.textMuted },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  rootWide: { flexDirection: "row" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.lg, backgroundColor: colors.surface },
  deniedTitle: { fontFamily: fonts.bold, fontSize: 18, color: colors.text },
  deniedBody: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary, textAlign: "center" },
  sidebar: { width: 232, backgroundColor: "#0F172A", paddingHorizontal: spacing.md, paddingBottom: spacing.lg },
  brand: { fontFamily: fonts.extrabold, fontSize: 20, color: "#FFFFFF" },
  brandAccent: { color: colors.brandLight },
  brandSub: { fontFamily: fonts.semibold, fontSize: 11, color: "#94A3B8", marginBottom: spacing.lg },
  sidebarNav: { gap: 4 },
  navItem: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.sm },
  navItemActive: { backgroundColor: colors.brand },
  navLabel: { fontFamily: fonts.semibold, fontSize: 13, color: "#CBD5E1" },
  navLabelActive: { color: colors.onBrand },
  sidebarFooter: { marginTop: "auto", gap: 2, borderTopWidth: 1, borderTopColor: "#1E293B", paddingTop: spacing.md },
  adminName: { fontFamily: fonts.bold, fontSize: 13, color: "#FFFFFF" },
  adminRole: { fontFamily: fonts.regular, fontSize: 11, color: "#94A3B8", textTransform: "capitalize" },
  exitText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brandLight, marginTop: spacing.sm },
  main: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.md,
    backgroundColor: colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  headerTexts: { flex: 1, minWidth: 150 },
  title: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.text },
  subtitle: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
  topNav: { backgroundColor: "#0F172A", flexGrow: 0, flexShrink: 0, height: 54 },
  topNavRow: { flexDirection: "row", gap: spacing.sm, padding: spacing.sm },
  navChip: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 38, paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: "#1E293B" },
  navChipActive: { backgroundColor: colors.brand },
  content: { padding: spacing.lg, gap: spacing.md },
  statCard: { flexGrow: 1, minWidth: 150, backgroundColor: colors.surfaceCard, borderRadius: radius.md, padding: spacing.md, gap: 4, ...shadow.card },
  statTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.sm },
  statLabel: { flex: 1, fontFamily: fonts.semibold, fontSize: 11, color: colors.textSecondary },
  statIcon: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  statValue: { fontFamily: fonts.extrabold, fontSize: 24, color: colors.text },
  statHint: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted },
  panel: { backgroundColor: colors.surfaceCard, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm, ...shadow.card },
  panelHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  panelTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
});
