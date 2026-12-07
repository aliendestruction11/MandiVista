import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AdminShell, Panel, StatCard, adminStyles } from "@/src/components/AdminShell";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

const FILTERS = [
  { key: "", label: "All" },
  { key: "active", label: "Active" },
  { key: "blocked", label: "Blocked" },
];

function dateText(value?: string | null) {
  return value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";
}

export default function AdminUsers() {
  const [data, setData] = useState<any>(null);
  const [overview, setOverview] = useState<any>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (status) params.set("status", status);
    api(`/admin/users?${params}`, { auth: true }).then(setData).catch(() => setData({ items: [], total: 0 }));
  }, [q, status]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);
  useEffect(() => {
    api("/admin/overview", { auth: true }).then(setOverview).catch(() => {});
  }, []);

  const act = async (fn: () => Promise<any>, ok: string) => {
    setMessage(null);
    try {
      await fn();
      setMessage(ok);
      load();
    } catch (e: any) {
      setMessage(e?.message ?? "That did not work.");
    }
  };

  return (
    <AdminShell testID="admin-users" title="Users & Plans" subtitle="Find a trader, grant Pro, block abuse">
      <View style={adminStyles.grid}>
        <StatCard label="Users" value={overview?.users.total ?? "—"} icon="users" />
        <StatCard label="New this week" value={overview?.users.new_7d ?? "—"} icon="user-plus" tone="gold" />
        <StatCard label="Pro" value={overview?.plans.pro ?? "—"} icon="star" />
        <StatCard label="Blocked" value={overview?.users.blocked ?? "—"} icon="slash" tone="error" />
      </View>
      <Panel title="All users">
        <TextInput
          testID="users-search"
          value={q}
          onChangeText={setQ}
          placeholder="Search name or mobile"
          placeholderTextColor={colors.textMuted}
          style={styles.input}
        />
        <View style={styles.chips}>
          {FILTERS.map((f) => (
            <Pressable key={f.key} onPress={() => setStatus(f.key)} style={[styles.chip, status === f.key && styles.chipOn]}>
              <Text style={[styles.chipText, status === f.key && { color: colors.onBrand }]}>{f.label}</Text>
            </Pressable>
          ))}
        </View>
        {message ? <Text style={styles.msg}>{message}</Text> : null}
        {!data ? <ActivityIndicator color={colors.brand} /> : null}
        {data?.items.map((u: any) => (
          <View key={u.id} style={styles.card}>
            <Pressable onPress={() => setOpen(open === u.id ? null : u.id)} style={styles.cardTop} testID={`user-${u.id}`}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{(u.name || "?").charAt(0).toUpperCase()}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={adminStyles.cellText} numberOfLines={1}>{u.name || "Unnamed"} · {u.mobile}</Text>
                <Text style={adminStyles.mutedText}>Joined {dateText(u.created_at)}</Text>
              </View>
              <View style={[adminStyles.pill, { backgroundColor: u.plan === "pro" ? colors.goldTint : colors.brandTint }]}>
                <Text style={[adminStyles.pillText, { color: u.plan === "pro" ? colors.gold : colors.brand }]}>{u.plan.toUpperCase()}</Text>
              </View>
              {u.account_status === "blocked" ? (
                <View style={[adminStyles.pill, { backgroundColor: "#FEE2E2" }]}>
                  <Text style={[adminStyles.pillText, { color: colors.error }]}>BLOCKED</Text>
                </View>
              ) : null}
            </Pressable>
            {open === u.id ? (
              <View style={styles.actions}>
                <Text style={adminStyles.mutedText}>
                  Last login {dateText(u.last_login_at)}{u.plan === "pro" ? ` · Pro until ${dateText(u.plan_expiry)}` : ""}
                </Text>
                <View style={styles.chips}>
                  {u.plan === "pro" ? (
                    <Btn label="Remove Pro" onPress={() => act(() => api(`/admin/users/${u.id}/plan`, { auth: true, method: "POST", body: { plan: "free" } }), "Moved to Free")} />
                  ) : (
                    <>
                      <Btn label="Give Pro 30 days" onPress={() => act(() => api(`/admin/users/${u.id}/plan`, { auth: true, method: "POST", body: { plan: "pro", days: 30 } }), "Pro granted for 30 days")} />
                      <Btn label="1 year" onPress={() => act(() => api(`/admin/users/${u.id}/plan`, { auth: true, method: "POST", body: { plan: "pro", days: 365 } }), "Pro granted for a year")} />
                    </>
                  )}
                  {u.role === "user" ? (
                    u.account_status === "blocked" ? (
                      <Btn label="Unblock" onPress={() => act(() => api(`/admin/users/${u.id}/status`, { auth: true, method: "PATCH", body: { account_status: "active" } }), "Account unblocked")} />
                    ) : (
                      <Btn danger label="Block" onPress={() => act(() => api(`/admin/users/${u.id}/status`, { auth: true, method: "PATCH", body: { account_status: "blocked" } }), "Account blocked")} />
                    )
                  ) : (
                    <Text style={adminStyles.mutedText}>Admin account</Text>
                  )}
                </View>
              </View>
            ) : null}
          </View>
        ))}
        {data && data.items.length === 0 ? <Text style={adminStyles.note}>No users match.</Text> : null}
        <Text style={adminStyles.note}>Showing {data?.items.length ?? 0} of {data?.total ?? 0}. Plan and block changes need a super admin and are logged.</Text>
      </Panel>
    </AdminShell>
  );
}

function Btn({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[styles.btn, danger && { backgroundColor: "#FEE2E2" }]}>
      <Text style={[styles.btnText, danger && { color: colors.error }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 46, borderWidth: 1, borderColor: colors.divider, borderRadius: radius.md, paddingHorizontal: spacing.md, fontFamily: fonts.regular, fontSize: 14, color: colors.text },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
  chip: { minHeight: 36, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.brandTint, justifyContent: "center" },
  chipOn: { backgroundColor: colors.brand },
  chipText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
  msg: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
  card: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.sm, gap: spacing.sm },
  cardTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44 },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.brandTint, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.bold, fontSize: 14, color: colors.brand },
  actions: { gap: spacing.sm, paddingLeft: 46 },
  btn: { minHeight: 40, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.brandTint, justifyContent: "center" },
  btnText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
});
