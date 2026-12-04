import { Feather } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

export function SelectChip({
  label,
  sublabel,
  selected,
  onPress,
  testID,
  icon,
}: {
  label: string;
  sublabel?: string;
  selected: boolean;
  onPress: () => void;
  testID: string;
  icon?: keyof typeof Feather.glyphMap;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipSelected,
        pressed && styles.pressed,
      ]}
    >
      {icon ? (
        <Feather
          name={icon}
          size={16}
          color={selected ? colors.brand : colors.textSecondary}
          style={styles.icon}
        />
      ) : null}
      <View style={styles.textWrap}>
        <Text style={[styles.label, selected && styles.labelSelected]} numberOfLines={1}>
          {label}
        </Text>
        {sublabel ? (
          <Text style={styles.sublabel} numberOfLines={1}>
            {sublabel}
          </Text>
        ) : null}
      </View>
      {selected ? <Feather name="check" size={16} color={colors.brand} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
    gap: spacing.sm,
  },
  chipSelected: { borderColor: colors.brand, backgroundColor: colors.brandTint },
  pressed: { opacity: 0.85 },
  icon: { marginRight: spacing.xs },
  textWrap: { flex: 1 },
  label: { fontFamily: fonts.semibold, fontSize: 15.5, lineHeight: 21, color: colors.text },
  labelSelected: { color: colors.brand },
  sublabel: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textMuted, marginTop: 2 },
});
