import { Feather } from "@expo/vector-icons";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AdminShell, Panel, StatCard, adminStyles } from "@/src/components/AdminShell";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

const METRICS: {
  key: string;
  label: string;
  icon: keyof typeof Feather.glyphMap;
  tone?: "gold";
}[] = [
  { key: "messages", label: "Messages received", icon: "message-circle" },
  { key: "parsed", label: "Prices parsed", icon: "activity" },
  { key: "approved", label: "Approved & published", icon: "check-circle", tone: "gold" },
  { key: "rejected", label: "Rejected", icon: "x-circle" },
  { key: "verified_businesses", label: "Traders verified", icon: "shield" },
  { key: "new_users", label: "New sign-ups", icon: "user-plus" },
  { key: "new_alerts", label: "Price alerts created", icon: "bell" },
];

export default function AdminReports() {
  const [weeksBack, setWeeksBack] = useState(0);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setData(null);
    setError(null);
    api(`/admin/reports/weekly?weeks_back=${weeksBack}`, { auth: true })
      .then(setData)
      .catch(() => setError("Could not load the weekly report."));
  }, [weeksBack]);

  useEffect(load, [load]);

  const change = (key: string) => {
    const value = data?.change_pct?.[key];
    if (value === null || value === undefined) return null;
    const up = value >= 0;
    return (
      <Text style={[styles.delta, { color: up ? colors.success : colors.error }]}>
        {up ? "▲" : "▼"} {Math.abs(value)}% vs last week
      </Text>
    );
  };

  return (
    <AdminShell
      testID="admin-reports"
      title="Weekly Report"
      subtitle={data ? `${data.period.from} → ${data.period.to}` : "Activity over a seven day window"}
    >
      <View style={styles.weekRow}>
        {[0, 1, 2, 3].map((value) => (
          <Pressable
            key={value}
            testID={`reports-week-${value}`}
            onPress={() => setWeeksBack(value)}
            style={[styles.chip, weeksBack === value && styles.chipActive]}
          >
            <Text style={[styles.chipText, weeksBack === value && styles.chipTextActive]}>
              {value === 0 ? "This week" : value === 1 ? "Last week" : `${value} weeks ago`}
            </Text>
          </Pressable>
        ))}
      </View>

      {error ? <Text style={adminStyles.note}>{error}</Text> : null}

      {!data && !error ? (
        <ActivityIndicator color={colors.brand} />
      ) : data ? (
        <>
          <View style={adminStyles.grid}>
            {METRICS.map((metric) => (
              <StatCard
                key={metric.key}
                testID={`reports-${metric.key}`}
                label={metric.label}
                value={data.this_week[metric.key] ?? 0}
                icon={metric.icon}
                tone={metric.tone}
                footer={change(metric.key)}
              />
            ))}
          </View>

          <Panel testID="reports-groups" title="Group performance this week">
            {data.groups.length === 0 ? (
              <Text style={adminStyles.note}>No WhatsApp groups reported in this window.</Text>
            ) : (
              data.groups.map((group: any) => (
                <View key={group.name} style={styles.row}>
                  <View style={styles.meta}>
                    <Text style={styles.name}>{group.name}</Text>
                    <Text style={adminStyles.mutedText}>
                      {group.is_active ? "Active" : "Paused"} · {group.messages} messages
                    </Text>
                  </View>
                  <Text style={adminStyles.cellText}>
                    {group.usable_pct === null ? "—" : `${group.usable_pct}% usable`}
                  </Text>
                </View>
              ))
            )}
            <Text style={adminStyles.note}>
              Usable means the parser could read a commodity, mandi and price out of the message.
            </Text>
          </Panel>

          <Panel testID="reports-plans" title="Plan mix">
            <View style={styles.planRow}>
              {["free", "pro", "trials"].map((plan) => (
                <View key={plan} style={styles.planCell}>
                  <Text style={styles.planValue}>{data.plans[plan] ?? 0}</Text>
                  <Text style={adminStyles.mutedText}>{plan === "trials" ? "on trial" : plan}</Text>
                </View>
              ))}
            </View>
            <Text style={adminStyles.note}>{data.revenue_note}</Text>
          </Panel>
        </>
      ) : null}
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  weekRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.md },
  chip: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textSecondary },
  chipTextActive: { color: "#FFFFFF" },
  delta: { fontFamily: fonts.medium, fontSize: 10 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  meta: { flex: 1 },
  name: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  planRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg, paddingVertical: spacing.sm },
  planCell: { minWidth: 72 },
  planValue: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.text },
});
