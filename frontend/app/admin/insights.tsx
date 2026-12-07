import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AdminShell, Panel, StatCard, adminStyles } from "@/src/components/AdminShell";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

const DIR: Record<string, { label: string; colour: string; bg: string }> = {
  bullish: { label: "Rising", colour: colors.upInk ?? colors.brand, bg: colors.brandTint },
  bearish: { label: "Falling", colour: colors.error, bg: "#FEE2E2" },
  neutral: { label: "Steady", colour: colors.textSecondary, bg: colors.surfaceMuted },
  unavailable: { label: "Not enough data", colour: colors.textMuted, bg: colors.surfaceMuted },
};
const rs = (n?: number | null) => (n || n === 0 ? `₹${Math.round(n).toLocaleString("en-IN")}` : "—");

export default function AdminInsights() {
  const [data, setData] = useState<any>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    api("/admin/insights", { auth: true }).then(setData).catch(() => setData({ items: [], flagged: 0 }));
  }, []);

  const withData = data?.items.filter((i: any) => i.points > 0) ?? [];
  const ready = withData.filter((i: any) => i.forecast?.direction && i.forecast.direction !== "unavailable");

  return (
    <AdminShell testID="admin-insights" title="Forecast & Compare" subtitle="Trend and market spread for every commodity">
      {!data ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <>
          <View style={adminStyles.grid}>
            <StatCard label="With prices" value={withData.length} icon="database" hint={`of ${data.items.length} commodities`} />
            <StatCard label="Forecast ready" value={ready.length} icon="trending-up" hint="Needs 10 price days" />
            <StatCard label="Flagged prices" value={data.flagged} icon="alert-circle" tone="gold" hint="Waiting in review" />
          </View>
          <Panel title="Commodities">
            <Text style={adminStyles.note}>
              The forecast extends the last 21 days of average prices. It is a trend, not a promise, and says “Not enough data” until 10 price days exist.
            </Text>
            {data.items.map((i: any) => {
              const f = i.forecast;
              const d = DIR[f?.direction ?? "unavailable"];
              return (
                <View key={i.id} style={styles.row}>
                  <Pressable onPress={() => setOpen(open === i.id ? null : i.id)} style={styles.top} testID={`insight-${i.slug}`}>
                    <View style={{ flex: 1 }}>
                      <Text style={adminStyles.cellText}>{i.name}</Text>
                      <Text style={adminStyles.mutedText}>
                        {i.points ? `${i.points} prices · ${i.days} days · latest ${i.last_date}` : "No prices yet"}
                      </Text>
                    </View>
                    <View style={[adminStyles.pill, { backgroundColor: d.bg }]}>
                      <Text style={[adminStyles.pillText, { color: d.colour }]}>
                        {d.label}{f?.weekly_change_pct !== undefined ? ` ${f.weekly_change_pct > 0 ? "+" : ""}${f.weekly_change_pct}%/wk` : ""}
                      </Text>
                    </View>
                  </Pressable>
                  {open === i.id && i.points ? (
                    <View style={styles.detail}>
                      {f?.projected_price ? (
                        <Text style={adminStyles.cellText}>
                          In {f.horizon_days} days ≈ {rs(f.projected_price)} (range {rs(f.range_low)}–{rs(f.range_high)}) · {f.confidence} confidence
                        </Text>
                      ) : (
                        <Text style={adminStyles.mutedText}>{f?.reason}</Text>
                      )}
                      <Text style={adminStyles.headText}>MARKETS · latest price</Text>
                      {i.markets.map((m: any) => (
                        <View key={m.market} style={styles.mrow}>
                          <Text style={[adminStyles.cellText, { flex: 1 }]}>{m.market}{m.state ? `, ${m.state}` : ""}</Text>
                          <Text style={adminStyles.cellText}>{rs(m.price)}</Text>
                          <Text style={adminStyles.mutedText}>{m.vs_lowest_pct ? `+${m.vs_lowest_pct}%` : "lowest"}</Text>
                        </View>
                      ))}
                      {i.spread_pct !== null && i.markets.length > 1 ? (
                        <Text style={adminStyles.mutedText}>Spread between dearest and cheapest market: {i.spread_pct}%</Text>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </Panel>
        </>
      )}
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  row: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.sm, gap: spacing.sm },
  top: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44 },
  detail: { gap: 6, paddingBottom: spacing.sm, backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.sm },
  mrow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
});
