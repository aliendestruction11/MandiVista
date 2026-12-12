import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Redirect, Tabs } from "expo-router";
import React from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { Text } from "@/src/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/src/context/AuthContext";
import { usePushNotifications } from "@/src/hooks/usePushNotifications";
import { useI18n } from "@/src/i18n";
import { colors, control, fonts } from "@/src/theme/tokens";

/** Mockup: the active tab is a filled green icon with a bold green label (no pill). */
const TAB_ICONS: Record<string, [React.ComponentProps<typeof Ionicons>["name"], React.ComponentProps<typeof Ionicons>["name"]]> = {
  home: ["home", "home-outline"],
  connect: ["people", "people-outline"],
  market: ["stats-chart", "stats-chart-outline"],
  commodities: ["leaf", "leaf-outline"],
  profile: ["person", "person-outline"],
};

const BRAND_M = require("../../assets/images/brand-lockup.png");

function TabItem({
  name,
  label,
  color,
  focused,
}: {
  name: string;
  label: string;
  color: string;
  focused: boolean;
}) {
  const [filled, outline] = TAB_ICONS[name];
  const { width } = useWindowDimensions();
  const itemWidth = Math.floor(Math.min(width, 560) / 5) - 12;
  return (
    <View style={[styles.tabItem, { width: itemWidth }, focused && styles.tabItemActive]}>
      {name === "market" ? (
        // The M from the MandiVista logo: full colour when active, muted when not.
        <View style={styles.iconBox}>
          <Image
            source={BRAND_M}
            style={{ width: 30, height: 30, opacity: focused ? 1 : 0.5 }}
            contentFit="contain"
          />
        </View>
      ) : (
        <View style={styles.iconBox}>
          <Ionicons name={focused ? filled : outline} size={23} color={color} />
        </View>
      )}
      <Text numberOfLines={1} style={[styles.label, focused && styles.labelActive, { color }]}>
        {label}
      </Text>
    </View>
  );
}

export default function TabsLayout() {
  const { t } = useI18n();
  const { bootstrapped, user } = useAuth();
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 6);

  // Registers the device once the user is signed in; a no-op on web and in simulators.
  usePushNotifications(Boolean(bootstrapped && user?.onboarding_completed));

  // Deep links into a tab must not render a signed-out shell.
  if (bootstrapped && !user) return <Redirect href="/login" />;
  if (bootstrapped && user && !user.onboarding_completed) {
    return <Redirect href="/onboarding/profile" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: [styles.bar, { height: control.tabBarHeight + bottom + 6, paddingTop: 6, paddingBottom: bottom }],
        tabBarItemStyle: styles.item,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: t("nav.home"),
          tabBarButtonTestID: "tab-home",
          tabBarAccessibilityLabel: t("nav.home"),
          tabBarIcon: ({ color, focused }) => (
            <TabItem name="home" label={t("nav.home")} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="connect"
        options={{
          title: t("nav.connect"),
          tabBarButtonTestID: "tab-connect",
          tabBarAccessibilityLabel: t("nav.connect"),
          tabBarIcon: ({ color, focused }) => (
            <TabItem name="connect" label={t("nav.connect")} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="market"
        options={{
          title: t("nav.market"),
          tabBarButtonTestID: "tab-market",
          tabBarAccessibilityLabel: t("nav.market"),
          tabBarIcon: ({ color, focused }) => (
            <TabItem name="market" label={t("nav.market")} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="commodities"
        options={{
          title: t("nav.commodities"),
          tabBarButtonTestID: "tab-commodities",
          tabBarAccessibilityLabel: t("nav.commodities"),
          tabBarIcon: ({ color, focused }) => (
            <TabItem name="commodities" label={t("nav.commodities")} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("nav.profile"),
          tabBarButtonTestID: "tab-profile",
          tabBarAccessibilityLabel: t("nav.profile"),
          tabBarIcon: ({ color, focused }) => (
            <TabItem name="profile" label={t("nav.profile")} color={color} focused={focused} />
          ),
        }}
      />
      {/* Detail routes that keep the tab bar visible. */}
      <Tabs.Screen name="business/[id]" options={{ href: null }} />
      <Tabs.Screen name="commodity/[id]" options={{ href: null }} />
      <Tabs.Screen name="analysis/[id]" options={{ href: null }} />
      <Tabs.Screen name="encyclopedia/[id]" options={{ href: null }} />
      <Tabs.Screen name="mandis/[id]" options={{ href: null }} />
      <Tabs.Screen name="news/index" options={{ href: null }} />
      <Tabs.Screen name="news/[id]" options={{ href: null }} />
      <Tabs.Screen name="request" options={{ href: null }} />
      <Tabs.Screen name="watchlist" options={{ href: null }} />
      <Tabs.Screen name="alerts" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="settings/personal" options={{ href: null }} />
      <Tabs.Screen name="settings/business" options={{ href: null }} />
      <Tabs.Screen name="settings/preferences" options={{ href: null }} />
      <Tabs.Screen name="settings/appearance" options={{ href: null }} />
      <Tabs.Screen name="settings/language" options={{ href: null }} />
      <Tabs.Screen name="settings/plans" options={{ href: null }} />
      <Tabs.Screen name="settings/help" options={{ href: null }} />
      <Tabs.Screen name="settings/privacy" options={{ href: null }} />
      <Tabs.Screen name="settings/saved-news" options={{ href: null }} />
      <Tabs.Screen name="settings/mutual-contacts" options={{ href: null }} />
      <Tabs.Screen name="settings/legal" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.surfaceCard,
    borderTopColor: colors.border,
    borderTopWidth: 1,
  },
  tabItem: { alignItems: "center", justifyContent: "center", gap: 1, minWidth: 0, height: 52, borderRadius: 14 },
  iconBox: { width: 30, height: 30, alignItems: "center", justifyContent: "center" },
  tabItemActive: { backgroundColor: "#E4F3E4" },
  label: { fontFamily: fonts.medium, fontSize: 10, lineHeight: 14, textAlign: "center" },
  labelActive: { fontFamily: fonts.bold },
  // React Navigation puts a 5px padding on the tab anchor; zero it so the full word fits.
  item: { height: control.tabBarHeight, marginTop: 6, padding: 0, justifyContent: "center" },
});
