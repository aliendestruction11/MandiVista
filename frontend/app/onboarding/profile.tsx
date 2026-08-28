import { useRouter } from "expo-router";
import React, { useState } from "react";

import { OnboardingStep } from "@/src/components/OnboardingStep";
import { TextField } from "@/src/components/TextField";
import { ONBOARDING_STEPS, useOnboarding } from "@/src/context/OnboardingContext";
import { useI18n } from "@/src/i18n";

export default function OnboardingProfile() {
  const router = useRouter();
  const { t } = useI18n();
  const { draft, update } = useOnboarding();
  const [touched, setTouched] = useState(false);

  const nameError = touched && !draft.name.trim() ? t("common.required") : null;
  const businessError = touched && !draft.businessName.trim() ? t("common.required") : null;
  const valid = Boolean(draft.name.trim() && draft.businessName.trim());

  return (
    <OnboardingStep
      testID="onboarding-profile"
      step={1}
      totalSteps={ONBOARDING_STEPS}
      title={t("onb.profile.title")}
      subtitle={t("onb.profile.subtitle")}
      ctaDisabled={!valid}
      onBack={() => router.replace("/login")}
      onContinue={() => {
        setTouched(true);
        if (valid) router.push("/onboarding/business-type");
      }}
    >
      <TextField
        testID="onboarding-name-input"
        label={t("onb.profile.name")}
        placeholder={t("onb.profile.namePh")}
        value={draft.name}
        onChangeText={(text) => update({ name: text })}
        autoCapitalize="words"
        errorText={nameError}
        returnKeyType="next"
      />
      <TextField
        testID="onboarding-business-name-input"
        label={t("onb.profile.business")}
        placeholder={t("onb.profile.businessPh")}
        value={draft.businessName}
        onChangeText={(text) => update({ businessName: text })}
        autoCapitalize="words"
        errorText={businessError}
        returnKeyType="done"
      />
    </OnboardingStep>
  );
}
