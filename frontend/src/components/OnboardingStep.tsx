import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppButton } from "@/src/components/AppButton";
import { AuthHeader } from "@/src/components/AuthHeader";
import { BrandBackground } from "@/src/components/BrandBackground";
import { ProgressBar } from "@/src/components/ProgressBar";
import { useI18n } from "@/src/i18n";
import { colors, fonts, spacing } from "@/src/theme/tokens";

const STICKY_HEIGHT = 92;

/**
 * Shared onboarding step shell: sticky SafeArea-aware header with step progress,
 * a single-focus scrollable body and a thumb-zone Continue button that rides the
 * keyboard.
 */
export function OnboardingStep({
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
}: {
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
  /** Rendered inside the sticky header (search boxes, filter chip rows). */
  stickyContent?: React.ReactNode;
}) {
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
        <AuthHeader
          step={step}
          totalSteps={totalSteps}
          onBack={onBack}
          namespace={testID}
          testID={`${testID}-header`}
        />
        <View style={styles.progressWrap}>
          <ProgressBar testID={`${testID}-progress`} progress={step / totalSteps} height={4} />
        </View>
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { backgroundColor: colors.surface },
  progressWrap: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.xl },
  title: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 32, color: colors.text },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 13.5,
    lineHeight: 18,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  body: { marginTop: spacing.xl, gap: spacing.lg },
  bodyTight: { marginTop: 0 },
  stickyHeaderContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  sticky: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
});
