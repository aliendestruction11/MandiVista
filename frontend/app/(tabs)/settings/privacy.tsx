import { Feather } from "@expo/vector-icons";
import * as Contacts from "expo-contacts";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { ConfirmSheet } from "@/src/components/ConfirmSheet";
import { ConsentSheet } from "@/src/components/ConsentSheet";
import { SettingsCard, SettingsNote, SettingsShell } from "@/src/components/SettingsShell";
import { useToast } from "@/src/components/Toast";
import { useAuth } from "@/src/context/AuthContext";
import { useI18n } from "@/src/i18n";
import { useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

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

type Consent = { purpose: string; granted: boolean; version?: string };

export default function PrivacyScreen() {
  const styles = useScaledStyles(baseStyles);
  const router = useRouter();
  const toast = useToast();
  const { t } = useI18n();
  const { signOut } = useAuth();

  const [consent, setConsent] = useState<Consent | null>(null);
  const [asking, setAsking] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [working, setWorking] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api<{ items: Consent[] }>("/consents", { auth: true });
      setConsent(data.items.find((c) => c.purpose === "contact_sync") ?? null);
    } catch {
      setConsent(null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const grant = async (version: string) => {
    setWorking(true);
    try {
      const permission = await Contacts.requestPermissionsAsync();
      if (!permission.granted) {
        toast.show("Contact access was not allowed on your phone.", "info");
        return;
      }
      const { data } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers, Contacts.Fields.Name],
        pageSize: 2000,
      });
      const contacts = data
        .flatMap((c) => (c.phoneNumbers ?? []).map((e) => ({ mobile: e.number ?? "", name: c.name ?? null })))
        .filter((e) => e.mobile);
      const result = await api<{ matched: number }>("/contacts/sync", {
        method: "POST",
        auth: true,
        body: { contacts, consent_version: version },
      });
      toast.show(`${result.matched} businesses matched`, "success");
      setAsking(false);
      load();
    } catch (e: any) {
      toast.show(e?.message === "network" ? t("common.network") : t("common.error"), "error");
    } finally {
      setWorking(false);
    }
  };

  const withdraw = async () => {
    setWorking(true);
    try {
      const result = await api<{ erased: number }>("/consents", {
        method: "POST",
        auth: true,
        body: { purpose: "contact_sync", granted: false },
      });
      toast.show(`${result.erased} stored contact hashes deleted`, "success");
      setWithdrawing(false);
      load();
    } catch {
      toast.show(t("common.error"), "error");
    } finally {
      setWorking(false);
    }
  };

  const deleteAccount = async () => {
    setWorking(true);
    try {
      await api("/account", { method: "DELETE", auth: true });
      setDeleting(false);
      toast.show("Your account and data have been deleted.", "success");
      await signOut();
      router.replace("/login");
    } catch {
      toast.show(t("common.error"), "error");
      setWorking(false);
    }
  };

  const granted = Boolean(consent?.granted);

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

      <SettingsCard title="Contact matching" testID="privacy-consent">
        <View style={styles.statusRow}>
          <View style={[styles.dot, granted ? styles.dotOn : styles.dotOff]} />
          <Text style={styles.status}>{granted ? "Switched on" : "Switched off"}</Text>
        </View>
        <Text style={styles.body}>
          {granted
            ? "Your phone contacts are matched as one-way hashes so you can see who you know in common. Withdrawing deletes every stored hash and name straight away."
            : "Turn this on to see how many contacts you share with a business before you call. Only one-way hashes are stored, never a readable number."}
        </Text>
        <Pressable
          testID={granted ? "privacy-withdraw" : "privacy-grant"}
          onPress={() => (granted ? setWithdrawing(true) : setAsking(true))}
          style={[styles.action, granted && styles.actionDanger]}
        >
          <Feather
            name={granted ? "slash" : "user-plus"}
            size={15}
            color={granted ? colors.downInk : colors.brand}
          />
          <Text style={[styles.actionText, granted && styles.actionTextDanger]}>
            {granted ? "Withdraw consent" : "Allow contact matching"}
          </Text>
        </Pressable>
      </SettingsCard>

      <SettingsCard title="Documents" testID="privacy-docs">
        {[
          { label: "Privacy Policy", doc: "privacy", icon: "shield" as const },
          { label: "Terms of Use", doc: "terms", icon: "file-text" as const },
        ].map((item) => (
          <Pressable
            key={item.doc}
            testID={`privacy-open-${item.doc}`}
            style={styles.linkRow}
            onPress={() => router.push({ pathname: "/settings/legal", params: { doc: item.doc } })}
          >
            <Feather name={item.icon} size={16} color={colors.brand} />
            <Text style={styles.linkText}>{item.label}</Text>
            <Feather name="chevron-right" size={18} color={colors.textMuted} />
          </Pressable>
        ))}
      </SettingsCard>

      <SettingsCard title="Your data" testID="privacy-data">
        <Text style={styles.body}>
          MandiVista stores your name, mobile number, business details and the commodities you follow.
          You can edit them any time from Personal and Business Information.
        </Text>
        <Pressable testID="privacy-delete" style={[styles.action, styles.actionDanger]} onPress={() => setDeleting(true)}>
          <Feather name="trash-2" size={15} color={colors.downInk} />
          <Text style={[styles.actionText, styles.actionTextDanger]}>Delete my account</Text>
        </Pressable>
        <Text style={styles.fine}>
          Deleting removes your profile, watchlist, alerts, saved traders and contact hashes. Invoices are
          kept for as long as tax law requires.
        </Text>
      </SettingsCard>

      <SettingsNote
        testID="privacy-note"
        text="Questions about your data? Write to support@mandivista.in and we reply within 30 days."
      />

      <ConsentSheet visible={asking} working={working} onAgree={grant} onDismiss={() => setAsking(false)} />
      <ConfirmSheet
        testID="withdraw-confirm"
        visible={withdrawing}
        working={working}
        destructive
        title="Withdraw contact matching?"
        body="Every stored contact hash and name is deleted straight away. Mutual counts disappear for you and for the businesses you matched with."
        confirmLabel="Withdraw and delete"
        onConfirm={withdraw}
        onCancel={() => setWithdrawing(false)}
      />
      <ConfirmSheet
        testID="delete-confirm"
        visible={deleting}
        working={working}
        destructive
        title="Delete your account?"
        body="This cannot be undone. Your profile, watchlist, alerts, saved traders and contact hashes are removed, and your business listing goes back to being unclaimed."
        confirmLabel="Delete my account"
        onConfirm={deleteAccount}
        onCancel={() => setDeleting(false)}
      />
    </SettingsShell>
  );
}

const baseStyles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.md, paddingVertical: spacing.sm },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.brandTint, alignItems: "center", justifyContent: "center" },
  texts: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  fine: { fontFamily: fonts.regular, fontSize: 10.5, lineHeight: 15, color: colors.textMuted, marginTop: spacing.xs },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotOn: { backgroundColor: colors.priceUp },
  dotOff: { backgroundColor: colors.textMuted },
  status: { fontFamily: fonts.semibold, fontSize: 12.5, lineHeight: 17, color: colors.text },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 9,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.brand,
    backgroundColor: colors.brandTint,
  },
  actionDanger: { borderColor: "#F3C9C9", backgroundColor: "#FDECEC" },
  actionText: { fontFamily: fonts.semibold, fontSize: 12.5, lineHeight: 17, color: colors.brand },
  actionTextDanger: { color: colors.downInk },
  linkRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm },
  linkText: { flex: 1, fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18, color: colors.text },
});
