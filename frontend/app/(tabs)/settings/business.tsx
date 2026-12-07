import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { PickerField } from "@/src/components/PickerField";
import { SelectChip } from "@/src/components/SelectChip";
import { SettingsCard, SettingsNote, SettingsShell } from "@/src/components/SettingsShell";
import { TextField } from "@/src/components/TextField";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

type BusinessPayload = {
  business_name?: string;
  business_types?: string[];
  city?: string;
  state?: string;
  address?: string;
  business_since?: number | string | null;
  overview?: string;
  primary_contact_name?: string;
  gst_number?: string;
  iec_number?: string;
};

/** Reference endpoints return their rows under a named key or a generic `items`. */
type ReferenceList = {
  business_types?: { key: string; label: string }[];
  states?: string[];
  items?: any[];
};

export default function BusinessInformationScreen() {
  const toast = useToast();
  const { t } = useI18n();

  const [data, setData] = useState<any>(null);
  const [types, setTypes] = useState<any[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [form, setForm] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [business, typeList, stateList] = await Promise.all([
        api<BusinessPayload>("/profile/business", { auth: true }),
        api<ReferenceList>("/reference/business-types", { auth: false }),
        api<ReferenceList>("/reference/states", { auth: false }),
      ]);
      setData(business);
      setTypes(typeList.business_types ?? typeList.items ?? []);
      setStates(stateList.states ?? stateList.items ?? []);
      setForm({
        business_name: business.business_name ?? "",
        business_types: business.business_types ?? [],
        city: business.city ?? "",
        state: business.state ?? "",
        address: business.address ?? "",
        business_since: business.business_since ? String(business.business_since) : "",
        overview: business.overview ?? "",
        primary_contact_name: business.primary_contact_name ?? "",
        gst_number: business.gst_number ?? "",
        iec_number: business.iec_number ?? "",
      });
    } catch {
      toast.show(t("common.error"), "error");
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);

  const set = (key: string, value: any) => setForm((prev: any) => ({ ...prev, [key]: value }));

  const toggleType = (key: string) => {
    const current: string[] = form.business_types ?? [];
    set("business_types", current.includes(key) ? current.filter((k) => k !== key) : [...current, key]);
  };

  const save = async () => {
    if (!form.business_name?.trim()) {
      toast.show(t("settings.businessName") + " — " + t("common.required"), "error");
      return;
    }
    if (!form.business_types?.length) {
      toast.show("Select at least one business type", "error");
      return;
    }
    setSaving(true);
    try {
      const result = await api<{ gst_review_started?: boolean }>("/profile/business", {
        method: "PATCH",
        auth: true,
        body: {
          business_name: form.business_name.trim(),
          business_types: form.business_types,
          city: form.city?.trim() || undefined,
          state: form.state || undefined,
          address: form.address?.trim() || undefined,
          business_since: form.business_since ? Number(form.business_since) : undefined,
          overview: form.overview?.trim() || undefined,
          primary_contact_name: form.primary_contact_name?.trim() || undefined,
          gst_number: form.gst_number?.trim() || undefined,
          iec_number: form.iec_number?.trim() || undefined,
        },
      });
      toast.show(
        result.gst_review_started ? "Saved — GSTIN sent for verification" : t("profile.saved"),
        "success",
      );
      load();
    } catch (err: any) {
      toast.show(err?.message ?? t("common.error"), "error");
    } finally {
      setSaving(false);
    }
  };

  const status = data?.verification_status;

  return (
    <SettingsShell
      testID="settings-business"
      title={t("settings.businessTitle")}
      subtitle={t("profile.businessSub")}
      loading={loading}
      keyboardAware
      footer={<AppButton testID="business-save" label={t("profile.save")} loading={saving} onPress={save} />}
    >
      <View testID="business-status" style={[styles.statusPill, status === "verified" ? styles.statusVerified : styles.statusPending]}>
        <Text style={[styles.statusText, status === "verified" ? styles.statusTextVerified : styles.statusTextPending]}>
          {status === "verified" ? "Verified business" : "Verification pending"}
        </Text>
      </View>

      <SettingsCard>
        <TextField
          testID="business-name-input"
          label={t("settings.businessName")}
          value={form.business_name}
          onChangeText={(v) => set("business_name", v)}
        />
        <Text style={styles.label}>{t("settings.businessTypes")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {types.map((type: any) => (
            <SelectChip
              key={type.key}
              testID={`business-type-${type.key}`}
              label={type.label}
              icon={type.icon}
              selected={(form.business_types ?? []).includes(type.key)}
              onPress={() => toggleType(type.key)}
            />
          ))}
        </ScrollView>
        <TextField
          testID="business-contact-input"
          label={t("settings.contactName")}
          value={form.primary_contact_name}
          onChangeText={(v) => set("primary_contact_name", v)}
        />
      </SettingsCard>

      <SettingsCard title="Location">
        <TextField testID="business-city-input" label={t("settings.city")} value={form.city} onChangeText={(v) => set("city", v)} />
        <PickerField
          testID="business-state-picker"
          label={t("settings.state")}
          placeholder="Select state"
          value={form.state}
          options={states}
          onSelect={(v) => set("state", v)}
          searchPlaceholder="Search state"
        />
        <TextField
          testID="business-address-input"
          label={t("settings.address")}
          value={form.address}
          onChangeText={(v) => set("address", v)}
          multiline
        />
      </SettingsCard>

      <SettingsCard title="Business details">
        <TextField
          testID="business-since-input"
          label={t("settings.since")}
          value={form.business_since}
          onChangeText={(v) => set("business_since", v.replace(/[^0-9]/g, "").slice(0, 4))}
          keyboardType="number-pad"
        />
        <TextField
          testID="business-overview-input"
          label={t("settings.overview")}
          value={form.overview}
          onChangeText={(v) => set("overview", v)}
          multiline
        />
        {data?.commodities?.length ? (
          <View style={styles.commodityWrap}>
            <Text style={styles.label}>Commodities you deal in</Text>
            <View style={styles.tagRow}>
              {data.commodities.map((c: any) => (
                <View key={c.id} style={styles.tag}>
                  <Text style={styles.tagText}>{c.name}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </SettingsCard>

      <SettingsCard title="Compliance">
        <TextField
          testID="business-gst-input"
          label={t("settings.gst")}
          value={form.gst_number}
          onChangeText={(v) => set("gst_number", v.toUpperCase())}
          autoCapitalize="characters"
        />
        <TextField
          testID="business-iec-input"
          label={t("settings.iec")}
          value={form.iec_number}
          onChangeText={(v) => set("iec_number", v)}
        />
        <SettingsNote testID="business-gst-note" text={t("settings.gstNote")} />
        <SettingsNote text="Only you see your GSTIN in full. Other traders always see it masked." />
      </SettingsCard>
    </SettingsShell>
  );
}

const styles = StyleSheet.create({
  statusPill: { alignSelf: "flex-start", borderRadius: radius.pill, paddingVertical: 5, paddingHorizontal: spacing.md },
  statusVerified: { backgroundColor: colors.brandTint },
  statusPending: { backgroundColor: colors.goldTint },
  statusText: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16 },
  statusTextVerified: { color: colors.brand },
  statusTextPending: { color: colors.gold },
  label: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  chipRow: { gap: spacing.sm, paddingVertical: 2 },
  commodityWrap: { gap: spacing.sm },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: { backgroundColor: colors.surfaceMuted, borderRadius: radius.sm, paddingVertical: 4, paddingHorizontal: 8 },
  tagText: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
});
