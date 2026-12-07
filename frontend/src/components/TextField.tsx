import React from "react";
import { StyleSheet, TextInput, TextInputProps, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { useScaledStyles } from "@/src/theme/scale";
import { colors, control, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

type Props = TextInputProps & {
  label: string;
  testID: string;
  errorText?: string | null;
};

export function TextField({ label, testID, errorText, style, ...rest }: Props) {
  const styles = useScaledStyles(baseStyles);
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.field, errorText ? styles.fieldError : null]}>
        <TextInput
          testID={testID}
          placeholderTextColor={colors.textMuted}
          style={[styles.input, style]}
          {...rest}
        />
      </View>
      {errorText ? (
        <Text testID={`${testID}-error`} style={styles.error}>
          {errorText}
        </Text>
      ) : null}
    </View>
  );
}

const baseStyles = StyleSheet.create({
  wrap: { width: "100%" },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 11.5, lineHeight: 16,
    color: colors.text,
    marginBottom: 6,
  },
  field: {
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
    paddingHorizontal: spacing.lg,
    justifyContent: "center",
    ...shadow.card,
  },
  fieldError: { borderColor: colors.error },
  input: {
    fontFamily: fonts.medium,
    fontSize: 13.5, lineHeight: 18,
    color: colors.text,
    padding: 0,
  },
  error: {
    fontFamily: fonts.medium,
    fontSize: 11.5, lineHeight: 16,
    color: colors.error,
    marginTop: spacing.xs,
  },
});
