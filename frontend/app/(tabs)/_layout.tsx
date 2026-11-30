import { Feather } from "@expo/vector-icons";
import { Redirect, Tabs } from "expo-router";
import React from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

import { useAuth } from "@/src/context/AuthContext";
import { useI18n } from "@/src/i18n";
import { colors, control, fonts, radius } from "@/src/theme/tokens";

/** Active tab reads as a green pill behind the icon, so focus is not colour alone. */
function TabIcon({
  name,
  color,
  focused,
}: {
  name: React.ComponentProps<typeof Feather>["name"];
  color: string;
  focused: boolean;
}) {
  return (
    <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
      <Feather name={name} size={24} color={color} />
    </View>
  );
}

/** Own label component: React Navigation's built-in one truncates "Commodities"
 *  at 390px, and Hindi labels run wider still. */
function TabLabel({ children, color }: { children: string; color: string }) {
  return (
    <Text numberOfLines={1} style={[styles.label, { color }]}>
      {children}
    </Text>
  );
}

export default function TabsLayout() {
  const { t } = useI18n();
  const { bootstrapped, user } = useAuth();

  // Deep links into a tab must not render a signed-out shell.
  if (bootstrapped && !user) return <Redirect href="/login" />;
  if (bootstrapped && user && !user.onboarding_completed) {
    return <Redirect href="/onboarding/profile" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: styles.bar,
        tabBarItemStyle: styles.item,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: t("nav.home"),
          tabBarLabel: ({ color }) => <TabLabel color={color}>{t("nav.home")}</TabLabel>,
          tabBarButtonTestID: "tab-home",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="home" color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="connect"
        options={{
          title: t("nav.connect"),
          tabBarLabel: ({ color }) => <TabLabel color={color}>{t("nav.connect")}</TabLabel>,
          tabBarButtonTestID: "tab-connect",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="users" color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="market"
        options={{
          title: t("nav.market"),
          tabBarLabel: ({ color }) => <TabLabel color={color}>{t("nav.market")}</TabLabel>,
          tabBarButtonTestID: "tab-market",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="bar-chart-2" color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="commodities"
        options={{
          title: t("nav.commodities"),
          tabBarLabel: ({ color }) => <TabLabel color={color}>{t("nav.commodities")}</TabLabel>,
          tabBarButtonTestID: "tab-commodities",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="feather" color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("nav.profile"),
          tabBarLabel: ({ color }) => <TabLabel color={color}>{t("nav.profile")}</TabLabel>,
          tabBarButtonTestID: "tab-profile",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="user" color={color} focused={focused} />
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
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.surfaceCard,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    height: Platform.OS === "ios" ? 92 : control.tabBarHeight + 16,
    paddingTop: 6,
    paddingBottom: Platform.OS === "ios" ? 28 : 10,
  },
  // 9.5px was unreadable. 11px is the most that fits "Commodities" across five
  // tabs at 390px; it is paired with a 24px icon, so it reads as a label not body text.
  // 10px, not larger: the tab anchor keeps a 5px padding that tabBarItemStyle cannot
  // override, leaving 68px for a label that needs 73px at 11px. A complete word reads
  // better than a truncated bigger one, and it sits under a 24px icon. Content text
  // elsewhere never goes below 14px.
  label: { fontFamily: fonts.semibold, fontSize: 10, lineHeight: 14, marginTop: 2, textAlign: "center" },
  // React Navigation puts a 5px padding on the tab anchor, which left only 68px
  // for the label and clipped "Commodities". Zero it so the full word fits.
  item: { minHeight: control.minTouch, padding: 0 },
  iconWrap: {
    width: 56,
    height: 30,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapActive: { backgroundColor: colors.brandTint },
});
