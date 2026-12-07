import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { SettingsCard, SettingsNote, SettingsShell } from "@/src/components/SettingsShell";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

const LANGUAGES = [
  { key: "en", label: "English", native: "English" },
  { key: "hi", label: "Hindi", native: "हिन्दी" },
] as const;

export default function LanguageScreen() {
  const { t, lang, setLang } = useI18n();
  const toast = useToast();
  const [saving, setSaving] = useState<string | null>(null);

  const choose = async (next: "en" | "hi") => {
    setSaving(next);
    setLang(next);
    try {
      await api("/me/language", { method: "PATCH", auth: true, body: { language: next } });
    } catch {
      // The app language already switched locally; the server copy syncs on the next save.
    } finally {
      setSaving(null);
      toast.show(next === "hi" ? "भाषा हिन्दी कर दी गई" : "Language set to English", "success");
    }
  };

  return (
    <SettingsShell testID="settings-language" title={t("settings.langTitle")} subtitle={t("profile.languageSub")}>
      <SettingsCard>
        {LANGUAGES.map((option) => (
          <Pressable
            key={option.key}
            testID={`language-${option.key}`}
            onPress={() => choose(option.key)}
            style={[styles.row, lang === option.key && styles.rowActive]}
          >
            <View style={styles.rowTexts}>
              <Text style={[styles.rowLabel, lang === option.key && styles.rowLabelActive]}>{option.native}</Text>
              <Text style={styles.rowSub}>{option.label}</Text>
            </View>
            {saving === option.key ? (
              <Feather name="loader" size={18} color={colors.brand} />
            ) : lang === option.key ? (
              <Feather name="check-circle" size={20} color={colors.brand} />
            ) : null}
          </Pressable>
        ))}
      </SettingsCard>
      <SettingsNote testID="language-note" text={t("settings.langNote")} />
    </SettingsShell>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 60,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowActive: { borderColor: colors.brand, backgroundColor: colors.brandTint },
  rowTexts: { flex: 1 },
  rowLabel: { fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 21, color: colors.text },
  rowLabelActive: { color: colors.brand },
  rowSub: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
});
