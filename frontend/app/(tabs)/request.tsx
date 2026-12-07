import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { AppHeader } from "@/src/components/AppHeader";
import { useToast } from "@/src/components/Toast";
import { useAuth } from "@/src/context/AuthContext";
import { useI18n } from "@/src/i18n";
import { ScalePage, useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";
import { Feather } from "@/src/ui/icons";

type Kind = "brokerage" | "find_contact";

const SIDES = [
  ["buy", "Buy"],
  ["sell", "Sell"],
  ["both", "Both"],
] as const;
const UNITS = [
  ["quintal", "Quintal"],
  ["ton", "Ton"],
  ["bags", "Bags"],
] as const;
const TIMELINES = [
  ["urgent", "Urgent"],
  ["this_week", "This week"],
  ["flexible", "Flexible"],
] as const;
const BEST_TIMES = [
  ["anytime", "Any time"],
  ["morning", "Morning"],
  ["afternoon", "Afternoon"],
  ["evening", "Evening"],
] as const;

export default function RequestPage() {
  return (
    <ScalePage page="connect">
      <RequestForm />
    </ScalePage>
  );
}

function Choice<T extends string>({
  value,
  options,
  onChange,
  testID,
}: {
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
  testID: string;
}) {
  const styles = useScaledStyles(baseStyles);
  const { p } = useI18n();
  return (
    <View style={styles.choiceRow}>
      {options.map(([key, label]) => {
        const on = key === value;
        return (
          <Pressable
            key={key}
            testID={`${testID}-${key}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(key)}
            style={[styles.choice, on && styles.choiceOn]}
          >
            <Text style={[styles.choiceText, on && styles.choiceTextOn]} numberOfLines={1}>
              {p(label)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  const styles = useScaledStyles(baseStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {hint ? <Text style={styles.hint}>{`  ${hint}`}</Text> : null}
      </Text>
      {children}
    </View>
  );
}

function RequestForm() {
  const styles = useScaledStyles(baseStyles);
  const router = useRouter();
  const toast = useToast();
  const { p } = useI18n();
  const insets = useSafeAreaInsets();
  const { user, business } = useAuth();
  const params = useLocalSearchParams<{ kind?: string; commodity?: string }>();
  const kind: Kind = params.kind === "find_contact" ? "find_contact" : "brokerage";

  const [side, setSide] = useState<"buy" | "sell" | "both">("both");
  const [commodity, setCommodity] = useState(typeof params.commodity === "string" ? params.commodity : "");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState<"quintal" | "ton" | "bags">("quintal");
  const [location, setLocation] = useState(business?.city ?? "");
  const [price, setPrice] = useState("");
  const [timeline, setTimeline] = useState<"urgent" | "this_week" | "flexible">("flexible");
  const [note, setNote] = useState("");
  const [name, setName] = useState(user?.name ?? "");
  const [mobile, setMobile] = useState((user?.mobile ?? "").replace(/\D/g, "").slice(-10));
  const [bestTime, setBestTime] = useState<"anytime" | "morning" | "afternoon" | "evening">("anytime");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [tried, setTried] = useState(false);

  const errors = useMemo(
    () => ({
      commodity: commodity.trim().length < 2 ? p("Tell us which commodity") : null,
      name: name.trim().length < 2 ? p("Enter your name") : null,
      mobile: !/^\d{10}$/.test(mobile) ? p("Enter a 10-digit mobile number") : null,
    }),
    [commodity, name, mobile, p],
  );
  const invalid = Object.values(errors).some(Boolean);

  const submit = async () => {
    setTried(true);
    if (invalid) return;
    setBusy(true);
    try {
      await api("/requests", {
        method: "POST",
        auth: true,
        body: {
          kind,
          side,
          commodity: commodity.trim(),
          quantity: quantity ? Number(quantity) : null,
          unit,
          location: location.trim(),
          target_price: price ? Number(price) : null,
          timeline,
          note: note.trim(),
          contact_name: name.trim(),
          contact_mobile: mobile,
          best_time: bestTime,
        },
      });
      setDone(true);
    } catch (err: any) {
      toast.show(err?.message ?? p("Could not send. Please try again."), "error");
    } finally {
      setBusy(false);
    }
  };

  const title = kind === "brokerage" ? p("Brokerage Request") : p("Find Me a Contact");
  const subtitle =
    kind === "brokerage"
      ? p("Tell us what you want to trade. Our team will call you with a match.")
      : p("Tell us who you are looking for. Our team will find the right businesses.");

  if (done) {
    return (
      <View style={styles.root}>
        <AppHeader onBack={() => router.back()} backTestID="request-back" />
        <View testID="request-done" style={styles.doneWrap}>
          <View style={styles.doneIcon}>
            <Feather name="check" size={34} color={colors.onBrand} />
          </View>
          <Text style={styles.doneTitle}>{p("Request received")}</Text>
          <Text style={styles.doneBody}>
            {p("Our team will call you on")} +91 {mobile} {p("soon. You do not need to do anything else.")}
          </Text>
          <AppButton testID="request-done-button" label={p("Back")} onPress={() => router.back()} style={styles.doneButton} />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <AppHeader onBack={() => router.back()} backTestID="request-back" />
      <View style={styles.header}>
        <Text testID="request-title" style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <Field label={p("I want to")}>
            <Choice value={side} options={SIDES} onChange={setSide} testID="request-side" />
          </Field>

          <Field label={p("Commodity")}>
            <TextInput
              testID="request-commodity"
              value={commodity}
              onChangeText={setCommodity}
              placeholder={p("e.g. Jeera, Dhaniya")}
              placeholderTextColor={colors.textMuted}
              style={[styles.input, tried && errors.commodity ? styles.inputError : null]}
            />
            {tried && errors.commodity ? <Text style={styles.error}>{errors.commodity}</Text> : null}
          </Field>

          <Field label={p("Quantity")} hint={p("optional")}>
            <View style={styles.qtyRow}>
              <TextInput
                testID="request-quantity"
                value={quantity}
                onChangeText={(v) => setQuantity(v.replace(/[^0-9.]/g, ""))}
                placeholder="0"
                keyboardType="decimal-pad"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, styles.qtyInput]}
              />
              <Choice value={unit} options={UNITS} onChange={setUnit} testID="request-unit" />
            </View>
          </Field>

          <Field label={p("Location")} hint={p("mandi or city")}>
            <TextInput
              testID="request-location"
              value={location}
              onChangeText={setLocation}
              placeholder={p("e.g. Unjha, Kota")}
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
          </Field>

          <Field label={p("Target price")} hint={p("₹ per quintal, optional")}>
            <TextInput
              testID="request-price"
              value={price}
              onChangeText={(v) => setPrice(v.replace(/[^0-9.]/g, ""))}
              placeholder="0"
              keyboardType="decimal-pad"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
          </Field>

          <Field label={p("When do you need it?")}>
            <Choice value={timeline} options={TIMELINES} onChange={setTimeline} testID="request-timeline" />
          </Field>

          <Field label={p("Anything else?")} hint={p("optional")}>
            <TextInput
              testID="request-note"
              value={note}
              onChangeText={setNote}
              placeholder={p("Grade, packing, payment terms…")}
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={500}
              style={[styles.input, styles.noteInput]}
            />
          </Field>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{p("How can we reach you?")}</Text>
          <Field label={p("Your name")}>
            <TextInput
              testID="request-name"
              value={name}
              onChangeText={setName}
              placeholderTextColor={colors.textMuted}
              style={[styles.input, tried && errors.name ? styles.inputError : null]}
            />
            {tried && errors.name ? <Text style={styles.error}>{errors.name}</Text> : null}
          </Field>
          <Field label={p("Mobile number")}>
            <View style={[styles.phoneRow, tried && errors.mobile ? styles.inputError : null]}>
              <Text style={styles.phonePrefix}>+91</Text>
              <TextInput
                testID="request-mobile"
                value={mobile}
                onChangeText={(v) => setMobile(v.replace(/\D/g, "").slice(0, 10))}
                keyboardType="number-pad"
                placeholderTextColor={colors.textMuted}
                style={styles.phoneInput}
              />
            </View>
            {tried && errors.mobile ? <Text style={styles.error}>{errors.mobile}</Text> : null}
          </Field>
          <Field label={p("Best time to call")}>
            <View style={styles.wrapRow}>
              {BEST_TIMES.map(([key, label]) => {
                const on = key === bestTime;
                return (
                  <Pressable
                    key={key}
                    testID={`request-time-${key}`}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => setBestTime(key)}
                    style={[styles.choice, styles.choiceWrap, on && styles.choiceOn]}
                  >
                    <Text style={[styles.choiceText, on && styles.choiceTextOn]}>{p(label)}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Field>
        </View>

        <View style={styles.privacy}>
          <Feather name="lock" size={14} color={colors.brand} />
          <Text style={styles.privacyText}>
            {p("Only the MandiVista team sees this request. It is never shown to other traders.")}
          </Text>
        </View>

        <AppButton
          testID="request-submit"
          label={p("Send Request")}
          trailingIcon="arrow-right"
          loading={busy}
          onPress={submit}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: {
    backgroundColor: colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.md,
  },
  title: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 26, color: colors.text },
  subtitle: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  content: { padding: spacing.sm, gap: spacing.sm },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    padding: spacing.md,
    gap: spacing.md,
    ...shadow.card,
  },
  cardTitle: { fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 21, color: colors.text },
  field: { gap: 6 },
  label: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.text },
  hint: { fontFamily: fonts.regular, fontSize: 10, lineHeight: 14, color: colors.textMuted },
  input: {
    minHeight: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontFamily: fonts.medium,
    fontSize: 13.5,
    lineHeight: 18,
    color: colors.text,
  },
  inputError: { borderColor: colors.error },
  noteInput: { minHeight: 70, textAlignVertical: "top" },
  qtyRow: { gap: 8 },
  qtyInput: { alignSelf: "stretch" },
  choiceRow: { flexDirection: "row", gap: 6 },
  wrapRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  choice: {
    flex: 1,
    minHeight: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  choiceWrap: { flexGrow: 0, flexBasis: "auto", paddingHorizontal: 14 },
  choiceOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  choiceText: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.text },
  choiceTextOn: { color: colors.onBrand },
  phoneRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    gap: 8,
  },
  phonePrefix: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
  phoneInput: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 18, color: colors.text, paddingVertical: 8 },
  error: { fontFamily: fonts.medium, fontSize: 10, lineHeight: 14, color: colors.error },
  privacy: { flexDirection: "row", gap: 8, alignItems: "center", paddingHorizontal: 4 },
  privacyText: { flex: 1, fontFamily: fonts.regular, fontSize: 10, lineHeight: 14, color: colors.textSecondary },
  doneWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 10 },
  doneIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  doneTitle: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 26, color: colors.text },
  doneBody: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary, textAlign: "center" },
  doneButton: { alignSelf: "stretch", marginTop: 12 },
});
