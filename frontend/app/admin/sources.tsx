import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AdminShell, Panel, StatCard, adminStyles } from "@/src/components/AdminShell";
import { AppButton } from "@/src/components/AppButton";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

export default function AdminSources() {
  const [status, setStatus] = useState<any>(null);
  const [sources, setSources] = useState<any[] | null>(null);
  const [name, setName] = useState("");
  const [externalId, setExternalId] = useState("");
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    api("/admin/webhook/status", { auth: true }).then(setStatus).catch(() => setStatus(null));
    api("/admin/sources", { auth: true })
      .then((data: any) => setSources(data.items))
      .catch(() => setSources([]));
  }, []);

  useEffect(load, [load]);

  const addSource = async () => {
    if (name.trim().length < 2) {
      setMessage("Give the group a name first.");
      return;
    }
    setWorking(true);
    setMessage(null);
    try {
      await api("/admin/sources", {
        auth: true,
        method: "POST",
        body: { name: name.trim(), external_id: externalId.trim() || null },
      });
      setName("");
      setExternalId("");
      load();
    } catch (error: any) {
      setMessage(error?.message ?? "Could not add that group.");
    } finally {
      setWorking(false);
    }
  };

  const toggle = async (source: any) => {
    setWorking(true);
    try {
      await api(`/admin/sources/${source.id}?active=${!source.is_active}`, { auth: true, method: "PATCH" });
      load();
    } catch {
      setMessage("Could not change that group.");
    } finally {
      setWorking(false);
    }
  };

  return (
    <AdminShell
      testID="admin-sources"
      title="WhatsApp Connection"
      subtitle="Groups feeding mandi prices, and the webhook that receives them"
    >
      {!status || !sources ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <>
          <View style={adminStyles.grid}>
            <StatCard
              testID="sources-webhook-state"
              label="Webhook"
              value={status.configured ? "Connected" : "Awaiting account"}
              icon="link"
              tone={status.configured ? "brand" : "gold"}
            />
            <StatCard
              testID="sources-webhook-received"
              label="Messages via webhook"
              value={status.webhook_messages_received}
              icon="download"
            />
            <StatCard testID="sources-count" label="Groups configured" value={sources.length} icon="users" />
          </View>

          <Panel testID="sources-webhook-panel" title="Webhook endpoint">
            <Text style={styles.mono} selectable>
              {status.receive_endpoint}
            </Text>
            <Text style={adminStyles.note}>
              The endpoint is already live and will accept messages the moment you point your Meta WhatsApp
              Business app at it. Meta&apos;s verification handshake needs WHATSAPP_VERIFY_TOKEN set, and
              WHATSAPP_APP_SECRET is used to check signatures. Until then, messages pasted into WhatsApp
              Ingestion run through the very same parser and review queue, so nothing about your workflow
              changes when the account is connected.
            </Text>
          </Panel>

          <Panel testID="sources-add-panel" title="Add a group">
            <TextInput
              testID="sources-name-input"
              value={name}
              onChangeText={setName}
              placeholder="Group name, e.g. Kota Dhaniya Traders"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
            <TextInput
              testID="sources-external-input"
              value={externalId}
              onChangeText={setExternalId}
              placeholder="WhatsApp number or group id (optional)"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
            <AppButton testID="sources-add" label="Add group" loading={working} onPress={addSource} />
            {message ? <Text style={styles.error}>{message}</Text> : null}
          </Panel>

          <Panel testID="sources-list" title="Groups">
            {sources.length === 0 ? (
              <Text style={adminStyles.note}>No groups yet.</Text>
            ) : (
              sources.map((source) => (
                <View key={source.id} style={styles.row}>
                  <View style={styles.meta}>
                    <Text style={styles.name}>{source.name}</Text>
                    <Text style={adminStyles.mutedText}>
                      {source.messages} messages
                      {source.external_id ? ` · ${source.external_id}` : ""}
                    </Text>
                  </View>
                  <Pressable
                    testID={`sources-toggle-${source.id}`}
                    onPress={() => toggle(source)}
                    style={[styles.toggle, source.is_active && styles.toggleOn]}
                  >
                    <Text style={[styles.toggleText, source.is_active && styles.toggleTextOn]}>
                      {source.is_active ? "Active" : "Paused"}
                    </Text>
                  </Pressable>
                </View>
              ))
            )}
          </Panel>
        </>
      )}
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  mono: { fontFamily: fonts.semibold, fontSize: 13, color: colors.brand, marginBottom: spacing.sm },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.text,
  },
  error: { fontFamily: fonts.medium, fontSize: 11, color: colors.error, marginTop: spacing.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  meta: { flex: 1 },
  name: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  toggle: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  toggleOn: { backgroundColor: colors.brandTint, borderColor: colors.brand },
  toggleText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textSecondary },
  toggleTextOn: { color: colors.brand },
});
