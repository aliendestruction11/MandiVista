import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { SettingsCard, SettingsShell } from "@/src/components/SettingsShell";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";
import { timeAgo } from "@/src/utils/time";

type SavedNewsItem = {
  id: string;
  headline?: string;
  headline_hi?: string | null;
  summary?: string;
  category?: string | null;
  published_at?: string | null;
  [key: string]: unknown;
};

export default function SavedNewsScreen() {
  const router = useRouter();
  const toast = useToast();
  const { t } = useI18n();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await api<{ items: SavedNewsItem[] }>("/news/saved", { auth: true });
      setItems(data.items);
    } catch {
      toast.show(t("common.error"), "error");
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);

  const unsave = async (item: any) => {
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    try {
      await api(`/news/${item.id}/bookmark`, { method: "DELETE", auth: true });
    } catch {
      toast.show(t("common.error"), "error");
      load();
    }
  };

  return (
    <SettingsShell testID="settings-saved-news" title={t("profile.savedNews")} loading={loading}>
      {items.length === 0 ? (
        <SettingsCard testID="saved-news-empty">
          <Feather name="bookmark" size={20} color={colors.textMuted} />
          <Text style={styles.emptyTitle}>Nothing saved yet</Text>
          <Text style={styles.body}>Tap the bookmark on any story in Market News to keep it here.</Text>
          <AppButton
            testID="saved-news-browse"
            label="Open Market News"
            variant="outline"
            onPress={() => router.push("/news")}
          />
        </SettingsCard>
      ) : (
        items.map((item) => (
          <Pressable
            key={item.id}
            testID={`saved-news-${item.id}`}
            onPress={() => router.push(`/news/${item.id}`)}
            style={styles.card}
          >
            <View style={styles.cardTop}>
              {item.category ? (
                <View style={styles.tag}><Text style={styles.tagText}>{item.category}</Text></View>
              ) : null}
              <Pressable testID={`saved-news-remove-${item.id}`} onPress={() => unsave(item)} hitSlop={10}>
                <Feather name="bookmark" size={17} color={colors.brand} />
              </Pressable>
            </View>
            <Text style={styles.headline}>{item.headline}</Text>
            <Text style={styles.meta}>{timeAgo(item.published_at)} · {item.source_name}</Text>
          </Pressable>
        ))
      )}
    </SettingsShell>
  );
}

const styles = StyleSheet.create({
  emptyTitle: { fontFamily: fonts.semibold, fontSize: 15.5, lineHeight: 21, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
  card: { backgroundColor: colors.surfaceCard, borderRadius: radius.md, padding: spacing.md, gap: 6 },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  tag: { backgroundColor: colors.brandTint, borderRadius: radius.sm, paddingVertical: 3, paddingHorizontal: 8 },
  tagText: { fontFamily: fonts.semibold, fontSize: 10, lineHeight: 14, color: colors.brand },
  headline: { fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textMuted },
});
