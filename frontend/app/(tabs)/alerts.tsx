import { Feather } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { CommodityThumb } from "@/src/components/CommodityThumb";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";
import { AppHeader } from "@/src/components/AppHeader";

const money = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : `₹${Math.round(v).toLocaleString("en-IN")}`;

const shortDate = (iso?: string | null) => {
  if (!iso) return "—";
  const date = new Date(iso.endsWith("Z") ? iso : `${iso}Z`);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

type Tab = "active" | "triggered" | "paused";

type AlertRow = {
  id: string;
  commodity_id: string;
  commodity_name: string;
  grade: string | null;
  market_name: string | null;
  direction: "above" | "below";
  threshold: number;
  status: Tab;
  change_pct: number | null;
  photo_url: string | null;
  category: string | null;
};

type AlertsPayload = {
  items: AlertRow[];
  counts: Record<Tab, number>;
  limit: number | null;
  remaining: number | null;
  just_triggered?: number;
};

type CommodityOption = { id: string; name: string; [key: string]: unknown };

export default function AlertsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t } = useI18n();

  const [data, setData] = useState<any>(null);
  const [commodities, setCommodities] = useState<any[]>([]);
  const [tab, setTab] = useState<Tab>("active");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [commodityId, setCommodityId] = useState<string | null>(null);
  const [direction, setDirection] = useState<"above" | "below">("above");
  const [threshold, setThreshold] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [alerts, list] = await Promise.all([
        api<AlertsPayload>("/alerts", { auth: true }),
        api<{ items: CommodityOption[] }>("/commodities", { auth: true }),
      ]);
      setData(alerts);
      setCommodities(list.items);
      if (alerts.just_triggered) {
        toast.show(
          `${alerts.just_triggered} alert${alerts.just_triggered > 1 ? "s" : ""} triggered`,
          "success",
        );
      }
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
    // toast identity is stable; excluded on purpose to avoid a reload loop
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const openCreate = () => {
    setEditing(null);
    setCommodityId(commodities[0]?.id ?? null);
    setDirection("above");
    setThreshold("");
    setSheetOpen(true);
  };

  const openEdit = (alert: any) => {
    setEditing(alert);
    setCommodityId(alert.commodity_id);
    setDirection(alert.direction);
    setThreshold(String(Math.round(alert.threshold)));
    setSheetOpen(true);
  };

  const save = async () => {
    const value = Number(threshold);
    if (!commodityId || !value || value <= 0) {
      toast.show("Enter a target price", "error");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api(`/alerts/${editing.id}`, {
          method: "PATCH",
          auth: true,
          body: { direction, threshold: value },
        });
        toast.show("Alert updated", "success");
      } else {
        await api("/alerts", {
          method: "POST",
          auth: true,
          body: { commodity_id: commodityId, direction, threshold: value },
        });
        toast.show("Alert created", "success");
      }
      setSheetOpen(false);
      load();
    } catch (error: any) {
      toast.show(error?.message ?? t("common.error"), "error");
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (alert: any, status: "active" | "paused") => {
    try {
      await api(`/alerts/${alert.id}`, { method: "PATCH", auth: true, body: { status } });
      toast.show(status === "paused" ? "Alert paused" : "Alert resumed", "success");
      load();
    } catch (error: any) {
      toast.show(error?.message ?? t("common.error"), "error");
    }
  };

  const remove = async (alert: any) => {
    try {
      await api(`/alerts/${alert.id}`, { method: "DELETE", auth: true });
      toast.show("Alert deleted", "success");
      load();
    } catch {
      toast.show(t("common.error"), "error");
    }
  };

  const rows: any[] = data ? data[tab] : [];
  const selectedCommodity = commodities.find((c) => c.id === commodityId);

  return (
    <View style={styles.root}>
      <AppHeader onBack={() => router.replace("/profile")} backTestID="al-back" />
      <View style={styles.header}>

        <View style={styles.headerTexts}>
          <Text testID="al-title" style={styles.headerTitle}>{t("alerts.title")}</Text>
          <Text style={styles.headerSub}>{t("alerts.subtitle")}</Text>
        </View>
        <Pressable testID="al-notifications" onPress={() => router.push("/notifications?from=alerts")} hitSlop={10} style={styles.iconButton}>
          <Feather name="bell" size={20} color={colors.text} />
        </Pressable>
      </View>

      {loading ? (
        <View testID="al-loading" style={styles.center}><ActivityIndicator color={colors.brand} /></View>
      ) : failed || !data ? (
        <View testID="al-error" style={styles.center}>
          <Text style={styles.muted}>{t("common.error")}</Text>
          <AppButton testID="al-retry" label={t("common.retry")} onPress={load} />
        </View>
      ) : (
        <ScrollView
          testID="alerts-screen"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.tabRow}>
            {(["active", "triggered", "paused"] as Tab[]).map((key) => (
              <Pressable
                key={key}
                testID={`al-tab-${key}`}
                onPress={() => setTab(key)}
                style={[styles.tab, tab === key && styles.tabActive]}
              >
                <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>
                  {t(`alerts.${key}` as any)} ({data.counts[key]})
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable testID="al-create" onPress={openCreate} style={styles.createCard}>
            <View style={styles.createIcon}>
              <Feather name="plus" size={18} color={colors.onBrand} />
            </View>
            <View style={styles.createTexts}>
              <Text style={styles.createTitle}>{t("alerts.create")}</Text>
              <Text style={styles.createSub}>{t("alerts.createSub")}</Text>
            </View>
            <Feather name="chevron-right" size={20} color={colors.brand} />
          </Pressable>

          {data.limit !== null ? (
            <Text testID="al-limit-note" style={styles.limitNote}>
              {t("alerts.limit")} — {data.remaining} left. Pro removes the cap.
            </Text>
          ) : null}

          {rows.length === 0 ? (
            <View testID="al-empty" style={styles.emptyCard}>
              <Feather name="bell-off" size={20} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>{t("alerts.empty")}</Text>
            </View>
          ) : (
            rows.map((alert) => {
              const positive = (alert.change_pct ?? 0) >= 0;
              return (
                <View key={alert.id} testID={`al-card-${alert.id}`} style={styles.card}>
                  <View style={styles.cardTop}>
                    <CommodityThumb photoUrl={alert.photo_url} category={alert.category} name={alert.commodity_name} size={44} />
                    <View style={styles.cardMeta}>
                      <Text style={styles.cardName} numberOfLines={1}>
                        {alert.commodity_name}{alert.grade ? ` (${alert.grade})` : ""}
                      </Text>
                      <Text style={styles.cardMarket}>{alert.market_name} Mandi</Text>
                      <View style={styles.rowGap}>
                        <Feather
                          name={alert.direction === "above" ? "arrow-up" : "arrow-down"}
                          size={12}
                          color={alert.direction === "above" ? colors.priceUp : colors.priceDown}
                        />
                        <Text style={styles.cardTarget}>
                          {alert.direction === "above" ? t("alerts.above") : t("alerts.below")}{" "}
                          <Text style={styles.cardTargetValue}>{money(alert.threshold)}</Text> / quintal
                        </Text>
                      </View>
                      <Text style={styles.cardStamp}>
                        {alert.status === "triggered"
                          ? `${t("alerts.triggeredOn")} ${shortDate(alert.triggered_at)}`
                          : `${t("alerts.createdOn")} ${shortDate(alert.created_at)}`}
                      </Text>
                    </View>
                    <View style={styles.cardRight}>
                      <Text style={styles.currentLabel}>{t("alerts.current")}</Text>
                      <Text style={styles.currentPrice}>{money(alert.current_price)}</Text>
                      <Text style={[styles.currentChange, { color: positive ? colors.priceUp : colors.priceDown }]}>
                        {positive ? "+" : ""}{alert.change} ({alert.change_pct}%)
                      </Text>
                    </View>
                  </View>
                  <View style={styles.actionRow}>
                    <Pressable testID={`al-edit-${alert.id}`} onPress={() => openEdit(alert)} style={styles.actionButton}>
                      <Feather name="edit-2" size={14} color={colors.brand} />
                      <Text style={styles.actionText}>Edit</Text>
                    </Pressable>
                    {alert.status !== "triggered" ? (
                      <Pressable
                        testID={`al-toggle-${alert.id}`}
                        onPress={() => setStatus(alert, alert.status === "active" ? "paused" : "active")}
                        style={styles.actionButton}
                      >
                        <Feather name={alert.status === "active" ? "pause" : "play"} size={14} color={colors.brand} />
                        <Text style={styles.actionText}>
                          {alert.status === "active" ? t("alerts.pause") : t("alerts.resume")}
                        </Text>
                      </Pressable>
                    ) : null}
                    <Pressable testID={`al-delete-${alert.id}`} onPress={() => remove(alert)} style={styles.actionButton}>
                      <Feather name="trash-2" size={14} color={colors.error} />
                      <Text style={[styles.actionText, { color: colors.error }]}>{t("alerts.delete")}</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}

          <View testID="al-how" style={styles.howCard}>
            <View style={styles.howIcon}>
              <Feather name="bell" size={15} color={colors.brand} />
            </View>
            <View style={styles.howTexts}>
              <Text style={styles.howTitle}>{t("alerts.howTitle")}</Text>
              <Text style={styles.howBody}>{t("alerts.howBody")}</Text>
              <Text style={styles.howNote}>
                Alerts are checked against stored mandi observations each time this screen opens.
                Push delivery to your phone starts once notifications are switched on in a build.
              </Text>
            </View>
          </View>
        </ScrollView>
      )}

      <Modal visible={sheetOpen} transparent animationType="slide" onRequestClose={() => setSheetOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setSheetOpen(false)} />
        <View testID="al-sheet" style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>{editing ? "Edit alert" : t("alerts.create")}</Text>
            <Pressable testID="al-sheet-close" onPress={() => setSheetOpen(false)} hitSlop={10}>
              <Feather name="x" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          <Text style={styles.fieldLabel}>{t("alerts.commodity")}</Text>
          {editing ? (
            <Text style={styles.fixedValue}>{editing.commodity_name}</Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {commodities.map((c) => (
                <Pressable
                  key={c.id}
                  testID={`al-pick-${c.slug}`}
                  onPress={() => setCommodityId(c.id)}
                  style={[styles.chip, commodityId === c.id && styles.chipActive]}
                >
                  <Text style={[styles.chipText, commodityId === c.id && styles.chipTextActive]}>{c.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
          {selectedCommodity ? (
            <Text style={styles.helper}>
              {t("alerts.current")}: {money(selectedCommodity.price)} / quintal in {selectedCommodity.market_name}
            </Text>
          ) : null}

          <Text style={styles.fieldLabel}>{t("alerts.direction")}</Text>
          <View style={styles.segmentRow}>
            {(["above", "below"] as const).map((key) => (
              <Pressable
                key={key}
                testID={`al-direction-${key}`}
                onPress={() => setDirection(key)}
                style={[styles.segment, direction === key && styles.segmentActive]}
              >
                <Feather
                  name={key === "above" ? "arrow-up" : "arrow-down"}
                  size={14}
                  color={direction === key ? colors.onBrand : colors.textSecondary}
                />
                <Text style={[styles.segmentText, direction === key && styles.segmentTextActive]}>
                  {key === "above" ? t("alerts.above") : t("alerts.below")}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.fieldLabel}>{t("alerts.target")}</Text>
          <TextInput
            testID="al-threshold-input"
            value={threshold}
            onChangeText={(text) => setThreshold(text.replace(/[^0-9]/g, ""))}
            keyboardType="number-pad"
            placeholder="e.g. 8500"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />

          <AppButton testID="al-sheet-save" label={t("alerts.save")} loading={saving} onPress={save} />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTexts: { flex: 1 },
  headerTitle: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 26, color: colors.text },
  headerSub: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  muted: { fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
  content: { padding: spacing.lg, gap: spacing.md },
  tabRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: colors.divider },
  tab: { flex: 1, alignItems: "center", paddingVertical: spacing.sm, borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabActive: { borderBottomColor: colors.brand },
  tabText: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  tabTextActive: { color: colors.brand },
  createCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.brand,
    borderStyle: "dashed",
    borderRadius: radius.md,
    padding: spacing.md,
    backgroundColor: colors.surfaceCard,
  },
  createIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  createTexts: { flex: 1 },
  createTitle: { fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 18, color: colors.brand },
  createSub: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  limitNote: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textMuted },
  card: { backgroundColor: colors.surfaceCard, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm, ...shadow.card },
  cardTop: { flexDirection: "row", gap: spacing.sm },
  cardMeta: { flex: 1, gap: 2 },
  cardName: { fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  cardMarket: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  rowGap: { flexDirection: "row", alignItems: "center", gap: 4 },
  cardTarget: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  cardTargetValue: { fontFamily: fonts.bold, color: colors.text },
  cardStamp: { fontFamily: fonts.regular, fontSize: 10, lineHeight: 14, color: colors.textMuted },
  cardRight: { alignItems: "flex-end" },
  currentLabel: { fontFamily: fonts.regular, fontSize: 10, lineHeight: 14, color: colors.textSecondary },
  currentPrice: { fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 21, color: colors.text },
  currentChange: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16 },
  actionRow: { flexDirection: "row", gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.sm },
  actionButton: { flexDirection: "row", alignItems: "center", gap: 5, minHeight: 32, paddingHorizontal: spacing.sm },
  actionText: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.brand },
  emptyCard: { backgroundColor: colors.surfaceCard, borderRadius: radius.md, padding: spacing.lg, alignItems: "center", gap: spacing.sm, ...shadow.card },
  emptyTitle: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  howCard: { flexDirection: "row", gap: spacing.sm, backgroundColor: colors.brandTint, borderRadius: radius.md, padding: spacing.md },
  howIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceCard, alignItems: "center", justifyContent: "center" },
  howTexts: { flex: 1, gap: 2 },
  howTitle: { fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  howBody: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  howNote: { fontFamily: fonts.regular, fontSize: 10, lineHeight: 14, color: colors.textMuted },
  backdrop: { flex: 1, backgroundColor: "rgba(15, 23, 42, 0.35)" },
  sheet: {
    backgroundColor: colors.surfaceCard,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sheetTitle: { fontFamily: fonts.bold, fontSize: 17.5, lineHeight: 24, color: colors.text },
  fieldLabel: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary, marginTop: spacing.sm },
  fixedValue: { fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 21, color: colors.text },
  chipRow: { gap: spacing.sm, paddingVertical: 2 },
  chip: { height: 34, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  chipTextActive: { color: colors.onBrand },
  helper: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textMuted },
  segmentRow: { flexDirection: "row", gap: spacing.sm },
  segment: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  segmentText: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  segmentTextActive: { color: colors.onBrand },
  input: {
    height: 48,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    fontFamily: fonts.semibold,
    fontSize: 15.5, lineHeight: 21,
    color: colors.text,
    outlineStyle: "none",
  } as any,
});
