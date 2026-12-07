import { Feather } from "@expo/vector-icons";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View, useWindowDimensions } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AdminShell, Panel, adminStyles } from "@/src/components/AdminShell";
import { AppButton } from "@/src/components/AppButton";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";
import { timeAgo } from "@/src/utils/time";

const BAND_COLOUR: Record<string, string> = { high: colors.brand, medium: colors.gold, low: colors.error };

export default function AdminIngestion() {
  const toast = useToast();
  const { width } = useWindowDimensions();
  const wide = width >= 900;

  const [data, setData] = useState<any>(null);
  const [selected, setSelected] = useState<any>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [band, setBand] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);

  const load = useCallback(async (p: number, confidence: string | null) => {
    try {
      const params = new URLSearchParams({ page: String(p), page_size: "10" });
      if (confidence) params.append("confidence", confidence);
      // Review rows carry parser output whose shape varies per message; the screen
      // narrows each field at the point of use.
      const fresh = await api<{ items: Record<string, any>[]; [key: string]: any }>(
        `/admin/ingestion/pending?${params.toString()}`,
        { auth: true },
      );
      setData(fresh);
      setSelected((prev: any) => fresh.items.find((i: any) => i.id === prev?.id) ?? fresh.items[0] ?? null);
      setChecked([]);
    } catch {
      toast.show("Could not load the review queue", "error");
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load(page, band);
  }, [load, page, band]);

  const review = async (ids: string[], action: "approve" | "reject") => {
    if (!ids.length) return;
    setWorking(true);
    try {
      const result = await api<{ updated: number }>("/admin/ingestion/review", {
        method: "POST",
        auth: true,
        body: { ids, action },
      });
      toast.show(`${result.updated} record${result.updated > 1 ? "s" : ""} ${action}d`, "success");
      load(page, band);
    } catch (error: any) {
      toast.show(error?.message ?? "Action failed", "error");
    } finally {
      setWorking(false);
    }
  };

  const addMessage = async () => {
    if (message.trim().length < 5) {
      toast.show("Paste a mandi message first", "error");
      return;
    }
    setWorking(true);
    try {
      await api("/admin/ingestion/messages", {
        method: "POST",
        auth: true,
        body: { text: message.trim(), source_id: sourceId },
      });
      await api("/admin/ingestion/run", { method: "POST", auth: true });
      setMessage("");
      toast.show("Message ingested and parsed", "success");
      load(1, band);
    } catch {
      toast.show("Could not ingest that message", "error");
    } finally {
      setWorking(false);
    }
  };

  const toggle = (id: string) =>
    setChecked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <AdminShell
      testID="admin-ingestion"
      title="WhatsApp Ingestion & Review"
      subtitle="Nothing reaches traders until an admin approves it"
      actions={
        <AppButton
          testID="ingestion-approve-selected"
          label={`Approve (${checked.length})`}
          loading={working}
          onPress={() => review(checked, "approve")}
        />
      }
    >
      {loading || !data ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <>
          <Panel testID="ingestion-add-panel" title="Add a message">
            <Text style={adminStyles.note}>
              The webhook is live and will start receiving messages the moment the WhatsApp Business
              account is connected. Until then, paste mandi messages here — they run through exactly the
              same parser and review queue the webhook uses.
            </Text>
            <View style={styles.sourceRow}>
              {data.filters.sources.map((source: any) => (
                <Pressable
                  key={source.id}
                  testID={`ingestion-source-${source.id}`}
                  onPress={() => setSourceId(source.id === sourceId ? null : source.id)}
                  style={[styles.chip, sourceId === source.id && styles.chipActive]}
                >
                  <Text style={[styles.chipText, sourceId === source.id && styles.chipTextActive]}>{source.name}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              testID="ingestion-message-input"
              value={message}
              onChangeText={setMessage}
              placeholder="Kota Mandi Dhaniya Double Parrot 7250-7300 Rs/Quintal 4200 bags"
              placeholderTextColor={colors.textMuted}
              multiline
              style={styles.input}
            />
            <AppButton testID="ingestion-add-message" label="Ingest & parse" loading={working} onPress={addMessage} />
          </Panel>

          <View style={[styles.split, wide && styles.splitWide]}>
            <Panel testID="ingestion-queue-panel" title={`Pending Review (${data.total})`} flex={wide ? 2 : undefined}>
              <View style={styles.bandRow}>
                {[null, "high", "medium", "low"].map((value) => (
                  <Pressable
                    key={value ?? "all"}
                    testID={`ingestion-band-${value ?? "all"}`}
                    onPress={() => {
                      setBand(value);
                      setPage(1);
                    }}
                    style={[styles.chip, band === value && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, band === value && styles.chipTextActive]}>
                      {value ? `${value} confidence` : "All"}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {data.items.length === 0 ? (
                <Text style={adminStyles.note}>Queue is clear — nothing waiting for review.</Text>
              ) : (
                data.items.map((item: any) => (
                  <Pressable
                    key={item.id}
                    testID={`ingestion-row-${item.id}`}
                    onPress={() => setSelected(item)}
                    style={[styles.queueRow, selected?.id === item.id && styles.queueRowActive]}
                  >
                    <Pressable testID={`ingestion-check-${item.id}`} onPress={() => toggle(item.id)} hitSlop={8}>
                      <Feather
                        name={checked.includes(item.id) ? "check-square" : "square"}
                        size={17}
                        color={checked.includes(item.id) ? colors.brand : colors.textMuted}
                      />
                    </Pressable>
                    <View style={styles.queueMeta}>
                      <Text style={styles.queueTitle} numberOfLines={1}>
                        {item.commodity_name} · {item.market_name}
                      </Text>
                      <Text style={adminStyles.mutedText} numberOfLines={1}>
                        {item.grade ?? "grade not read"} · ₹{Math.round(item.modal_price ?? 0).toLocaleString("en-IN")} / {item.unit} · {item.source_name}
                      </Text>
                      {item.review_reason ? (
                        <Text style={[adminStyles.mutedText, { color: colors.gold }]} numberOfLines={2}>
                          {item.review_reason}
                        </Text>
                      ) : null}
                    </View>
                    <View style={[adminStyles.pill, { backgroundColor: `${BAND_COLOUR[item.confidence_band]}1A` }]}>
                      <Text style={[adminStyles.pillText, { color: BAND_COLOUR[item.confidence_band] }]}>
                        {item.confidence}%
                      </Text>
                    </View>
                    <View style={styles.rowActions}>
                      <Pressable testID={`ingestion-approve-${item.id}`} onPress={() => review([item.id], "approve")} style={styles.approveButton}>
                        <Text style={styles.approveText}>Approve</Text>
                      </Pressable>
                      <Pressable testID={`ingestion-reject-${item.id}`} onPress={() => review([item.id], "reject")} style={styles.rejectButton}>
                        <Text style={styles.rejectText}>Reject</Text>
                      </Pressable>
                    </View>
                  </Pressable>
                ))
              )}

              <View style={styles.pager}>
                <Text style={adminStyles.mutedText}>
                  Page {data.page} of {data.pages}
                </Text>
                <View style={styles.pagerButtons}>
                  <Pressable testID="ingestion-prev" onPress={() => setPage(Math.max(1, page - 1))} style={styles.pagerButton}>
                    <Feather name="chevron-left" size={16} color={colors.text} />
                  </Pressable>
                  <Pressable testID="ingestion-next" onPress={() => setPage(Math.min(data.pages, page + 1))} style={styles.pagerButton}>
                    <Feather name="chevron-right" size={16} color={colors.text} />
                  </Pressable>
                </View>
              </View>
            </Panel>

            <Panel testID="ingestion-details-panel" title="Parsing Details" flex={wide ? 1 : undefined}>
              {!selected ? (
                <Text style={adminStyles.note}>Select a record to see how it was parsed.</Text>
              ) : (
                <>
                  <Text style={adminStyles.headText}>SOURCE</Text>
                  <Text style={adminStyles.cellText}>{selected.source_name} · {timeAgo(selected.created_at)}</Text>
                  <Text style={adminStyles.headText}>RAW MESSAGE</Text>
                  <View style={styles.rawBox}>
                    <Text style={styles.rawText}>{selected.raw_text}</Text>
                  </View>
                  <Text style={adminStyles.headText}>PARSED DATA</Text>
                  {[
                    ["Commodity", selected.commodity_name],
                    ["Market", selected.market_name],
                    ["State", selected.state],
                    ["Grade", selected.grade],
                    ["Price", selected.modal_price ? `₹${Math.round(selected.modal_price).toLocaleString("en-IN")} / Quintal` : null],
                    ["Range", selected.min_price ? `₹${Math.round(selected.min_price)} – ₹${Math.round(selected.max_price)}` : null],
                    ["Arrivals", selected.arrivals ? `${Math.round(selected.arrivals)} bags` : null],
                    ["Confidence", selected.confidence ? `${selected.confidence}% (${selected.confidence_band})` : "Auto-reviewed"],
                    ["Auto-review", selected.review_reason],
                    ["Nearby median", selected.reference_price ? `₹${Math.round(selected.reference_price).toLocaleString("en-IN")}` : null],
                  ].map(([label, value]: any) => (
                    <View key={label} style={styles.detailRow}>
                      <Text style={adminStyles.mutedText}>{label}</Text>
                      <Text style={adminStyles.cellText}>{value ?? "not read"}</Text>
                    </View>
                  ))}
                  {selected.unmatched?.length ? (
                    <Text style={adminStyles.note}>
                      Not recognised: {selected.unmatched.join(", ")}. Confidence is the share of the four
                      key fields the parser actually read.
                    </Text>
                  ) : null}
                  <AppButton
                    testID="ingestion-detail-approve"
                    label="Approve & Publish"
                    loading={working}
                    onPress={() => review([selected.id], "approve")}
                  />
                  <AppButton
                    testID="ingestion-detail-reject"
                    label="Reject"
                    variant="outline"
                    onPress={() => review([selected.id], "reject")}
                  />
                </>
              )}
            </Panel>
          </View>
        </>
      )}
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  split: { gap: spacing.md },
  splitWide: { flexDirection: "row", alignItems: "flex-start" },
  sourceRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  bandRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: { minHeight: 32, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textSecondary, textTransform: "capitalize" },
  chipTextActive: { color: colors.onBrand },
  input: {
    minHeight: 68,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.text,
    outlineStyle: "none",
  } as any,
  queueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    flexWrap: "wrap",
  },
  queueRowActive: { backgroundColor: colors.brandTint },
  queueMeta: { flex: 1, minWidth: 160 },
  queueTitle: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  rowActions: { flexDirection: "row", gap: 6 },
  approveButton: { minHeight: 32, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radius.sm, backgroundColor: colors.brand },
  approveText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.onBrand },
  rejectButton: { minHeight: 32, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.error },
  rejectText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.error },
  pager: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.sm },
  pagerButtons: { flexDirection: "row", gap: spacing.sm },
  pagerButton: { width: 36, height: 36, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  rawBox: { backgroundColor: colors.surfaceMuted, borderRadius: radius.sm, padding: spacing.md },
  rawText: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 18, color: colors.text },
  detailRow: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: colors.divider },
});
