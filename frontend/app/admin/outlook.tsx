import React, { useCallback, useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AdminShell, Panel, adminStyles } from "@/src/components/AdminShell";
import { AppButton } from "@/src/components/AppButton";
import { PickerField } from "@/src/components/PickerField";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

type Dir = "bullish" | "neutral" | "bearish";
type Call = { direction: Dir; note: string | null; expires_at: string | null; active: boolean };
type Item = { id: string; name: string; call: Call | null };
type Report = { id: string; kind: string; group: string; file: string; posted_at: string | null; text: string };

const LABEL: Record<Dir, string> = { bullish: "Bullish", neutral: "Neutral", bearish: "Bearish" };
const TONE: Record<Dir, string> = { bullish: colors.upInk, neutral: colors.goldInk, bearish: colors.downInk };
const DAYS = [3, 7, 14, 30];

export default function AdminOutlook() {
  const toast = useToast();
  const [items, setItems] = useState<Item[]>([]);
  const [name, setName] = useState("");
  const [dir, setDir] = useState<Dir | null>(null);
  const [note, setNote] = useState("");
  const [days, setDays] = useState(7);
  const [reports, setReports] = useState<Report[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [pics, setPics] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ items: Item[] }>("/admin/outlook", { auth: true }).then((r) => setItems(r.items)).catch(() => setItems([]));
  }, []);
  useEffect(load, [load]);

  const current = items.find((i) => i.name === name);
  useEffect(() => {
    setDir(current?.call?.active ? current.call.direction : null);
    setNote(current?.call?.active ? (current.call.note ?? "") : "");
    setOpen(null);
    if (!current) return setReports([]);
    api<{ items: Report[] }>(`/admin/reports?commodity_id=${current.id}&limit=8`, { auth: true })
      .then((r) => setReports(r.items))
      .catch(() => setReports([]));
  }, [current?.id, current?.call?.active, current?.call?.direction]);

  const toggle = (r: Report) => {
    const next = open === r.id ? null : r.id;
    setOpen(next);
    if (next && r.kind === "photo" && !pics[r.id]) {
      api<{ image: string }>(`/admin/reports/${r.id}/image`, { auth: true })
        .then((x) => setPics((p) => ({ ...p, [r.id]: x.image })))
        .catch(() => undefined);
    }
  };

  const save = async () => {
    if (!current || !dir) return;
    setBusy(true);
    try {
      await api(`/admin/outlook/${current.id}`, { auth: true, method: "PUT", body: { direction: dir, note: note.trim() || null, days } });
      toast.show(`${current.name} set to ${LABEL[dir]} for ${days} days`);
      load();
    } catch {
      toast.show("Could not save the call");
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    if (!current) return;
    setBusy(true);
    try {
      await api(`/admin/outlook/${current.id}`, { auth: true, method: "DELETE" });
      toast.show(`${current.name} is back on the automatic reading`);
      load();
    } finally {
      setBusy(false);
    }
  };

  const active = items.filter((i) => i.call?.active);

  return (
    <AdminShell testID="admin-outlook" title="Set outlook" subtitle="Override the automatic reading when you know something it cannot see">
      <Panel testID="outlook-set" title="Your call">
        <PickerField
          label="Commodity"
          value={name}
          placeholder="Choose a commodity"
          searchPlaceholder="Search commodities"
          options={items.map((i) => i.name)}
          onSelect={setName}
          testID="outlook-commodity"
        />
        {current ? (
          <>
            <View style={s.row}>
              {(["bullish", "neutral", "bearish"] as Dir[]).map((d) => (
                <Pressable
                  key={d}
                  testID={`outlook-${d}`}
                  onPress={() => setDir(d)}
                  style={[s.choice, dir === d && { backgroundColor: TONE[d], borderColor: TONE[d] }]}
                >
                  <Text style={[s.choiceText, dir === d && { color: "#fff" }]}>{LABEL[d]}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              testID="outlook-note"
              value={note}
              onChangeText={setNote}
              placeholder="Why? Traders see this (e.g. weekly report says demand is slowing)"
              placeholderTextColor={colors.textMuted}
              maxLength={300}
              multiline
              style={s.input}
            />
            <View style={s.row}>
              <Text style={adminStyles.note}>Keep this call for</Text>
              {DAYS.map((d) => (
                <Pressable key={d} onPress={() => setDays(d)} style={[s.day, days === d && s.dayOn]}>
                  <Text style={[s.dayText, days === d && { color: colors.onBrand }]}>{d} days</Text>
                </Pressable>
              ))}
            </View>
            <View style={s.row}>
              <AppButton testID="outlook-save" label="Save call" onPress={save} disabled={!dir || busy} />
              {current.call?.active ? <AppButton testID="outlook-clear" label="Back to automatic" variant="outline" onPress={clear} disabled={busy} /> : null}
            </View>
            <Text style={adminStyles.note}>
              After the days run out the automatic reading returns by itself, so an old view never outlives the news behind it.
            </Text>

            <Text style={s.sub}>Reports and photos from your groups about {current.name}</Text>
            {reports.length === 0 ? (
              <Text style={adminStyles.note}>
                None yet. PDF reports and recent photos are kept when you upload a chat exported with media ("Include media").
              </Text>
            ) : (
              reports.map((r) => (
                <Pressable key={r.id} onPress={() => toggle(r)} style={s.report}>
                  <Text style={adminStyles.cellText}>
                    {r.posted_at?.slice(0, 10)} · {r.group}
                  </Text>
                  <Text style={adminStyles.mutedText}>
                    {r.kind === "photo" ? `Photo · ${r.text || "no caption"}` : r.file.replace(/^\d+-/, "")}
                  </Text>
                  {open === r.id && r.kind === "photo" ? (
                    pics[r.id] ? <Image source={{ uri: pics[r.id] }} style={s.pic} resizeMode="contain" /> : null
                  ) : null}
                  {open === r.id && r.kind !== "photo" ? <Text style={s.reportBody}>{r.text}</Text> : null}
                </Pressable>
              ))
            )}
          </>
        ) : (
          <Text style={adminStyles.note}>Choose a commodity.</Text>
        )}
      </Panel>

      <Panel testID="outlook-active" title={`Your calls in force (${active.length})`}>
        {active.length === 0 ? (
          <Text style={adminStyles.note}>None. Every outlook is the automatic reading.</Text>
        ) : (
          active.map((i) => (
            <Pressable key={i.id} style={[adminStyles.row, adminStyles.rowBorder]} onPress={() => setName(i.name)}>
              <Text style={[adminStyles.cellText, { flex: 1 }]}>{i.name}</Text>
              <Text style={[adminStyles.cellText, { color: TONE[i.call!.direction] }]}>{LABEL[i.call!.direction]}</Text>
              <Text style={adminStyles.mutedText}>until {i.call!.expires_at?.slice(0, 10)}</Text>
            </Pressable>
          ))
        )}
      </Panel>
    </AdminShell>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.md },
  choice: { paddingVertical: 10, paddingHorizontal: spacing.lg, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.divider },
  choiceText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  input: { marginTop: spacing.md, minHeight: 64, borderWidth: 1, borderColor: colors.divider, borderRadius: radius.sm, padding: spacing.md, fontFamily: fonts.regular, fontSize: 13, color: colors.text },
  day: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.divider },
  dayOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  dayText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  sub: { fontFamily: fonts.bold, fontSize: 13, color: colors.text, marginTop: spacing.lg },
  report: { paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  pic: { width: "100%", height: 520, marginTop: spacing.sm },
  reportBody: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 18, color: colors.textSecondary, marginTop: spacing.sm },
});
