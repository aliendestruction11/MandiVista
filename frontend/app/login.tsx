import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppButton } from "@/src/components/AppButton";
import { BrandBackground } from "@/src/components/BrandBackground";
import { BrandLockup } from "@/src/components/BrandLogo";
import { useToast } from "@/src/components/Toast";
import { setOtpSession } from "@/src/api/otpSession";
import { useAuth } from "@/src/context/AuthContext";
import { useI18n } from "@/src/i18n";
import { colors, control, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, lang, toggleLang } = useI18n();
  const { requestOtp } = useAuth();
  const toast = useToast();

  const [mobile, setMobile] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isValid = /^[6-9]\d{9}$/.test(mobile);

  const onContinue = async () => {
    if (!isValid) {
      setError(t("login.invalid"));
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const result = await requestOtp(mobile);
      setOtpSession({
        mobile,
        maskedMobile: result.masked_mobile,
        resendAfter: result.resend_after,
        devCode: result.dev_code,
      });
      router.push({ pathname: "/otp", params: { mobile } });
    } catch (e: any) {
      const message = e?.message === "network" ? t("common.network") : e?.message;
      setError(message || t("common.error"));
    } finally {
      setLoading(false);
    }
  };

  const onSocial = () => toast.show(t("login.socialSoon"), "info");

  const privacyText = t("login.privacy");
  const boldPart = t("login.privacyBold");
  const [beforeBold, afterBold] = privacyText.split(boldPart);

  return (
    <BrandBackground>
      <KeyboardAwareScrollView
        testID="login-screen"
        style={styles.flex}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl },
        ]}
        keyboardShouldPersistTaps="handled"
        bottomOffset={spacing.xl}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          testID="login-language-toggle"
          onPress={toggleLang}
          style={styles.langButton}
          hitSlop={8}
        >
          <Text style={styles.langText}>{lang === "en" ? "हिन्दी" : "ENG"}</Text>
        </Pressable>

        <View style={styles.brandBlock}>
          <BrandLockup markSize={78} wordSize={38} />
          <View style={styles.taglineBlock}>
            <Text style={styles.tagline}>{t("splash.tagline1")}</Text>
            <Text style={styles.tagline}>{t("splash.tagline2")}</Text>
            <Text style={[styles.tagline, styles.taglineGold]}>{t("splash.tagline3")}</Text>
          </View>
        </View>

        <Animated.View entering={FadeInDown.duration(360)} style={styles.formBlock}>
          <Text testID="login-heading" style={styles.welcome}>
            {t("login.welcome")}
          </Text>
          <Text style={styles.subtitle}>{t("login.subtitle")}</Text>

          <View style={[styles.phoneRow, error ? styles.phoneRowError : null]}>
            <Pressable
              testID="country-code-selector"
              onPress={() => toast.show("MandiVista currently supports Indian (+91) numbers.")}
              style={styles.countryBlock}
              hitSlop={6}
            >
              <Text style={styles.flag}>🇮🇳</Text>
              <Feather name="chevron-down" size={16} color={colors.textSecondary} />
              <Text style={styles.dialCode}>+91</Text>
            </Pressable>
            <View style={styles.phoneDivider} />
            <TextInput
              testID="mobile-number-input"
              value={mobile}
              onChangeText={(text) => {
                setMobile(text.replace(/\D/g, "").slice(0, 10));
                if (error) setError(null);
              }}
              placeholder={t("login.placeholder")}
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
              maxLength={10}
              autoComplete="tel"
              returnKeyType="done"
              onSubmitEditing={onContinue}
              style={styles.phoneInput}
            />
          </View>
          {error ? (
            <Text testID="login-error-text" style={styles.errorText}>
              {error}
            </Text>
          ) : null}

          <AppButton
            testID="login-continue-button"
            label={t("login.continue")}
            onPress={onContinue}
            loading={loading}
            trailingIcon="arrow-right"
            style={styles.continueButton}
          />

          <View style={styles.orRow}>
            <View style={styles.orLine} />
            <Text style={styles.orText}>{t("login.or")}</Text>
            <View style={styles.orLine} />
          </View>

          <View style={styles.socialRow}>
            <Pressable
              testID="google-signin-button"
              onPress={onSocial}
              style={({ pressed }) => [styles.socialButton, pressed && styles.pressed]}
            >
              <Text style={styles.googleG}>G</Text>
              <Text style={styles.socialLabel} numberOfLines={1}>
                Google
              </Text>
            </Pressable>
            <Pressable
              testID="apple-signin-button"
              onPress={onSocial}
              style={({ pressed }) => [styles.socialButton, pressed && styles.pressed]}
            >
              <Feather name="command" size={16} color={colors.text} />
              <Text style={styles.socialLabel} numberOfLines={1}>
                Apple
              </Text>
            </Pressable>
          </View>

          <View testID="privacy-assurance-strip" style={styles.privacyStrip}>
            <Feather name="shield" size={16} color={colors.brand} />
            <Text style={styles.privacyText}>
              {beforeBold}
              <Text style={styles.privacyBold}>{boldPart}</Text>
              {afterBold}
            </Text>
          </View>

          <View style={styles.signupRow}>
            <Text style={styles.signupMuted}>{t("login.newUser")} </Text>
            <Pressable
              testID="signup-link"
              onPress={() =>
                toast.show(
                  "Enter your mobile number above — MandiVista creates your account on first verification.",
                )
              }
              hitSlop={8}
            >
              <Text style={styles.signupLink}>{t("login.signup")}</Text>
            </Pressable>
          </View>
        </Animated.View>
      </KeyboardAwareScrollView>
    </BrandBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.xl, flexGrow: 1 },
  langButton: {
    alignSelf: "flex-end",
    minWidth: 52,
    height: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
  },
  langText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
  brandBlock: { alignItems: "center", marginTop: spacing.md },
  taglineBlock: { alignItems: "center", marginTop: spacing.md },
  tagline: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    lineHeight: 24,
    color: colors.brand,
    textAlign: "center",
  },
  taglineGold: { color: colors.gold },
  formBlock: { marginTop: spacing.xl },
  welcome: {
    fontFamily: fonts.bold,
    fontSize: 22,
    lineHeight: 30,
    color: colors.brand,
    textAlign: "center",
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: spacing.xs,
    marginBottom: spacing.xl,
  },
  phoneRow: {
    height: control.inputHeight,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    ...shadow.card,
  },
  phoneRowError: { borderColor: colors.error },
  countryBlock: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  flag: { fontSize: 18 },
  dialCode: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.text,
    marginLeft: spacing.xs,
  },
  phoneDivider: {
    width: 1,
    height: 22,
    backgroundColor: colors.border,
    marginHorizontal: spacing.md,
  },
  phoneInput: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 16,
    color: colors.text,
    padding: 0,
  },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.error,
    marginTop: spacing.sm,
    marginLeft: spacing.xs,
  },
  continueButton: { marginTop: spacing.lg },
  orRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.xl,
    marginBottom: spacing.lg,
  },
  orLine: { flex: 1, height: 1, backgroundColor: colors.border },
  orText: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
    marginHorizontal: spacing.md,
  },
  socialRow: { flexDirection: "row", gap: spacing.md },
  socialButton: {
    flex: 1,
    height: control.secondaryButtonHeight,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  pressed: { opacity: 0.85 },
  googleG: { fontFamily: fonts.extrabold, fontSize: 17, color: "#4285F4" },
  socialLabel: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  privacyStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.brandTint,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.xl,
  },
  privacyText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.text,
  },
  privacyBold: { fontFamily: fonts.bold },
  signupRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: spacing.xl,
  },
  signupMuted: { fontFamily: fonts.regular, fontSize: 14, color: colors.textSecondary },
  signupLink: { fontFamily: fonts.bold, fontSize: 14, color: colors.brand },
});
