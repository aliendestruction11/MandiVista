import { Feather } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useScaledStyles } from "@/src/theme/scale";
import { colors, control, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

/** Bottom-sheet style single-select used for State (and reusable later). */
export function PickerField({
  label,
  placeholder,
  value,
  options,
  onSelect,
  searchPlaceholder,
  testID,
  errorText,
}: {
  label: string;
  placeholder: string;
  value: string;
  options: string[];
  onSelect: (option: string) => void;
  searchPlaceholder: string;
  testID: string;
  errorText?: string | null;
}) {
  const styles = useScaledStyles(baseStyles);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const insets = useSafeAreaInsets();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((option) => option.toLowerCase().includes(q));
  }, [options, query]);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.field, errorText ? styles.fieldError : null, pressed && styles.pressed]}
      >
        <Text style={[styles.value, !value && styles.placeholder]} numberOfLines={1}>
          {value || placeholder}
        </Text>
        <Feather name="chevron-down" size={20} color={colors.textSecondary} />
      </Pressable>
      {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}

      <Modal
        visible={open}
        animationType="slide"
        transparent
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>{label}</Text>
          <View style={styles.searchRow}>
            <Feather name="search" size={18} color={colors.textMuted} />
            <TextInput
              testID={`${testID}-search`}
              value={query}
              onChangeText={setQuery}
              placeholder={searchPlaceholder}
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
            />
          </View>
          <FlatList
            data={filtered}
            keyExtractor={(item) => item}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            renderItem={({ item }) => (
              <Pressable
                testID={`${testID}-option-${item.replace(/\s+/g, "-").toLowerCase()}`}
                onPress={() => {
                  onSelect(item);
                  setQuery("");
                  setOpen(false);
                }}
                style={({ pressed }) => [styles.option, pressed && styles.pressed]}
              >
                <Text style={[styles.optionText, item === value && styles.optionActive]}>
                  {item}
                </Text>
                {item === value ? <Feather name="check" size={18} color={colors.brand} /> : null}
              </Pressable>
            )}
          />
        </View>
      </Modal>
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
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    ...shadow.card,
  },
  pressed: { opacity: 0.85 },
  fieldError: { borderColor: colors.error },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 11.5, lineHeight: 16,
    color: colors.error,
    marginTop: spacing.sm,
    marginLeft: spacing.xs,
  },
  value: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 18, color: colors.text },
  placeholder: { color: colors.textMuted, fontFamily: fonts.regular },
  backdrop: { flex: 1, backgroundColor: "rgba(11,31,58,0.32)" },
  sheet: {
    backgroundColor: colors.surfaceCard,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    maxHeight: "72%",
  },
  sheetHandle: {
    alignSelf: "center",
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: spacing.md,
  },
  sheetTitle: {
    fontFamily: fonts.bold,
    fontSize: 15.5, lineHeight: 21,
    color: colors.text,
    marginBottom: spacing.md,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  searchInput: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 18, color: colors.text, padding: 0 },
  list: { flexGrow: 0 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 42,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  optionText: { fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 18, color: colors.text },
  optionActive: { color: colors.brand, fontFamily: fonts.semibold },
});
