import { useScale } from "@/src/theme/scale";
import { Image } from "expo-image";
import React from "react";
import { ImageStyle, StyleSheet, View, ViewStyle } from "react-native";
import { Text } from "@/src/ui/Text";
import Svg, { Circle } from "react-native-svg";

import { mediaUrl } from "@/src/api/client";
import { bundledPhoto } from "@/src/components/commodityPhotos";
import { colors, fonts, radius } from "@/src/theme/tokens";

/**
 * Commodity imagery. PRD §57 requires authentic commodity photographs. The photo
 * comes from the commodity record (`photo_url`), never from anything bundled in a
 * screen, so an admin replacing a photo updates the whole app at once. Without a
 * photo we fall back to a commodity-specific grain tile — deliberately NOT an
 * AI-generated or cartoon illustration.
 */

const PALETTE: Record<string, [string, string]> = {
  spices: ["#B4642A", "#E2A15C"],
  grains: ["#A98336", "#DFC07A"],
  pulses: ["#7E8A3C", "#BCC77E"],
  oilseeds: ["#8A6A2B", "#D3B26A"],
  oils: ["#B8860B", "#E6C666"],
  meals: ["#7A6A4F", "#C3B192"],
  cotton: ["#7C8794", "#D5DBE2"],
};

const SEEDS = [
  [0.24, 0.3],
  [0.52, 0.22],
  [0.76, 0.36],
  [0.32, 0.56],
  [0.62, 0.58],
  [0.2, 0.74],
  [0.5, 0.8],
  [0.8, 0.68],
];

export function CommodityThumb({
  photoUrl,
  slug,
  category,
  name,
  size: baseSize = 56,
  rounded = "circle",
  style,
  testID,
}: {
  photoUrl?: string | null;
  /** Selects the bundled photograph when the record has none. */
  slug?: string | null;
  category?: string;
  name: string;
  size?: number;
  rounded?: "circle" | "card";
  style?: ViewStyle;
  testID?: string;
}) {
  const scale = useScale();
  const size = Math.round((baseSize * scale.size) / 100);
  const borderRadius = rounded === "circle" ? size / 2 : radius.sm;
  const [base, light] = PALETTE[category ?? "grains"] ?? PALETTE.grains;

  // An admin-uploaded photo wins; otherwise fall back to the bundled one.
  const uri = mediaUrl(photoUrl);
  const source = uri ? { uri } : bundledPhoto(slug);

  if (source) {
    return (
      <Image
        testID={testID}
        source={source}
        style={[{ width: size, height: size, borderRadius }, style as ImageStyle]}
        contentFit="cover"
        transition={180}
      />
    );
  }

  const r = size * 0.085;
  return (
    <View
      testID={testID}
      style={[styles.tile, { width: size, height: size, borderRadius, backgroundColor: base, pointerEvents: "none" }, style]}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
        {SEEDS.map(([x, y], index) => (
          <Circle
            key={index}
            cx={x * size}
            cy={y * size}
            r={r}
            fill={light}
            opacity={0.75}
          />
        ))}
      </Svg>
      <Text style={[styles.code, { fontSize: Math.max(9, size * 0.24) }]} numberOfLines={1}>
        {name.slice(0, 2).toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  code: {
    fontFamily: fonts.extrabold,
    color: colors.onBrand,
    opacity: 0.92,
  },
});
