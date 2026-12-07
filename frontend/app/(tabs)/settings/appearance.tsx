import { Feather } from "@expo/vector-icons";
import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { SettingsCard, SettingsNote, SettingsShell } from "@/src/components/SettingsShell";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

const OPTIONS = [
  { key: "light", label: "settings.themeLight", icon: "sun" },
  { key: "dark", label: "settings.themeDark", icon: "moon" },
  { key: "system", label: "settings.themeSystem", icon: "smartphone" },
] as const;

export default function AppearanceScreen() {
  const toast = useToast();
  const { t } = useI18n();
  const [theme, setTheme] = useState("light");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const prefs = await api<{ theme?: string }>("/profile/preferences", { auth: true });
      setTheme(prefs.theme ?? "light");
    } catch {
      toast.show(t("common.error"), "error");
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);

  const choose = async (next: string) => {
    const previous = theme;
    setTheme(next);
    try {
      await api("/profile/preferences", { method: "PATCH", auth: true, body: { theme: next } });
      toast.show(t("profile.saved"), "success");
    } catch {
      setTheme(previous);
      toast.show(t("common.error"), "error");
    }
  };

  return (
    <SettingsShell testID="settings-appearance" title={t("settings.appearance")} loading={loading}>
      <SettingsCard>
        {OPTIONS.map((option) => (
          <Pressable
            key={option.key}
            testID={`appearance-${option.key}`}
            onPress={() => choose(option.key)}
            style={[styles.row, theme === option.key && styles.rowActive]}
          >
            <Feather name={option.icon} size={18} color={theme === option.key ? colors.brand : colors.textSecondary} />
            <Text style={[styles.rowLabel, theme === option.key && styles.rowLabelActive]}>
              {t(option.label as any)}
            </Text>
            {theme === option.key ? <Feather name="check" size={18} color={colors.brand} /> : null}
          </Pressable>
        ))}
      </SettingsCard>
      <SettingsNote testID="appearance-note" text={t("settings.themeNote")} />
    </SettingsShell>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowActive: { borderColor: colors.brand, backgroundColor: colors.brandTint },
  rowLabel: { flex: 1, fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  rowLabelActive: { color: colors.brand },
});
