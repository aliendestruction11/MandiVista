import { Feather } from "@/src/ui/icons";
import React, { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

export type ConsentNotice = {
  version: string;
  purpose: string;
  title: string;
  summary: string;
  points: string[];
  retention: string;
};

/** Shown if the server cannot be reached: consent must never be taken without a notice. */
const FALLBACK: ConsentNotice = {
  version: "2026-12-12",
  purpose: "contact_sync",
  title: "Allow contact matching",
  summary:
    "MandiVista can show how many phone contacts you share with another business, so you know who you have in common before you call a stranger.",
  points: [
    "Your phone numbers are converted to one-way hashes. We never store a readable number from your phone book.",
    "A name you have saved is kept only to show that shared contact back to you. It is never shown to the other side.",
    "We never call, message or market to anyone in your phone book, and we never sell or share this data.",
    "You can withdraw this at any time in Settings, Privacy. Withdrawing deletes every stored hash and name straight away.",
  ],
  retention: "Kept until you withdraw consent or delete your account.",
};

/**
 * The DPDP notice a user reads before contact matching is switched on. `onAgree` receives the
 * version of the notice that was actually shown, which the server stores with the consent.
 */
export function ConsentSheet({
  visible,
  onAgree,
  onDismiss,
  working = false,
}: {
  visible: boolean;
  onAgree: (version: string) => void;
  onDismiss: () => void;
  working?: boolean;
}) {
  const styles = useScaledStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const [notice, setNotice] = useState<ConsentNotice>(FALLBACK);

  useEffect(() => {
    if (!visible) return;
    api<ConsentNotice>("/legal/consent-notice")
      .then(setNotice)
      .catch(() => setNotice(FALLBACK));
  }, [visible]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onDismiss}>
      <Pressable style={styles.backdrop} onPress={onDismiss} />
      <View testID="consent-sheet" style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.handle} />
        <View style={styles.titleRow}>
          <View style={styles.shield}>
            <Feather name="shield" size={18} color={colors.brand} />
          </View>
          <Text style={styles.title}>{notice.title}</Text>
        </View>
        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={styles.summary}>{notice.summary}</Text>
          {notice.points.map((point) => (
            <View key={point} style={styles.row}>
              <Feather name="check" size={14} color={colors.brand} style={styles.tick} />
              <Text style={styles.point}>{point}</Text>
            </View>
          ))}
          <Text style={styles.retention}>{notice.retention}</Text>
        </ScrollView>
        <AppButton
          testID="consent-agree"
          label="Allow contact matching"
          loading={working}
          onPress={() => onAgree(notice.version)}
        />
        <Pressable testID="consent-decline" onPress={onDismiss} style={styles.decline} disabled={working}>
          <Text style={styles.declineText}>Not now</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const baseStyles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(11,31,58,0.35)" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: "86%",
    backgroundColor: colors.surfaceCard,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.divider },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.xs },
  shield: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.brandTint, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, fontFamily: fonts.extrabold, fontSize: 17, lineHeight: 23, color: colors.text },
  scroll: { flexGrow: 0 },
  summary: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.textSecondary, marginBottom: spacing.sm },
  row: { flexDirection: "row", gap: 8, alignItems: "flex-start", paddingVertical: 5 },
  tick: { marginTop: 2 },
  point: { flex: 1, fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.text },
  retention: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 16, color: colors.textMuted, marginTop: spacing.sm, marginBottom: spacing.sm },
  decline: { alignItems: "center", paddingVertical: spacing.sm },
  declineText: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
});
