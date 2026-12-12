import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AdminShell, Panel, adminStyles } from "@/src/components/AdminShell";
import { AppButton } from "@/src/components/AppButton";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

const EMPTY = { headline: "", headline_hi: "", summary: "", summary_hi: "", body: "", category: "", source_name: "", source_url: "" };
const CATEGORIES = ["Prices", "Weather", "Policy", "Export", "Crop"];

export default function AdminNews() {
  const [items, setItems] = useState<any[] | null>(null);
  const [form, setForm] = useState<any>(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [commodities, setCommodities] = useState<{ id: string; name: string }[]>([]);
  const [tagged, setTagged] = useState<string[]>([]);
  const [isTop, setIsTop] = useState(false);

  const load = useCallback(() => {
    api<any>("/admin/news", { auth: true }).then((r) => setItems(r.items)).catch(() => setItems([]));
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    api<{ commodities: { id: string; name: string }[] }>("/reference/commodities")
      .then((r) => setCommodities(r.commodities))
      .catch(() => setCommodities([]));
  }, []);

  const set = (k: string) => (v: string) => setForm((f: any) => ({ ...f, [k]: v }));
  const edit = (n: any) => {
    setForm({ ...EMPTY, ...Object.fromEntries(Object.entries(n).map(([k, v]) => [k, v ?? ""])) });
    setTagged(n.commodity_ids ?? []);
    setIsTop(!!n.is_top);
    setEditing(n.id);
    setShowForm(true);
    setMessage(null);
  };
  const reset = () => {
    setForm(EMPTY);
    setTagged([]);
    setIsTop(false);
    setEditing(null);
    setShowForm(false);
  };

  const save = async () => {
    setBusy(true);
    setMessage(null);
    const clean = (v: string) => (v?.trim() ? v.trim() : null);
    const body = {
      headline: form.headline.trim(),
      headline_hi: clean(form.headline_hi),
      summary: clean(form.summary),
      summary_hi: clean(form.summary_hi),
      body: clean(form.body),
      category: clean(form.category),
      source_name: clean(form.source_name),
      source_url: clean(form.source_url),
      commodity_ids: tagged,
      is_top: isTop,
    };
    try {
      await api(editing ? `/admin/news/${editing}` : "/admin/news", { auth: true, method: editing ? "PUT" : "POST", body });
      reset();
      load();
    } catch (e: any) {
      setMessage(e?.message ?? "Could not save.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await api(`/admin/news/${id}`, { auth: true, method: "DELETE" });
      load();
    } catch (e: any) {
      setMessage(e?.message ?? "Could not delete.");
    }
  };

  return (
    <AdminShell
      testID="admin-news"
      title="Market News"
      subtitle="Stories shown to every user, live as soon as you save"
      actions={!showForm ? <AppButton testID="news-new" label="Write a story" onPress={() => setShowForm(true)} /> : undefined}
    >
      {showForm ? (
        <Panel title={editing ? "Edit story" : "New story"}>
          <Field label="Headline" value={form.headline} onChange={set("headline")} testID="news-headline" />
          <Field label="Summary (2 lines)" value={form.summary} onChange={set("summary")} multiline />
          <Field label="Full story" value={form.body} onChange={set("body")} multiline tall />
          <View style={styles.chips}>
            {CATEGORIES.map((c) => (
              <Pressable key={c} onPress={() => set("category")(c)} style={[styles.chip, form.category === c && styles.chipOn]}>
                <Text style={[styles.chipText, form.category === c && { color: colors.onBrand }]}>{c}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={adminStyles.cellText}>Commodities this story is about</Text>
          <Text style={adminStyles.note}>
            Tagged stories show on those commodities&apos; pages. Leave empty for a market-wide story.
          </Text>
          <View style={styles.chips}>
            {commodities.map((c) => {
              const on = tagged.includes(c.id);
              return (
                <Pressable
                  key={c.id}
                  testID={`news-tag-${c.id}`}
                  onPress={() => setTagged((t) => (on ? t.filter((x) => x !== c.id) : [...t, c.id]))}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <Text style={[styles.chipText, on && { color: colors.onBrand }]}>{c.name}</Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable testID="news-top" onPress={() => setIsTop((v) => !v)} style={[styles.chip, isTop && styles.chipOn, { alignSelf: "flex-start" }]}>
            <Text style={[styles.chipText, isTop && { color: colors.onBrand }]}>
              {isTop ? "✓ Shows under Top News" : "Show under Top News"}
            </Text>
          </Pressable>
          <Field label="Source name" value={form.source_name} onChange={set("source_name")} />
          <Field label="Source link (https://…)" value={form.source_url} onChange={set("source_url")} />
          <Field label="Headline in Hindi (optional)" value={form.headline_hi} onChange={set("headline_hi")} />
          <Field label="Summary in Hindi (optional)" value={form.summary_hi} onChange={set("summary_hi")} multiline />
          <AppButton testID="news-save" label={editing ? "Save changes" : "Publish"} loading={busy} disabled={form.headline.trim().length < 4} onPress={save} />
          <AppButton testID="news-cancel" label="Cancel" variant="outline" onPress={reset} />
          {message ? <Text style={styles.msg}>{message}</Text> : null}
        </Panel>
      ) : null}
      <Panel title={`Stories${items ? ` (${items.length})` : ""}`}>
        {(items ?? []).map((n) => (
          <View key={n.id} style={styles.row}>
            <Text style={adminStyles.cellText}>{n.headline}</Text>
            <Text style={adminStyles.mutedText} numberOfLines={2}>{n.category ? `${n.category} · ` : ""}{n.source_name ?? "MandiVista"} · {n.published_at ? new Date(n.published_at).toLocaleDateString("en-IN") : ""}</Text>
            <View style={styles.chips}>
              <Pressable onPress={() => edit(n)} style={styles.btn}><Text style={styles.btnText}>Edit</Text></Pressable>
              <Pressable onPress={() => remove(n.id)} style={[styles.btn, { backgroundColor: "#FEE2E2" }]}><Text style={[styles.btnText, { color: colors.error }]}>Delete</Text></Pressable>
            </View>
          </View>
        ))}
        {items && items.length === 0 ? <Text style={adminStyles.note}>No stories yet.</Text> : null}
        {!showForm && message ? <Text style={styles.msg}>{message}</Text> : null}
      </Panel>
    </AdminShell>
  );
}

function Field({ label, value, onChange, multiline, tall, testID }: { label: string; value: string; onChange: (v: string) => void; multiline?: boolean; tall?: boolean; testID?: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput testID={testID} value={value} onChangeText={onChange} multiline={multiline} placeholderTextColor={colors.textMuted} style={[styles.input, multiline && { minHeight: tall ? 150 : 80, textAlignVertical: "top", paddingTop: 12 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textSecondary },
  input: { minHeight: 46, borderWidth: 1, borderColor: colors.divider, borderRadius: radius.md, paddingHorizontal: spacing.md, fontFamily: fonts.regular, fontSize: 14, color: colors.text },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { minHeight: 36, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.brandTint, justifyContent: "center" },
  chipOn: { backgroundColor: colors.brand },
  chipText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
  msg: { fontFamily: fonts.semibold, fontSize: 12, color: colors.error },
  row: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.sm, gap: 4 },
  btn: { minHeight: 38, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.brandTint, justifyContent: "center" },
  btnText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
});
