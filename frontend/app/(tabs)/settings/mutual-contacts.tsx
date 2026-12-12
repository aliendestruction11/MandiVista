import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { SettingsCard, SettingsNote, SettingsShell } from "@/src/components/SettingsShell";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

export default function MutualContactsScreen() {
  const router = useRouter();
  const toast = useToast();
  const { t } = useI18n();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setData(await api("/contacts/mutual", { auth: true }));
    } catch {
      toast.show(t("common.error"), "error");
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);

  return (
    <SettingsShell
      testID="settings-mutual-contacts"
      title={t("profile.mutualContacts")}
      subtitle={t("profile.mutualSub")}
      loading={loading}
    >
      <SettingsCard testID="mutual-summary">
        <Text style={styles.count}>{data?.count ?? 0}</Text>
        <Text style={styles.countLabel}>
          shared contacts across {data?.business_count ?? 0} businesses
        </Text>
        {data?.contacts_synced === 0 ? (
          <>
            <Text style={styles.body}>
              No phone contacts synced yet. Allow contact matching and MandiVista compares only hashed
              numbers to find people you both already know.
            </Text>
            <AppButton
              testID="mutual-allow"
              label="Allow contact matching"
              variant="outline"
              onPress={() => router.push("/settings/privacy")}
            />
          </>
        ) : null}
      </SettingsCard>

      {!data?.identities_visible ? (
        <SettingsCard testID="mutual-locked">
          <View style={styles.lockRow}>
            <Feather name="lock" size={18} color={colors.gold} />
            <Text style={styles.lockTitle}>Names are a Pro feature</Text>
          </View>
          <Text style={styles.body}>
            On the Free plan you see how many contacts you share with a business, which is enough to
            judge trust. Pro shows their names — taken from your own phonebook, so you never learn
            a name you did not already have.
          </Text>
          <AppButton
            testID="mutual-upgrade"
            label={t("profile.managePlan")}
            variant="outline"
            onPress={() => router.push("/settings/plans")}
          />
        </SettingsCard>
      ) : data.items.length === 0 ? (
        <SettingsCard testID="mutual-empty">
          <Text style={styles.body}>
            No shared contacts found yet. Turn on contact matching in Settings, Privacy, and matches
            appear here as more traders join.
          </Text>
        </SettingsCard>
      ) : (
        data.items.map((item: any) => (
          <Pressable
            key={item.id}
            testID={`mutual-${item.id}`}
            onPress={() => router.push(`/business/${item.id}`)}
            style={styles.card}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{item.initials}</Text>
            </View>
            <View style={styles.cardTexts}>
              <Text style={styles.cardName}>{item.business_name}</Text>
              <Text style={styles.cardMeta}>{item.city}, {item.state}</Text>
              <Text style={styles.cardShared}>
                {item.shared_contacts} shared contact{item.shared_contacts > 1 ? "s" : ""}
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.textMuted} />
          </Pressable>
        ))
      )}

      <SettingsNote testID="mutual-privacy-note" text="A mutual contact is anyone saved in both phonebooks — they do not need to be on MandiVista. Only hashed numbers are compared, and names shown always come from your own contacts." />
    </SettingsShell>
  );
}

const styles = StyleSheet.create({
  count: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 32, color: colors.brand },
  countLabel: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
  lockRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  lockTitle: { fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 21, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.brandTint, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 18, color: colors.brand },
  cardTexts: { flex: 1 },
  cardName: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  cardMeta: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  cardShared: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.brand },
});
