import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AdminShell, Panel, adminStyles } from "@/src/components/AdminShell";
import { AppButton } from "@/src/components/AppButton";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

const AUDIENCES = [
  { key: "all", label: "Everyone" },
  { key: "pro", label: "Pro only" },
  { key: "free", label: "Free only" },
];

export default function AdminAnnouncements() {
  const [items, setItems] = useState<any[] | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState("all");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    api<any>("/admin/announcements", { auth: true }).then((r) => setItems(r.items)).catch(() => setItems([]));
  }, []);
  useEffect(load, [load]);

  const send = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const r = await api<any>("/admin/announcements", { auth: true, method: "POST", body: { title: title.trim(), body: body.trim() || null, audience } });
      setMessage(`Sent to ${r.recipients} people`);
      setTitle("");
      setBody("");
      load();
    } catch (e: any) {
      setMessage(e?.message ?? "Could not send.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell testID="admin-announcements" title="Announcements" subtitle="A message that lands in every user's notifications">
      <Panel title="New announcement">
        <TextInput testID="ann-title" value={title} onChangeText={setTitle} placeholder="Title (e.g. Mandi closed Monday)" placeholderTextColor={colors.textMuted} style={styles.input} maxLength={80} />
        <TextInput testID="ann-body" value={body} onChangeText={setBody} placeholder="Details (optional)" placeholderTextColor={colors.textMuted} style={[styles.input, { minHeight: 90, textAlignVertical: "top", paddingTop: 12 }]} multiline maxLength={300} />
        <View style={styles.chips}>
          {AUDIENCES.map((a) => (
            <Pressable key={a.key} onPress={() => setAudience(a.key)} style={[styles.chip, audience === a.key && styles.chipOn]}>
              <Text style={[styles.chipText, audience === a.key && { color: colors.onBrand }]}>{a.label}</Text>
            </Pressable>
          ))}
        </View>
        <AppButton testID="ann-send" label="Send now" loading={busy} disabled={title.trim().length < 3} onPress={send} />
        {message ? <Text style={styles.msg}>{message}</Text> : null}
        <Text style={adminStyles.note}>Sends cannot be recalled. Only super admins can send.</Text>
      </Panel>
      <Panel title="Sent">
        {(items ?? []).map((a) => (
          <View key={a.id} style={styles.sent}>
            <Text style={adminStyles.cellText}>{a.title}</Text>
            {a.body ? <Text style={adminStyles.mutedText}>{a.body}</Text> : null}
            <Text style={adminStyles.mutedText}>{a.audience} · {a.recipients} recipients · {a.created_at ? new Date(a.created_at).toLocaleString("en-IN") : ""}</Text>
          </View>
        ))}
        {items && items.length === 0 ? <Text style={adminStyles.note}>Nothing sent yet.</Text> : null}
      </Panel>
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 46, borderWidth: 1, borderColor: colors.divider, borderRadius: radius.md, paddingHorizontal: spacing.md, fontFamily: fonts.regular, fontSize: 14, color: colors.text },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { minHeight: 38, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.brandTint, justifyContent: "center" },
  chipOn: { backgroundColor: colors.brand },
  chipText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
  msg: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
  sent: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.sm, gap: 2 },
});
