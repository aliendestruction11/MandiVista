import { Feather } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import React, { useCallback, useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { SettingsCard, SettingsNote, SettingsShell } from "@/src/components/SettingsShell";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

export default function PlansScreen() {
  const toast = useToast();
  const { t } = useI18n();
  const [data, setData] = useState<any>(null);
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api("/plans", { auth: true }));
    } catch {
      toast.show(t("common.error"), "error");
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);

  const startTrial = async () => {
    setWorking(true);
    try {
      await api("/plans/trial", { method: "POST", auth: true });
      toast.show("Your 7-day Pro trial has started", "success");
      load();
    } catch (error: any) {
      toast.show(error?.message ?? t("common.error"), "error");
    } finally {
      setWorking(false);
    }
  };

  const upgrade = async (planKey: string) => {
    setWorking(true);
    try {
      const order = await api<any>("/payments/subscribe", {
        method: "POST",
        auth: true,
        body: { plan: planKey, cycle },
      });
      if (!order.checkout_url) throw new Error("Payment link unavailable");

      // Razorpay's hosted page — works in Expo Go, a real build and the browser.
      if (Platform.OS === "web") {
        window.open(order.checkout_url, "_blank");
      } else {
        await WebBrowser.openBrowserAsync(order.checkout_url);
      }
      toast.show("Complete the payment, then return here", "info");
      pollPayment(order.checkout_id);
    } catch (error: any) {
      // No Razorpay keys yet -> the backend says so plainly instead of pretending.
      toast.show(error?.message ?? t("settings.paymentsOff"), "info");
      setWorking(false);
    }
  };

  const pollPayment = (checkoutId: string) => {
    let attempts = 0;
    const tick = async () => {
      attempts += 1;
      try {
        const status = await api<any>(`/payments/status/${checkoutId}`, { auth: true });
        if (status.entitled) {
          toast.show(`${status.plan.toUpperCase()} plan is now active`, "success");
          setWorking(false);
          load();
          return;
        }
      } catch {
        // keep waiting — the browser tab may still be open
      }
      if (attempts >= 20) {
        setWorking(false);
        return;
      }
      setTimeout(tick, 4000);
    };
    setTimeout(tick, 4000);
  };

  return (
    <SettingsShell
      testID="settings-plans"
      title={t("settings.plansTitle")}
      subtitle={t("profile.managePlan")}
      loading={loading}
    >
      {data ? (
        <>
          <View testID="plans-current" style={styles.currentCard}>
            <View style={styles.rowGap}>
              <Feather name="award" size={18} color={colors.brand} />
              <Text style={styles.currentLabel}>{t("settings.currentPlan")}</Text>
            </View>
            <Text style={styles.currentPlan}>{data.current_plan.toUpperCase()}</Text>
            {data.trial_days_left !== null ? (
              <Text style={styles.currentMeta}>
                Pro trial · {data.trial_days_left} {t("profile.daysLeft")}
              </Text>
            ) : null}
          </View>

          <View style={styles.cycleRow}>
            {(["monthly", "yearly"] as const).map((key) => (
              <Pressable
                key={key}
                testID={`plans-cycle-${key}`}
                onPress={() => setCycle(key)}
                style={[styles.cycle, cycle === key && styles.cycleActive]}
              >
                <Text style={[styles.cycleText, cycle === key && styles.cycleTextActive]}>
                  {key === "monthly" ? "Monthly" : "Yearly"}
                </Text>
              </Pressable>
            ))}
          </View>

          {data.plans.map((plan: any) => {
            const current = plan.key === data.current_plan;
            const price = cycle === "monthly" ? plan.monthly : plan.yearly;
            return (
              <SettingsCard key={plan.key} testID={`plan-card-${plan.key}`}>
                <View style={styles.planHead}>
                  <View style={styles.planTexts}>
                    <Text style={styles.planName}>{plan.name}</Text>
                    <Text style={styles.planTagline}>{plan.tagline}</Text>
                  </View>
                  {current ? (
                    <View style={styles.currentTag}>
                      <Text style={styles.currentTagText}>{t("profile.planActive")}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.planPrice}>
                  {price === 0 ? "Free" : `₹${price.toLocaleString("en-IN")}`}
                  {price === 0 ? "" : (
                    <Text style={styles.planCycle}>
                      {cycle === "monthly" ? t("settings.perMonth") : t("settings.perYear")}
                    </Text>
                  )}
                </Text>
                {plan.features.map((feature: string) => (
                  <View key={feature} style={styles.featureRow}>
                    <Feather name="check-circle" size={14} color={colors.brand} />
                    <Text style={styles.featureText}>{feature}</Text>
                  </View>
                ))}
                {plan.limits.map((limit: string) => (
                  <View key={limit} style={styles.featureRow}>
                    <Feather name="minus-circle" size={14} color={colors.textMuted} />
                    <Text style={styles.limitText}>{limit}</Text>
                  </View>
                ))}
                {plan.key !== "free" && !current ? (
                  <AppButton
                    testID={`plan-choose-${plan.key}`}
                    label={`Choose ${plan.name}`}
                    variant="outline"
                    loading={working}
                    onPress={() => upgrade(plan.key)}
                  />
                ) : null}
              </SettingsCard>
            );
          })}

          {data.trial_available ? (
            <AppButton
              testID="plans-start-trial"
              label={t("profile.startTrial")}
              loading={working}
              onPress={startTrial}
            />
          ) : null}

          <SettingsNote testID="plans-payments-note" text={data.payments_note} />
          <SettingsNote text="Pro improves how often your profile is seen. It never moves you up search results — relevance is not for sale." />
        </>
      ) : null}
    </SettingsShell>
  );
}

const styles = StyleSheet.create({
  currentCard: { backgroundColor: colors.brandTint, borderRadius: radius.md, padding: spacing.lg, gap: 4 },
  rowGap: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  currentLabel: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  currentPlan: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 32, color: colors.brand },
  currentMeta: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  cycleRow: { flexDirection: "row", gap: spacing.sm },
  cycle: {
    flex: 1,
    height: 42,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  cycleActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  cycleText: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
  cycleTextActive: { color: colors.onBrand },
  planHead: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  planTexts: { flex: 1 },
  planName: { fontFamily: fonts.extrabold, fontSize: 17.5, lineHeight: 24, color: colors.text },
  planTagline: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  currentTag: { backgroundColor: colors.brand, borderRadius: radius.pill, paddingVertical: 3, paddingHorizontal: 9 },
  currentTagText: { fontFamily: fonts.semibold, fontSize: 10, lineHeight: 14, color: colors.onBrand },
  planPrice: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 32, color: colors.text },
  planCycle: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  featureRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  featureText: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 18, color: colors.text },
  limitText: { flex: 1, fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textMuted },
});
