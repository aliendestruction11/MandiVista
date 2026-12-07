import { Feather } from "@expo/vector-icons";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppButton } from "@/src/components/AppButton";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { BrandMark, BrandWordmark } from "@/src/components/BrandLogo";
import { ProgressBar } from "@/src/components/ProgressBar";
import { useAuth } from "@/src/context/AuthContext";
import { useI18n, type TKey } from "@/src/i18n";
import { ScalePage, useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

const FIELD = require("../assets/images/splash-field.jpg");

const PILLAR_PATHS: Record<string, string[]> = {
  shield: ["M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z", "M9 12l2 2 4-4"],
  people: ["M3 20c0-3.5 3-5.5 6-5.5s6 2 6 5.5M15.5 14.5c3 0 5.5 1.7 5.5 4.5"],
  chart: ["M3 20h18M5 16v-4M10 16V9M15 16v-6M20 16V6", "M4 9l5-4 4 3 7-5"],
  chip: ["M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"],
  lock: ["M8 11V8a4 4 0 018 0v3"],
};

const PILLARS: { icon: keyof typeof PILLAR_PATHS; key: TKey; testID: string }[] = [
  { icon: "shield", key: "splash.pillar.verified", testID: "pillar-shield" },
  { icon: "people", key: "splash.pillar.trusted", testID: "pillar-users" },
  { icon: "chart", key: "splash.pillar.market", testID: "pillar-trending-up" },
  { icon: "chip", key: "splash.pillar.ai", testID: "pillar-cpu" },
  { icon: "lock", key: "splash.pillar.secure", testID: "pillar-lock" },
];

function PillarIcon({ name }: { name: keyof typeof PILLAR_PATHS }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.brand} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {PILLAR_PATHS[name].map((d) => (
        <Path key={d} d={d} />
      ))}
      {name === "people" ? (
        <>
          <Circle cx={9} cy={8} r={3} />
          <Circle cx={17} cy={9} r={2.4} />
        </>
      ) : null}
      {name === "chip" ? <Rect x={6} y={6} width={12} height={12} rx={2} /> : null}
      {name === "lock" ? <Rect x={5} y={11} width={14} height={9} rx={2} /> : null}
    </Svg>
  );
}

