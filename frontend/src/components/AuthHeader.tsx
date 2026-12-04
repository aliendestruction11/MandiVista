import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

/** Compact sticky auth/onboarding header: back chevron + optional step counter + language toggle. */
export function AuthHeader({
  step,
  totalSteps,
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
  const router = useRouter();
  const { t, lang, toggleLang } = useI18n();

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

      {step && totalSteps ? (
        <Text testID={`${namespace}-step-counter`} style={styles.step}>
          {t("onb.step")} {step} {t("onb.of")} {totalSteps}
        </Text>
      ) : (
        <View />
      )}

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

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 48,
    paddingHorizontal: spacing.lg,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.6 },
  step: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
  langButton: {
    minWidth: 52,
    height: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
  },
  langText: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.brand },
});
