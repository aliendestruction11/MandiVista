import { Feather } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import React, { useCallback, useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AppButton } from "@/src/components/AppButton";
import { SettingsCard, SettingsNote, SettingsShell } from "@/src/components/SettingsShell";
import { useToast } from "@/src/components/Toast";
import { useI18n } from "@/src/i18n";
import {
  PLAY_CANCELLED,
  buyPlaySubscription,
  existingPlayPurchases,
  fetchPlayOffers,
  finishPlayPurchase,
  playBillingAvailable,
  type PlayOffer,
} from "@/src/payments/playBilling";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

export default function PlansScreen() {
  const toast = useToast();
  const { t } = useI18n();
  const [data, setData] = useState<any>(null);
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState<any>(null); // server quote for the typed code
  const [couponError, setCouponError] = useState<string | null>(null);
  const [playOffers, setPlayOffers] = useState<Record<string, PlayOffer>>({});

  // Google requires a Play-distributed app to charge through Play's own billing, so
  // Android buys through Google and never through Razorpay. Where Play is not
  // connected yet, the Android app simply sells nothing rather than steering the
  // trader somewhere Google does not allow.
  const androidStore = Platform.OS === "android";
  const playReady = androidStore && Boolean(data?.play?.enabled) && playBillingAvailable();
  const canBuy = androidStore ? playReady : Platform.OS === "web" && Boolean(data?.payments_enabled);
  const skuFor = (billingCycle: "monthly" | "yearly") =>
    (billingCycle === "monthly" ? data?.play?.product_monthly : data?.play?.product_yearly) || "";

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

  // Google's own localised prices. They are what the trader is actually charged,
  // taxes included, so they are shown in place of our catalogue figures.
  useEffect(() => {
    if (!playReady) return;
    const skus = [data?.play?.product_monthly, data?.play?.product_yearly].filter(Boolean) as string[];
    let cancelled = false;
    fetchPlayOffers(skus)
      .then((offers) => {
        if (cancelled) return;
        setPlayOffers(Object.fromEntries(offers.filter((o) => o.sku).map((o) => [o.sku, o])));
      })
      .catch(() => {
        // Google Play unreachable; our own prices stay on screen.
      });
    // A payment that finished while the app was closed is honoured here.
    syncPlayPurchases(true);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playReady, data?.play?.product_monthly, data?.play?.product_yearly]);

  const startTrial = async () => {
    setWorking(true);
    try {
      await api("/plans/trial", { method: "POST", auth: true });
      toast.show("Your Pro trial has started", "success");
      load();
    } catch (error: any) {
      toast.show(error?.message ?? t("common.error"), "error");
    } finally {
      setWorking(false);
    }
  };

  const applyCode = async () => {
    setCouponError(null);
    setCoupon(null);
    if (!code.trim()) return;
    try {
      const q = await api<any>("/plans/quote", { method: "POST", auth: true, body: { cycle, code } });
      if (q.error) setCouponError(q.error);
      else setCoupon(q);
    } catch (error: any) {
      setCouponError(error?.message ?? t("common.error"));
    }
  };

  // A code belongs to the cycle it was checked for; switching cycle asks again.
  useEffect(() => {
    setCoupon(null);
    setCouponError(null);
    if (code.trim()) applyCode();
  }, [cycle]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Buy Pro through Google Play, then let the server check it with Google. */
  const upgradeThroughPlay = async () => {
    const sku = skuFor(cycle);
    if (!sku) {
      toast.show("This plan is not set up in Google Play yet.", "info");
      return;
    }
    setWorking(true);
    try {
      const purchase = await buyPlaySubscription({
        sku,
        offerToken: playOffers[sku]?.offerToken ?? null,
        accountId: data?.play?.account_id ?? "",
      });
      // Nothing is granted on the app's say-so: the server asks Google.
      await api("/payments/google/verify", {
        method: "POST",
        auth: true,
        body: { purchase_token: purchase.purchaseToken, product_id: purchase.productId },
      });
      await finishPlayPurchase(purchase);
      toast.show("Pro is now active", "success");
      load();
    } catch (error: any) {
      if (error?.message !== PLAY_CANCELLED) {
        toast.show(error?.message ?? t("common.error"), "error");
      }
    } finally {
      setWorking(false);
    }
  };

  /**
   * Hand Google's outstanding purchases to the server.
   *
   * Two things need this. A trader who reinstalls or changes phone taps Restore.
   * And a payment the app never saw finish — a UPI payment is usually pending for
   * a few minutes, by which time the app may be closed — is picked up quietly the
   * next time this screen is opened. Without that, the purchase goes
   * unacknowledged and Google refunds it after three days.
   */
  const syncPlayPurchases = async (quiet: boolean) => {
    if (!quiet) setWorking(true);
    try {
      const held = await existingPlayPurchases();
      const ours = held.filter((p) => p.productId === skuFor("monthly") || p.productId === skuFor("yearly"));
      if (ours.length === 0) {
        if (!quiet) toast.show("Google Play has no MandiVista subscription on this account.", "info");
        return;
      }
      let honoured = 0;
      for (const purchase of ours) {
        try {
          await api("/payments/google/verify", {
            method: "POST",
            auth: true,
            body: { purchase_token: purchase.purchaseToken, product_id: purchase.productId },
          });
          await finishPlayPurchase(purchase);
          honoured += 1;
        } catch (error: any) {
          // A payment Google has not finished taking yet is normal here, and will
          // be picked up on a later visit. Anything else is worth saying once.
          if (!quiet) toast.show(error?.message ?? t("common.error"), "error");
        }
      }
      if (honoured > 0) {
        if (!quiet) toast.show("Pro restored", "success");
        load();
      }
    } catch (error: any) {
      if (!quiet) toast.show(error?.message ?? t("common.error"), "error");
    } finally {
      if (!quiet) setWorking(false);
    }
  };

  const upgrade = async (planKey: string) => {
    if (androidStore) return upgradeThroughPlay();
    setWorking(true);
    try {
      const order = await api<any>("/payments/subscribe", {
        method: "POST",
        auth: true,
        body: { plan: planKey, cycle, coupon: coupon ? code : null },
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
            const list = cycle === "monthly" ? plan.monthly : plan.yearly;
            const offer = plan.key === "pro" ? (coupon ?? (cycle === "monthly" ? plan.offer_monthly : plan.offer_yearly)) : null;
            const price = offer && offer.final_price < list ? offer.final_price : list;
            // On Android the trader pays Google, so Google's price is the true one.
            const playPrice = plan.key === "pro" ? playOffers[skuFor(cycle)]?.displayPrice : undefined;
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
                  {price === 0 ? "Free" : (playPrice || `₹${price.toLocaleString("en-IN")}`)}
                  {price === 0 ? "" : (
                    <Text style={styles.planCycle}>
                      {cycle === "monthly" ? t("settings.perMonth") : t("settings.perYear")}
                    </Text>
                  )}
                </Text>
                {price < list && !playPrice ? (
                  <View testID="plan-offer" style={styles.offerRow}>
                    <Text style={styles.offerWas}>₹{list.toLocaleString("en-IN")}</Text>
                    <View style={styles.offerTag}>
                      <Text style={styles.offerTagText}>
                        {offer?.offer?.title ?? "Offer"} · save ₹{(list - price).toLocaleString("en-IN")}
                      </Text>
                    </View>
                  </View>
                ) : null}
                {plan.key === "pro" && !current && !androidStore ? (
                  <View style={styles.codeBlock}>
                    <View style={styles.codeRow}>
                      <TextInput
                        testID="plan-coupon-input"
                        value={code}
                        onChangeText={(v) => { setCode(v.toUpperCase()); setCoupon(null); setCouponError(null); }}
                        placeholder="Have a coupon code?"
                        placeholderTextColor={colors.textMuted}
                        autoCapitalize="characters"
                        style={styles.codeInput}
                      />
                      <Pressable testID="plan-coupon-apply" accessibilityRole="button" onPress={applyCode} style={styles.codeApply}>
                        <Text style={styles.codeApplyText}>Apply</Text>
                      </Pressable>
                    </View>
                    {couponError ? <Text style={styles.codeError}>{couponError}</Text> : null}
                    {coupon ? <Text style={styles.codeOk}>Code applied · you pay ₹{coupon.final_price.toLocaleString("en-IN")}</Text> : null}
                  </View>
                ) : null}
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
                {plan.key !== "free" && !current && canBuy ? (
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

          {playReady ? (
            <AppButton
              testID="plans-restore-play"
              label="Restore a purchase"
              variant="outline"
              loading={working}
              onPress={() => syncPlayPurchases(false)}
            />
          ) : null}

          <SettingsNote
            testID="plans-payments-note"
            text={
              androidStore
                ? playReady
                  ? "Pro is bought through Google Play. Google handles the payment, the renewals and any refund, and your plan starts as soon as Google confirms it."
                  : "Pro cannot be bought in the app yet."
                : data.payments_note
            }
          />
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
  offerRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  offerWas: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted, textDecorationLine: "line-through" },
  offerTag: { backgroundColor: colors.goldTint, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 },
  offerTagText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.goldInk },
  codeBlock: { gap: 4 },
  codeRow: { flexDirection: "row", gap: 8 },
  codeInput: { flex: 1, minHeight: 40, borderWidth: 1, borderColor: colors.divider, borderRadius: radius.sm, paddingHorizontal: 10, fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  codeApply: { minHeight: 40, paddingHorizontal: 14, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.brand, alignItems: "center", justifyContent: "center" },
  codeApplyText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.brand },
  codeError: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.downInk },
  codeOk: { fontFamily: fonts.semibold, fontSize: 11.5, color: colors.upInk },
  planPrice: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 32, color: colors.text },
  planCycle: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  featureRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  featureText: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 18, color: colors.text },
  limitText: { flex: 1, fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textMuted },
});
