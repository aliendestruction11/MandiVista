import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";

import { api } from "@/src/api/client";
import { OnboardingStep } from "@/src/components/OnboardingStep";
import { PickerField } from "@/src/components/PickerField";
import { TextField } from "@/src/components/TextField";
import { ONBOARDING_STEPS, useOnboarding } from "@/src/context/OnboardingContext";
import { useI18n } from "@/src/i18n";

export default function OnboardingLocation() {
  const router = useRouter();
  const { t } = useI18n();
  const { draft, update } = useOnboarding();
  const [states, setStates] = useState<string[]>([]);

  useEffect(() => {
    api<{ states: string[] }>("/reference/states")
      .then((data) => setStates(data.states))
      .catch(() => setStates([]));
  }, []);

  const valid = Boolean(draft.state && draft.city.trim());

  return (
    <OnboardingStep
      testID="onboarding-location"
      step={3}
      totalSteps={ONBOARDING_STEPS}
      title={t("onb.location.title")}
      subtitle={t("onb.location.subtitle")}
      ctaDisabled={!valid}
      onContinue={() => router.push("/onboarding/commodities")}
    >
      <PickerField
        testID="onboarding-state-picker"
        label={t("onb.location.state")}
        placeholder={t("onb.location.statePh")}
        searchPlaceholder={t("onb.location.search")}
        value={draft.state}
        options={states}
        onSelect={(state) => update({ state })}
      />
      <TextField
        testID="onboarding-city-input"
        label={t("onb.location.city")}
        placeholder={t("onb.location.cityPh")}
        value={draft.city}
        onChangeText={(city) => update({ city })}
        autoCapitalize="words"
        returnKeyType="done"
      />
    </OnboardingStep>
  );
}
