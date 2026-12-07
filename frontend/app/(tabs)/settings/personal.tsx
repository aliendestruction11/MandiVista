import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { SettingsCard, SettingsNote, SettingsShell } from "@/src/components/SettingsShell";
import { TextField } from "@/src/components/TextField";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, fonts, spacing } from "@/src/theme/tokens";

export default function PersonalInformationScreen() {
  const toast = useToast();
  const { t, p } = useI18n();
  const [data, setData] = useState<any>(null);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const fresh = await api<{ name?: string; [key: string]: unknown }>("/profile/personal", {
        auth: true,
      });
      setData(fresh);
      setName(fresh.name ?? "");
    } catch {
      toast.show(t("common.error"), "error");
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    if (name.trim().length < 2) {
      setError(t("common.required"));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await api("/profile/personal", { method: "PATCH", auth: true, body: { name: name.trim() } });
      toast.show(t("profile.saved"), "success");
    } catch (err: any) {
      toast.show(err?.message ?? t("common.error"), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsShell
      testID="settings-personal"
      title={t("settings.personalTitle")}
      subtitle={t("profile.personalSub")}
      loading={loading}
      keyboardAware
      footer={<AppButton testID="personal-save" label={t("profile.save")} loading={saving} onPress={save} />}
    >
      <SettingsCard>
        <TextField
          testID="personal-name-input"
          label={t("settings.name")}
          value={name}
          onChangeText={setName}
          placeholder={p("e.g. Rakesh Sharma")}
          errorText={error}
        />
        <View style={styles.lockedField}>
          <Text style={styles.lockedLabel}>{t("settings.mobile")}</Text>
          <Text testID="personal-mobile" style={styles.lockedValue}>{data?.mobile_masked}</Text>
        </View>
        <SettingsNote testID="personal-mobile-note" text={t("settings.mobileLocked")} />
      </SettingsCard>

      <SettingsCard title={t("profile.language")}>
        <Text style={styles.value}>{t("common.language")}</Text>
        <SettingsNote text="Change the app language from Profile → Language." />
      </SettingsCard>
    </SettingsShell>
  );
}

const styles = StyleSheet.create({
  lockedField: { gap: 4 },
  lockedLabel: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  lockedValue: { fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 21, color: colors.text },
  value: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.text, marginTop: -spacing.sm },
});
