import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View, ViewStyle } from "react-native";

import { colors, radius, spacing, type } from "@/src/theme/tokens";

/**
 * Price change as a pill: arrow glyph + sign + value.
 *
 * Direction is never colour alone — the glyph and the sign carry it too, so it
 * still reads for colour-blind users and in greyscale. Text uses upInk/downInk,
 * which clear 4.5:1; the brighter priceUp/priceDown are graphics colours only.
 */
export function DeltaPill({
  changePct,
  change,
  size = "md",
  testID,
  style,
}: {
  changePct: number | null | undefined;
  /** Absolute rupee change. Shown alongside the percentage when supplied. */
  change?: number | null;
  size?: "sm" | "md";
  testID?: string;
  style?: ViewStyle;
}) {
  if (changePct === null || changePct === undefined) {
    return (
      <View testID={testID} style={[styles.pill, styles.flat, style]}>
        <Text style={[styles.text, styles.flatText, size === "sm" && styles.textSm]}>—</Text>
      </View>
    );
  }

  const up = changePct > 0;
  const down = changePct < 0;
  const tone = up ? styles.up : down ? styles.down : styles.flat;
  const toneText = up ? styles.upText : down ? styles.downText : styles.flatText;
  const sign = up ? "+" : down ? "−" : "";
  const magnitude = Math.abs(changePct).toFixed(2);
  const rupees =
    change === null || change === undefined ? null : `${sign}₹${Math.abs(Math.round(change))} `;

  return (
    <View testID={testID} style={[styles.pill, tone, size === "sm" && styles.pillSm, style]}>
      <Text style={[styles.text, toneText, size === "sm" && styles.textSm]}>
        {rupees}
        {`${sign}${magnitude}%`}
      </Text>
      {up || down ? (
        <Feather
          name={up ? "arrow-up-right" : "arrow-down-right"}
          size={size === "sm" ? 12 : 14}
          color={up ? colors.upInk : colors.downInk}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    alignSelf: "flex-start",
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  pillSm: { paddingHorizontal: 6, paddingVertical: 3 },
  text: { ...type.caption, fontSize: 14, fontVariant: ["tabular-nums"] },
  textSm: { fontSize: 12 },
  up: { backgroundColor: colors.upTint },
  down: { backgroundColor: colors.downTint },
  flat: { backgroundColor: colors.surfaceMuted },
  upText: { color: colors.upInk },
  downText: { color: colors.downInk },
  flatText: { color: colors.textMuted },
});
