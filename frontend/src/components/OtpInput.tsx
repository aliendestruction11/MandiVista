import React, { useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { useScaledStyles } from "@/src/theme/scale";
import { colors, control, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

const LENGTH = 6;

export function OtpInput({
  value,
  onChange,
  onComplete,
  hasError,
  testID,
}: {
  value: string;
  onChange: (next: string) => void;
  onComplete?: (code: string) => void;
  hasError?: boolean;
  testID: string;
}) {
  const styles = useScaledStyles(baseStyles);
  const inputRef = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  // autoFocus is lost on some devices while the screen is still sliding in, so focus
  // again once it has settled: the keyboard is up and the first box is live.
  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 450);
    return () => clearTimeout(timer);
  }, []);

  const handleChange = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, LENGTH);
    onChange(digits);
    if (digits.length === LENGTH) onComplete?.(digits);
  };

  return (
    <Pressable
      testID={testID}
      onPress={() => inputRef.current?.focus()}
      style={styles.row}
      accessibilityLabel="Enter the 6 digit verification code"
    >
      {Array.from({ length: LENGTH }).map((_, index) => {
        const char = value[index] ?? "";
        const isActive = focused && index === Math.min(value.length, LENGTH - 1);
        return (
          <View
            key={index}
            testID={`${testID}-cell-${index}`}
            style={[
              styles.cell,
              char ? styles.cellFilled : null,
              isActive ? styles.cellActive : null,
              hasError ? styles.cellError : null,
            ]}
          >
            <Text style={styles.digit}>{char}</Text>
          </View>
        );
      })}

      <TextInput
        ref={inputRef}
        testID={`${testID}-field`}
        value={value}
        onChangeText={handleChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        maxLength={LENGTH}
        autoFocus
        caretHidden
        textContentType={Platform.OS === "ios" ? "oneTimeCode" : undefined}
        autoComplete={Platform.OS === "android" ? "sms-otp" : "one-time-code"}
        style={styles.hiddenInput}
      />
    </Pressable>
  );
}

const baseStyles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between", width: "100%" },
  cell: {
    flex: 1,
    marginHorizontal: spacing.xs,
    height: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  cellFilled: { borderColor: colors.borderStrong },
  cellActive: { borderColor: colors.brand, borderWidth: 2 },
  cellError: { borderColor: colors.error, backgroundColor: colors.errorTint },
  digit: { fontFamily: fonts.bold, fontSize: 17.5, lineHeight: 24, color: colors.text },
  hiddenInput: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0,
    fontSize: 10, lineHeight: 14,
  },
});
