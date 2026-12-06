import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";

import { AppButton } from "@/src/components/AppButton";
import { AuthLayout } from "@/src/components/AuthLayout";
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

  return (
    <AuthLayout testID="splash-screen" hideLang scroll={false}>
      <Animated.View entering={FadeInDown.delay(120).duration(420)} style={styles.pillarRow} testID="splash-pillars">
        {PILLARS.map((pillar) => (
          <View key={pillar.key} testID={`pillar-${pillar.icon}`} style={styles.pillarCard}>
            <View style={styles.pillarIcon}>
              <Feather name={pillar.icon} size={18} color={colors.brand} />
            </View>
            <Text style={styles.pillarLabel}>{t(pillar.key)}</Text>
          </View>
        ))}
      </Animated.View>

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
    </AuthLayout>
  );
}

const baseStyles = StyleSheet.create({
  pillarRow: { flexDirection: "row", gap: 4, alignSelf: "stretch", marginHorizontal: -10 },
  pillarCard: {
    flex: 1,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceCard,
    borderWidth: 1,
    borderColor: colors.divider,
    alignItems: "center",
    paddingVertical: spacing.sm,
    paddingHorizontal: 2,
    gap: 4,
    ...shadow.card,
  },
  pillarIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: "#EAF6EA", alignItems: "center", justifyContent: "center" },
  pillarLabel: { fontFamily: fonts.semibold, fontSize: 8.5, lineHeight: 12, color: colors.text, textAlign: "center" },
  loadingBlock: { alignItems: "center", marginTop: spacing.xxl },
  preparing: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 16, color: colors.logoGreen, marginBottom: spacing.sm },
  progressWrap: { width: "70%" },
  errorBlock: { alignItems: "center", gap: spacing.sm, marginTop: spacing.xl },
  errorText: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary, textAlign: "center" },
  retryButton: { marginTop: spacing.sm, alignSelf: "stretch" },
});
