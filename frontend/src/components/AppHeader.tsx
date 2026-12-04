import { useRouter } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BrandMark, BrandWordmark } from "@/src/components/BrandLogo";
import { useAuth } from "@/src/context/AuthContext";
import { useI18n } from "@/src/i18n";
import { useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, spacing, type } from "@/src/theme/tokens";
import { Feather } from "@/src/ui/icons";

/**
 * Sticky app header: brand mark, then the page name (or the wordmark on Home), the
 * notification bell and a Hindi / English switch. Profile is reached from the tab bar, so
 * there is no menu button or second profile shortcut here.
 */
export function AppHeader({
  title,
  onBack,
  showBell = false,
  backTestID = "header-back-button",
}: {
  /** The bell lives on Home only; everywhere else Profile > Notifications carries it. */
  showBell?: boolean;
  /** Page name shown beside the logo. Omit to show the MandiVista wordmark. */
  title?: string;
  /** When given, a back arrow is shown before the logo. */
  onBack?: () => void;
  backTestID?: string;
} = {}) {
  const styles = useScaledStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t, lang, setLang } = useI18n();
  const { unreadNotifications } = useAuth();

  return (
    <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
      <View style={styles.row}>
        {onBack ? (
          <Pressable
            testID={backTestID}
            accessibilityRole="button"
            accessibilityLabel={t("common.back")}
            onPress={onBack}
            hitSlop={10}
            style={styles.iconButton}
          >
            <Feather name="arrow-left" size={22} color={colors.text} />
          </Pressable>
        ) : null}

        <View style={styles.brand}>
          <BrandMark size={28} />
          {title ? (
            <Text testID="header-title" style={styles.title} numberOfLines={1}>
              {title}
            </Text>
          ) : (
            <BrandWordmark size={22} />
          )}
        </View>

        <View style={styles.actions}>
          {showBell ? (
          <Pressable
            testID="header-notifications-button"
            accessibilityRole="button"
            accessibilityLabel={t("menu.notifications")}
            onPress={() => router.push("/notifications?from=home")}
            hitSlop={10}
            style={styles.iconButton}
          >
            <Feather name="bell" size={22} color={colors.text} />
            {unreadNotifications > 0 ? (
              <View testID="notification-dot" style={styles.badge}>
                <Text style={styles.badgeText}>{unreadNotifications > 9 ? "9+" : unreadNotifications}</Text>
              </View>
            ) : null}
          </Pressable>
          ) : null}

          <View testID="header-language-switch" style={styles.switch} accessibilityRole="radiogroup">
            {(
              [
                ["hi", "HI"],
                ["en", "EN"],
              ] as const
            ).map(([code, label]) => {
              const on = lang === code;
              return (
                <Pressable
                  key={code}
                  testID={`header-lang-${code}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={code === "hi" ? "हिन्दी" : "English"}
                  onPress={() => setLang(code)}
                  style={[styles.seg, on && styles.segOn]}
                >
                  <Text style={[styles.segText, on && styles.segTextOn]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  header: {
    backgroundColor: colors.surfaceCard,
    paddingBottom: 6,
    paddingHorizontal: spacing.lg,
    // Gold hairline under the bar: the logo's second colour, used sparingly.
    borderBottomWidth: 2,
    borderBottomColor: colors.gold,
  },
  row: { flexDirection: "row", alignItems: "center" },
  brand: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm, minWidth: 0 },
  title: { ...type.h1, fontFamily: fonts.extrabold, color: colors.brand, flexShrink: 1 },
  actions: { flexDirection: "row", alignItems: "center", gap: 4 },
  iconButton: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  badge: {
    position: "absolute",
    top: 3,
    right: 3,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.error,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: colors.surfaceCard,
  },
  badgeText: { fontFamily: fonts.bold, fontSize: 10, color: colors.onBrand },
  switch: {
    flexDirection: "row",
    backgroundColor: colors.surfaceMuted,
    borderRadius: 16,
    padding: 2,
  },
  seg: { minWidth: 32, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  segOn: { backgroundColor: colors.brand },
  segText: { fontFamily: fonts.bold, fontSize: 12, color: colors.textSecondary },
  segTextOn: { color: colors.onBrand },
});
