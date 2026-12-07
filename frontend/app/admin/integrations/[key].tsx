import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AdminShell, Panel, adminStyles } from "@/src/components/AdminShell";
import { AppButton } from "@/src/components/AppButton";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

import { statusTone } from "./index";

type Field = {
  name: string;
  label: string;
  secret: boolean;
  required: boolean;
  hint: string;
  options: string[];
};

export default function AdminIntegrationDetail() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const [data, setData] = useState<any>(null);
  const [provider, setProvider] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"save" | "test" | "toggle" | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const fresh = await api<any>(`/admin/integrations/${key}`, { auth: true });
    setData(fresh);
    setProvider((current) => current ?? fresh.provider ?? fresh.providers[0]?.key ?? null);
    return fresh;
  }, [key]);

  useEffect(() => {
    load().catch(() =>
      setMessage({ ok: false, text: "Could not load this integration. Super admin only." }),
    );
  }, [load]);

  const fields: Field[] = useMemo(
    () => data?.providers?.find((item: any) => item.key === provider)?.fields ?? [],
    [data, provider],
  );

  // Non-secret values are prefilled from the server; secret boxes stay empty on purpose.
  const shown = (field: Field) =>
    values[field.name] ?? (field.secret ? "" : data?.provider === provider ? data?.values?.[field.name] ?? "" : "");

  const save = async () => {
    if (!provider) return;
    setBusy("save");
    setMessage(null);
    try {
      const payload: Record<string, string> = {};
      fields.forEach((field) => {
        const value = values[field.name];
        if (value !== undefined) payload[field.name] = value;
        else if (!field.secret && data?.provider === provider) {
          payload[field.name] = data?.values?.[field.name] ?? "";
        }
      });
      const fresh = await api<any>(`/admin/integrations/${key}`, {
        auth: true,
        method: "PUT",
        body: { provider, values: payload },
      });
      setData(fresh);
      setValues({});
      setMessage({ ok: true, text: "Saved. Now run a connection test." });
    } catch (error: any) {
      setMessage({ ok: false, text: error?.message ?? "Could not save." });
    } finally {
      setBusy(null);
    }
  };

  const test = async () => {
    setBusy("test");
    setMessage(null);
    try {
      const result = await api<any>(`/admin/integrations/${key}/test`, { auth: true, method: "POST" });
      setData(result.integration);
      setMessage({ ok: result.ok, text: result.message });
    } catch (error: any) {
      setMessage({ ok: false, text: error?.message ?? "Test failed." });
    } finally {
      setBusy(null);
    }
  };

  const toggle = async () => {
    setBusy("toggle");
    setMessage(null);
    try {
      const fresh = await api<any>(`/admin/integrations/${key}/activate`, {
        auth: true,
        method: "POST",
        body: { active: !data.is_active },
      });
      setData(fresh);
      setMessage({
        ok: true,
        text: fresh.is_active ? "Live — this provider is now in use." : "Switched off.",
      });
    } catch (error: any) {
      setMessage({ ok: false, text: error?.message ?? "Could not change this." });
    } finally {
      setBusy(null);
    }
  };

  const tone = data ? statusTone(data) : null;

  return (
    <AdminShell
      testID="admin-integration-detail"
      title={data?.label ?? "Integration"}
      subtitle={data?.purpose}
    >
      <Pressable testID="int-back" onPress={() => router.replace("/admin/integrations")} style={styles.back}>
        <Feather name="arrow-left" size={16} color={colors.brand} />
        <Text style={styles.backText}>All integrations</Text>
      </Pressable>

      {!data ? (
        message ? (
          <Text style={adminStyles.note}>{message.text}</Text>
        ) : (
          <ActivityIndicator color={colors.brand} />
        )
      ) : (
        <>
          <Panel
            testID="int-status"
            title="Status"
            actions={
              tone ? (
                <View style={[adminStyles.pill, { backgroundColor: tone.background }]}>
                  <Text testID="int-status-pill" style={[adminStyles.pillText, { color: tone.colour }]}>
                    {tone.label}
                  </Text>
                </View>
              ) : null
            }
          >
            {data.last_test_message ? (
              <Text style={[styles.testLine, { color: data.last_test_ok ? colors.success : colors.error }]}>
                {data.last_test_message}
              </Text>
            ) : (
              <Text style={adminStyles.note}>Not tested yet.</Text>
            )}
            <View style={styles.actionRow}>
              <AppButton
                testID="int-test"
                label="Test connection"
                variant="outline"
                loading={busy === "test"}
                onPress={test}
              />
              <AppButton
                testID="int-toggle"
                label={data.is_active ? "Switch off" : "Activate"}
                loading={busy === "toggle"}
                onPress={toggle}
              />
            </View>
            {!data.is_active && data.last_test_ok !== true ? (
              <Text style={adminStyles.note}>
                A provider can only go live after a successful test, so a wrong key can never break
                the app for traders.
              </Text>
            ) : null}
          </Panel>

          {data.providers.length > 1 ? (
            <Panel testID="int-provider-panel" title="Provider">
              <View style={styles.chipRow}>
                {data.providers.map((item: any) => (
                  <Pressable
                    key={item.key}
                    testID={`int-provider-${item.key}`}
                    onPress={() => {
                      setProvider(item.key);
                      setValues({});
                    }}
                    style={[styles.chip, provider === item.key && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, provider === item.key && styles.chipTextActive]}>
                      {item.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </Panel>
          ) : null}

          <Panel testID="int-credentials" title="Credentials">
            <Text style={adminStyles.note}>{data.where}</Text>
            {fields.map((field) => (
              <View key={field.name} style={styles.fieldWrap}>
                <Text style={styles.fieldLabel}>
                  {field.label}
                  {field.required ? "" : " (optional)"}
                </Text>
                {field.options.length ? (
                  <View style={styles.chipRow}>
                    {field.options.map((option) => {
                      const selected = shown(field) === option;
                      return (
                        <Pressable
                          key={option}
                          testID={`int-option-${field.name}-${option}`}
                          onPress={() => setValues((current) => ({ ...current, [field.name]: option }))}
                          style={[styles.chip, selected && styles.chipActive]}
                        >
                          <Text style={[styles.chipText, selected && styles.chipTextActive]}>{option}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : (
                  <TextInput
                    testID={`int-field-${field.name}`}
                    value={shown(field)}
                    onChangeText={(text) => setValues((current) => ({ ...current, [field.name]: text }))}
                    placeholder={
                      field.secret && data.values?.[field.name]
                        ? `Saved (${data.values[field.name]}) — type to replace`
                        : field.hint || field.label
                    }
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    secureTextEntry={false}
                    style={styles.input}
                  />
                )}
                {field.hint && !field.options.length ? (
                  <Text style={adminStyles.mutedText}>{field.hint}</Text>
                ) : null}
              </View>
            ))}
            <AppButton testID="int-save" label="Save credentials" loading={busy === "save"} onPress={save} />
            {message ? (
              <Text style={[styles.testLine, { color: message.ok ? colors.success : colors.error }]}>
                {message.text}
              </Text>
            ) : null}
            <Text style={adminStyles.note}>
              Secrets are encrypted before they are stored and are never sent back to any screen —
              you will only ever see the last four characters.
            </Text>
          </Panel>
        </>
      )}
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  back: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 40 },
  backText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
  testLine: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 18, marginTop: spacing.sm },
  actionRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.sm },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textSecondary },
  chipTextActive: { color: "#FFFFFF" },
  fieldWrap: { gap: 4, marginBottom: spacing.md },
  fieldLabel: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.text,
  },
});
