import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AdminShell, Panel, adminStyles } from "@/src/components/AdminShell";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

type Offer = {
  id: string; title: string; code: string | null; kind: "percent" | "flat"; value: number;
  applies_to: "monthly" | "yearly" | "both"; ends_at: string | null; max_uses: number | null;
  used: number; active: boolean; live: boolean;
};

const EMPTY = { title: "", code: "", kind: "percent" as "percent" | "flat", value: "", applies_to: "both" as "monthly" | "yearly" | "both", ends: "", max_uses: "" };

function Chip({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={[s.chip, on && s.chipOn]}>
      <Text style={[s.chipText, on && s.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={s.field}>
      <Text style={adminStyles.headText}>{label}</Text>
      {children}
    </View>
  );
}

export default function AdminPricing() {
  const toast = useToast();
  const [data, setData] = useState<any>(null);
  const [price, setPrice] = useState({ monthly: "", yearly: "", trial_days: "" });
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const apply = (d: any) => {
    setData(d);
    setPrice({ monthly: String(d.pricing.monthly), yearly: String(d.pricing.yearly), trial_days: String(d.pricing.trial_days) });
  };
  const load = useCallback(() => {
    api("/admin/pricing", { auth: true }).then(apply).catch(() => toast.show("Could not load pricing", "error"));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load]);

  const run = async (fn: () => Promise<any>, ok: string) => {
    setBusy(true);
    try {
      apply(await fn());
      toast.show(ok, "success");
      return true;
    } catch (e: any) {
      toast.show(e?.message ?? "Could not save", "error");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const savePrices = () =>
    run(() => api("/admin/pricing", { method: "PUT", auth: true, body: {
      monthly: Number(price.monthly), yearly: Number(price.yearly), trial_days: Number(price.trial_days) } }), "Prices saved. The app shows them straight away.");

  const saveOffer = async () => {
    const body = {
      title: form.title.trim(), code: form.code.trim() || null, kind: form.kind, value: Number(form.value),
      applies_to: form.applies_to, ends_at: form.ends ? new Date(`${form.ends}T23:59:59`).toISOString() : null,
      max_uses: form.max_uses ? Number(form.max_uses) : null, active: true,
    };
    const ok = await run(
      () => api(editing ? `/admin/offers/${editing}` : "/admin/offers", { method: editing ? "PUT" : "POST", auth: true, body }),
      editing ? "Offer updated" : "Offer created");
    if (ok) { setForm(EMPTY); setEditing(null); }
  };

  const edit = (o: Offer) => {
    setEditing(o.id);
    setForm({ title: o.title, code: o.code ?? "", kind: o.kind, value: String(o.value), applies_to: o.applies_to,
      ends: o.ends_at ? o.ends_at.slice(0, 10) : "", max_uses: o.max_uses ? String(o.max_uses) : "" });
  };

  const toggle = (o: Offer) =>
    run(() => api(`/admin/offers/${o.id}`, { method: "PUT", auth: true, body: {
      title: o.title, code: o.code, kind: o.kind, value: o.value, applies_to: o.applies_to,
      ends_at: o.ends_at, max_uses: o.max_uses, active: !o.active } }), o.active ? "Offer paused" : "Offer switched on");

  const remove = (o: Offer) => run(() => api(`/admin/offers/${o.id}`, { method: "DELETE", auth: true }), "Offer deleted");

  const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

  return (
    <AdminShell testID="admin-pricing" title="Plans & Pricing" subtitle="Change prices, run offers and coupon codes. No code change needed.">
      {!data ? null : (
        <>
          <Panel testID="pricing-prices" title="Pro plan price">
            <View style={s.row}>
              <Field label="Monthly (₹)">
                <TextInput testID="price-monthly" keyboardType="number-pad" value={price.monthly} onChangeText={(v) => setPrice({ ...price, monthly: v })} style={s.input} />
              </Field>
              <Field label="Yearly (₹)">
                <TextInput testID="price-yearly" keyboardType="number-pad" value={price.yearly} onChangeText={(v) => setPrice({ ...price, yearly: v })} style={s.input} />
              </Field>
              <Field label="Free trial (days)">
                <TextInput testID="price-trial" keyboardType="number-pad" value={price.trial_days} onChangeText={(v) => setPrice({ ...price, trial_days: v })} style={s.input} />
              </Field>
            </View>
            <Pressable testID="price-save" accessibilityRole="button" disabled={busy} onPress={savePrices} style={s.primary}>
              <Text style={s.primaryText}>Save prices</Text>
            </Pressable>
            <Text style={adminStyles.note}>
              What users pay right now: monthly {inr(data.preview.monthly.final_price)}
              {data.preview.monthly.discount ? ` (was ${inr(data.preview.monthly.list_price)})` : ""}, yearly {inr(data.preview.yearly.final_price)}
              {data.preview.yearly.discount ? ` (was ${inr(data.preview.yearly.list_price)})` : ""}. People already subscribed keep the price they signed up at.
            </Text>
          </Panel>

          <Panel testID="pricing-offers" title="Offers & coupon codes">
            {data.offers.length === 0 ? <Text style={adminStyles.note}>No offers yet. Add one below.</Text> : null}
            {data.offers.map((o: Offer) => (
              <View key={o.id} testID={`offer-${o.id}`} style={[adminStyles.row, adminStyles.rowBorder]}>
                <View style={s.offerMain}>
                  <Text style={s.offerTitle}>{o.title}</Text>
                  <Text style={adminStyles.mutedText}>
                    {o.kind === "percent" ? `${o.value}% off` : `₹${o.value} off`} · {o.applies_to === "both" ? "monthly & yearly" : o.applies_to}
                    {o.code ? ` · code ${o.code}` : " · applies automatically"}
                    {o.ends_at ? ` · ends ${o.ends_at.slice(0, 10)}` : ""}
                    {o.max_uses ? ` · used ${o.used}/${o.max_uses}` : o.used ? ` · used ${o.used}` : ""}
                  </Text>
                </View>
                <View style={[adminStyles.pill, { backgroundColor: o.live ? colors.upTint : colors.surfaceMuted }]}>
                  <Text style={[adminStyles.pillText, { color: o.live ? colors.upInk : colors.textMuted }]}>{o.live ? "Live" : o.active ? "Not live" : "Paused"}</Text>
                </View>
                <Pressable testID={`offer-edit-${o.id}`} onPress={() => edit(o)}><Text style={s.link}>Edit</Text></Pressable>
                <Pressable testID={`offer-toggle-${o.id}`} onPress={() => toggle(o)}><Text style={s.link}>{o.active ? "Pause" : "Start"}</Text></Pressable>
                <Pressable testID={`offer-delete-${o.id}`} onPress={() => remove(o)}><Text style={[s.link, { color: colors.downInk }]}>Delete</Text></Pressable>
              </View>
            ))}

            <Text style={s.formTitle}>{editing ? "Edit offer" : "New offer"}</Text>
            <View style={s.row}>
              <Field label="Name shown to users">
                <TextInput testID="offer-title" value={form.title} onChangeText={(v) => setForm({ ...form, title: v })} placeholderTextColor={colors.textMuted} placeholder="Launch offer" style={s.input} />
              </Field>
              <Field label="Coupon code (empty = automatic)">
                <TextInput testID="offer-code" autoCapitalize="characters" value={form.code} onChangeText={(v) => setForm({ ...form, code: v.toUpperCase() })} placeholderTextColor={colors.textMuted} placeholder="LAUNCH30" style={s.input} />
              </Field>
            </View>
            <View style={s.row}>
              <Field label="Discount">
                <View style={s.chips}>
                  <Chip testID="offer-kind-percent" label="% off" on={form.kind === "percent"} onPress={() => setForm({ ...form, kind: "percent" })} />
                  <Chip testID="offer-kind-flat" label="₹ off" on={form.kind === "flat"} onPress={() => setForm({ ...form, kind: "flat" })} />
                  <TextInput testID="offer-value" keyboardType="number-pad" value={form.value} onChangeText={(v) => setForm({ ...form, value: v })} placeholderTextColor={colors.textMuted} placeholder={form.kind === "percent" ? "30" : "100"} style={[s.input, { width: 80 }]} />
                </View>
              </Field>
              <Field label="Applies to">
                <View style={s.chips}>
                  {(["both", "monthly", "yearly"] as const).map((k) => (
                    <Chip key={k} testID={`offer-applies-${k}`} label={k === "both" ? "Both" : k === "monthly" ? "Monthly" : "Yearly"} on={form.applies_to === k} onPress={() => setForm({ ...form, applies_to: k })} />
                  ))}
                </View>
              </Field>
            </View>
            <View style={s.row}>
              <Field label="Last day (YYYY-MM-DD, optional)">
                <TextInput testID="offer-ends" value={form.ends} onChangeText={(v) => setForm({ ...form, ends: v })} placeholderTextColor={colors.textMuted} placeholder="2027-01-31" style={s.input} />
              </Field>
              <Field label="Max uses (optional)">
                <TextInput testID="offer-max" keyboardType="number-pad" value={form.max_uses} onChangeText={(v) => setForm({ ...form, max_uses: v })} placeholderTextColor={colors.textMuted} placeholder="100" style={s.input} />
              </Field>
            </View>
            <View style={s.row}>
              <Pressable testID="offer-save" accessibilityRole="button" disabled={busy || !form.title || !form.value} onPress={saveOffer} style={[s.primary, (!form.title || !form.value) && { opacity: 0.5 }]}>
                <Text style={s.primaryText}>{editing ? "Save offer" : "Create offer"}</Text>
              </Pressable>
              {editing ? <Pressable onPress={() => { setEditing(null); setForm(EMPTY); }}><Text style={s.link}>Cancel</Text></Pressable> : null}
            </View>
            <Text style={adminStyles.note}>
              An automatic offer (no code) shows to everyone as a crossed-out price. A coupon is typed in by the user on the plans screen. The server checks every code and works out the final price.
            </Text>
          </Panel>
        </>
      )}
    </AdminShell>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, alignItems: "flex-end" },
  field: { gap: 4, minWidth: 140, flexGrow: 1 },
  input: { minHeight: 40, borderWidth: 1, borderColor: colors.divider, borderRadius: radius.sm, paddingHorizontal: 10, fontFamily: fonts.medium, fontSize: 13, color: colors.text, backgroundColor: colors.surfaceCard },
  primary: { alignSelf: "flex-start", backgroundColor: colors.brand, borderRadius: radius.sm, paddingHorizontal: 16, minHeight: 40, alignItems: "center", justifyContent: "center" },
  primaryText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.onBrand },
  chips: { flexDirection: "row", gap: 6, alignItems: "center", flexWrap: "wrap" },
  chip: { borderRadius: radius.pill, borderWidth: 1, borderColor: colors.divider, paddingHorizontal: 12, paddingVertical: 8 },
  chipOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textSecondary },
  chipTextOn: { color: colors.onBrand },
  offerMain: { flex: 1, gap: 2, minWidth: 160 },
  offerTitle: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  link: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
  formTitle: { fontFamily: fonts.bold, fontSize: 13, color: colors.text, marginTop: spacing.md },
});
