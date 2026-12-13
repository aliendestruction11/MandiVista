import { Feather } from "@expo/vector-icons";
import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AdminShell, Panel, StatCard, adminStyles } from "@/src/components/AdminShell";
import { AppButton } from "@/src/components/AppButton";
import { ConfirmSheet } from "@/src/components/ConfirmSheet";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";
import { timeAgo } from "@/src/utils/time";

type DemoCounts = {
  prices: number;
  sample_messages: number;
  sources: number;
  businesses: number;
  news: number;
};

export default function AdminDashboard() {
  const toast = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [details, setDetails] = useState(false);
  const [ov, setOv] = useState<any>(null);
  // Invented data left from development (super admins only; others get a 403 and see nothing).
  const [demo, setDemo] = useState<DemoCounts | null>(null);
  const [confirmDemo, setConfirmDemo] = useState(false);
  const [clearing, setClearing] = useState(false);
  const router = useRouter();

  const load = useCallback(async () => {
    try {
      setData(await api("/admin/dashboard", { auth: true }));
    } catch {
      toast.show("Could not load the dashboard", "error");
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
    api("/admin/overview", { auth: true }).then(setOv).catch(() => {});
    api<DemoCounts>("/admin/demo-data", { auth: true })
      .then(setDemo)
      .catch(() => setDemo(null));
  }, [load]);

  const demoTotal = demo ? Object.values(demo).reduce((a, b) => a + b, 0) : 0;

  const clearDemo = async () => {
    setClearing(true);
    try {
      const result = await api<{ removed: DemoCounts; remaining: DemoCounts }>(
        "/admin/demo-data/clear",
        { method: "POST", auth: true },
      );
      toast.show("Demo data removed", "success");
      setDemo(result.remaining);
      setConfirmDemo(false);
      load();
    } catch {
      toast.show("Could not remove the demo data", "error");
    } finally {
      setClearing(false);
    }
  };

  const runNow = async () => {
    setRunning(true);
    try {
      const result = await api<{ parsed: number; failed: number }>("/admin/ingestion/run", {
        method: "POST",
        auth: true,
      });
      toast.show(result.parsed ? `${result.parsed} new prices checked` : "Nothing new to check", "success");
      load();
    } catch {
      toast.show("Pipeline run failed", "error");
    } finally {
      setRunning(false);
    }
  };

  const stats = data?.stats;

  return (
    <AdminShell
      testID="admin-dashboard"
      title="Home"
      subtitle="What needs you today"
      actions={<AppButton testID="admin-run-now" label="Check new prices" leadingIcon="check-square" loading={running} onPress={runNow} />}
    >
      {loading || !data ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <>
          {demo && demoTotal > 0 ? (
            <Panel testID="admin-demo-data" title="Demo data still in the app">
              <Text style={adminStyles.cellText}>
                {[
                  [demo.prices, "made-up prices"],
                  [demo.businesses, "demo businesses"],
                  [demo.news, "demo news stories"],
                  [demo.sample_messages, "sample messages"],
                  [demo.sources, "made-up groups"],
                ].filter(([n]) => (n as number) > 0).map(([n, label]) => `${n} ${label}`).join(" · ")}
              </Text>
              <Text style={adminStyles.note}>
                These were invented so the app looked populated during development. Removing them leaves only what you
                imported or wrote yourself. Real data is never touched.
              </Text>
              <AppButton testID="demo-clear" label="Remove demo data" variant="outline" onPress={() => setConfirmDemo(true)} />
            </Panel>
          ) : null}

          {ov ? (
            <Panel testID="admin-attention" title="Needs your attention">
              {[
                ["Prices that look odd — take a look", ov.queues.pending_prices, "/admin/ingestion", "clock"],
                ["Verifications waiting", ov.queues.verifications, "/admin/verifications", "shield"],
                ["Open trade requests", ov.queues.requests, "/admin/requests", "inbox"],
              ].filter((row: any) => row[1] > 0).map(([label, n, href, icon]: any) => (
                <Pressable key={label} onPress={() => router.replace(href)} style={styles.attn} testID={`attn-${icon}`}>
                  <Feather name={icon} size={16} color={n > 0 ? colors.gold : colors.brand} />
                  <Text style={[adminStyles.cellText, { flex: 1 }]}>{label}</Text>
                  <Text style={[styles.attnN, n > 0 && { color: colors.gold }]}>{n}</Text>
                  <Feather name="chevron-right" size={16} color={colors.textMuted} />
                </Pressable>
              ))}
              <View style={adminStyles.grid}>
                <StatCard label="Users" value={ov.users.total} icon="users" hint={`${ov.users.new_7d} new this week`} />
                <StatCard label="Pro" value={ov.plans.pro} icon="star" tone="gold" hint={`${ov.plans.free} on Free`} />
                <StatCard label="Without photo" value={ov.content.commodities_without_photo} icon="image" hint={`of ${ov.content.commodities} commodities`} />
              </View>
            </Panel>
          ) : null}

          <Pressable testID="admin-details-toggle" onPress={() => setDetails((v) => !v)} style={styles.attn}>
            <Feather name="activity" size={16} color={colors.brand} />
            <Text style={[adminStyles.cellText, { flex: 1 }]}>{details ? "Hide" : "Show"} how the price feed is doing</Text>
            <Feather name={details ? "chevron-up" : "chevron-down"} size={16} color={colors.textMuted} />
          </Pressable>
          {details ? (<>
          <View style={adminStyles.grid}>
            <StatCard testID="stat-messages" label="Messages today" value={stats.messages_today} icon="message-circle" hint="Received from groups" />
            <StatCard testID="stat-parsed" label="Understood" value={stats.parsed_today} icon="check-circle" hint={stats.success_rate !== null ? `${stats.success_rate}% success rate` : "No messages yet"} />
            <StatCard testID="stat-pending" label="To check" value={stats.pending_review} icon="clock" tone="gold" hint="Needs attention" />
            <StatCard testID="stat-approved" label="Published today" value={stats.approved_today} icon="check" hint="Published to market" />
            <StatCard testID="stat-rejected" label="Rejected today" value={stats.rejected_today} icon="x-circle" tone="error" hint="Price looked wrong" />
          </View>

          <Panel testID="admin-groups-panel" title="Where prices come from">
            {data.groups.length === 0 ? (
              <Text style={adminStyles.note}>No groups yet. Import a WhatsApp chat export to add one.</Text>
            ) : null}
            {data.groups.map((group: any) => (
              <View key={group.id} testID={`admin-group-${group.id}`} style={styles.groupCard}>
                <View style={styles.groupTop}>
                  <Text style={[adminStyles.cellText, styles.colName]} numberOfLines={1}>{group.name}</Text>
                  <View style={[adminStyles.pill, { backgroundColor: group.status === "connected" ? colors.brandTint : colors.surfaceMuted }]}>
                    <Text style={[adminStyles.pillText, { color: group.status === "connected" ? colors.brand : colors.textSecondary }]}>
                      {group.status}
                    </Text>
                  </View>
                </View>
                <Text style={adminStyles.mutedText}>
                  {group.messages_today} today · last {timeAgo(group.last_message_at)} · quality {group.quality_score === null ? "—" : `${group.quality_score}%`}
                </Text>
              </View>
            ))}
            <Text style={adminStyles.note}>
              Quality score is the share of that group&apos;s messages the parser could read — measured, not estimated.
            </Text>
          </Panel>

          <Panel testID="admin-activity-panel" title="Recent changes">
            {data.activity.length === 0 ? (
              <Text style={adminStyles.note}>No admin activity recorded yet.</Text>
            ) : (
              data.activity.map((item: any) => (
                <View key={item.id} style={[adminStyles.row, adminStyles.rowBorder]}>
                  <Feather name="activity" size={14} color={colors.brand} />
                  <Text style={[adminStyles.cellText, styles.colName]}>
                    {item.action.replace(/_/g, " ")}
                    {item.detail?.count ? ` · ${item.detail.count} records` : ""}
                    {item.detail?.parsed !== undefined ? ` · ${item.detail.parsed} parsed` : ""}
                  </Text>
                  <Text style={adminStyles.mutedText}>{timeAgo(item.created_at)}</Text>
                </View>
              ))
            )}
          </Panel>
          </>) : null}
        </>
      )}
      <ConfirmSheet
        testID="demo-confirm"
        visible={confirmDemo}
        title="Remove all demo data?"
        body="Every invented price, business, news story, sample message and made-up group will be deleted. Screens with no real data yet will show an empty state until you import or write some. Nothing you imported or wrote is touched."
        confirmLabel="Remove"
        destructive
        working={clearing}
        onConfirm={clearDemo}
        onCancel={() => setConfirmDemo(false)}
      />
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  colName: { flex: 1 },
  groupCard: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.sm, gap: 2 },
  groupTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  attn: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 46, borderTopWidth: 1, borderTopColor: colors.divider },
  attnN: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.brand },
  colSmall: { width: 90 },
  pipelineRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  pipelineStep: { flexGrow: 1, minWidth: 90, alignItems: "center", gap: 2 },
  pipelineIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.brandTint, alignItems: "center", justifyContent: "center" },
  pipelineValue: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.text },
  runRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginTop: spacing.sm },
  runBlock: { flex: 1, minWidth: 200, backgroundColor: colors.surfaceMuted, borderRadius: radius.sm, padding: spacing.md, gap: 4 },
});
