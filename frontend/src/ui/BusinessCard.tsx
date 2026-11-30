import { Feather } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radius, shadow, spacing, type } from "@/src/theme/tokens";
import { MutualAvatars } from "@/src/ui/MutualAvatars";

export type BusinessCommodity = {
  id: string;
  slug: string;
  name: string;
  name_hi: string | null;
};

/** One business as every listing screen renders it: Connect, Saved Traders, Related. */
export type Business = {
  id: string;
  business_name: string;
  business_type_labels: string[];
  city: string | null;
  state: string | null;
  initials: string | null;
  is_verified: boolean;
  trusted_by_mandivista: boolean;
  featured: boolean;
  mutual_contacts: number;
  commodities: BusinessCommodity[];
};

export function BusinessCard({
  business,
  onPress,
  mutualLabel,
  featured = false,
}: {
  business: Business;
  onPress: () => void;
  mutualLabel: string;
  featured?: boolean;
}) {
  return (
    <Pressable
      testID={`business-${business.id}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, styles.businessCard, pressed && styles.pressed]}
    >
      <View style={[styles.logo, featured && styles.logoFeatured]}>
        <Text style={[styles.logoText, featured && styles.logoTextFeatured]}>
          {business.initials ?? "MV"}
        </Text>
      </View>

      <View style={styles.businessBody}>
        <View style={styles.nameRow}>
          <Text style={styles.businessName} numberOfLines={1}>
            {business.business_name}
          </Text>
          {business.trusted_by_mandivista ? (
            <Feather name="shield" size={16} color={colors.gold} />
          ) : business.is_verified ? (
            <Feather name="check-circle" size={16} color={colors.brand} />
          ) : null}
        </View>
        <View style={styles.metaRow}>
          {/* The business type is short and identifying, so it never gives way;
              a long city name truncates instead. */}
          <Text style={styles.metaType} numberOfLines={1}>
            {business.business_type_labels[0] ?? ""}
          </Text>
          <Feather name="map-pin" size={12} color={colors.textMuted} />
          <Text style={styles.metaText} numberOfLines={1}>
            {[business.city, business.state].filter(Boolean).join(", ")}
          </Text>
        </View>
        <View style={styles.tagRow}>
          {business.commodities.slice(0, 3).map((commodity) => (
            <View key={commodity.id} style={styles.tag}>
              <Text style={styles.tagText} numberOfLines={1}>
                {commodity.name}
              </Text>
            </View>
          ))}
        </View>
        {business.mutual_contacts > 0 ? (
          <View style={styles.mutualRow}>
            <MutualAvatars count={business.mutual_contacts} size={26} />
            <Text style={styles.mutualText}>
              {business.mutual_contacts} {mutualLabel}
            </Text>
          </View>
        ) : null}
      </View>

      <Feather name="chevron-right" size={20} color={colors.inkFaint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  pressed: { backgroundColor: colors.surface },
  businessCard: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg },
  logo: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.brandTint,
    alignItems: "center",
    justifyContent: "center",
  },
  logoFeatured: { backgroundColor: colors.goldTint },
  logoText: { ...type.h3, fontSize: 17, color: colors.brand },
  logoTextFeatured: { color: colors.goldInk },
  businessBody: { flex: 1, minWidth: 0, gap: 4 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  businessName: { ...type.h3, fontSize: 17, color: colors.text, flexShrink: 1 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaType: { ...type.caption, color: colors.textMuted, flexShrink: 0 },
  metaText: { ...type.caption, color: colors.textMuted, flexShrink: 1 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 },
  tag: { backgroundColor: colors.brandTint, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  tagText: { ...type.tiny, color: colors.brand },
  mutualRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: 4 },
  mutualText: { ...type.caption, color: colors.textSecondary, flexShrink: 1 },
});
