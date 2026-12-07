import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { BrandMark, BrandWordmark } from "@/src/components/BrandLogo";
import { useI18n } from "@/src/i18n";
import { useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

/** Onboarding header from the mockups: back chevron, centred MandiVista logo, language pill. */
export function AuthHeader({
  onBack,
  namespace = "header",
  testID = "auth-header",
}: {
  step?: number;
  totalSteps?: number;
  onBack?: () => void;
  namespace?: string;
  testID?: string;
}) {
  const styles = useScaledStyles(baseStyles);
  const router = useRouter();
  const { lang, toggleLang } = useI18n();

  return (
    <View style={styles.row} testID={testID}>
      <Pressable
        testID={`${namespace}-back-button`}
        accessibilityRole="button"
        onPress={() => (onBack ? onBack() : router.back())}
        style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        hitSlop={10}
      >
        <Feather name="chevron-left" size={24} color={colors.text} />
      </Pressable>

      <View style={styles.logo}>
        <BrandMark size={26} />
        <BrandWordmark size={20} />
      </View>

      <Pressable
        testID={`${namespace}-language-toggle`}
        accessibilityRole="button"
        onPress={toggleLang}
        style={({ pressed }) => [styles.langButton, pressed && styles.pressed]}
        hitSlop={8}
      >
        <Text style={styles.langText}>{lang === "en" ? "हिन्दी" : "ENG"}</Text>
      </Pressable>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 44,
    paddingHorizontal: spacing.md,
  },
  iconButton: { width: 36, height: 36, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.6 },
  logo: { flexDirection: "row", alignItems: "center", gap: 6 },
  langButton: {
    minWidth: 52,
    height: 28,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: "#EAF6EA",
    alignItems: "center",
    justifyContent: "center",
  },
  langText: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.logoGreen },
});
