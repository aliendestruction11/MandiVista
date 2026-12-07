import { Feather } from "@/src/ui/icons";
import * as Haptics from "expo-haptics";
import React from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, View, ViewStyle } from "react-native";
import { Text } from "@/src/ui/Text";

import { useScaledStyles } from "@/src/theme/scale";
import { colors, control, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

type Props = {
  label: string;
  onPress: () => void;
  testID: string;
  variant?: "primary" | "outline" | "ghost";
  loading?: boolean;
  disabled?: boolean;
  trailingIcon?: keyof typeof Feather.glyphMap | null;
  leadingIcon?: keyof typeof Feather.glyphMap | null;
  style?: ViewStyle;
};

export function AppButton({
  label,
  onPress,
  testID,
  variant = "primary",
  loading = false,
  disabled = false,
  trailingIcon = null,
  leadingIcon = null,
  style,
}: Props) {
  const styles = useScaledStyles(baseStyles);
  const isDisabled = disabled || loading;
  const isPrimary = variant === "primary";

  const handlePress = () => {
    if (isDisabled) return;
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  const textColor = isPrimary ? colors.onBrand : variant === "ghost" ? colors.textSecondary : colors.brand;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.base,
        isPrimary && styles.primary,
        variant === "outline" && styles.outline,
        variant === "ghost" && styles.ghost,
        isPrimary && !isDisabled && shadow.button,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <View style={styles.content}>
          {leadingIcon ? (
            <Feather name={leadingIcon} size={15} color={textColor} style={styles.leading} />
          ) : null}
          <Text
            style={[styles.label, { color: textColor }, trailingIcon ? styles.labelWithTrailing : null]}
            numberOfLines={1}
          >
            {label}
          </Text>
          {trailingIcon ? (
            <Feather name={trailingIcon} size={15} color={textColor} style={styles.trailing} />
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const baseStyles = StyleSheet.create({
  base: {
    height: control.primaryButtonHeight,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  primary: { backgroundColor: colors.brand },
  outline: {
    backgroundColor: colors.surfaceCard,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ghost: { backgroundColor: "transparent", height: control.secondaryButtonHeight },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  content: { flexDirection: "row", alignItems: "center", justifyContent: "center", width: "100%" },
  label: { fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 18, letterSpacing: -0.1 },
  labelWithTrailing: { flex: 1, textAlign: "center" },
  leading: { marginRight: 6 },
  trailing: { marginLeft: 6 },
});
