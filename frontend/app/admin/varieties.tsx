import * as ImagePicker from "expo-image-picker";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api, mediaUrl, uploadFile } from "@/src/api/client";
import { AdminShell, Panel, StatCard, adminStyles } from "@/src/components/AdminShell";
import { AppButton } from "@/src/components/AppButton";
import { ConfirmSheet } from "@/src/components/ConfirmSheet";
import { AdminTextField } from "@/src/components/PriceForm";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

type Variety = {
  id: string;
  commodity_id: string;
  commodity: string;
  slug: string;
  name: string;
  description: string | null;
  commercial_use: string | null;
  colour: string | null;
  photo_url: string | null;
};

type Draft = { name: string; description: string; commercial_use: string; colour: string };

const EMPTY: Draft = { name: "", description: "", commercial_use: "", colour: "" };
const draftOf = (v: Variety): Draft => ({
  name: v.name,
  description: v.description ?? "",
  commercial_use: v.commercial_use ?? "",
  colour: v.colour ?? "",
});

/** Only what the admin typed is sent, so an empty box never wipes text it never showed. */
const body = (d: Draft) => ({
  name: d.name.trim(),
  description: d.description.trim() || null,
  commercial_use: d.commercial_use.trim() || null,
  colour: d.colour.trim() || null,
});

