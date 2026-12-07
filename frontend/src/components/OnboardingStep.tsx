import React from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppButton } from "@/src/components/AppButton";
import { AuthHeader } from "@/src/components/AuthHeader";
import { BrandBackground } from "@/src/components/BrandBackground";
import { useI18n } from "@/src/i18n";
import { Feather } from "@expo/vector-icons";
import { ScalePage, useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

const STICKY_HEIGHT = 84;
const STEP_LABELS = ["Your Business", "Commodities"];

/**
 * Shared onboarding step shell: sticky SafeArea-aware header with step progress,
 * a single-focus scrollable body and a thumb-zone Continue button that rides the
 * keyboard.
 */
export function OnboardingStep(props: OnboardingStepProps) {
  return (
    <ScalePage page="default">
      <OnboardingStepInner {...props} />
    </ScalePage>
  );
}

type OnboardingStepProps = {
  step: number;
  totalSteps: number;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  ctaLabel?: string;
  onContinue: () => void;
  ctaDisabled?: boolean;
  ctaLoading?: boolean;
  secondaryLabel?: string;
  onSecondary?: () => void;
  onBack?: () => void;
  testID: string;
  scrollable?: boolean;
  stickyContent?: React.ReactNode;
  hideSteps?: boolean;
};

function OnboardingStepInner({
  step,
  totalSteps,
  title,
  subtitle,
  children,
  ctaLabel,
  onContinue,
  ctaDisabled,
  ctaLoading,
  secondaryLabel,
  onSecondary,
  onBack,
  testID,
  scrollable = true,
  stickyContent,
  hideSteps = false,
}: OnboardingStepProps) {
  const styles = useScaledStyles(baseStyles);
  const { p } = useI18n();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();

  const heading = (
    <Animated.View entering={FadeInDown.duration(320)}>
      <Text testID={`${testID}-title`} style={styles.title}>
        {title}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </Animated.View>
  );

  const body = (
    <>
      {stickyContent ? null : heading}
      <View style={[styles.body, stickyContent ? styles.bodyTight : null]}>{children}</View>
    </>
  );

  return (
    <BrandBackground showMap={false}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <AuthHeader onBack={onBack} namespace={testID} testID={`${testID}-header`} />
        {hideSteps ? null : (
          <View testID={`${testID}-progress`} style={styles.stepRow}>
            {STEP_LABELS.map((label, i) => {
              const n = i + 1;
              const done = n < step;
              const active = n === step;
              return (
                <View key={label} style={[styles.stepPill, active && styles.stepPillActive]}>
                  <View style={[styles.stepDot, (active || done) && styles.stepDotOn]}>
                    {done ? (
                      <Feather name="check" size={11} color={colors.onBrand} />
                    ) : (
                      <Text style={[styles.stepNum, (active || done) && styles.stepNumOn]}>{n}</Text>
                    )}
                  </View>
                  <Text style={[styles.stepLabel, active && styles.stepLabelActive]}>{p(label)}</Text>
                </View>
              );
            })}
          </View>
        )}
        {stickyContent ? (
          <View style={styles.stickyHeaderContent}>
            {heading}
            {stickyContent}
          </View>
        ) : null}
      </View>

      {scrollable ? (
        <KeyboardAwareScrollView
          testID={testID}
          style={styles.flex}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: STICKY_HEIGHT + insets.bottom + spacing.lg },
          ]}
          keyboardShouldPersistTaps="handled"
          bottomOffset={STICKY_HEIGHT}
          showsVerticalScrollIndicator={false}
        >
          {body}
        </KeyboardAwareScrollView>
      ) : (
        <View
          testID={testID}
          style={[
            styles.flex,
            styles.content,
            { paddingBottom: STICKY_HEIGHT + insets.bottom + spacing.lg },
          ]}
        >
          {body}
        </View>
      )}

      <KeyboardStickyView offset={{ closed: 0, opened: spacing.lg }}>
        <View style={[styles.sticky, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
          <AppButton
            testID={`${testID}-continue`}
            label={ctaLabel ?? t("onb.continue")}
            onPress={onContinue}
            disabled={ctaDisabled}
            loading={ctaLoading}
            trailingIcon="arrow-right"
          />
          {secondaryLabel && onSecondary ? (
            <AppButton
              testID={`${testID}-secondary`}
              label={secondaryLabel}
              onPress={onSecondary}
              variant="ghost"
            />
          ) : null}
        </View>
      </KeyboardStickyView>
    </BrandBackground>
  );
}

const baseStyles = StyleSheet.create({
  flex: { flex: 1 },
  header: { backgroundColor: colors.surface },
  stepRow: { flexDirection: "row", justifyContent: "center", gap: 8, paddingTop: 4, paddingBottom: 2 },
  stepPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceCard,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  stepPillActive: { backgroundColor: "#E4F3E4", borderColor: "#CFE6D2" },
  stepDot: { width: 20, height: 20, borderRadius: 10, backgroundColor: "#E6EBF0", alignItems: "center", justifyContent: "center" },
  stepDotOn: { backgroundColor: colors.brand },
  stepNum: { fontFamily: fonts.bold, fontSize: 10, lineHeight: 14, color: colors.textSecondary },
  stepNumOn: { color: colors.onBrand },
  stepLabel: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary },
  stepLabelActive: { fontFamily: fonts.bold, color: colors.text },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  title: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 26, color: colors.text },
  subtitle: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.textSecondary, marginTop: 2 },
  body: { marginTop: spacing.lg, gap: spacing.md },
  bodyTight: { marginTop: 0 },
  stickyHeaderContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  sticky: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
});
