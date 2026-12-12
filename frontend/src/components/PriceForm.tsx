import React, { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { adminStyles } from "@/src/components/AdminShell";
import { AppButton } from "@/src/components/AppButton";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

export type PriceFields = {
  market_name: string;
  state: string;
  observed_on: string;
  modal_price: string;
  min_price: string;
  max_price: string;
  arrivals: string;
  note: string;
};

export const EMPTY_PRICE: PriceFields = {
  market_name: "",
  state: "",
  observed_on: "",
  modal_price: "",
  min_price: "",
  max_price: "",
  arrivals: "",
  note: "",
};

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Only the fields the admin actually filled in are sent, so a blank box never
 *  overwrites a figure that was read correctly. */
export function priceBody(form: PriceFields, only?: (keyof PriceFields)[]) {
  const num = (v: string) => (v.trim() === "" ? undefined : Number(v));
  const text = (v: string) => (v.trim() === "" ? undefined : v.trim());
  const all: Record<string, unknown> = {
    market_name: text(form.market_name),
    state: text(form.state),
    observed_on: text(form.observed_on),
    modal_price: num(form.modal_price),
    min_price: num(form.min_price),
    max_price: num(form.max_price),
    arrivals: num(form.arrivals),
    note: text(form.note),
  };
  const keys = only ?? (Object.keys(all) as (keyof PriceFields)[]);
  const body: Record<string, unknown> = {};
  for (const key of keys) {
    const value = all[key as string];
    if (value !== undefined && !Number.isNaN(value)) body[key as string] = value;
  }
  return body;
}

export function PriceForm({
  form,
  onChange,
  onSubmit,
  onCancel,
  submitLabel,
  busy,
  testID,
  children,
}: {
  form: PriceFields;
  onChange: (next: PriceFields) => void;
  onSubmit: () => void;
  onCancel?: () => void;
  submitLabel: string;
  busy?: boolean;
  testID: string;
  children?: React.ReactNode;
}) {
  const set = (key: keyof PriceFields) => (value: string) => onChange({ ...form, [key]: value });
  return (
    <View testID={testID} style={styles.wrap}>
      {children}
      <View style={styles.row}>
        <Box label="Mandi" value={form.market_name} onChange={set("market_name")} testID={`${testID}-mandi`} />
        <Box label="State" value={form.state} onChange={set("state")} testID={`${testID}-state`} />
      </View>
      <View style={styles.row}>
        <Box label="Date (YYYY-MM-DD)" value={form.observed_on} onChange={set("observed_on")} testID={`${testID}-date`} />
        <Box label="Arrivals (bags)" value={form.arrivals} onChange={set("arrivals")} numeric testID={`${testID}-arrivals`} />
      </View>
      <View style={styles.row}>
        <Box label="Price ₹/Quintal" value={form.modal_price} onChange={set("modal_price")} numeric testID={`${testID}-modal`} />
        <Box label="Lowest (optional)" value={form.min_price} onChange={set("min_price")} numeric testID={`${testID}-min`} />
        <Box label="Highest (optional)" value={form.max_price} onChange={set("max_price")} numeric testID={`${testID}-max`} />
      </View>
      <Box label="Why (kept in the log)" value={form.note} onChange={set("note")} testID={`${testID}-note`} />
      <View style={styles.row}>
        <AppButton testID={`${testID}-save`} label={submitLabel} loading={busy} onPress={onSubmit} />
        {onCancel ? (
          <AppButton testID={`${testID}-cancel`} label="Cancel" variant="outline" onPress={onCancel} />
        ) : null}
      </View>
    </View>
  );
}

function Box({
  label,
  value,
  onChange,
  numeric,
  testID,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  numeric?: boolean;
  testID: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        testID={testID}
        value={value}
        onChangeText={onChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType={numeric ? "numeric" : "default"}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, focused && { borderColor: colors.brand }]}
      />
    </View>
  );
}

export const priceFormStyles = adminStyles;

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm, paddingTop: spacing.sm },
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "flex-end" },
  field: { flexGrow: 1, flexBasis: 150, gap: 4 },
  label: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textSecondary },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.surface,
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.text,
  },
});
