import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppButton } from "@/src/components/AppButton";
import { BrandBackground } from "@/src/components/BrandBackground";
import { BrandLockup } from "@/src/components/BrandLogo";
import { ProgressBar } from "@/src/components/ProgressBar";
import { useAuth } from "@/src/context/AuthContext";
import { useI18n, type TKey } from "@/src/i18n";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

const PILLARS: { icon: keyof typeof Feather.glyphMap; key: TKey }[] = [
  { icon: "shield", key: "splash.pillar.verified" },
  { icon: "users", key: "splash.pillar.trusted" },
  { icon: "trending-up", key: "splash.pillar.market" },
  { icon: "cpu", key: "splash.pillar.ai" },
  { icon: "lock", key: "splash.pillar.secure" },
];

const MIN_SPLASH_MS = 1700;

export default function SplashRoute() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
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

  return (
    <BrandBackground>
      <View
        testID="splash-screen"
        style={[styles.container, { paddingTop: insets.top + spacing.xxxl }]}
      >
        <Animated.View entering={FadeIn.duration(420)} style={styles.brandBlock}>
          <BrandLockup markSize={96} wordSize={44} />
          <View style={styles.taglineBlock}>
            <Text style={styles.tagline}>{t("splash.tagline1")}</Text>
            <Text style={styles.tagline}>{t("splash.tagline2")}</Text>
            <Text style={[styles.tagline, styles.taglineGold]}>{t("splash.tagline3")}</Text>
          </View>

          <Animated.View
            entering={FadeInDown.delay(180).duration(420)}
            style={styles.pillarRow}
            testID="splash-pillars"
          >
            {PILLARS.map((pillar) => (
              <View key={pillar.key} testID={`pillar-${pillar.icon}`} style={styles.pillarCard}>
                <Feather name={pillar.icon} size={20} color={colors.brand} />
                <Text style={styles.pillarLabel}>{t(pillar.key)}</Text>
              </View>
            ))}
          </Animated.View>
        </Animated.View>

        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.xl }]}>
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
              <Text style={styles.preparing}>{t("splash.preparing")}</Text>
              <View style={styles.progressWrap}>
                <ProgressBar testID="splash-progress-bar" progress={progress} />
              </View>
            </View>
          )}
        </View>
      </View>
    </BrandBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "space-between" },
  brandBlock: { alignItems: "center", paddingHorizontal: spacing.lg },
  taglineBlock: { alignItems: "center", marginTop: spacing.lg },  tagline: {
    fontFamily: fonts.semibold,
    fontSize: 17.5,
    lineHeight: 24,
    color: colors.brand,
    textAlign: "center",
  },
  taglineGold: { color: colors.gold },
  pillarRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.xxl,
    alignSelf: "stretch",
    marginHorizontal: -spacing.sm,
  },
  pillarCard: {
    flex: 1,
    minHeight: 92,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    gap: spacing.sm,
    ...shadow.card,
  },
  pillarLabel: {
    fontFamily: fonts.semibold,
    fontSize: 10,
    lineHeight: 14,
    color: colors.text,
    textAlign: "center",
  },
  footer: { paddingHorizontal: spacing.xl },
  loadingBlock: { alignItems: "center" },
  preparing: {
    fontFamily: fonts.medium,
    fontSize: 13.5, lineHeight: 18,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  progressWrap: { width: "62%" },
  errorBlock: { alignItems: "center", gap: spacing.sm },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 13.5, lineHeight: 18,
    color: colors.textSecondary,
    textAlign: "center",
  },
  retryButton: { marginTop: spacing.sm, alignSelf: "stretch" },
});
