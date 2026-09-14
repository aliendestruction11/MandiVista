import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { OnboardingStep } from "@/src/components/OnboardingStep";
import { SelectChip } from "@/src/components/SelectChip";
import { api } from "@/src/api/client";
import { ONBOARDING_STEPS, useOnboarding } from "@/src/context/OnboardingContext";
import { useI18n } from "@/src/i18n";
import { colors, fonts, spacing } from "@/src/theme/tokens";

type BusinessType = {
  key: string;
  label: string;
  label_hi: string;
  icon: keyof typeof Feather.glyphMap;
  count: number;
};

export default function OnboardingBusinessType() {
  const router = useRouter();
  const { t, lang } = useI18n();
  const { draft, update } = useOnboarding();

  const [types, setTypes] = useState<BusinessType[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = async () => {
    setLoading(true);
    setFailed(false);
    try {
      const data = await api<{ business_types: BusinessType[] }>("/reference/business-types");
      setTypes(data.business_types);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggle = (key: string) => {
    const next = draft.businessTypes.includes(key)
      ? draft.businessTypes.filter((item) => item !== key)
      : [...draft.businessTypes, key];
    update({ businessTypes: next });
  };

  return (
    <OnboardingStep
      testID="onboarding-business-type"
      step={2}
      totalSteps={ONBOARDING_STEPS}
      title={t("onb.type.title")}
      subtitle={t("onb.type.subtitle")}
      ctaDisabled={draft.businessTypes.length === 0}
      onContinue={() => router.push("/onboarding/commodities")}
    >
      {loading ? (
        <View testID="business-type-loading" style={styles.stateBlock}>
          <ActivityIndicator color={colors.brand} />
          <Text style={styles.stateText}>{t("common.loading")}</Text>
        </View>
      ) : failed ? (
        <View testID="business-type-error" style={styles.stateBlock}>
          <Feather name="alert-circle" size={20} color={colors.error} />
          <Text style={styles.stateText}>{t("common.error")}</Text>
          <Text testID="business-type-retry" onPress={load} style={styles.retry}>
            {t("common.retry")}
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          <Text testID="business-type-selected-count" style={styles.count}>
            {draft.businessTypes.length} {t("onb.type.selected")}
          </Text>
          {types.map((type) => (
            <SelectChip
              key={type.key}
              testID={`business-type-${type.key}`}
              label={lang === "hi" ? type.label_hi : type.label}
              icon={type.icon}
              selected={draft.businessTypes.includes(type.key)}
              onPress={() => toggle(type.key)}
            />
          ))}
        </View>
      )}
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  count: { fontFamily: fonts.semibold, fontSize: 13, color: colors.brand },
  stateBlock: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xxl },
  stateText: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary },
  retry: { fontFamily: fonts.bold, fontSize: 14, color: colors.brand, paddingVertical: spacing.sm },
});
