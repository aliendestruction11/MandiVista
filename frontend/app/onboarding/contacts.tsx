import { Feather } from "@expo/vector-icons";
import * as Contacts from "expo-contacts";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { ConsentSheet } from "@/src/components/ConsentSheet";
import { OnboardingStep } from "@/src/components/OnboardingStep";
import { useToast } from "@/src/components/Toast";
import { useAuth } from "@/src/context/AuthContext";
import { ONBOARDING_STEPS, useOnboarding } from "@/src/context/OnboardingContext";
import { useI18n, type TKey } from "@/src/i18n";
import { useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

const POINTS: TKey[] = [
  "onb.contacts.point1",
  "onb.contacts.point2",
  "onb.contacts.point3",
];

type PermissionState = "undetermined" | "granted" | "denied" | "blocked";

export default function OnboardingContacts() {
  const styles = useScaledStyles(baseStyles);
  const router = useRouter();
  const { t } = useI18n();
  const toast = useToast();
  const { draft, update } = useOnboarding();
  const { refreshMe } = useAuth();

  const [permission, setPermission] = useState<PermissionState>("undetermined");
  //: The version of the DPDP notice the user agreed to, sent with the sync that reads the phone book.
  const [consentVersion, setConsentVersion] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [working, setWorking] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // Check before asking — never fire a request blindly.
    (async () => {
      try {
        const current = await Contacts.getPermissionsAsync();
        if (current.granted) setPermission("granted");
        else if (current.status === "denied" && !current.canAskAgain) setPermission("blocked");
        else if (current.status === "denied") setPermission("denied");
      } catch {
        setPermission("undetermined");
      }
    })();
  }, []);

  const requestAccess = async () => {
    if (permission === "blocked") {
      Linking.openSettings();
      return;
    }
    // The notice comes before the OS dialog: an OS permission is not consent under the DPDP Act.
    setAsking(true);
  };

  const agree = async (version: string) => {
    setConsentVersion(version);
    setAsking(false);
    setWorking(true);
    try {
      const result = await Contacts.requestPermissionsAsync();
      if (result.granted) {
        setPermission("granted");
        update({ contactsGranted: true });
        toast.show(t("onb.contacts.title"), "success");
      } else if (!result.canAskAgain) {
        setPermission("blocked");
      } else {
        setPermission("denied");
        toast.show(t("onb.contacts.denied"), "info");
      }
    } catch {
      setPermission("denied");
    } finally {
      setWorking(false);
    }
  };

  const submit = async () => {
    setSubmitting(true);
    try {
      await api("/onboarding", {
        method: "POST",
        auth: true,
        body: {
          name: draft.name.trim(),
          business_name: draft.businessName.trim(),
          business_types: draft.businessTypes,
          city: draft.city.trim(),
          state: draft.state,
          commodity_ids: draft.commodityIds,
          contacts_permission_granted: permission === "granted",
        },
      });

      if (permission === "granted" && consentVersion) {
        try {
          const { data } = await Contacts.getContactsAsync({
            fields: [Contacts.Fields.PhoneNumbers, Contacts.Fields.Name],
            pageSize: 2000,
          });
          // Names travel with the number so a shared contact can be shown by name to the
          // person who already has them saved. Only hashes are stored for matching.
          const contacts = data
            .flatMap((contact) =>
              (contact.phoneNumbers ?? []).map((entry) => ({
                mobile: entry.number ?? "",
                name: contact.name ?? null,
              })),
            )
            .filter((entry) => entry.mobile);
          if (contacts.length) {
            const result = await api<{ matched: number }>("/contacts/sync", {
              method: "POST",
              auth: true,
              body: { contacts, consent_version: consentVersion },
            });
            if (result.matched > 0) {
              toast.show(`${result.matched} ${t("onb.contacts.matched")}`, "success");
            }
          }
        } catch {
          // Mutual matching is additive — never block onboarding on it.
        }
      }

      await refreshMe();
      router.replace("/onboarding/done");
    } catch (e: any) {
      toast.show(e?.message === "network" ? t("common.network") : e?.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const ctaLabel =
    permission === "granted"
      ? t("onb.continue")
      : permission === "blocked"
        ? t("onb.contacts.settings")
        : t("onb.contacts.allow");

  return (
    <OnboardingStep
      testID="onboarding-contacts"
      hideSteps
      step={2}
      totalSteps={ONBOARDING_STEPS}
      title={t("onb.contacts.title")}
      subtitle={t("onb.contacts.body")}
      ctaLabel={ctaLabel}
      ctaLoading={working || submitting}
      onContinue={permission === "granted" ? submit : requestAccess}
      secondaryLabel={permission === "granted" ? undefined : t("onb.skip")}
      onSecondary={permission === "granted" ? undefined : submit}
    >
      <ConsentSheet
        visible={asking}
        working={working}
        onAgree={agree}
        onDismiss={() => setAsking(false)}
      />

      <View style={styles.iconBadge}>
        <Feather name="users" size={34} color={colors.brand} />
        <View style={styles.iconLink}>
          <Feather name="link" size={13} color={colors.onBrand} />
        </View>
      </View>

      <View style={styles.points}>
        {POINTS.map((key) => (
          <View key={key} style={styles.pointRow}>
            <Feather name="check-circle" size={16} color={colors.success} />
            <Text style={styles.pointText}>{t(key)}</Text>
          </View>
        ))}
      </View>

      {permission === "blocked" ? (
        <View testID="contacts-blocked-notice" style={styles.notice}>
          <Feather name="settings" size={16} color={colors.warning} />
          <Text style={styles.noticeText}>{t("onb.contacts.blocked")}</Text>
        </View>
      ) : null}

      {permission === "granted" ? (
        <View testID="contacts-granted-notice" style={styles.granted}>
          <Feather name="check-circle" size={16} color={colors.success} />
          <Text style={styles.grantedText}>{t("onb.contacts.title")}</Text>
        </View>
      ) : null}
    </OnboardingStep>
  );
}

const baseStyles = StyleSheet.create({
  iconBadge: {
    alignSelf: "center",
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.brandTint,
    alignItems: "center",
    justifyContent: "center",
  },
  iconLink: { position: "absolute", right: 2, bottom: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.logoGold, alignItems: "center", justifyContent: "center" },
  points: { gap: spacing.md },
  pointRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  pointText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 13.5,
    lineHeight: 18,
    color: colors.text,
  },
  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.goldTint,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  noticeText: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 18, color: colors.text },
  granted: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.brandTint,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  grantedText: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.brand },
});
