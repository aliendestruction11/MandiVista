import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Switch, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { SettingsCard, SettingsNote, SettingsShell } from "@/src/components/SettingsShell";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

const TOGGLES = [
  { key: "notify_price_alerts", label: "settings.notifPrice" },
  { key: "notify_market_updates", label: "settings.notifMarket" },
  { key: "notify_contacts", label: "settings.notifContacts" },
  { key: "notify_system", label: "settings.notifSystem" },
] as const;

export default function PreferencesScreen() {
  const toast = useToast();
  const { t } = useI18n();
  const [prefs, setPrefs] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setPrefs(await api("/profile/preferences", { auth: true }));
    } catch {
      toast.show(t("common.error"), "error");
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);

  const update = async (patch: Record<string, any>) => {
    const previous = prefs;
    setPrefs({ ...prefs, ...patch });
    try {
      setPrefs(await api("/profile/preferences", { method: "PATCH", auth: true, body: patch }));
    } catch {
      setPrefs(previous);
      toast.show(t("common.error"), "error");
    }
  };

  return (
    <SettingsShell
      testID="settings-preferences"
      title={t("settings.prefTitle")}
      subtitle={t("profile.preferencesSub")}
      loading={loading}
    >
      <SettingsCard title={t("settings.notifs")} testID="pref-notifications-card">
        {TOGGLES.map((row) => (
          <View key={row.key} style={styles.row}>
            <Text style={styles.rowLabel}>{t(row.label as any)}</Text>
            <Switch
              testID={`pref-${row.key}`}
              value={!!prefs?.[row.key]}
              onValueChange={(value) => update({ [row.key]: value })}
              trackColor={{ true: colors.brand, false: colors.border }}
              thumbColor={colors.surfaceCard}
            />
          </View>
        ))}
        <SettingsNote text="These control what appears in your notification centre. Push delivery to your phone needs a build with notifications enabled." />
      </SettingsCard>

      <SettingsCard title={t("settings.units")} testID="pref-units-card">
        <View style={styles.segmentRow}>
          {(["quintal", "kg"] as const).map((unit) => (
            <Pressable
              key={unit}
              testID={`pref-unit-${unit}`}
              onPress={() => update({ price_unit: unit })}
              style={[styles.segment, prefs?.price_unit === unit && styles.segmentActive]}
            >
              <Text style={[styles.segmentText, prefs?.price_unit === unit && styles.segmentTextActive]}>
                ₹ / {unit}
              </Text>
            </Pressable>
          ))}
        </View>
        <SettingsNote text="Mandi prices are quoted per quintal. Choosing kg is saved now and applied to price displays in the next update." />
      </SettingsCard>
    </SettingsShell>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 },
  rowLabel: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 18, color: colors.text },
  segmentRow: { flexDirection: "row", gap: spacing.sm },
  segment: {
    flex: 1,
    height: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  segmentText: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
  segmentTextActive: { color: colors.onBrand },
});
