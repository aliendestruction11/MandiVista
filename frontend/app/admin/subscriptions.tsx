import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { api } from "@/src/api/client";
import { AdminShell, Panel, StatCard, adminStyles } from "@/src/components/AdminShell";
import { colors, fonts, spacing } from "@/src/theme/tokens";

export default function AdminSubscriptions() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    api("/admin/subscriptions", { auth: true })
      .then(setData)
      .catch(() => setData({ items: [], counts: {}, revenue_note: "Could not load subscriptions" }));
  }, []);

  return (
    <AdminShell testID="admin-subscriptions" title="Subscriptions" subtitle="Plan mix across all accounts">
      {!data ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <>
          <View style={adminStyles.grid}>
            <StatCard testID="sub-free" label="Free" value={data.counts.free ?? 0} icon="user" />
            <StatCard testID="sub-pro" label="Pro" value={data.counts.pro ?? 0} icon="award" />
            <StatCard testID="sub-elite" label="Elite" value={data.counts.elite ?? 0} icon="star" tone="gold" />
            <StatCard testID="sub-trials" label="Active trials" value={data.counts.trials ?? 0} icon="clock" tone="gold" />
          </View>

          <Panel testID="sub-list" title="Recent accounts">
            {data.items.slice(0, 40).map((item: any) => (
              <View key={item.id} style={styles.row}>
                <View style={styles.meta}>
                  <Text style={styles.name}>{item.user_name ?? "Unnamed"}</Text>
                  <Text style={adminStyles.mutedText}>{item.mobile_masked}</Text>
                </View>
                <Text style={[adminStyles.cellText, styles.plan]}>{item.plan}</Text>
                <Text style={adminStyles.mutedText}>
                  {item.trial_status === "active" ? "on trial" : item.trial_status}
                </Text>
              </View>
            ))}
            <Text style={adminStyles.note}>{data.revenue_note}</Text>
          </Panel>
        </>
      )}
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  meta: { flex: 1 },
  name: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  plan: { width: 60, textTransform: "uppercase" },
});
