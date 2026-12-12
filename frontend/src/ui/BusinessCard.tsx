import { Feather } from "@/src/ui/icons";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { useI18n } from "@/src/i18n";
import { placeName } from "@/src/utils/places";
import { useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, radius, shadow, type } from "@/src/theme/tokens";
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
  country?: string | null;
  initials: string | null;
  is_verified: boolean;
  trusted_by_mandivista: boolean;
  featured: boolean;
  mutual_contacts: number;
  mutual_initials?: string[];
  commodities: BusinessCommodity[];
};

/** A business abroad has no Indian state, so the country stands in its place. */
const foreignPlace = (country?: string | null) => (country && country !== "India" ? country : null);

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
  const styles = useScaledStyles(baseStyles);
  const { lang } = useI18n();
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
            <View style={[styles.tick, styles.tickGold]}>
              <Feather name="award" size={9} color={colors.onBrand} />
            </View>
          ) : business.is_verified ? (
            <View style={styles.tick}>
              <Feather name="check" size={9} color={colors.onBrand} />
            </View>
          ) : null}
        </View>
        <View style={styles.metaRow}>
          {/* The business type is short and identifying, so it never gives way;
              a long city name truncates instead. */}
          <Text style={styles.metaType} numberOfLines={1}>
            {business.business_type_labels[0] ?? ""}
          </Text>
          <Text style={styles.metaDot}>•</Text>
          <Feather name="map-pin" size={9} color={colors.textSecondary} />
          <Text style={styles.metaText} numberOfLines={1}>
            {[placeName(business.city, lang), placeName(business.state, lang) || foreignPlace(business.country)]
              .filter(Boolean)
              .join(", ")}
          </Text>
        </View>
        <View style={styles.tagRow}>
          {business.commodities.slice(0, 3).map((commodity) => (
            <View key={commodity.id} style={styles.tag}>
              <Text style={styles.tagText} numberOfLines={1}>
                {commodity.name.split(" (")[0]}
              </Text>
            </View>
          ))}
        </View>
        {business.mutual_contacts > 0 ? (
          <View style={styles.mutualInline}>
            <MutualAvatars count={business.mutual_contacts} initials={business.mutual_initials} size={19} />
            <Text style={styles.mutualText} numberOfLines={1}>
              {business.mutual_contacts} {mutualLabel}
            </Text>
          </View>
        ) : null}
      </View>

      <Feather name="chevron-right" size={16} color={colors.text} />
    </Pressable>
  );
}

/** Compact vertical card for horizontal sliders (Featured, Related businesses). */
export const TILE_WIDTH = 236;

export function BusinessTile({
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
  const styles = useScaledStyles(baseStyles);
  const { lang } = useI18n();
  return (
    <Pressable
      testID={`business-tile-${business.id}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, styles.tile, pressed && styles.pressed]}
    >
      <View style={styles.tileTop}>
        <View style={[styles.logo, featured && styles.logoFeatured]}>
          <Text style={[styles.logoText, featured && styles.logoTextFeatured]}>
            {business.initials ?? "MV"}
          </Text>
        </View>
        <View style={styles.businessBody}>
          <View style={styles.nameRow}>
            <Text style={styles.businessName} numberOfLines={2}>
              {business.business_name}
            </Text>
            {business.trusted_by_mandivista ? (
              <View style={[styles.tick, styles.tickGold]}>
                <Feather name="award" size={9} color={colors.onBrand} />
              </View>
            ) : business.is_verified ? (
              <View style={styles.tick}>
                <Feather name="check" size={9} color={colors.onBrand} />
              </View>
            ) : null}
          </View>
          <Text style={styles.metaText} numberOfLines={1}>
            {business.business_type_labels[0] ?? ""}
          </Text>
        </View>
      </View>
      <View style={styles.metaRow}>
        <Feather name="map-pin" size={10} color={colors.textSecondary} />
        <Text style={styles.metaText} numberOfLines={1}>
          {[placeName(business.city, lang), placeName(business.state, lang) || foreignPlace(business.country)]
              .filter(Boolean)
              .join(", ")}
        </Text>
      </View>
      <View style={styles.tagRow}>
        {business.commodities.slice(0, 3).map((commodity) => (
          <View key={commodity.id} style={styles.tag}>
            <Text style={styles.tagText} numberOfLines={1}>
              {commodity.name.split(" (")[0]}
            </Text>
          </View>
        ))}
      </View>
      {business.mutual_contacts > 0 ? (
        <View style={styles.tileFoot}>
          <MutualAvatars count={business.mutual_contacts} initials={business.mutual_initials} size={19} />
          <Text style={styles.mutualText} numberOfLines={1}>
            {business.mutual_contacts} {mutualLabel}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const baseStyles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    ...shadow.card,
  },
  pressed: { backgroundColor: colors.surface },
  businessCard: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, paddingHorizontal: 10 },
  logo: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.brandTint,
    alignItems: "center",
    justifyContent: "center",
  },
  logoFeatured: { backgroundColor: colors.goldTint },
  logoText: { ...type.h3, fontFamily: fonts.extrabold, fontSize: 15.5, lineHeight: 21, color: colors.brand },
  logoTextFeatured: { color: colors.goldInk },
  businessBody: { flex: 1, minWidth: 0, gap: 3 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  businessName: { ...type.h3, fontSize: 11.5, lineHeight: 16, color: colors.text, flexShrink: 1 },
  tick: {
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: colors.brandLight,
    alignItems: "center",
    justifyContent: "center",
  },
  tickGold: { backgroundColor: colors.gold },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  metaType: { ...type.caption, fontSize: 10, lineHeight: 14, color: colors.textSecondary, flexShrink: 0 },
  metaDot: { ...type.caption, fontSize: 10, lineHeight: 14, color: colors.textSecondary },
  metaText: { ...type.caption, fontSize: 10, lineHeight: 14, color: colors.textSecondary, flexShrink: 1 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  tag: { backgroundColor: "#E8F6E8", borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 2 },
  tagText: { ...type.tiny, fontFamily: fonts.medium, fontSize: 10, lineHeight: 14, color: colors.upInk },
  mutualInline: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 5 },
  tile: { width: TILE_WIDTH, padding: 10, gap: 7 },
  tileTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  tileFoot: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 7, borderTopWidth: 1, borderTopColor: colors.divider },
  mutualText: { ...type.caption, fontSize: 10, lineHeight: 14, color: colors.textSecondary },
});
