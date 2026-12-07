import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { SettingsCard, SettingsNote, SettingsShell } from "@/src/components/SettingsShell";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

const FAQS = [
  {
    q: "Why is my business not visible in Connect yet?",
    a: "Every business profile is reviewed by the MandiVista team before it appears publicly. You keep full access to prices, news and search while the review is pending.",
  },
  {
    q: "How do I get the Verified badge?",
    a: "Add your GSTIN in Business Information. Verification is granted after the team checks it — it is never self-declared.",
  },
  {
    q: "Why can I not see a trader's phone number?",
    a: "Numbers are never shown as plain text. Tap Call or WhatsApp and the app connects you directly, so both sides stay protected from scraping.",
  },
  {
    q: "How many traders can I contact on the Free plan?",
    a: "Three businesses a day. Calling and messaging the same business counts once. Pro removes the limit.",
  },
  {
    q: "Where do the mandi prices come from?",
    a: "Prices come from market observations stored by MandiVista. Each commodity page shows the reporting mandi and the last update time.",
  },
  {
    q: "Why does an analysis sometimes say a factor is unavailable?",
    a: "MandiVista shows a signal only where it has data. Weather, export and policy factors stay marked unavailable until those sources are connected, instead of showing a guess.",
  },
];

export default function HelpScreen() {
  const { t } = useI18n();
  const toast = useToast();
  const [open, setOpen] = useState<number | null>(0);

  const contact = async (url: string, fallback: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) throw new Error("unsupported");
      await Linking.openURL(url);
    } catch {
      toast.show(fallback, "info");
    }
  };

  return (
    <SettingsShell testID="settings-help" title={t("settings.helpTitle")} subtitle={t("profile.helpSub")}>
      <SettingsCard title="Frequently asked questions" testID="help-faqs">
        {FAQS.map((faq, index) => (
          <Pressable
            key={faq.q}
            testID={`help-faq-${index}`}
            onPress={() => setOpen(open === index ? null : index)}
            style={styles.faq}
          >
            <View style={styles.faqHead}>
              <Text style={styles.faqQuestion}>{faq.q}</Text>
              <Feather name={open === index ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
            </View>
            {open === index ? <Text style={styles.faqAnswer}>{faq.a}</Text> : null}
          </Pressable>
        ))}
      </SettingsCard>

      <SettingsCard title="Contact us" testID="help-contact">
        <Pressable
          testID="help-whatsapp"
          onPress={() => contact("https://wa.me/", "Add your support WhatsApp number to enable this")}
          style={styles.contactRow}
        >
          <View style={styles.contactIcon}>
            <Feather name="message-circle" size={17} color={colors.brand} />
          </View>
          <View style={styles.contactTexts}>
            <Text style={styles.contactTitle}>WhatsApp support</Text>
            <Text style={styles.contactSub}>Fastest way to reach the team</Text>
          </View>
          <Feather name="chevron-right" size={18} color={colors.textMuted} />
        </Pressable>
        <Pressable
          testID="help-email"
          onPress={() => contact("mailto:", "Add your support email to enable this")}
          style={styles.contactRow}
        >
          <View style={styles.contactIcon}>
            <Feather name="mail" size={17} color={colors.brand} />
          </View>
          <View style={styles.contactTexts}>
            <Text style={styles.contactTitle}>Email support</Text>
            <Text style={styles.contactSub}>For account and verification queries</Text>
          </View>
          <Feather name="chevron-right" size={18} color={colors.textMuted} />
        </Pressable>
      </SettingsCard>

      <SettingsNote testID="help-note" text="Support contact details are not configured yet. Share your support WhatsApp number and email and both buttons go live." />
    </SettingsShell>
  );
}

const styles = StyleSheet.create({
  faq: { gap: 6, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  faqHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  faqQuestion: { flex: 1, fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  faqAnswer: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  contactRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 52 },
  contactIcon: { width: 38, height: 38, borderRadius: radius.sm, backgroundColor: colors.brandTint, alignItems: "center", justifyContent: "center" },
  contactTexts: { flex: 1 },
  contactTitle: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  contactSub: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
});
