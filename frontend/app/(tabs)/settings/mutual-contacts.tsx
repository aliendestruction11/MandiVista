import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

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
        <Text style={styles.countLabel}>businesses share contacts with you</Text>
      </SettingsCard>

      {!data?.identities_visible ? (
        <SettingsCard testID="mutual-locked">
          <View style={styles.lockRow}>
            <Feather name="lock" size={18} color={colors.gold} />
            <Text style={styles.lockTitle}>Names are a Pro feature</Text>
          </View>
          <Text style={styles.body}>
            On the Free plan you see how many contacts you share with a business, which is enough to
            judge trust. Pro reveals who they are.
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
            No shared contacts found yet. Allow contact access from onboarding or your device
            settings and matches appear here as more traders join.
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
            </View>
            <Feather name="chevron-right" size={18} color={colors.textMuted} />
          </Pressable>
        ))
      )}

      <SettingsNote testID="mutual-privacy-note" text="Your contact list never leaves your device as a list. MandiVista only counts overlaps to show shared-contact numbers." />
    </SettingsShell>
  );
}

const styles = StyleSheet.create({
  count: { fontFamily: fonts.extrabold, fontSize: 34, color: colors.brand },
  countLabel: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary },
  lockRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  lockTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.textSecondary },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.brandTint, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.bold, fontSize: 14, color: colors.brand },
  cardTexts: { flex: 1 },
  cardName: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  cardMeta: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
});
