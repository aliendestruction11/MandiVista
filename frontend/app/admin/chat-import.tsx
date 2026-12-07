import * as DocumentPicker from "expo-document-picker";
import React, { useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api, uploadFile } from "@/src/api/client";
import { AdminShell, Panel, StatCard, adminStyles } from "@/src/components/AdminShell";
import { AppButton } from "@/src/components/AppButton";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

type Picked = { uri: string; name: string; type: string };

export default function AdminChatImport() {
  const [files, setFiles] = useState<Picked[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const pick = async () => {
    setError(null);
    const r = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true, type: ["text/plain", "application/zip", "application/x-zip-compressed", "*/*"] });
    if (r.canceled) return;
    setFiles(r.assets.map((a) => ({ uri: a.uri, name: a.name, type: a.mimeType ?? "text/plain" })));
    setResult(null);
  };

  const run = async (dry: boolean) => {
    setBusy(true);
    setError(null);
    try {
      // The API takes all files in one request; send them one by one so a big
      // history never hits a request-size limit.
      const total: any = { files: 0, messages: 0, messages_with_prices: 0, observations: 0, duplicates: 0, auto_validated: 0, flagged: 0, rejected: 0, commodities: {}, groups: [], sample_rows_removed: 0 };
      for (const f of files) {
        const r: any = await uploadFile("/admin/chat-import", f, { dry_run: dry ? "true" : "false" }, "files");
        for (const k of ["files", "messages", "messages_with_prices", "observations", "duplicates", "auto_validated", "flagged", "rejected", "sample_rows_removed"]) total[k] += r[k] ?? 0;
        Object.entries(r.commodities).forEach(([c, n]: any) => (total.commodities[c] = (total.commodities[c] ?? 0) + n));
        total.groups.push(...r.groups);
        total.first_date = [total.first_date, r.first_date].filter(Boolean).sort()[0];
        total.last_date = [total.last_date, r.last_date].filter(Boolean).sort().reverse()[0];
      }
      total.dry_run = dry;
      setResult(total);
    } catch (e: any) {
      setError(e?.message ?? "Import failed");
    } finally {
      setBusy(false);
    }
  };

  const autoReview = async () => {
    setBusy(true);
    try {
      const r: any = await api("/admin/review/auto", { auth: true, method: "POST" });
      setResult({ ...result, note: `Re-reviewed the queue: ${r.auto_validated} published, ${r.flagged} need a look, ${r.rejected} rejected` });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell testID="admin-chat-import" title="Import WhatsApp Chats" subtitle="Load a group's history as dated prices">
      <Panel title="1 · Choose the exported chats">
        <Text style={adminStyles.note}>
          In WhatsApp open the group → ⋮ → More → Export chat → Without media. You get a .txt (or .zip). Pick as many groups as you like.
        </Text>
        <AppButton testID="import-pick" label={files.length ? `${files.length} file(s) chosen — change` : "Choose chat files"} variant="outline" onPress={pick} />
        {files.map((f) => (
          <Text key={f.name} style={adminStyles.cellText} numberOfLines={1}>• {f.name}</Text>
        ))}
      </Panel>

      <Panel title="2 · Preview, then import">
        <Text style={adminStyles.note}>
          Preview reads every message and shows what would be saved — nothing is stored. Importing keeps each price on the date it was posted, reviews it automatically against nearby prices, and replaces sample prices for the commodities it covers.
        </Text>
        <View style={styles.btnRow}>
          <View style={{ flex: 1 }}><AppButton testID="import-preview" label="Preview" variant="outline" disabled={!files.length} loading={busy} onPress={() => run(true)} /></View>
          <View style={{ flex: 1 }}><AppButton testID="import-run" label="Import" disabled={!files.length} loading={busy} onPress={() => run(false)} /></View>
        </View>
        {error ? <Text style={styles.err}>{error}</Text> : null}
        {busy ? <ActivityIndicator color={colors.brand} /> : null}
      </Panel>

      {result?.observations !== undefined ? (
        <Panel title={result.dry_run ? "Preview — nothing saved yet" : "Imported"}>
          <View style={adminStyles.grid}>
            <StatCard label="Messages read" value={result.messages} icon="message-circle" hint={`${result.messages_with_prices} had prices`} />
            <StatCard label="Prices found" value={result.observations} icon="database" hint={result.first_date ? `${result.first_date} → ${result.last_date}` : undefined} />
            <StatCard label="Auto-published" value={result.auto_validated} icon="check-circle" />
            <StatCard label="Need a look" value={result.flagged} icon="alert-circle" tone="gold" hint="In the review queue" />
            <StatCard label="Rejected" value={result.rejected} icon="x-circle" tone="error" hint="Likely typos" />
          </View>
          <Text style={adminStyles.cellText}>
            Commodities: {Object.entries(result.commodities).map(([c, n]) => `${c} (${n})`).join(", ") || "none"}
          </Text>
          {result.duplicates ? <Text style={adminStyles.mutedText}>{result.duplicates} duplicate lines skipped</Text> : null}
          {!result.dry_run && result.sample_rows_removed ? (
            <Text style={adminStyles.mutedText}>{result.sample_rows_removed} sample price rows replaced by real data</Text>
          ) : null}
        </Panel>
      ) : null}
      {result?.note ? <Text style={styles.ok}>{result.note}</Text> : null}
      <AppButton testID="import-auto" label="Re-run auto-review on the queue" variant="outline" loading={busy} onPress={autoReview} />
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  btnRow: { flexDirection: "row", gap: spacing.sm },
  err: { fontFamily: fonts.semibold, fontSize: 12, color: colors.error },
  ok: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
});
