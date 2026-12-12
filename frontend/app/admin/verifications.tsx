import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AdminShell, Panel, StatCard, adminStyles } from "@/src/components/AdminShell";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";
import { timeAgo } from "@/src/utils/time";

const TABS = ["pending", "verified", "rejected"] as const;

export default function AdminVerifications() {
  const toast = useToast();
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("pending");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (status: string) => {
    try {
      setData(await api(`/admin/verifications?status=${status}`, { auth: true }));
    } catch {
      toast.show("Could not load the verification queue", "error");
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load(tab);
  }, [load, tab]);

  const act = async (id: string, action: "verify" | "reject" | "publish") => {
    try {
      await api(`/admin/verifications/${id}`, { method: "POST", auth: true, body: { action } });
      toast.show(`Business ${action === "verify" ? "verified" : action + "ed"}`, "success");
      load(tab);
    } catch (error: any) {
      toast.show(error?.message ?? "Action failed", "error");
    }
  };

  return (
    <AdminShell
      testID="admin-verifications"
      title="Traders & Verification"
      subtitle="Verified status is granted here — never self-declared"
    >
      {loading || !data ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <>
          <View style={adminStyles.grid}>
            <StatCard testID="ver-pending" label="Pending" value={data.counts.pending} icon="clock" tone="gold" />
            <StatCard testID="ver-verified" label="Verified" value={data.counts.verified} icon="shield" />
            <StatCard testID="ver-rejected" label="Rejected" value={data.counts.rejected} icon="x-circle" tone="error" />
          </View>

          <View style={styles.tabRow}>
            {TABS.map((key) => (
              <Pressable
                key={key}
                testID={`ver-tab-${key}`}
                onPress={() => setTab(key)}
                style={[styles.chip, tab === key && styles.chipActive]}
              >
                <Text style={[styles.chipText, tab === key && styles.chipTextActive]}>{key}</Text>
              </Pressable>
            ))}
          </View>

          <Panel testID="ver-list" title={`${tab} businesses`}>
            {data.items.length === 0 ? (
              <Text style={adminStyles.note}>Nothing in this queue.</Text>
            ) : (
              data.items.slice(0, 40).map((item: any) => (
                <View key={item.id} testID={`ver-row-${item.id}`} style={styles.row}>
                  <View style={styles.meta}>
                    <Text style={styles.name}>{item.business_name}</Text>
                    <Text style={adminStyles.mutedText}>
                      {[item.city, item.state || (item.country !== "India" ? item.country : null)]
                        .filter(Boolean)
                        .join(", ")}{" "}
                      · {item.business_types.join(", ")}
                    </Text>
                    <Text style={adminStyles.mutedText}>
                      GSTIN: {item.gst_masked ?? "not provided"} · applied {timeAgo(item.created_at)}
                    </Text>
                  </View>
                  <View style={styles.actions}>
                    {item.verification_status !== "verified" ? (
                      <Pressable
                        testID={`ver-verify-${item.id}`}
                        onPress={() => act(item.id, "verify")}
                        style={[styles.button, !item.has_gst && styles.buttonDisabled]}
                      >
                        <Text style={styles.buttonText}>{item.has_gst ? "Verify" : "GSTIN needed"}</Text>
                      </Pressable>
                    ) : null}
                    {!item.is_published ? (
                      <Pressable testID={`ver-publish-${item.id}`} onPress={() => act(item.id, "publish")} style={styles.outlineButton}>
                        <Text style={styles.outlineText}>Publish</Text>
                      </Pressable>
                    ) : null}
                    {item.verification_status !== "rejected" ? (
                      <Pressable testID={`ver-reject-${item.id}`} onPress={() => act(item.id, "reject")} style={styles.rejectButton}>
                        <Text style={styles.rejectText}>Reject</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              ))
            )}
            <Text style={adminStyles.note}>
              Verifying requires a GSTIN on the profile, and publishing is what makes a business visible in Connect.
            </Text>
          </Panel>
        </>
      )}
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  tabRow: { flexDirection: "row", gap: spacing.sm },
  chip: { minHeight: 34, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textSecondary, textTransform: "capitalize" },
  chipTextActive: { color: colors.onBrand },
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "center", paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  meta: { flex: 1, minWidth: 200, gap: 2 },
  name: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  actions: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  button: { minHeight: 34, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radius.sm, backgroundColor: colors.brand },
  buttonDisabled: { backgroundColor: colors.textMuted },
  buttonText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.onBrand },
  outlineButton: { minHeight: 34, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.brand },
  outlineText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.brand },
  rejectButton: { minHeight: 34, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.error },
  rejectText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.error },
});
