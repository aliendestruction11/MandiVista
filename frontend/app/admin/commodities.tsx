import * as ImagePicker from "expo-image-picker";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, Linking, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api, mediaUrl, uploadFile } from "@/src/api/client";
import { AdminShell, Panel, StatCard, adminStyles } from "@/src/components/AdminShell";
import { AppButton } from "@/src/components/AppButton";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

export default function AdminCommodities() {
  const [data, setData] = useState<any>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);

  const load = useCallback(() => {
    api("/admin/commodities", { auth: true })
      .then(setData)
      .catch(() => setData({ items: [], note: "Could not load commodities." }));
  }, []);

  useEffect(load, [load]);

  const save = async (commodityId: string) => {
    setWorking(true);
    setMessage(null);
    try {
      await api(`/admin/commodities/${commodityId}/photo`, {
        auth: true,
        method: "PATCH",
        body: { photo_url: url.trim() || null },
      });
      setEditing(null);
      setUrl("");
      load();
    } catch (error: any) {
      setMessage(error?.message ?? "Could not save that photo.");
    } finally {
      setWorking(false);
    }
  };

  const pickAndUpload = async (commodityId: string) => {
    setMessage(null);
    // Android's own photo picker needs no permission, and asking for one would make Google
    // review the app for broad photo access. Only iOS still gets the up-front check.
    if (Platform.OS === "ios") {
      const current = await ImagePicker.getMediaLibraryPermissionsAsync();
      if (!current.granted) {
        if (!current.canAskAgain) {
          setBlocked(true);
          setMessage("Photo access is turned off for MandiVista.");
          return;
        }
        const asked = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!asked.granted) {
          setBlocked(!asked.canAskAgain);
          setMessage("We need your photo library to pick a commodity photograph.");
          return;
        }
      }
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.85,
    });
    if (picked.canceled || !picked.assets?.length) return;

    const asset = picked.assets[0];
    setWorking(true);
    try {
      await uploadFile(`/admin/commodities/${commodityId}/photo/upload`, {
        uri: asset.uri,
        name: asset.fileName ?? "commodity.jpg",
        type: asset.mimeType ?? "image/jpeg",
      });
      setEditing(null);
      load();
    } catch (error: any) {
      setMessage(error?.message ?? "Could not upload that photograph.");
    } finally {
      setWorking(false);
    }
  };

  const withPhoto = data?.items?.filter((item: any) => item.has_photo).length ?? 0;

  return (
    <AdminShell
      testID="admin-commodities"
      title="Commodity Photos"
      subtitle="Every screen reads the photo from here"
    >
      {!data ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <>
          <View style={adminStyles.grid}>
            <StatCard testID="cmp-total" label="Commodities" value={data.items.length} icon="package" />
            <StatCard testID="cmp-with-photo" label="Real photo set" value={withPhoto} icon="image" tone="gold" />
            <StatCard
              testID="cmp-placeholder"
              label="On placeholder"
              value={data.items.length - withPhoto}
              icon="alert-circle"
            />
          </View>

          <Panel testID="cmp-list" title="Commodities">
            <Text style={adminStyles.note}>{data.note}</Text>
            {data.items.map((item: any) => (
              <View key={item.id} style={styles.row}>
                <View style={styles.thumb}>
                  {item.photo_url ? (
                    <Image source={{ uri: mediaUrl(item.photo_url) }} style={styles.thumbImage} resizeMode="cover" />
                  ) : (
                    <Text style={styles.thumbLetter}>{item.name.charAt(0)}</Text>
                  )}
                </View>
                <View style={styles.meta}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={adminStyles.mutedText}>
                    {item.has_photo ? "Photo set" : "Using placeholder"}
                    {item.category ? ` · ${item.category}` : ""}
                  </Text>
                  {editing === item.id ? (
                    <View style={styles.editRow}>
                      <AppButton
                        testID={`cmp-upload-${item.id}`}
                        label="Upload a photograph"
                        loading={working}
                        onPress={() => pickAndUpload(item.id)}
                      />
                      <Text style={adminStyles.mutedText}>or point at a hosted image</Text>
                      <TextInput
                        testID={`cmp-url-${item.id}`}
                        value={url}
                        onChangeText={setUrl}
                        placeholder="https://… photo URL (leave blank to clear)"
                        placeholderTextColor={colors.textMuted}
                        autoCapitalize="none"
                        style={styles.input}
                      />
                      <AppButton
                        testID={`cmp-save-${item.id}`}
                        label="Save"
                        loading={working}
                        onPress={() => save(item.id)}
                      />
                    </View>
                  ) : null}
                </View>
                <Pressable
                  testID={`cmp-edit-${item.id}`}
                  onPress={() => {
                    setEditing(editing === item.id ? null : item.id);
                    setUrl(item.photo_url ?? "");
                    setMessage(null);
                  }}
                  style={styles.editButton}
                >
                  <Text style={styles.editText}>{editing === item.id ? "Cancel" : "Change"}</Text>
                </Pressable>
              </View>
            ))}
            {message ? <Text style={styles.error}>{message}</Text> : null}
            {blocked ? (
              <AppButton
                testID="cmp-open-settings"
                label="Open settings"
                variant="outline"
                onPress={() => Linking.openSettings()}
              />
            ) : null}
          </Panel>
        </>
      )}
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.brandTint,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumbImage: { width: "100%", height: "100%" },
  thumbLetter: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.brand },
  meta: { flex: 1 },
  name: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  editRow: { marginTop: spacing.sm, gap: spacing.sm },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.text,
  },
  editButton: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  editText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textSecondary },
  error: { fontFamily: fonts.medium, fontSize: 11, color: colors.error, marginTop: spacing.sm },
});
