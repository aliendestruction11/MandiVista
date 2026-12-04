import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppButton } from "@/src/components/AppButton";
import { AuthHeader } from "@/src/components/AuthHeader";
import { BrandBackground } from "@/src/components/BrandBackground";
import { BrandLockup } from "@/src/components/BrandLogo";
import { OtpInput } from "@/src/components/OtpInput";
import { useToast } from "@/src/components/Toast";
import { getOtpSession, setOtpSession, clearOtpSession } from "@/src/api/otpSession";
import { useAuth } from "@/src/context/AuthContext";
import { useI18n } from "@/src/i18n";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

export default function OtpScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const toast = useToast();
  const { verifyOtp, requestOtp } = useAuth();

  const params = useLocalSearchParams<{ mobile: string }>();

  const mobile = String(params.mobile ?? "");
  const session = getOtpSession(mobile);
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState(session?.devCode ?? "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(session?.resendAfter ?? 30);
  const submitting = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const submit = useCallback(
    async (value: string) => {
      if (submitting.current) return;
      if (value.length !== 6) {
        setError(t("common.required"));
        return;
      }
      submitting.current = true;
      setLoading(true);
      setError(null);
      try {
        const user = await verifyOtp(mobile, value);
        clearOtpSession();
        if (Platform.OS !== "web") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        router.replace(
          user.role !== "user" ? "/admin" : user.onboarding_completed ? "/home" : "/onboarding/profile",
        );
      } catch (e: any) {
        if (Platform.OS !== "web") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }
        setError(e?.message === "network" ? t("common.network") : e?.message || t("common.error"));
        setCode("");
      } finally {
        submitting.current = false;
        setLoading(false);
      }
    },
    [mobile, router, t, verifyOtp],
  );

  const resend = async () => {
    if (cooldown > 0) return;
    try {
      const result = await requestOtp(mobile);
      setOtpSession({
        mobile,
        maskedMobile: result.masked_mobile,
        resendAfter: result.resend_after,
        devCode: result.dev_code,
      });
      setCooldown(result.resend_after ?? 30);
      setDevCode(result.dev_code ?? "");
      setCode("");
      setError(null);
      toast.show(t("otp.sent"), "success");
    } catch (e: any) {
      toast.show(e?.message === "network" ? t("common.network") : e?.message, "error");
    }
  };

  const masked =
    session?.maskedMobile ?? `+91 ${mobile.slice(0, 2)}XXX XX${mobile.slice(-3)}`;

  return (
    <BrandBackground>
      <View style={{ paddingTop: insets.top }}>
        <AuthHeader onBack={() => router.back()} namespace="otp" testID="otp-header" />
      </View>
      <KeyboardAwareScrollView
        testID="otp-screen"
        style={styles.flex}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
        bottomOffset={spacing.xl}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandBlock}>
          <BrandLockup markSize={62} wordSize={30} showDivider={false} />
        </View>

        <Animated.View entering={FadeInDown.duration(340)} style={styles.block}>
          <Text testID="otp-heading" style={styles.title}>
            {t("otp.title")}
          </Text>
          <Text style={styles.subtitle}>{t("otp.subtitle")}</Text>
          <View style={styles.numberRow}>
            <Text testID="otp-masked-number" style={styles.number}>
              {masked}
            </Text>
            <Pressable testID="otp-change-number" onPress={() => router.back()} hitSlop={8}>
              <Text style={styles.changeLink}>{t("otp.change")}</Text>
            </Pressable>
          </View>

          <View style={styles.otpWrap}>
            <OtpInput
              testID="otp-input"
              value={code}
              onChange={(next) => {
                setCode(next);
                if (error) setError(null);
              }}
              onComplete={submit}
              hasError={Boolean(error)}
            />
          </View>

          {error ? (
            <View testID="otp-error-state" style={styles.errorRow}>
              <Feather name="alert-circle" size={15} color={colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {devCode ? (
            <View testID="otp-dev-hint" style={styles.devHint}>
              <Feather name="info" size={14} color={colors.gold} />
              <Text style={styles.devHintText}>
                {t("otp.devHint")}: <Text style={styles.devCode}>{devCode}</Text>
              </Text>
            </View>
          ) : null}

          <AppButton
            testID="otp-verify-button"
            label={t("otp.verify")}
            onPress={() => submit(code)}
            loading={loading}
            disabled={code.length !== 6}
            style={styles.verifyButton}
          />

          <View style={styles.resendRow}>
            {cooldown > 0 ? (
              <Text testID="otp-resend-timer" style={styles.resendMuted}>
                {t("otp.resendIn")} 00:{String(Math.max(0, cooldown)).padStart(2, "0")}
              </Text>
            ) : (
              <Pressable testID="otp-resend-button" onPress={resend} hitSlop={8}>
                <Text style={styles.resendLink}>{t("otp.resend")}</Text>
              </Pressable>
            )}
          </View>
        </Animated.View>
      </KeyboardAwareScrollView>
    </BrandBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.xl, flexGrow: 1 },
  brandBlock: { alignItems: "center", marginTop: spacing.sm },
  block: { marginTop: spacing.xxl },
  title: {
    fontFamily: fonts.bold,
    fontSize: 24,
    lineHeight: 32,
    color: colors.brand,
    textAlign: "center",
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 13.5, lineHeight: 18,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: spacing.xs,
  },
  numberRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  number: { fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 21, color: colors.text },
  changeLink: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.brand },
  otpWrap: { marginTop: spacing.xl, marginHorizontal: -spacing.xs },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.md,
    justifyContent: "center",
  },
  errorText: { fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 18, color: colors.error },
  devHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    alignSelf: "center",
    marginTop: spacing.lg,
    backgroundColor: colors.goldTint,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
  },
  devHintText: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 16, color: colors.text },
  devCode: { fontFamily: fonts.extrabold, letterSpacing: 1 },
  verifyButton: { marginTop: spacing.xl },
  resendRow: { alignItems: "center", marginTop: spacing.lg },
  resendMuted: { fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
  resendLink: { fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 18, color: colors.brand },
});
