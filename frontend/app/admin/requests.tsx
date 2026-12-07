import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AdminShell, Panel, adminStyles } from "@/src/components/AdminShell";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";
import { longDate } from "@/src/utils/time";

type Row = {
  id: string;
  text: string;
  status: "open" | "in_progress" | "closed";
  user_name: string | null;
  created_at: string;
  details: Record<string, any>;
};

const NEXT: Record<Row["status"], Row["status"]> = { open: "in_progress", in_progress: "closed", closed: "open" };

export default function AdminRequests() {
  const [items, setItems] = useState<Row[] | null>(null);

  const load = useCallback(() => {
    api<{ items: Row[] }>("/admin/requests?status=all", { auth: true })
      .then((data) => setItems(data.items))
      .catch(() => setItems([]));
  }, []);
  useEffect(load, [load]);

  const advance = async (row: Row) => {
    await api(`/admin/requests/${row.id}`, { method: "PATCH", auth: true, body: { status: NEXT[row.status] } });
    load();
  };

  return (
    <AdminShell testID="admin-requests" title="Trade Requests" subtitle="Brokerage and find-a-contact forms from traders">
      {!items ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <Panel testID="requests-list" title={`${items.length} requests`}>
          {items.length === 0 ? <Text style={adminStyles.note}>No requests yet.</Text> : null}
          {items.map((row) => {
            const d = row.details;
            return (
              <View key={row.id} testID={`request-${row.id}`} style={styles.row}>
                <View style={styles.meta}>
                  <Text style={styles.title}>{row.text}</Text>
                  <Text style={adminStyles.mutedText}>
                    {d.contact_name} · +91 {d.contact_mobile} · call {String(d.best_time ?? "anytime")}
                  </Text>
                  <Text style={adminStyles.mutedText}>
                    {d.timeline ? `When: ${String(d.timeline).replace("_", " ")}` : ""}
                    {d.target_price ? ` · Target ₹${d.target_price}/qtl` : ""}
                    {d.note ? ` · “${d.note}”` : ""}
                  </Text>
                  <Text style={adminStyles.mutedText}>{longDate(row.created_at)}</Text>
                </View>
                <Pressable testID={`request-status-${row.id}`} onPress={() => advance(row)} style={[styles.pill, row.status === "open" && styles.pillOpen]}>
                  <Text style={styles.pillText}>{row.status.replace("_", " ")}</Text>
                </Pressable>
              </View>
            );
          })}
        </Panel>
      )}
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  meta: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  pill: { borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  pillOpen: { backgroundColor: colors.goldTint },
  pillText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text, textTransform: "capitalize" },
});
