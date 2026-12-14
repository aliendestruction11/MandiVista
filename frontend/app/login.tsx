import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Text } from "@/src/ui/Text";
import Animated, { FadeInDown } from "react-native-reanimated";

import { AppButton } from "@/src/components/AppButton";
import { AuthLayout } from "@/src/components/AuthLayout";
import { useToast } from "@/src/components/Toast";
import { setOtpSession } from "@/src/api/otpSession";
import { useAuth } from "@/src/context/AuthContext";
import { useI18n } from "@/src/i18n";
import { ScalePage, useScaledStyles } from "@/src/theme/scale";
import { colors, control, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

export default function LoginScreen() {
  return (
    <ScalePage page="default">
      <LoginForm />
    </ScalePage>
  );
}

function LoginForm() {
  const styles = useScaledStyles(baseStyles);
  const router = useRouter();
  const { t } = useI18n();
  const { requestOtp } = useAuth();
  const toast = useToast();

  const [mobile, setMobile] = useState("");
  const phoneRef = useRef<TextInput>(null);
  // Ready to type the moment the screen settles: autoFocus can be lost while the
  // screen is still sliding in, so focus again once the entrance animation is done.
  useEffect(() => {
    const timer = setTimeout(() => phoneRef.current?.focus(), 450);
    return () => clearTimeout(timer);
  }, []);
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


  const privacyText = t("login.privacy");
  const boldPart = t("login.privacyBold");
  const [beforeBold, afterBold] = privacyText.split(boldPart);

  return (
    <AuthLayout testID="login-screen" showTagline>
      <Animated.View entering={FadeInDown.duration(360)}>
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
            <Text style={styles.dialCode}>+91</Text>
          </Pressable>
          <View style={styles.phoneDivider} />
          <TextInput
            testID="mobile-number-input"
            ref={phoneRef}
            autoFocus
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
    </AuthLayout>
  );
}

const baseStyles = StyleSheet.create({
  welcome: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 26, color: colors.text, textAlign: "center" },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 11.5,
    lineHeight: 16,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 2,
    marginBottom: spacing.lg,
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
  countryBlock: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  flag: { fontSize: 15.5, lineHeight: 21 },
  dialCode: { fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  phoneDivider: { width: 1, height: 20, backgroundColor: colors.border, marginHorizontal: spacing.md },
  phoneInput: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 18, color: colors.text, padding: 0, outlineStyle: "none" as any },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 11.5,
    lineHeight: 16,
    color: colors.error,
    marginTop: spacing.sm,
    marginLeft: spacing.xs,
  },
  continueButton: { marginTop: spacing.lg },
  privacyStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.brandTint,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  privacyText: { flex: 1, fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.text },
  privacyBold: { fontFamily: fonts.bold },
  signupRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: spacing.lg },
  signupMuted: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  signupLink: { fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.brand },
});
