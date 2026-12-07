import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppButton } from "@/src/components/AppButton";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { FieldWaves } from "@/src/components/AuthLayout";
import { BrandMark, BrandWordmark } from "@/src/components/BrandLogo";
import { ProgressBar } from "@/src/components/ProgressBar";
import { useAuth } from "@/src/context/AuthContext";
import { useI18n, type TKey } from "@/src/i18n";
import { ScalePage, useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

const PILLARS: { icon: keyof typeof Feather.glyphMap; key: TKey }[] = [
  { icon: "shield", key: "splash.pillar.verified" },
  { icon: "users", key: "splash.pillar.trusted" },
  { icon: "trending-up", key: "splash.pillar.market" },
  { icon: "cpu", key: "splash.pillar.ai" },
  { icon: "lock", key: "splash.pillar.secure" },
];

const HERO = require("../assets/images/hero-mandi.jpg");

const MIN_SPLASH_MS = 1700;

export default function SplashRoute() {
  return (
    <ScalePage page="default">
      <Splash />
    </ScalePage>
  );
}

function Splash() {
  const styles = useScaledStyles(baseStyles);
  const router = useRouter();
  const { t } = useI18n();
  const { bootstrapped, bootstrapError, user, bootstrap } = useAuth();
  const [progress, setProgress] = useState(0.12);
  const [minElapsed, setMinElapsed] = useState(false);
  const navigated = useRef(false);

  useEffect(() => {
    const ticks = [0.34, 0.58, 0.78, 0.92];
    const timers = ticks.map((value, index) =>
      setTimeout(() => setProgress(value), 260 + index * 340),
    );
    const done = setTimeout(() => setMinElapsed(true), MIN_SPLASH_MS);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(done);
    };
  }, []);

  useEffect(() => {
    if (!bootstrapped || !minElapsed || bootstrapError || navigated.current) return;
    navigated.current = true;
    setProgress(1);
    const target = !user
      ? "/login"
      : user.role !== "user"
        ? "/admin"
        : !user.onboarding_completed
          ? "/onboarding/profile"
          : "/home";
    const timer = setTimeout(() => router.replace(target), 240);
    return () => clearTimeout(timer);
  }, [bootstrapped, minElapsed, bootstrapError, user, router]);

  const insets = useSafeAreaInsets();
  return (
    <View testID="splash-screen" style={styles.root}>
      <LinearGradient colors={["#E2EEF9", "#FFF2D8"]} style={StyleSheet.absoluteFill} />
      <Animated.View
        entering={FadeIn.duration(420)}
        style={[styles.brand, { paddingTop: insets.top + spacing.xxl }]}
      >
        <BrandMark size={96} />
        <BrandWordmark size={46} />
        <View style={styles.taglines}>
          <Text style={styles.tagline}>{t("splash.tagline1")}</Text>
          <Text style={styles.tagline}>{t("splash.tagline2")}</Text>
          <View style={styles.highlight}>
            <Text style={[styles.tagline, styles.taglineLast]}>{t("splash.tagline3")}</Text>
          </View>
        </View>
      </Animated.View>

      <View style={styles.photo}>
        <Image source={HERO} style={StyleSheet.absoluteFill} contentFit="cover" />
        <LinearGradient colors={["rgba(255,242,216,1)", "rgba(255,242,216,0)"]} style={styles.photoFade} />
        <Animated.View entering={FadeInDown.delay(160).duration(420)} style={styles.pillarRow} testID="splash-pillars">
          {PILLARS.map((pillar) => (
            <View key={pillar.key} testID={`pillar-${pillar.icon}`} style={styles.pillarCard}>
              <View style={styles.pillarIcon}>
                <Feather name={pillar.icon} size={18} color={colors.brand} />
              </View>
              <Text style={styles.pillarLabel}>{t(pillar.key)}</Text>
            </View>
          ))}
        </Animated.View>
      </View>

      <View style={styles.footer}>
        {bootstrapError ? (
          <View testID="splash-error-state" style={styles.errorBlock}>
            <Feather name="wifi-off" size={20} color={colors.error} />
            <Text style={styles.errorText}>{t("splash.offline")}</Text>
            <AppButton
              testID="splash-retry-button"
              label={t("splash.retry")}
              onPress={bootstrap}
              style={styles.retryButton}
            />
          </View>
        ) : (
          <View testID="splash-loading-state" style={styles.loadingBlock}>
            <View style={styles.progressWrap}>
              <ProgressBar testID="splash-progress-bar" progress={progress} />
            </View>
            <Text style={styles.preparing}>{t("splash.preparing")}</Text>
          </View>
        )}
      </View>
      <FieldWaves />
    </View>
  );
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surfaceCard },
  brand: { alignItems: "center", paddingBottom: spacing.md, gap: 2 },
  taglines: { alignItems: "center", marginTop: spacing.sm },
  tagline: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 19, color: colors.logoGreen, textAlign: "center" },
  taglineLast: { fontFamily: fonts.bold, color: "#2B2A12" },
  highlight: { backgroundColor: "rgba(247,201,60,0.75)", borderRadius: 4, paddingHorizontal: 10, marginTop: 1 },
  photo: { height: 300, zIndex: 2 },
  photoFade: { position: "absolute", top: 0, left: 0, right: 0, height: 40 },
  pillarRow: { position: "absolute", left: 10, right: 10, bottom: -38, flexDirection: "row", gap: 5 },
  pillarCard: {
    flex: 1,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    paddingVertical: spacing.sm,
    paddingHorizontal: 2,
    gap: 4,
    ...shadow.card,
  },
  pillarIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: "#EAF6EA", alignItems: "center", justifyContent: "center" },
  pillarLabel: { fontFamily: fonts.semibold, fontSize: 8.5, lineHeight: 12, color: colors.text, textAlign: "center" },
  footer: { flex: 1, paddingTop: 56, paddingHorizontal: spacing.xl, paddingBottom: 90, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceCard },
  loadingBlock: { alignItems: "center", alignSelf: "stretch", gap: spacing.sm },
  preparing: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 16, color: colors.logoGreen },
  progressWrap: { width: "70%" },
  errorBlock: { alignItems: "center", gap: spacing.sm },
  errorText: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary, textAlign: "center" },
  retryButton: { marginTop: spacing.sm, alignSelf: "stretch" },
});
