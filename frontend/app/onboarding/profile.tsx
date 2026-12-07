import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { OnboardingStep } from "@/src/components/OnboardingStep";
import { PickerField } from "@/src/components/PickerField";
import { TextField } from "@/src/components/TextField";
import { ONBOARDING_STEPS, useOnboarding } from "@/src/context/OnboardingContext";
import { useI18n } from "@/src/i18n";
import { useScaledStyles } from "@/src/theme/scale";
import { colors, radius, spacing, type } from "@/src/theme/tokens";

type BusinessType = {
  key: string;
  label: string;
  label_hi: string;
  icon: keyof typeof Feather.glyphMap;
};

/**
 * Step 1 of 2 — "Your Business" (design-references/03). Identity, location and
 * trading activities are one screen: they are all facts about the same business,
 * and the mockup's stepper has two steps, not four.
 */
export default function OnboardingProfile() {
  const styles = useScaledStyles(baseStyles);
  const router = useRouter();
  const { t, lang } = useI18n();
  const { draft, update } = useOnboarding();
  const [touched, setTouched] = useState(false);
  const [states, setStates] = useState<string[]>([]);
  const [types, setTypes] = useState<BusinessType[]>([]);
  const [typesLoading, setTypesLoading] = useState(true);
  const [typesFailed, setTypesFailed] = useState(false);

  useEffect(() => {
    api<{ states: string[] }>("/reference/states")
      .then((data) => setStates(data.states))
      .catch(() => setStates([]));
  }, []);

  const loadTypes = async () => {
    setTypesLoading(true);
    setTypesFailed(false);
    try {
      const data = await api<{ business_types: BusinessType[] }>("/reference/business-types");
      setTypes(data.business_types);
    } catch {
      setTypesFailed(true);
    } finally {
      setTypesLoading(false);
    }
  };

  useEffect(() => {
    loadTypes();
  }, []);

  const toggleType = (key: string) => {
    const next = draft.businessTypes.includes(key)
      ? draft.businessTypes.filter((item) => item !== key)
      : [...draft.businessTypes, key];
    update({ businessTypes: next });
  };

  const nameError = touched && !draft.name.trim() ? t("common.required") : null;
  const businessError = touched && !draft.businessName.trim() ? t("common.required") : null;
  const stateError = touched && !draft.state ? t("common.required") : null;
  const cityError = touched && !draft.city.trim() ? t("common.required") : null;
  const typesError = touched && draft.businessTypes.length === 0 ? t("common.required") : null;

  const valid = Boolean(
    draft.name.trim() &&
      draft.businessName.trim() &&
      draft.state &&
      draft.city.trim() &&
      draft.businessTypes.length > 0,
  );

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
        if (valid) router.push("/onboarding/commodities");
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
        returnKeyType="next"
      />
      <PickerField
        testID="onboarding-state-picker"
        label={t("onb.location.state")}
        placeholder={t("onb.location.statePh")}
        searchPlaceholder={t("onb.location.search")}
        value={draft.state}
        options={states}
        onSelect={(state) => update({ state })}
        errorText={stateError}
      />
      <TextField
        testID="onboarding-city-input"
        label={t("onb.location.city")}
        placeholder={t("onb.location.cityPh")}
        value={draft.city}
        onChangeText={(city) => update({ city })}
        autoCapitalize="words"
        errorText={cityError}
        returnKeyType="done"
      />

      <View testID="onboarding-business-type" style={styles.typesBlock}>
        <Text style={styles.typesLabel}>
          {t("onb.type.title")} <Text style={styles.typesHint}>{t("onb.type.selectAll")}</Text>
        </Text>

        {typesLoading ? (
          <View testID="business-type-loading" style={styles.stateBlock}>
            <ActivityIndicator color={colors.brand} />
          </View>
        ) : typesFailed ? (
          <View testID="business-type-error" style={styles.stateBlock}>
            <Feather name="alert-circle" size={20} color={colors.error} />
            <Text style={styles.stateText}>{t("common.error")}</Text>
            <Text testID="business-type-retry" onPress={loadTypes} style={styles.retry}>
              {t("common.retry")}
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {types.map((entry) => {
              const selected = draft.businessTypes.includes(entry.key);
              return (
                <Pressable
                  key={entry.key}
                  testID={`business-type-${entry.key}`}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  onPress={() => toggleType(entry.key)}
                  style={[styles.tile, selected && styles.tileSelected]}
                >
                  {selected ? (
                    <View style={styles.check}>
                      <Feather name="check" size={11} color={colors.onBrand} />
                    </View>
                  ) : null}
                  <Feather
                    name={entry.icon}
                    size={22}
                    color={selected ? colors.brand : colors.textSecondary}
                  />
                  <Text
                    style={[styles.tileLabel, selected && styles.tileLabelSelected]}
                    numberOfLines={1}
                  >
                    {lang === "hi" ? entry.label_hi : entry.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {typesError ? (
          <Text testID="business-type-error-text" style={styles.errorText}>
            {typesError}
          </Text>
        ) : null}
      </View>
    </OnboardingStep>
  );
}

const baseStyles = StyleSheet.create({
  typesBlock: { gap: spacing.sm },
  typesLabel: { ...type.label, color: colors.text },
  typesHint: { ...type.caption, color: colors.textMuted },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tile: {
    flexGrow: 1,
    flexBasis: "30%",
    minHeight: 84,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surfaceCard,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 4,
  },
  tileSelected: { borderColor: colors.brand, backgroundColor: colors.brandTint },
  tileLabel: { ...type.label, fontSize: 13.5, lineHeight: 18, color: colors.textSecondary },
  tileLabelSelected: { color: colors.brand },
  check: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  stateBlock: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xl },
  stateText: { ...type.caption, color: colors.textSecondary },
  retry: { ...type.label, color: colors.brand, paddingVertical: spacing.sm },
  errorText: { ...type.caption, color: colors.error },
});
