import { Feather } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AdminShell, Panel, adminStyles } from "@/src/components/AdminShell";
import { colors, fonts, spacing } from "@/src/theme/tokens";
import { longDate } from "@/src/utils/time";

export default function AdminLogs() {
  const [items, setItems] = useState<any[] | null>(null);

  useEffect(() => {
    api<{ items: any[] }>("/admin/logs?limit=100", { auth: true })
      .then((data) => setItems(data.items))
      .catch(() => setItems([]));
  }, []);

  return (
    <AdminShell testID="admin-logs" title="Logs & Activity" subtitle="Every admin action is recorded">
      {!items ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <Panel testID="logs-list" title={`${items.length} entries`}>
          {items.length === 0 ? (
            <Text style={adminStyles.note}>No admin activity recorded yet.</Text>
          ) : (
            items.map((log) => (
              <View key={log.id} testID={`log-${log.id}`} style={styles.row}>
                <Feather name="activity" size={14} color={colors.brand} />
                <View style={styles.meta}>
                  <Text style={styles.action}>{log.action.replace(/_/g, " ")}</Text>
                  <Text style={adminStyles.mutedText}>
                    {log.actor} · {log.record_type}
                    {log.detail?.count ? ` · ${log.detail.count} records` : ""}
                    {log.detail?.parsed !== undefined ? ` · ${log.detail.parsed} parsed` : ""}
                  </Text>
                </View>
                <Text style={adminStyles.mutedText}>{longDate(log.created_at)}</Text>
              </View>
            ))
          )}
        </Panel>
      )}
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider, flexWrap: "wrap" },
  meta: { flex: 1, minWidth: 180 },
  action: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text, textTransform: "capitalize" },
});
