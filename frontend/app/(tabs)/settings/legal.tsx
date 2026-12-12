import { useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { SettingsCard, SettingsNote, SettingsShell } from "@/src/components/SettingsShell";
import { useScaledStyles } from "@/src/theme/scale";
import { colors, fonts, spacing } from "@/src/theme/tokens";

type Doc = { version: string; title: string; sections: { title: string; body: string[] }[] };

/** Renders the policy the API serves, so the app and the public web page never drift apart. */
export default function LegalScreen() {
  const styles = useScaledStyles(baseStyles);
  const { doc } = useLocalSearchParams<{ doc?: string }>();
  const which = doc === "terms" ? "terms" : "privacy";
  const [data, setData] = useState<Doc | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<Doc>(`/legal/${which}`)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [which]);

  return (
    <SettingsShell
      testID={`settings-legal-${which}`}
      title={data?.title ?? (which === "terms" ? "Terms of Use" : "Privacy Policy")}
      subtitle={data ? `Version ${data.version}` : undefined}
      loading={loading}
    >
      {data ? (
        data.sections.map((section) => (
          <SettingsCard key={section.title} title={section.title} testID={`legal-${section.title.slice(0, 12)}`}>
            {section.body.map((paragraph) => (
              <Text key={paragraph} style={styles.body}>
                {paragraph}
              </Text>
            ))}
          </SettingsCard>
        ))
      ) : (
        <SettingsNote testID="legal-offline" text="This document could not be loaded. Check your connection and try again." />
      )}
      {data ? <View style={styles.pad} /> : null}
    </SettingsShell>
  );
}

const baseStyles = StyleSheet.create({
  body: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 19, color: colors.textSecondary, marginTop: spacing.xs },
  pad: { height: spacing.md },
});
