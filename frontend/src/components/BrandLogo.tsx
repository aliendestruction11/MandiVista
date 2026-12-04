import { Image } from "expo-image";
import React from "react";
import { StyleSheet, View } from "react-native";

import { colors, spacing } from "@/src/theme/tokens";

/**
 * Brand assets extracted from the approved MandiVista brand identity / splash
 * references, so the mark and wordmark are pixel-authentic rather than redrawn.
 * Replace these two PNGs with the official vector exports when available.
 */
const MARK = require("../../assets/images/brand-lockup.png");
const WORDMARK = require("../../assets/images/brand-wordmark.png");

export function BrandMark({ size = 84 }: { size?: number }) {
  return (
    <Image
      testID="brand-mark"
      source={MARK}
      style={{ width: size, height: size }}
      contentFit="contain"
      transition={160}
    />
  );
}

export function BrandWordmark({ size = 40, light = false }: { size?: number; light?: boolean }) {
  // Source artwork aspect ratio is 552 x 132.
  const width = size * 4.18;
  return (
    <Image
      testID="brand-wordmark"
      source={WORDMARK}
      style={{ width, height: size, marginTop: spacing.sm }}
      contentFit="contain"
      tintColor={light ? "#FFFFFF" : undefined}
      transition={160}
    />
  );
}

export function GoldDivider({ width = 260 }: { width?: number }) {
  return (
    <View style={[styles.dividerRow, { width }]}>
      <View style={styles.dividerLine} />
      <View style={styles.diamond} />
      <View style={styles.dividerLine} />
    </View>
  );
}

export function BrandLockup({
  markSize = 84,
  wordSize = 40,
  showDivider = true,
}: {
  markSize?: number;
  wordSize?: number;
  showDivider?: boolean;
}) {
  return (
    <View style={styles.lockup} testID="brand-lockup">
      <BrandMark size={markSize} />
      <BrandWordmark size={wordSize} />
      {showDivider ? <GoldDivider width={wordSize * 6.2} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  lockup: { alignItems: "center" },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.md,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  diamond: {
    width: 9,
    height: 9,
    backgroundColor: colors.gold,
    transform: [{ rotate: "45deg" }],
    marginHorizontal: spacing.md,
  },
});
