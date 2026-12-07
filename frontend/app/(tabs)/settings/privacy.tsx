import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { SettingsCard, SettingsNote, SettingsShell } from "@/src/components/SettingsShell";
import { useI18n } from "@/src/i18n";
import { colors, fonts, spacing } from "@/src/theme/tokens";

const PROMISES = [
  {
    icon: "phone-off",
    title: "Your number is never displayed",
    body: "No trader sees your phone number as text. Calls and WhatsApp messages are placed through the app.",
  },
  {
    icon: "users",
    title: "Contacts stay on your device",
    body: "Contact matching only counts how many contacts you share with a business. Your contact list is never shown to anyone.",
  },
  {
    icon: "eye-off",
    title: "Nothing public without approval",
    body: "Your business appears in Connect only after the MandiVista team approves it.",
  },
  {
    icon: "search",
    title: "Search results are not for sale",
    body: "A paid plan can never move a business above a more relevant one in search.",
  },
  {
    icon: "star",
    title: "No public ratings",
    body: "MandiVista has no public reviews, ratings or reputation scores. Nobody can damage your standing with a rating.",
  },
  {
    icon: "download",
    title: "No bulk export",
    body: "The trader directory cannot be exported or downloaded in bulk by anyone.",
  },
] as const;

export default function PrivacyScreen() {
  const { t } = useI18n();
  return (
    <SettingsShell testID="settings-privacy" title={t("settings.privacyTitle")} subtitle={t("profile.privacySub")}>
      <SettingsCard title="How MandiVista protects you" testID="privacy-promises">
        {PROMISES.map((item) => (
          <View key={item.title} style={styles.row}>
            <View style={styles.icon}>
              <Feather name={item.icon} size={16} color={colors.brand} />
            </View>
            <View style={styles.texts}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.body}>{item.body}</Text>
            </View>
          </View>
        ))}
      </SettingsCard>

      <SettingsCard title="Your data" testID="privacy-data">
        <Text style={styles.body}>
          MandiVista stores your name, mobile number, business details and the commodities you follow.
          You can edit them any time from Personal and Business Information.
        </Text>
        <Text style={styles.body}>
          To delete your account and everything linked to it, contact support from Help & Support.
        </Text>
      </SettingsCard>

      <SettingsNote testID="privacy-note" text="The full privacy policy and terms document will be linked here once your legal copy is finalised." />
    </SettingsShell>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.md, paddingVertical: spacing.sm },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.brandTint, alignItems: "center", justifyContent: "center" },
  texts: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
});