export default function AdminVarieties() {
  const toast = useToast();
  const [items, setItems] = useState<Variety[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [editing, setEditing] = useState<Variety | null>(null);
  const [addingTo, setAddingTo] = useState<Variety | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [removing, setRemoving] = useState<Variety | null>(null);

  const load = useCallback(() => {
    api<{ items: Variety[] }>("/admin/varieties", { auth: true })
      .then((r) => setItems(r.items))
      .catch(() => setItems([]));
  }, []);
  useEffect(load, [load]);

  const pick = async (item: Variety) => {
    setMessage(null);
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.85 });
    if (picked.canceled || !picked.assets?.length) return;
    const asset = picked.assets[0];
    setBusy(item.id);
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

  const clearPhoto = async (item: Variety) => {
    await api(
      `/admin/varieties/photo?slug=${encodeURIComponent(item.slug)}&name=${encodeURIComponent(item.name)}`,
      { auth: true, method: "DELETE" },
    );
    load();
  };

  const save = async () => {
    const target = editing ?? addingTo;
    if (!target) return;
    if (!draft.name.trim()) {
      setMessage("A variety needs a name.");
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      if (editing) {
        await api(`/admin/varieties/${editing.id}`, { auth: true, method: "PATCH", body: body(draft) });
        toast.show(`${draft.name.trim()} saved`);
      } else {
        await api("/admin/varieties", {
          auth: true,
          method: "POST",
          body: { commodity_id: target.commodity_id, ...body(draft) },
        });
        toast.show(`${draft.name.trim()} added to ${target.commodity}`);
      }
      setEditing(null);
      setAddingTo(null);
      setDraft(EMPTY);
      load();
    } catch (e: any) {
      setMessage(e?.message ?? "Could not save that variety.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!removing) return;
    try {
      await api(`/admin/varieties/${removing.id}`, { auth: true, method: "DELETE" });
      toast.show(`${removing.name} removed`);
      load();
    } catch (e: any) {
      setMessage(e?.message ?? "Could not remove that variety.");
    } finally {
      setRemoving(null);
    }
  };

  const groups: Record<string, Variety[]> = {};
  (items ?? []).forEach((i) => (groups[i.commodity] = [...(groups[i.commodity] ?? []), i]));
  const withPhoto = (items ?? []).filter((i) => i.photo_url).length;
  const described = (items ?? []).filter((i) => i.description).length;

  const form = (target: Variety, mode: "edit" | "add") => (
    <View style={styles.form} testID={`variety-form-${mode}`}>
      <Text style={adminStyles.mutedText}>
        {mode === "edit"
          ? `Editing ${target.name} — traders see this in the ${target.commodity} guide.`
          : `A new variety of ${target.commodity}.`}
      </Text>
      <View style={styles.formRow}>
        <AdminTextField
          label="Variety name"
          value={draft.name}
          onChange={(v) => setDraft({ ...draft, name: v })}
          testID="variety-name"
        />
        <AdminTextField
          label="Colour (optional)"
          value={draft.colour}
          onChange={(v) => setDraft({ ...draft, colour: v })}
          testID="variety-colour"
        />
      </View>
      <AdminTextField
        label="What it is"
        value={draft.description}
        onChange={(v) => setDraft({ ...draft, description: v })}
        testID="variety-description"
      />
      <AdminTextField
        label="Who buys it"
        value={draft.commercial_use}
        onChange={(v) => setDraft({ ...draft, commercial_use: v })}
        testID="variety-use"
      />
      <View style={styles.formRow}>
        <AppButton testID="variety-save" label="Save" loading={saving} onPress={save} />
        <AppButton
          testID="variety-cancel"
          label="Cancel"
          variant="outline"
          onPress={() => {
            setEditing(null);
            setAddingTo(null);
            setDraft(EMPTY);
            setMessage(null);
          }}
        />
      </View>
    </View>
  );

  return (
    <AdminShell
      testID="admin-varieties"
      title="Varieties & Grades"
      subtitle="The names, descriptions and photos traders see in the Commodity Guide"
    >
      {!items ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <>
          <View style={adminStyles.grid}>
            <StatCard label="Varieties & grades" value={items.length} icon="layers" />
            <StatCard label="With a description" value={described} icon="file-text" />
            <StatCard label="With photo" value={withPhoto} icon="image" tone="gold" />
          </View>
          {message ? <Text style={styles.err}>{message}</Text> : null}
          {Object.entries(groups).map(([commodity, rows]) => (
            <Panel key={commodity} title={commodity}>
              {rows.map((item) => (
                <View key={item.id}>
                  <View style={styles.row}>
                    <Pressable testID={`variety-upload-${item.id}`} onPress={() => pick(item)} style={styles.thumb}>
                      {item.photo_url ? (
                        <Image source={{ uri: mediaUrl(item.photo_url) }} style={styles.img} resizeMode="cover" />
                      ) : busy === item.id ? (
                        <ActivityIndicator color={colors.brand} />
                      ) : (
                        <Text style={styles.plus}>＋</Text>
                      )}
                    </Pressable>
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <Text style={adminStyles.cellText}>{item.name}</Text>
                      <Text style={adminStyles.mutedText} numberOfLines={2}>
                        {item.description || "No description yet"}
                      </Text>
                      {item.commercial_use ? (
                        <Text style={styles.use} numberOfLines={1}>
                          {item.commercial_use}
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.actions}>
                      <Pressable
                        testID={`variety-edit-${item.id}`}
                        hitSlop={8}
                        onPress={() => {
                          setAddingTo(null);
                          setEditing(item);
                          setDraft(draftOf(item));
                          setMessage(null);
                        }}
                      >
                        <Text style={styles.action}>Edit</Text>
                      </Pressable>
                      {item.photo_url ? (
                        <Pressable onPress={() => clearPhoto(item)} hitSlop={8}>
                          <Text style={styles.remove}>Remove photo</Text>
                        </Pressable>
                      ) : null}
                      <Pressable testID={`variety-delete-${item.id}`} hitSlop={8} onPress={() => setRemoving(item)}>
                        <Text style={styles.remove}>Delete</Text>
                      </Pressable>
                    </View>
                  </View>
                  {editing?.id === item.id ? form(item, "edit") : null}
                </View>
              ))}
              {addingTo?.commodity_id === rows[0].commodity_id ? (
                form(rows[0], "add")
              ) : (
                <Pressable
                  testID={`variety-add-${rows[0].slug}`}
                  onPress={() => {
                    setEditing(null);
                    setAddingTo(rows[0]);
                    setDraft(EMPTY);
                    setMessage(null);
                  }}
                  style={styles.addRow}
                >
                  <Text style={styles.action}>＋ Add a variety of {commodity}</Text>
                </Pressable>
              )}
            </Panel>
          ))}
        </>
      )}
      <ConfirmSheet
        visible={!!removing}
        title="Remove this variety?"
        body={
          removing
            ? `${removing.name} will stop showing in the ${removing.commodity} guide, along with its photograph.`
            : ""
        }
        confirmLabel="Remove"
        onConfirm={remove}
        onCancel={() => setRemoving(null)}
      />
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  thumb: { width: 56, height: 56, borderRadius: radius.md, backgroundColor: colors.brandTint, alignItems: "center", justifyContent: "center", overflow: "hidden", borderWidth: 1, borderColor: colors.divider },
  img: { width: "100%", height: "100%" },
  plus: { fontFamily: fonts.bold, fontSize: 22, color: colors.brand },
  actions: { alignItems: "flex-end", gap: 4 },
  action: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
  remove: { fontFamily: fonts.semibold, fontSize: 12, color: colors.error },
  use: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.textMuted },
  form: { gap: spacing.sm, paddingVertical: spacing.sm, paddingLeft: spacing.sm, borderLeftWidth: 2, borderLeftColor: colors.brand },
  formRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "flex-end" },
  addRow: { paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  err: { fontFamily: fonts.semibold, fontSize: 12, color: colors.error },
});
