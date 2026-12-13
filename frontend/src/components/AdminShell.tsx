import { Feather } from "@expo/vector-icons";
import { useRouter, useSegments } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

type NavItem = { key: string; label: string; short: string; icon: keyof typeof Feather.glyphMap; href: string };

const NAV: NavItem[] = [
  { key: "index", label: "Home", short: "Home", icon: "grid", href: "/admin" },
  { key: "requests", label: "Requests", short: "Requests", icon: "inbox", href: "/admin/requests" },
  { key: "verifications", label: "Verify traders", short: "Verify", icon: "shield", href: "/admin/verifications" },
  { key: "users", label: "Users", short: "Users", icon: "users", href: "/admin/users" },
  { key: "news", label: "News", short: "News", icon: "file-text", href: "/admin/news" },
  { key: "announcements", label: "Announcements", short: "Announce", icon: "bell", href: "/admin/announcements" },
  { key: "businesses", label: "Businesses", short: "Businesses", icon: "briefcase", href: "/admin/businesses" },
  { key: "ingestion", label: "Prices to check", short: "Prices", icon: "check-square", href: "/admin/ingestion" },
  { key: "prices", label: "Add or fix a price", short: "Fix price", icon: "edit-3", href: "/admin/prices" },
  { key: "chat-import", label: "Upload chats", short: "Import", icon: "upload", href: "/admin/chat-import" },
  { key: "outlook", label: "Set outlook", short: "Outlook", icon: "compass", href: "/admin/outlook" },
  { key: "insights", label: "Price trends", short: "Insights", icon: "trending-up", href: "/admin/insights" },
  { key: "sources", label: "Price groups", short: "Sources", icon: "link", href: "/admin/sources" },
  { key: "reports", label: "Weekly Report", short: "Report", icon: "bar-chart-2", href: "/admin/reports" },
  { key: "commodities", label: "Commodity photos", short: "Photos", icon: "image", href: "/admin/commodities" },
  { key: "varieties", label: "Varieties & grades", short: "Varieties", icon: "camera", href: "/admin/varieties" },
  { key: "pricing", label: "Plans & Pricing", short: "Pricing", icon: "tag", href: "/admin/pricing" },
  { key: "subscriptions", label: "Subscriptions", short: "Plans", icon: "credit-card", href: "/admin/subscriptions" },
  { key: "integrations", label: "Integrations", short: "Integrations", icon: "sliders", href: "/admin/integrations" },
  { key: "logs", label: "Activity log", short: "Logs", icon: "list", href: "/admin/logs" },
];

