import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AdminShell, Panel, StatCard, adminStyles } from "@/src/components/AdminShell";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

const ICONS: Record<string, any> = {
  razorpay: "credit-card",
  sms: "message-square",
  ai: "cpu",
  whatsapp: "phone",
  market_data: "bar-chart-2",
  export_data: "globe",
};

export function statusTone(item: any): { label: string; colour: string; background: string } {
  if (item.is_active) return { label: "Live", colour: colors.success, background: "#DCFCE7" };
  if (item.last_test_ok) return { label: "Tested", colour: colors.brand, background: colors.brandTint };
  if (item.last_test_ok === false) return { label: "Test failed", colour: colors.error, background: "#FEE2E2" };
  if (item.status === "configured") return { label: "Saved", colour: colors.gold, background: colors.goldTint };
  return { label: "Not set up", colour: colors.textSecondary, background: colors.surfaceMuted };
}

export default function AdminIntegrations() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api("/admin/integrations", { auth: true })
      .then(setData)
      .catch((e: any) =>
        setError(
          e?.status === 403
            ? "Only a super admin can manage integrations."
            : "Could not load integrations.",
        ),
      );
  }, []);

  useEffect(load, [load]);

  const live = data?.items?.filter((item: any) => item.is_active).length ?? 0;

  return (
    <AdminShell
      testID="admin-integrations"
      title="Integrations"
      subtitle="Connect your own providers — no code, no waiting"
    >
      {error ? <Text style={adminStyles.note}>{error}</Text> : null}
      {!data && !error ? (
        <ActivityIndicator color={colors.brand} />
      ) : data ? (
        <>
          <View style={adminStyles.grid}>
            <StatCard testID="int-live" label="Live" value={live} icon="zap" tone="gold" />
            <StatCard
              testID="int-pending"
              label="Not live yet"
              value={data.items.length - live}
              icon="alert-circle"
            />
          </View>

          <Panel testID="int-list" title="Providers">
            <Text style={adminStyles.note}>{data.note}</Text>
            {data.items.map((item: any) => {
              const tone = statusTone(item);
              return (
                <Pressable
                  key={item.key}
                  testID={`int-open-${item.key}`}
                  onPress={() => router.push(`/admin/integrations/${item.key}` as any)}
                  style={styles.row}
                >
                  <View style={styles.iconWrap}>
                    <Feather name={ICONS[item.key] ?? "settings"} size={16} color={colors.brand} />
                  </View>
                  <View style={styles.meta}>
                    <Text style={styles.name}>{item.label}</Text>
                    <Text style={adminStyles.mutedText} numberOfLines={2}>
                      {item.purpose}
                    </Text>
                  </View>
                  <View style={[adminStyles.pill, { backgroundColor: tone.background }]}>
                    <Text style={[adminStyles.pillText, { color: tone.colour }]}>{tone.label}</Text>
                  </View>
                  <Feather name="chevron-right" size={18} color={colors.textMuted} />
                </Pressable>
              );
            })}
          </Panel>
        </>
      ) : null}
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.brandTint,
    alignItems: "center",
    justifyContent: "center",
  },
  meta: { flex: 1 },
  name: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
});
