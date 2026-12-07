import React from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { useScaledStyles } from "@/src/theme/scale";
import { colors, radius, type } from "@/src/theme/tokens";

const TINTS = [colors.brandTint, colors.goldTint, "#E6EEF8", "#F0E8F6"];
const INKS = [colors.brand, colors.goldInk, "#2557C8", "#6B3FA0"];

/**
 * Stacked circles for mutual contacts.
 *
 * Initials, never faces: matching is done on SHA-256 hashes of phone numbers and
 * the people counted are not MandiVista users, so no photograph of them exists.
 */
export function MutualAvatars({
  count,
  initials = [],
  size = 30,
  testID,
}: {
  count: number;
  initials?: string[];
  size?: number;
  testID?: string;
}) {
  const styles = useScaledStyles(baseStyles);
  if (count <= 0) return null;
  const shown = initials.length > 0 ? initials.slice(0, 3) : Array(Math.min(count, 3)).fill("");
  const overflow = count - shown.length;

  return (
    <View testID={testID} style={styles.row} accessibilityLabel={`${count} mutual contacts`}>
      {shown.map((value, index) => (
        <View
          key={index}
          style={[
            styles.avatar,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: TINTS[index % TINTS.length],
              marginLeft: index === 0 ? 0 : -size / 4,
              zIndex: shown.length - index,
            },
          ]}
        >
          <Text style={[styles.initials, { color: INKS[index % INKS.length], fontSize: size * 0.36 }]}>
            {value || "•"}
          </Text>
        </View>
      ))}
      {overflow > 0 ? (
        <View
          style={[
            styles.avatar,
            styles.overflow,
            { width: size, height: size, borderRadius: size / 2, marginLeft: -size / 3 },
          ]}
        >
          <Text style={[styles.initials, { color: colors.textSecondary, fontSize: size * 0.32 }]}>
            +{overflow}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const baseStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  avatar: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: colors.surfaceCard,
    borderRadius: radius.pill,
  },
  overflow: { backgroundColor: colors.surfaceMuted },
  initials: { ...type.tiny, fontSize: 10, lineHeight: 14 },
});
