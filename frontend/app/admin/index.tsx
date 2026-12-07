import { Feather } from "@expo/vector-icons";
import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AdminShell, Panel, StatCard, adminStyles } from "@/src/components/AdminShell";
import { AppButton } from "@/src/components/AppButton";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";
import { timeAgo } from "@/src/utils/time";

export default function AdminDashboard() {
  const toast = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [ov, setOv] = useState<any>(null);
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
  }, [load]);

  const runNow = async () => {
    setRunning(true);
    try {
      const result = await api<{ parsed: number; failed: number }>("/admin/ingestion/run", {
        method: "POST",
        auth: true,
      });
      toast.show(`Parsed ${result.parsed}, failed ${result.failed}`, "success");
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
      title="Dashboard"
      subtitle="Collect → Parse → Review → Approve → Publish"
      actions={<AppButton testID="admin-run-now" label="Run Now" leadingIcon="play" loading={running} onPress={runNow} />}
    >
      {loading || !data ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <>
          {ov ? (
            <Panel testID="admin-attention" title="Needs your attention">
              {[
                ["Verifications waiting", ov.queues.verifications, "/admin/verifications", "shield"],
                ["Open trade requests", ov.queues.requests, "/admin/requests", "inbox"],
                ["Prices to review", ov.queues.pending_prices, "/admin/ingestion", "clock"],
              ].map(([label, n, href, icon]: any) => (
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

          <View style={adminStyles.grid}>
            <StatCard testID="stat-messages" label="Messages Today" value={stats.messages_today} icon="message-circle" hint="Received from groups" />
            <StatCard testID="stat-parsed" label="Parsed Successfully" value={stats.parsed_today} icon="check-circle" hint={stats.success_rate !== null ? `${stats.success_rate}% success rate` : "No messages yet"} />
            <StatCard testID="stat-pending" label="Pending Review" value={stats.pending_review} icon="clock" tone="gold" hint="Needs attention" />
            <StatCard testID="stat-approved" label="Approved Today" value={stats.approved_today} icon="check" hint="Published to market" />
            <StatCard testID="stat-rejected" label="Rejected / Failed" value={`${stats.rejected_today} / ${stats.failed_today}`} icon="x-circle" tone="error" hint="Rejected · unparseable" />
          </View>

          <Panel testID="admin-groups-panel" title="WhatsApp Groups Status">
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

          <Panel testID="admin-pipeline-panel" title="Ingestion Pipeline">
            <View style={styles.pipelineRow}>
              {[
                ["Received", data.pipeline.received, "message-circle"],
                ["Parsed", data.pipeline.parsed, "file-text"],
                ["Pending", data.pipeline.pending, "clock"],
                ["Approved", data.pipeline.approved, "check-circle"],
                ["Published", data.pipeline.published, "globe"],
              ].map(([label, value, icon]: any) => (
                <View key={label} style={styles.pipelineStep}>
                  <View style={styles.pipelineIcon}>
                    <Feather name={icon} size={16} color={colors.brand} />
                  </View>
                  <Text style={styles.pipelineValue}>{value}</Text>
                  <Text style={adminStyles.mutedText}>{label}</Text>
                </View>
              ))}
            </View>
            <View style={styles.runRow}>
              <View style={styles.runBlock}>
                <Text style={adminStyles.headText}>LAST RUN</Text>
                <Text style={adminStyles.cellText}>
                  {data.pipeline.last_run
                    ? `${timeAgo(data.pipeline.last_run.started_at)} · ${data.pipeline.last_run.parsed} parsed · ${data.pipeline.last_run.duration_seconds}s`
                    : "Never run"}
                </Text>
              </View>
              <View style={styles.runBlock}>
                <Text style={adminStyles.headText}>SCHEDULE</Text>
                <Text style={adminStyles.note}>{data.pipeline.schedule_note}</Text>
              </View>
            </View>
          </Panel>

          <View style={adminStyles.grid}>
            <StatCard testID="stat-verifications" label="Verification Queue" value={data.queues.verifications} icon="shield" tone="gold" hint="Businesses awaiting review" />
            <StatCard testID="stat-help" label="Open Help Requests" value={data.queues.help_requests} icon="help-circle" hint="From traders" />
          </View>

          <Panel testID="admin-activity-panel" title="Recent Activity">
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
        </>
      )}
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
