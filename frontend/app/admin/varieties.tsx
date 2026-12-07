import * as ImagePicker from "expo-image-picker";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api, mediaUrl, uploadFile } from "@/src/api/client";
import { AdminShell, Panel, StatCard, adminStyles } from "@/src/components/AdminShell";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

export default function AdminVarieties() {
  const [items, setItems] = useState<any[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    api<any>("/admin/varieties", { auth: true }).then((r) => setItems(r.items)).catch(() => setItems([]));
  }, []);
  useEffect(load, [load]);

  const pick = async (item: any) => {
    setMessage(null);
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.85 });
    if (picked.canceled || !picked.assets?.length) return;
    const asset = picked.assets[0];
    const key = `${item.slug}::${item.name}`;
    setBusy(key);
    try {
      await uploadFile(
        "/admin/varieties/photo/upload",
        { uri: asset.uri, name: asset.fileName ?? "variety.jpg", type: asset.mimeType ?? "image/jpeg" },
        { slug: item.slug, name: item.name },
      );
      load();
    } catch (e: any) {
      setMessage(e?.message ?? "Could not upload that photograph.");
    } finally {
      setBusy(null);
    }
  };

  const clear = async (item: any) => {
    await api(`/admin/varieties/photo?slug=${encodeURIComponent(item.slug)}&name=${encodeURIComponent(item.name)}`, { auth: true, method: "DELETE" });
    load();
  };

  const groups: Record<string, any[]> = {};
  (items ?? []).forEach((i) => (groups[i.commodity] = [...(groups[i.commodity] ?? []), i]));
  const withPhoto = (items ?? []).filter((i) => i.photo_url).length;

  return (
    <AdminShell testID="admin-varieties" title="Variety Photos" subtitle="Photos shown in the Commodity Guide">
      {!items ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <>
          <View style={adminStyles.grid}>
            <StatCard label="Varieties & grades" value={items.length} icon="layers" />
            <StatCard label="With photo" value={withPhoto} icon="image" tone="gold" />
          </View>
          {message ? <Text style={styles.err}>{message}</Text> : null}
          {Object.entries(groups).map(([commodity, rows]) => (
            <Panel key={commodity} title={commodity}>
              {rows.map((item) => {
                const key = `${item.slug}::${item.name}`;
                return (
                  <View key={key} style={styles.row}>
                    <Pressable testID={`variety-upload-${key}`} onPress={() => pick(item)} style={styles.thumb}>
                      {item.photo_url ? (
                        <Image source={{ uri: mediaUrl(item.photo_url) }} style={styles.img} resizeMode="cover" />
                      ) : busy === key ? (
                        <ActivityIndicator color={colors.brand} />
                      ) : (
                        <Text style={styles.plus}>＋</Text>
                      )}
                    </Pressable>
                    <View style={{ flex: 1 }}>
                      <Text style={adminStyles.cellText}>{item.name}</Text>
                      <Text style={adminStyles.mutedText}>{item.photo_url ? "Photo set" : "No photo — tap the square to add"}</Text>
                    </View>
                    {item.photo_url ? (
                      <Pressable onPress={() => clear(item)} hitSlop={8}><Text style={styles.remove}>Remove</Text></Pressable>
                    ) : null}
                  </View>
                );
              })}
            </Panel>
          ))}
        </>
      )}
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  thumb: { width: 56, height: 56, borderRadius: radius.md, backgroundColor: colors.brandTint, alignItems: "center", justifyContent: "center", overflow: "hidden", borderWidth: 1, borderColor: colors.divider },
  img: { width: "100%", height: "100%" },
  plus: { fontFamily: fonts.bold, fontSize: 22, color: colors.brand },
  remove: { fontFamily: fonts.semibold, fontSize: 12, color: colors.error },
  err: { fontFamily: fonts.semibold, fontSize: 12, color: colors.error },
});
