import { Feather } from "@/src/ui/icons";
import React from "react";
import { StyleSheet, View, ViewStyle } from "react-native";
import { Text } from "@/src/ui/Text";

import { useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, radius } from "@/src/theme/tokens";

/** Business identity is initials or an official logo only — never a personal photo (PRD §12). */
export function BusinessAvatar({
  initials,
  size = 52,
  style,
  testID,
}: {
  initials?: string | null;
  size?: number;
  style?: ViewStyle;
  testID?: string;
}) {
  const styles = useScaledStyles(baseStyles);
  return (
    <View
      testID={testID}
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2 },
        style,
      ]}
    >
      <Text style={[styles.initials, { fontSize: size * 0.38 }]}>{initials || "MV"}</Text>
    </View>
  );
}

export function VerifiedTick({ size = 14 }: { size?: number }) {
  const styles = useScaledStyles(baseStyles);
  return (
    <View testID="verified-tick" style={styles.tick}>
      <Feather name="check" size={size * 0.7} color={colors.onBrand} />
    </View>
  );
}

export function VerifiedPill({ label }: { label: string }) {
  const styles = useScaledStyles(baseStyles);
  return (
    <View testID="verified-pill" style={styles.pill}>
      <VerifiedTick size={12} />
      <Text style={styles.pillText}>{label}</Text>
    </View>
  );
}

export function TrustedPill({ label }: { label: string }) {
  const styles = useScaledStyles(baseStyles);
  return (
    <View testID="trusted-pill" style={[styles.pill, styles.trustedPill]}>
      <Feather name="award" size={12} color={colors.gold} />
      <Text style={[styles.pillText, styles.trustedText]}>{label}</Text>
    </View>
  );
}

export function CommodityTag({ label }: { label: string }) {
  const styles = useScaledStyles(baseStyles);
  return (
    <View style={styles.tag}>
      <Text style={styles.tagText} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  avatar: {
    backgroundColor: colors.brandTint,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  initials: { fontFamily: fonts.extrabold, color: colors.brand, letterSpacing: 0.4 },
  tick: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.brandLight,
    alignItems: "center",
    justifyContent: "center",
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: colors.brandTint,
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: 9,
  },
  trustedPill: { backgroundColor: colors.goldTint },
  pillText: { fontFamily: fonts.semibold, fontSize: 10, lineHeight: 14, color: colors.brand },
  trustedText: { color: colors.gold },
  tag: {
    backgroundColor: colors.brandTint,
    borderRadius: radius.sm,
    paddingVertical: 4,
    paddingHorizontal: 9,
    flexShrink: 0,
  },
  tagText: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 16, color: colors.brand },
});
