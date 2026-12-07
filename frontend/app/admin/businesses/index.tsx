import { Feather } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AdminShell, Panel, StatCard, adminStyles } from "@/src/components/AdminShell";
import { AppButton } from "@/src/components/AppButton";
import { PickerField } from "@/src/components/PickerField";
import { SelectChip } from "@/src/components/SelectChip";
import { TextField } from "@/src/components/TextField";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";
import { timeAgo } from "@/src/utils/time";

const TABS = ["all", "unclaimed", "pending", "verified"] as const;

type BizType = { key: string; label: string };

export default function AdminBusinesses() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();

  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const [addOpen, setAddOpen] = useState(false);
  const [states, setStates] = useState<string[]>([]);
  const [types, setTypes] = useState<BizType[]>([]);

  const load = useCallback(async (status: string, q: string) => {
    try {
      const params = new URLSearchParams({ status });
      if (q.trim()) params.append("q", q.trim());
      setData(await api(`/admin/businesses?${params.toString()}`, { auth: true }));
    } catch {
      toast.show("Could not load businesses", "error");
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useFocusEffect(
    useCallback(() => {
      load(tab, query);
    }, [load, tab, query]),
  );

  const openAdd = async () => {
    setAddOpen(true);
    if (!states.length) {
      api<{ states: string[] }>("/reference/states").then((d) => setStates(d.states)).catch(() => {});
    }
    if (!types.length) {
      api<{ business_types: BizType[] }>("/reference/business-types")
        .then((d) => setTypes(d.business_types.map((b) => ({ key: b.key, label: b.label }))))
        .catch(() => {});
    }
  };

  const counts = data?.counts;

  return (
    <AdminShell
      testID="admin-businesses"
      title="Businesses / Traders"
      subtitle="Add directory listings or bulk-import. New records stay Pending & Unclaimed until reviewed."
      actions={
        <View style={styles.headActions}>
          <AppButton testID="biz-import-btn" label="Bulk Import" leadingIcon="upload" variant="outline" onPress={() => router.push("/admin/businesses/import")} />
          <AppButton testID="biz-add-btn" label="Add Business" leadingIcon="plus" onPress={openAdd} />
        </View>
      }
    >
      {loading || !data ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <>
          <View style={adminStyles.grid}>
            <StatCard testID="biz-stat-total" label="Total" value={counts.total} icon="briefcase" />
            <StatCard testID="biz-stat-unclaimed" label="Unclaimed" value={counts.unclaimed} icon="user-x" tone="gold" />
            <StatCard testID="biz-stat-pending" label="Pending Review" value={counts.pending} icon="clock" tone="gold" />
            <StatCard testID="biz-stat-published" label="Published" value={counts.published} icon="globe" />
          </View>

          <View style={styles.searchRow}>
            <Feather name="search" size={16} color={colors.textMuted} />
            <TextInput
              testID="biz-search"
              value={query}
              onChangeText={setQuery}
              placeholder="Search by name, city or state"
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
            />
          </View>

          <View style={styles.tabRow}>
            {TABS.map((key) => (
              <Pressable key={key} testID={`biz-tab-${key}`} onPress={() => setTab(key)} style={[styles.chip, tab === key && styles.chipActive]}>
                <Text style={[styles.chipText, tab === key && styles.chipTextActive]}>{key}</Text>
              </Pressable>
            ))}
          </View>

          <Panel testID="biz-list" title={`${data.items.length} businesses`}>
            {data.items.length === 0 ? (
              <Text style={adminStyles.note}>No businesses in this view.</Text>
            ) : (
              data.items.map((item: any) => (
                <View key={item.id} testID={`biz-row-${item.id}`} style={styles.row}>
                  <View style={styles.meta}>
                    <Text style={styles.name}>{item.business_name}</Text>
                    <Text style={adminStyles.mutedText}>
                      {item.contact_name ? `${item.contact_name} · ` : ""}{item.city}, {item.state}
                      {item.business_types?.length ? ` · ${item.business_types.join(", ")}` : ""}
                    </Text>
                    <Text style={adminStyles.mutedText}>
                      {item.source_reference ? `Source: ${item.source_reference} · ` : ""}added {timeAgo(item.created_at)}
                    </Text>
                  </View>
                  <View style={styles.pills}>
                    <View style={[adminStyles.pill, { backgroundColor: item.claimed ? colors.brandTint : colors.goldTint }]}>
                      <Text style={[adminStyles.pillText, { color: item.claimed ? colors.brand : colors.gold }]}>
                        {item.claimed ? "Claimed" : "Unclaimed"}
                      </Text>
                    </View>
                    <View style={[adminStyles.pill, { backgroundColor: item.is_published ? colors.brandTint : colors.surfaceMuted }]}>
                      <Text style={[adminStyles.pillText, { color: item.is_published ? colors.brand : colors.textSecondary }]}>
                        {item.is_published ? "Published" : item.verification_status}
                      </Text>
                    </View>
                  </View>
                </View>
              ))
            )}
            <Text style={adminStyles.note}>
              Verify & publish businesses from the Traders & Verification queue. Owners can claim a listing by signing up with the same mobile number.
            </Text>
          </Panel>
        </>
      )}

      <AddBusinessModal
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        states={states}
        types={types}
        insetsBottom={insets.bottom}
        onSaved={() => {
          setAddOpen(false);
          toast.show("Business added — pending review", "success");
          load(tab, query);
        }}
      />
    </AdminShell>
  );
}

function AddBusinessModal({
  visible,
  onClose,
  states,
  types,
  insetsBottom,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  states: string[];
  types: BizType[];
  insetsBottom: number;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState<any>({ business_name: "", contact_name: "", mobile: "", state: "", city: "", business_types: [] as string[], commodities: "", gst_number: "", source_reference: "" });
  const [saving, setSaving] = useState(false);

  const set = (patch: any) => setForm((prev: any) => ({ ...prev, ...patch }));
  const toggleType = (key: string) =>
    set({ business_types: form.business_types.includes(key) ? form.business_types.filter((t: string) => t !== key) : [...form.business_types, key] });

  const valid = form.business_name.trim() && form.state && form.city.trim() && form.business_types.length > 0;

  const submit = async () => {
    setSaving(true);
    try {
      await api("/admin/businesses", { method: "POST", auth: true, body: form });
      setForm({ business_name: "", contact_name: "", mobile: "", state: "", city: "", business_types: [], commodities: "", gst_number: "", source_reference: "" });
      onSaved();
    } catch (e: any) {
      toast.show(e?.message ?? "Could not add business", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View testID="biz-add-sheet" style={[styles.sheet, { paddingBottom: insetsBottom + spacing.lg }]}>
        <View style={styles.sheetHandle} />
        <Text style={styles.sheetTitle}>Add Business</Text>
        <ScrollView contentContainerStyle={styles.sheetContent} showsVerticalScrollIndicator={false}>
          <TextField testID="biz-f-name" label="Business Name *" placeholder="e.g. Laxmi Traders" value={form.business_name} onChangeText={(v) => set({ business_name: v })} />
          <TextField testID="biz-f-contact" label="Contact / Owner Name" placeholder="e.g. Rakesh Sharma" value={form.contact_name} onChangeText={(v) => set({ contact_name: v })} />
          <TextField testID="biz-f-mobile" label="Mobile (optional)" placeholder="10-digit number" keyboardType="phone-pad" value={form.mobile} onChangeText={(v) => set({ mobile: v.replace(/\D/g, "").slice(0, 10) })} />
          <PickerField testID="biz-f-state" label="State *" placeholder="Select state" searchPlaceholder="Search state" value={form.state} options={states} onSelect={(s) => set({ state: s })} />
          <TextField testID="biz-f-city" label="City *" placeholder="e.g. Kota" value={form.city} onChangeText={(v) => set({ city: v })} />
          <Text style={styles.fieldLabel}>Business Type(s) *</Text>
          {types.map((tp) => (
            <SelectChip key={tp.key} testID={`biz-f-type-${tp.key}`} label={tp.label} selected={form.business_types.includes(tp.key)} onPress={() => toggleType(tp.key)} />
          ))}
          <TextField testID="biz-f-commodities" label="Commodities Dealt" placeholder="e.g. Coriander, Jeera" value={form.commodities} onChangeText={(v) => set({ commodities: v })} />
          <TextField testID="biz-f-gst" label="GSTIN (optional)" placeholder="15-digit GSTIN" value={form.gst_number} onChangeText={(v) => set({ gst_number: v })} />
          <TextField testID="biz-f-source" label="Source / Reference" placeholder="e.g. Trade fair 2026" value={form.source_reference} onChangeText={(v) => set({ source_reference: v })} />
        </ScrollView>
        <View style={styles.sheetActions}>
          <AppButton testID="biz-add-cancel" label="Cancel" variant="outline" onPress={onClose} style={styles.flex} />
          <AppButton testID="biz-add-save" label="Save (Pending)" onPress={submit} loading={saving} disabled={!valid} style={styles.flex} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  headActions: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" },
  searchRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, height: 44, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceCard },
  searchInput: { flex: 1, fontFamily: fonts.medium, fontSize: 13, color: colors.text, padding: 0 },
  tabRow: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" },
  chip: { minHeight: 34, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textSecondary, textTransform: "capitalize" },
  chipTextActive: { color: colors.onBrand },
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "center", paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  meta: { flex: 1, minWidth: 200, gap: 2 },
  name: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  pills: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  backdrop: { flex: 1, backgroundColor: "rgba(11,31,58,0.32)" },
  sheet: { backgroundColor: colors.surfaceCard, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingHorizontal: spacing.lg, paddingTop: spacing.md, maxHeight: "88%" },
  sheetHandle: { alignSelf: "center", width: 44, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: spacing.md },
  sheetTitle: { fontFamily: fonts.bold, fontSize: 18, color: colors.text, marginBottom: spacing.sm },
  sheetContent: { gap: spacing.md, paddingBottom: spacing.md },
  fieldLabel: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textSecondary },
  sheetActions: { flexDirection: "row", gap: spacing.md, paddingTop: spacing.md },
  flex: { flex: 1 },
});
