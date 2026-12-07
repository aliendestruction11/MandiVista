import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppButton } from "@/src/components/AppButton";
import { BrandBackground } from "@/src/components/BrandBackground";
import { useAuth } from "@/src/context/AuthContext";
import { useI18n } from "@/src/i18n";
import { useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

export default function OnboardingDone() {
  const styles = useScaledStyles(baseStyles);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { business } = useAuth();

  return (
    <BrandBackground showMap={false}>
      <View
        testID="onboarding-done"
        style={[
          styles.container,
          { paddingTop: insets.top + spacing.xxxl, paddingBottom: insets.bottom + spacing.xl },
        ]}
      >
        <View style={styles.body}>
          <Animated.View entering={ZoomIn.duration(360)} style={styles.checkBadge}>
            <Feather name="check" size={34} color={colors.onBrand} />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(120).duration(360)} style={styles.textBlock}>
            <Text testID="onboarding-done-title" style={styles.title}>
              {t("onb.done.title")}
            </Text>

            {business ? (
              <View testID="onboarding-done-business" style={styles.businessCard}>
                <View style={styles.initialsBadge}>
                  <Text style={styles.initials}>{business.initials ?? "MV"}</Text>
                </View>
                <View style={styles.businessMeta}>
                  <Text style={styles.businessName} numberOfLines={1}>
                    {business.business_name}
                  </Text>
                  <Text style={styles.businessLocation} numberOfLines={1}>
                    {business.city}, {business.state}
                  </Text>
                </View>
                <View style={styles.pendingPill}>
                  <Feather name="clock" size={12} color={colors.gold} />
                  <Text style={styles.pendingText}>{t("onb.done.pending")}</Text>
                </View>
              </View>
            ) : null}

            <Text style={styles.bodyText}>{t("onb.done.body")}</Text>
            <View style={styles.accessStrip}>
              <Feather name="unlock" size={16} color={colors.brand} />
              <Text style={styles.accessText}>{t("onb.done.access")}</Text>
            </View>
          </Animated.View>
        </View>

        <AppButton
          testID="onboarding-done-cta"
          label={t("onb.done.cta")}
          onPress={() => router.replace("/home")}
          trailingIcon="arrow-right"
        />
      </View>
    </BrandBackground>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: spacing.xl, justifyContent: "space-between" },
  body: { flex: 1, justifyContent: "center" },
  bodyText: {
    fontFamily: fonts.regular,
    fontSize: 13.5,
    lineHeight: 18,
    color: colors.textSecondary,
    textAlign: "center",
  },
  checkBadge: {
    alignSelf: "center",
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.button,
  },
  textBlock: { marginTop: spacing.xl, gap: spacing.lg },
  title: {
    fontFamily: fonts.bold,
    fontSize: 24,
    lineHeight: 32,
    color: colors.text,
    textAlign: "center",
  },
  businessCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.lg,
    ...shadow.card,
  },
  initialsBadge: {
    width: 46,
    height: 46,
    borderRadius: radius.sm,
    backgroundColor: colors.brandTint,
    alignItems: "center",
    justifyContent: "center",
  },
  initials: { fontFamily: fonts.extrabold, fontSize: 17.5, lineHeight: 24, color: colors.brand },
  businessMeta: { flex: 1 },
  businessName: { fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 21, color: colors.text },
  businessLocation: {
    fontFamily: fonts.regular,
    fontSize: 11.5, lineHeight: 16,
    color: colors.textSecondary,
    marginTop: 2,
  },
  pendingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.goldTint,
    borderRadius: radius.pill,
    paddingVertical: 5,
    paddingHorizontal: spacing.sm,
  },
  pendingText: { fontFamily: fonts.semibold, fontSize: 10, lineHeight: 14, color: colors.gold },
  accessStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.brandTint,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  accessText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13.5,
    lineHeight: 18,
    color: colors.text,
  },
});
