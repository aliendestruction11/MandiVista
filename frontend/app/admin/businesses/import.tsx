import { Feather } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Platform, Pressable, Share, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api, uploadFile } from "@/src/api/client";
import { AdminShell, Panel, StatCard, adminStyles } from "@/src/components/AdminShell";
import { AppButton } from "@/src/components/AppButton";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

const TEMPLATE_HEADERS = [
  "Business Name", "Contact/Owner Name", "Mobile", "State", "City",
  "Business Type(s)", "Commodities Dealt", "GSTIN", "Source/Reference", "Status",
];
const TEMPLATE_SAMPLE = [
  "Laxmi Traders", "Rakesh Sharma", "9876543210", "Rajasthan", "Kota",
  "Trader | Exporter", "Coriander, Jeera", "08ABCDE1234F1Z5", "Trade fair 2026", "Pending",
];

const STATUS_TONE: Record<string, { bg: string; fg: string }> = {
  ok: { bg: colors.brandTint, fg: colors.brand },
  duplicate: { bg: colors.goldTint, fg: colors.gold },
  error: { bg: "#FEE2E2", fg: colors.error },
};

export default function AdminBusinessesImport() {
  const router = useRouter();
  const toast = useToast();

  const [preview, setPreview] = useState<any>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [committing, setCommitting] = useState(false);

  const downloadTemplate = async () => {
    const csv = [TEMPLATE_HEADERS.join(","), TEMPLATE_SAMPLE.map((c) => `"${c}"`).join(",")].join("\n");
    if (Platform.OS === "web") {
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "mandivista_business_import_template.csv";
      a.click();
      URL.revokeObjectURL(url);
      toast.show("Template downloaded", "success");
    } else {
      try {
        await Share.share({ message: csv, title: "MandiVista import template" });
      } catch {
        toast.show("Could not share the template", "error");
      }
    }
  };

  const pickAndPreview = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        // Directory exports arrive as CSV, as a real .xlsx, or as Excel's own XML
        // under a .xls name, which is what the Khoj exports are.
        type: [
          "text/csv",
          "text/comma-separated-values",
          "application/vnd.ms-excel",
          "application/xml",
          "text/xml",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        ],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      setBusy(true);
      setFileName(asset.name);
      const data = await uploadFile<any>("/admin/businesses/import/preview", {
        uri: asset.uri,
        name: asset.name || "import.csv",
        type: asset.mimeType || "text/csv",
      });
      setPreview(data);
    } catch (e: any) {
      toast.show(e?.message ?? "Could not read the file", "error");
    } finally {
      setBusy(false);
    }
  };

  const commit = async () => {
    if (!preview) return;
    const rows = preview.rows.filter((r: any) => r.status === "ok").map((r: any) => r.data);
    if (!rows.length) {
      toast.show("No valid rows to import", "info");
      return;
    }
    setCommitting(true);
    try {
      const res = await api<{ created: number; skipped: number }>("/admin/businesses/import/commit", {
        method: "POST",
        auth: true,
        body: { rows },
      });
      toast.show(`Imported ${res.created}, skipped ${res.skipped}`, "success");
      router.replace("/admin/businesses");
    } catch (e: any) {
      toast.show(e?.message ?? "Import failed", "error");
    } finally {
      setCommitting(false);
    }
  };

  const summary = preview?.summary;
  // A 13,000-row export would lock up a phone if every row were drawn. The rows that
  // need a decision are all shown; the ones that are simply ready are capped, and all
  // of them are still sent on Import.
  const allRows: any[] = preview?.rows ?? [];
  const needsAttention = allRows.filter((r) => r.status !== "ok");
  const readyRows = allRows.filter((r) => r.status === "ok");
  const readyShown = readyRows.slice(0, 50);
  const shownRows = [...needsAttention, ...readyShown];

  return (
    <AdminShell
      testID="admin-businesses-import"
      title="Bulk Import Businesses"
      subtitle="Upload a CSV or Excel file. Preview and fix rows before anything is saved."
      actions={<AppButton testID="import-back" label="Back" leadingIcon="arrow-left" variant="outline" onPress={() => router.replace("/admin/businesses")} />}
    >
      <Panel testID="import-step1" title="1. Download the template">
        <Text style={adminStyles.note}>
          Columns: {TEMPLATE_HEADERS.join(", ")}. Business Name, State, City and at least one Business Type are required. Mobile, GSTIN and Source are optional.
        </Text>
        <AppButton testID="import-template-btn" label="Download CSV template" leadingIcon="download" variant="outline" onPress={downloadTemplate} />
      </Panel>

      <Panel testID="import-step2" title="2. Upload your file">
        <AppButton testID="import-pick-btn" label={busy ? "Reading…" : "Choose CSV / Excel file"} leadingIcon="upload" loading={busy} onPress={pickAndPreview} />
        {fileName ? <Text style={adminStyles.mutedText}>Selected: {fileName}</Text> : null}
      </Panel>

      {preview ? (
        <>
          <View style={adminStyles.grid}>
            <StatCard testID="import-sum-total" label="Rows" value={summary.total} icon="list" />
            <StatCard testID="import-sum-ok" label="Ready to import" value={summary.ok} icon="check-circle" />
            <StatCard testID="import-sum-dupes" label="Duplicates" value={summary.duplicates} icon="copy" tone="gold" />
            <StatCard testID="import-sum-invalid" label="Errors" value={summary.invalid} icon="alert-triangle" tone="error" />
            {summary.states_filled_from_file ? (
              <StatCard
                testID="import-sum-filled"
                label="State taken from the same town elsewhere in the file"
                value={summary.states_filled_from_file}
                icon="map-pin"
              />
            ) : null}
          </View>

          <Panel testID="import-preview-list" title="3. Preview">
            <Text style={adminStyles.mutedText}>
              {needsAttention.length
                ? `Every row that needs attention is listed first. ${
                    readyShown.length < readyRows.length
                      ? `Then the first ${readyShown.length} of ${readyRows.length} ready rows.`
                      : ""
                  }`
                : "Nothing is written until you press Import."}
            </Text>
            <View style={[adminStyles.row, adminStyles.rowBorder]}>
              <Text style={[adminStyles.headText, styles.colRow]}>#</Text>
              <Text style={[adminStyles.headText, styles.colName]}>Business</Text>
              <Text style={[adminStyles.headText, styles.colStatus]}>Status</Text>
            </View>
            {shownRows.map((r: any) => {
              const tone = STATUS_TONE[r.status] ?? STATUS_TONE.error;
              return (
                <View key={r.row} testID={`import-row-${r.row}`} style={[adminStyles.row, adminStyles.rowBorder, styles.previewRow]}>
                  <Text style={[adminStyles.cellText, styles.colRow]}>{r.row}</Text>
                  <View style={styles.colName}>
                    <Text style={adminStyles.cellText} numberOfLines={1}>{r.data.business_name || "—"}</Text>
                    <Text style={adminStyles.mutedText} numberOfLines={1}>
                      {[
                        r.data.city,
                        r.data.state,
                        r.data.country && r.data.country !== "India" ? r.data.country : null,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                      {r.data.state_filled_from ? ` · state from ${r.data.state_filled_from}` : ""}
                      {r.data.business_types?.length ? ` · ${r.data.business_types.join(", ")}` : ""}
                    </Text>
                    {r.errors?.length ? <Text style={styles.errText}>{r.errors.join("; ")}</Text> : null}
                    {r.unmatched_commodities?.length ? (
                      <Text style={adminStyles.mutedText}>Unmatched commodities skipped: {r.unmatched_commodities.join(", ")}</Text>
                    ) : null}
                  </View>
                  <View style={styles.colStatus}>
                    <View style={[adminStyles.pill, { backgroundColor: tone.bg }]}>
                      <Text style={[adminStyles.pillText, { color: tone.fg }]}>{r.status}</Text>
                    </View>
                  </View>
                </View>
              );
            })}
            {readyShown.length < readyRows.length ? (
              <Text testID="import-more" style={adminStyles.mutedText}>
                … and {readyRows.length - readyShown.length} more rows ready to import.
              </Text>
            ) : null}
          </Panel>

          <View style={styles.commitRow}>
            <Pressable testID="import-clear" onPress={() => { setPreview(null); setFileName(null); }} hitSlop={8} style={styles.clearBtn}>
              <Feather name="x" size={15} color={colors.textSecondary} />
              <Text style={styles.clearText}>Clear</Text>
            </Pressable>
            <AppButton
              testID="import-commit-btn"
              label={`Import ${summary.ok} valid ${summary.ok === 1 ? "row" : "rows"}`}
              onPress={commit}
              loading={committing}
              disabled={summary.ok === 0}
              style={styles.flex}
            />
          </View>
          <Text style={adminStyles.note}>
            Imported businesses are saved as Pending & Unclaimed. Publish them from the Traders & Verification queue.
          </Text>
        </>
      ) : null}
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  colRow: { width: 36 },
  colName: { flex: 1, gap: 2 },
  colStatus: { width: 96, alignItems: "flex-end" },
  previewRow: { alignItems: "flex-start" },
  errText: { fontFamily: fonts.medium, fontSize: 11, color: colors.error },
  commitRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  clearBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border },
  clearText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textSecondary },
  flex: { flex: 1 },
});
