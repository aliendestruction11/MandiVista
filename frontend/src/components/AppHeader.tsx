import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BrandMark, BrandWordmark } from "@/src/components/BrandLogo";
import { BusinessAvatar } from "@/src/components/BusinessBits";
import { useToast } from "@/src/components/Toast";
import { useAuth } from "@/src/context/AuthContext";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

/** Sticky app header used on Home and Connect: menu, brand, notifications, identity. */
export function AppHeader({
  onBack,
  backTestID = "header-back-button",
}: {
  /** When given, the leading control becomes a back arrow instead of the menu. */
  onBack?: () => void;
  backTestID?: string;
} = {}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { t, lang, setLang } = useI18n();
  const { business, unreadNotifications, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const close = () => setMenuOpen(false);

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
        ) : (
          <Pressable
            testID="header-menu-button"
            accessibilityRole="button"
            onPress={() => setMenuOpen(true)}
            hitSlop={10}
            style={styles.iconButton}
          >
            <Feather name="menu" size={22} color={colors.text} />
          </Pressable>
        )}

        <View style={styles.brand}>
          <BrandMark size={28} />
          <BrandWordmark size={22} />
        </View>

        <View style={styles.actions}>
          <Pressable
            testID="header-notifications-button"
            accessibilityRole="button"
            onPress={() => router.push("/notifications?from=home")}
            hitSlop={10}
            style={styles.iconButton}
          >
            <Feather name="bell" size={22} color={colors.text} />
            {unreadNotifications > 0 ? (
              <View testID="notification-dot" style={styles.badge}>
                <Text style={styles.badgeText}>
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </Text>
              </View>
            ) : null}
          </Pressable>
          <Pressable
            testID="header-profile-button"
            accessibilityRole="button"
            onPress={() => router.push("/profile")}
            hitSlop={8}
          >
            <BusinessAvatar initials={business?.initials} size={34} />
          </Pressable>
        </View>
      </View>

      <Modal visible={menuOpen} transparent animationType="slide" onRequestClose={close}>
        <Pressable style={styles.backdrop} onPress={close} />
        <View
          testID="header-menu-sheet"
          style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}
        >
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>{t("menu.title")}</Text>

          <MenuRow
            testID="menu-saved-traders"
            icon="bookmark"
            label={t("menu.saved")}
            onPress={() => {
              close();
              router.push("/saved-traders");
            }}
          />
          <MenuRow
            testID="menu-notifications"
            icon="bell"
            label={t("menu.notifications")}
            onPress={() => {
              close();
              router.push("/notifications?from=home");
            }}
          />
          <MenuRow
            testID="menu-language"
            icon="globe"
            label={t("menu.language")}
            value={lang === "en" ? "English" : "हिन्दी"}
            onPress={() => setLang(lang === "en" ? "hi" : "en")}
          />
          <MenuRow
            testID="menu-help"
            icon="help-circle"
            label={t("menu.help")}
            onPress={() => {
              close();
              toast.show(t("menu.helpSoon"));
            }}
          />
          <MenuRow
            testID="menu-signout"
            icon="log-out"
            label={t("home.signOut")}
            danger
            onPress={async () => {
              close();
              await signOut();
              router.replace("/login");
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

function MenuRow({
  icon,
  label,
  value,
  onPress,
  testID,
  danger,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value?: string;
  onPress: () => void;
  testID: string;
  danger?: boolean;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
    >
      <Feather name={icon} size={18} color={danger ? colors.error : colors.brand} />
      <Text style={[styles.menuLabel, danger && styles.menuLabelDanger]}>{label}</Text>
      {value ? <Text style={styles.menuValue}>{value}</Text> : null}
      {!danger ? <Feather name="chevron-right" size={18} color={colors.textMuted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.surfaceCard,
    paddingBottom: 6,
    paddingHorizontal: spacing.lg,
  },
  row: { flexDirection: "row", alignItems: "center" },
  brand: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.xs },
  actions: { flexDirection: "row", alignItems: "center", gap: 6 },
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
  backdrop: { flex: 1, backgroundColor: "rgba(11,31,58,0.32)" },
  sheet: {
    backgroundColor: colors.surfaceCard,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: spacing.md,
  },
  sheetTitle: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 46,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  pressed: { opacity: 0.7 },
  menuLabel: { flex: 1, fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  menuLabelDanger: { color: colors.error },
  menuValue: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textSecondary },
});
