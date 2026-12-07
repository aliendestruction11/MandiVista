import React from "react";
import { Text as RNText, type TextProps } from "react-native";

import { useI18n } from "@/src/i18n";
import { translatePhrase } from "@/src/i18n/phrases";

/**
 * Drop-in for react-native's Text. In Hindi, plain string children that match a known
 * phrase are translated, so screens and API-supplied labels never fall back to English
 * just because someone forgot a p() call.
 */
export const Text = React.forwardRef<RNText, TextProps>(function Text({ children, ...rest }, ref) {
  const { lang } = useI18n();
  const swap = (node: React.ReactNode) => (typeof node === "string" ? translatePhrase(node.trim()) === node.trim() ? node : translatePhrase(node.trim()) : node);
  const content = lang === "hi" ? (Array.isArray(children) ? children.map(swap) : swap(children)) : children;
  return (
    <RNText ref={ref} {...rest}>
      {content}
    </RNText>
  );
});
