import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { Text } from "@/src/ui/Text";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BrandMark, BrandWordmark } from "@/src/components/BrandLogo";
import { useI18n } from "@/src/i18n";
import { ScalePage, useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

const HERO = require("../../assets/images/hero-mandi.jpg");
const HERO_RATIO = 390 / 941;

/** Green hills with a gold ridge — the footer of every pre-login screen in the mockups. */
export function FieldWaves({ height = 84 }: { height?: number }) {
  const { width } = useWindowDimensions();
  const w = Math.min(width, 600);
  return (
    <View pointerEvents="none" style={[styles.waves, { height }]}>
      <Svg width={w} height={height} viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none">
        <Path
          d={`M0 ${height * 0.5} C ${w * 0.3} ${height * 0.18} ${w * 0.62} ${height * 0.74} ${w} ${height * 0.3} L ${w} ${height} L 0 ${height} Z`}
          fill="#DDEFDD"
        />
        <Path
          d={`M0 ${height * 0.74} C ${w * 0.3} ${height * 0.5} ${w * 0.66} ${height * 0.96} ${w} ${height * 0.58} L ${w} ${height} L 0 ${height} Z`}
          fill={colors.logoGreen}
        />
      </Svg>
    </View>
  );
}

/**
 * Pre-login layout from the mockups: warm sky, MandiVista lockup and tagline over a
 * market photograph, then a white sheet that carries the screen's own content.
 */
export function AuthLayout({
  children,
  onBack,
  compact = false,
  showTagline = true,
  testID,
  scroll = true,
  hideLang = false,
}: {
  children: React.ReactNode;
  onBack?: () => void;
  compact?: boolean;
  showTagline?: boolean;
  testID?: string;
  scroll?: boolean;
  hideLang?: boolean;
}) {
  return (
    <ScalePage page="default">
      <AuthLayoutInner onBack={onBack} compact={compact} showTagline={showTagline} testID={testID} scroll={scroll} hideLang={hideLang}>
        {children}
      </AuthLayoutInner>
    </ScalePage>
  );
}

function AuthLayoutInner({
  children,
  onBack,
  compact,
  showTagline,
  testID,
  scroll,
  hideLang,
}: {
  children: React.ReactNode;
  onBack?: () => void;
  compact: boolean;
  showTagline: boolean;
  testID?: string;
  scroll: boolean;
  hideLang: boolean;
}) {
  const styles = useScaledStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const { t, lang, toggleLang } = useI18n();
  const { width } = useWindowDimensions();
  const photoHeight = Math.round(Math.min(width, 520) * HERO_RATIO) * (compact ? 0.8 : 1);

  const hero = (
    <View>
      <LinearGradient colors={["#E2EEF9", "#FFF2D8"]} style={StyleSheet.absoluteFill} />
      <View style={[styles.topRow, { paddingTop: insets.top + spacing.sm }]}>
        {onBack ? (
          <Pressable
            testID="auth-back"
            accessibilityRole="button"
            onPress={onBack}
            hitSlop={10}
            style={styles.back}
          >
            <Feather name="chevron-left" size={24} color={colors.text} />
          </Pressable>
        ) : (
          <View style={styles.back} />
        )}
        {hideLang ? <View style={styles.back} /> : <Pressable
          testID="auth-language-toggle"
          accessibilityRole="button"
          onPress={toggleLang}
          hitSlop={8}
          style={styles.lang}
        >
          <Text style={styles.langText}>{lang === "en" ? "हिन्दी" : "ENG"}</Text>
        </Pressable>}
      </View>

      <View style={styles.brand}>
        <BrandMark size={compact ? 52 : 72} />
        <BrandWordmark size={compact ? 26 : 34} />
        {showTagline ? (
          <View style={styles.taglines}>
            <Text style={styles.tagline}>{t("splash.tagline1")}</Text>
            <Text style={styles.tagline}>{t("splash.tagline2")}</Text>
            <View style={styles.highlight}>
              <Text style={[styles.tagline, styles.taglineLast]}>{t("splash.tagline3")}</Text>
            </View>
          </View>
        ) : null}
      </View>

      <View style={{ height: photoHeight }}>
        <Image source={HERO} style={StyleSheet.absoluteFill} contentFit="cover" />
        <LinearGradient
          colors={["rgba(255,242,216,1)", "rgba(255,242,216,0)"]}
          style={styles.photoFade}
        />
      </View>
    </View>
  );

  const sheet = <View style={styles.sheet}>{children}</View>;

  return (
    <View testID={testID} style={styles.root}>
      {scroll ? (
        <KeyboardAwareScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          bottomOffset={spacing.xl}
          showsVerticalScrollIndicator={false}
        >
          {hero}
          {sheet}
        </KeyboardAwareScrollView>
      ) : (
        <View style={styles.flex}>
          {hero}
          {sheet}
        </View>
      )}
      <FieldWaves />
    </View>
  );
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surfaceCard },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: 84 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
  },
  back: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  lang: {
    minWidth: 52,
    height: 30,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.8)",
    alignItems: "center",
    justifyContent: "center",
  },
  langText: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.logoGreen },
  brand: { alignItems: "center", paddingBottom: spacing.md, gap: 2 },
  taglines: { alignItems: "center", marginTop: spacing.sm },
  tagline: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 19, color: colors.logoGreen, textAlign: "center" },
  taglineLast: { fontFamily: fonts.bold, color: "#2B2A12" },
  highlight: { backgroundColor: "rgba(247,201,60,0.75)", borderRadius: 4, paddingHorizontal: 10, marginTop: 1 },
  photoFade: { position: "absolute", top: 0, left: 0, right: 0, height: 34 },
  sheet: {
    flex: 1,
    marginTop: -26,
    backgroundColor: colors.surfaceCard,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
  },
});

const styles = StyleSheet.create({
  waves: { position: "absolute", left: 0, right: 0, bottom: 0 },
});
