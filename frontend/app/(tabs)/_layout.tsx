import { Feather } from "@expo/vector-icons";
import { Redirect, Tabs } from "expo-router";
import React from "react";
import { Platform, StyleSheet } from "react-native";

import { useAuth } from "@/src/context/AuthContext";
import { useI18n } from "@/src/i18n";
import { colors, fonts } from "@/src/theme/tokens";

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
        tabBarLabelStyle: styles.label,
        tabBarItemStyle: styles.item,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: t("nav.home"),
          tabBarButtonTestID: "tab-home",
          tabBarIcon: ({ color, focused }) => (
            <Feather name="home" size={focused ? 23 : 21} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="connect"
        options={{
          title: t("nav.connect"),
          tabBarButtonTestID: "tab-connect",
          tabBarIcon: ({ color, focused }) => (
            <Feather name="users" size={focused ? 23 : 21} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="market"
        options={{
          title: t("nav.market"),
          tabBarButtonTestID: "tab-market",
          tabBarIcon: ({ color, focused }) => (
            <Feather name="bar-chart-2" size={focused ? 23 : 21} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="commodities"
        options={{
          title: t("nav.commodities"),
          tabBarButtonTestID: "tab-commodities",
          tabBarIcon: ({ color, focused }) => (
            <Feather name="feather" size={focused ? 23 : 21} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("nav.profile"),
          tabBarButtonTestID: "tab-profile",
          tabBarIcon: ({ color, focused }) => (
            <Feather name="user" size={focused ? 23 : 21} color={color} />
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
    height: Platform.OS === "ios" ? 88 : 72,
    paddingTop: 8,
    paddingBottom: Platform.OS === "ios" ? 28 : 12,
  },
  label: { fontFamily: fonts.semibold, fontSize: 9.5, marginTop: 3 },
  item: { minHeight: 48, paddingHorizontal: 2 },
});