function Hills() {
  return (
    <Svg style={baseStyles.hills} viewBox="0 0 390 150" preserveAspectRatio="none" pointerEvents="none">
      <Path d="M0 62 C70 30 140 58 210 40 C280 24 330 30 390 8 L390 150 L0 150Z" fill="#DDEFD6" />
      <Path d="M250 52 C300 30 350 40 390 14" stroke="#F2B21E" strokeWidth={4} fill="none" />
      <Path d="M0 92 C80 62 170 104 260 76 C320 58 360 70 390 60 L390 150 L0 150Z" fill="#A9D79B" opacity={0.75} />
      <G fill="#B6DDA8">
        <Rect x={272} y={48} width={14} height={40} rx={2} />
        <Rect x={290} y={56} width={11} height={32} rx={2} />
        <Circle cx={232} cy={74} r={10} />
        <Circle cx={250} cy={78} r={9} />
      </G>
      <G fill="#7FBF7A">
        <Circle cx={190} cy={92} r={9} />
        <Rect x={150} y={82} width={26} height={14} rx={3} />
        <Circle cx={156} cy={98} r={6} />
        <Circle cx={174} cy={98} r={5} />
      </G>
      <Path d="M0 118 C90 96 190 128 290 108 C340 98 370 104 390 98 L390 150 L0 150Z" fill="#0F6B3A" />
      <Path d="M0 134 C100 112 210 142 390 118 L390 150 L0 150Z" fill="#0A4D2C" />
    </Svg>
  );
}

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
      <LinearGradient colors={["#BFD8F0", "#DCE9F4", "#F7EBD3", "#F8E3BA"]} locations={[0, 0.38, 0.78, 1]} style={styles.sky} />
      <Animated.View entering={FadeIn.duration(420)} style={[styles.brand, { paddingTop: insets.top + spacing.xl }]}>
        <BrandMark size={104} />
        <BrandWordmark size={46} />
        <View style={styles.rule}>
          <View style={styles.ruleLine} />
          <View style={styles.diamond} />
          <View style={styles.ruleLine} />
        </View>
        <View style={styles.taglines}>
          <Text style={styles.tagline}>{t("splash.tagline1")}</Text>
          <Text style={styles.tagline}>{t("splash.tagline2")}</Text>
          <View style={styles.highlight}>
            <Text style={[styles.tagline, styles.taglineLast]}>{t("splash.tagline3")}</Text>
          </View>
        </View>
      </Animated.View>

      <View style={styles.photo}>
        <Image source={FIELD} style={StyleSheet.absoluteFill} contentFit="cover" />
        <LinearGradient colors={["rgba(246,231,200,1)", "rgba(246,231,200,0)"]} style={styles.photoFade} />
      </View>

      <View style={styles.sheet}>
        <Animated.View entering={FadeInDown.delay(160).duration(420)} style={styles.pillarRow} testID="splash-pillars">
          {PILLARS.map((pillar) => (
            <View key={pillar.key} testID={pillar.testID} style={styles.pillarCard}>
              <View style={styles.pillarIcon}>
                <PillarIcon name={pillar.icon} />
              </View>
              <Text style={styles.pillarLabel}>{t(pillar.key)}</Text>
            </View>
          ))}
        </Animated.View>

        {bootstrapError ? (
          <View testID="splash-error-state" style={styles.errorBlock}>
            <Feather name="wifi-off" size={20} color={colors.error} />
            <Text style={styles.errorText}>{t("splash.offline")}</Text>
            <AppButton testID="splash-retry-button" label={t("splash.retry")} onPress={bootstrap} style={styles.retryButton} />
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
      <Hills />
    </View>
  );
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surfaceCard },
  sky: { position: "absolute", top: 0, left: 0, right: 0, height: 440 },
  brand: { alignItems: "center", paddingBottom: spacing.sm },
  rule: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, width: 200, marginTop: 8 },
  ruleLine: { flex: 1, height: 1, backgroundColor: "#4C9A52" },
  diamond: { width: 7, height: 7, backgroundColor: "#F2A81D", transform: [{ rotate: "45deg" }] },
  taglines: { alignItems: "center", marginTop: spacing.md },
  tagline: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 21, color: "#0E4A2B", textAlign: "center" },
  taglineLast: { fontFamily: fonts.bold, color: "#1D2A10" },
  highlight: { backgroundColor: "rgba(247,201,60,0.8)", borderRadius: 4, paddingHorizontal: 12, marginTop: 1 },
  photo: { height: 215, marginTop: 4 },
  photoFade: { position: "absolute", top: 0, left: 0, right: 0, height: 70 },
  sheet: {
    flex: 1,
    marginTop: -22,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 12,
    paddingTop: spacing.md,
    gap: spacing.lg,
    zIndex: 2,
  },
  pillarRow: { flexDirection: "row", gap: 6, marginTop: -48 },
  pillarCard: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: colors.surfaceCard,
    borderWidth: 1,
    borderColor: "#EAF0EA",
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 9,
    paddingHorizontal: 2,
    gap: 6,
    ...shadow.card,
  },
  pillarIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#EAF6EA", alignItems: "center", justifyContent: "center" },
  pillarLabel: { fontFamily: fonts.semibold, fontSize: 8, lineHeight: 11, color: "#10223A", textAlign: "center" },
  loadingBlock: { alignItems: "center", alignSelf: "stretch", gap: spacing.md },
  preparing: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: "#0E4A2B" },
  progressWrap: { width: "62%" },
  errorBlock: { alignItems: "center", gap: spacing.sm },
  errorText: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary, textAlign: "center" },
  retryButton: { marginTop: spacing.sm, alignSelf: "stretch" },
  hills: { position: "absolute", left: 0, right: 0, bottom: 0, height: 150, zIndex: 3 },
});