/** The four things an owner opens daily; everything else lives behind "More". */
const DAILY = ["index", "ingestion", "prices", "outlook", "news", "businesses", "requests", "users"];
const PRIMARY = ["index", "ingestion", "news", "users"];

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

  const [sideMore, setSideMore] = useState(false);
  const [admin, setAdmin] = useState<any>(null);
  const [state, setState] = useState<"loading" | "ready" | "denied">("loading");
  const [more, setMore] = useState(false);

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

  const go = (href: string) => {
    setMore(false);
    router.replace(href as any);
  };

  const sidebarNav = (
    <View style={styles.sidebarNav}>
      {NAV.filter((n) => DAILY.includes(n.key) || sideMore || n.key === active).map((item) => {
        const isActive = item.key === active;
        return (
          <Pressable
            key={item.key}
            testID={`admin-nav-${item.key}`}
            onPress={() => go(item.href)}
            style={[styles.navItem, isActive && styles.navItemActive]}
          >
            <Feather name={item.icon} size={16} color={isActive ? colors.onBrand : "#CBD5E1"} />
            <Text style={[styles.navLabel, isActive && styles.navLabelActive]} numberOfLines={1}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
      <Pressable testID="admin-nav-toggle" onPress={() => setSideMore((v) => !v)} style={styles.navItem}>
        <Feather name={sideMore ? "chevron-up" : "more-horizontal"} size={16} color="#CBD5E1" />
        <Text style={styles.navLabel}>{sideMore ? "Fewer" : "Setup & tools"}</Text>
      </Pressable>
    </View>
  );

  const primary = PRIMARY.map((k) => NAV.find((n) => n.key === k)!);
  const moreActive = !PRIMARY.includes(active);

  return (
    <View style={[styles.root, wide && styles.rootWide]}>
      {wide ? (
        <View style={[styles.sidebar, { paddingTop: insets.top + spacing.lg }]}>
          <Text style={styles.brand}>
            Mandi<Text style={styles.brandAccent}>Vista</Text>
          </Text>
          <Text style={styles.brandSub}>Admin</Text>
          <ScrollView showsVerticalScrollIndicator={false}>{sidebarNav}</ScrollView>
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
        <View style={[styles.header, wide ? styles.headerWide : { paddingTop: insets.top + spacing.sm }]}>
          <View style={styles.headerTexts}>
            <Text testID={`${testID}-title`} style={styles.title} numberOfLines={1}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle} numberOfLines={wide ? 2 : 1}>{subtitle}</Text> : null}
          </View>
          {wide ? actions : null}
          {!wide ? (
            <Pressable testID="admin-exit-mobile" onPress={() => router.replace("/home")} hitSlop={10} style={styles.exitBtn}>
              <Feather name="arrow-left" size={16} color={colors.brand} />
              <Text style={styles.exitBtnText}>App</Text>
            </Pressable>
          ) : null}
        </View>
        {!wide && actions ? <View style={styles.actionsRow}>{actions}</View> : null}

        <ScrollView
          testID={testID}
          contentContainerStyle={[styles.content, wide ? null : styles.contentMobile, { paddingBottom: (wide ? insets.bottom : insets.bottom + 72) + spacing.xl }]}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>

        {!wide ? (
          <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 6) }]}>
            {primary.map((item) => {
              const on = item.key === active;
              return (
                <Pressable key={item.key} testID={`admin-tab-${item.key}`} onPress={() => go(item.href)} style={styles.tabItem}>
                  <Feather name={item.icon} size={20} color={on ? colors.brand : colors.textMuted} />
                  <Text style={[styles.tabLabel, on && styles.tabLabelOn]}>{item.short}</Text>
                </Pressable>
              );
            })}
            <Pressable testID="admin-tab-more" onPress={() => setMore((v) => !v)} style={styles.tabItem}>
              <Feather name="menu" size={20} color={more || moreActive ? colors.brand : colors.textMuted} />
              <Text style={[styles.tabLabel, (more || moreActive) && styles.tabLabelOn]}>More</Text>
            </Pressable>
          </View>
        ) : null}

        {!wide && more ? (
          <Pressable style={styles.sheetScrim} onPress={() => setMore(false)} testID="admin-more-scrim">
            <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 72 }]} onPress={() => {}}>
              <Text style={styles.sheetTitle}>More</Text>
              <View style={styles.sheetGrid}>
                {NAV.filter((n) => !PRIMARY.includes(n.key)).map((item) => {
                  const on = item.key === active;
                  return (
                    <Pressable key={item.key} testID={`admin-more-${item.key}`} onPress={() => go(item.href)} style={[styles.sheetItem, on && styles.sheetItemOn]}>
                      <Feather name={item.icon} size={20} color={on ? colors.onBrand : colors.brand} />
                      <Text style={[styles.sheetLabel, on && { color: colors.onBrand }]} numberOfLines={2}>{item.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Pressable testID="admin-exit-sheet" onPress={() => router.replace("/home")} style={styles.sheetExit}>
                <Feather name="log-out" size={16} color={colors.textSecondary} />
                <Text style={styles.sheetExitText}>Back to the app · {admin?.name ?? "Admin"}</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        ) : null}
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
    gap: spacing.md,
    backgroundColor: colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  headerWide: { paddingTop: spacing.lg, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  actionsRow: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: spacing.sm },
  exitBtn: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 34, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: colors.brandTint },
  exitBtnText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
  contentMobile: { padding: spacing.md },
  tabBar: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", backgroundColor: colors.surfaceCard, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 6 },
  tabItem: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2, minHeight: 52 },
  tabLabel: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textMuted },
  tabLabelOn: { color: colors.brand },
  sheetScrim: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(15,23,42,0.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.surfaceCard, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: spacing.md, gap: spacing.md },
  sheetTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  sheetGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  sheetItem: { width: "31.5%", minHeight: 76, borderRadius: radius.md, backgroundColor: colors.brandTint, alignItems: "center", justifyContent: "center", gap: 6, padding: 6 },
  sheetItemOn: { backgroundColor: colors.brand },
  sheetLabel: { fontFamily: fonts.semibold, fontSize: 11, color: colors.text, textAlign: "center" },
  sheetExit: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, justifyContent: "center", borderTopWidth: 1, borderTopColor: colors.divider },
  sheetExitText: { fontFamily: fonts.medium, fontSize: 12, color: colors.textSecondary },
  headerTexts: { flex: 1, minWidth: 0 },
  title: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.text },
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
