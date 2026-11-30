import { Redirect, useLocalSearchParams } from "expo-router";
import React from "react";

/**
 * The AI analysis is a tab of the commodity screen now (mockup 10), not its own
 * route. Kept so existing links and deep links keep working.
 */
export default function AnalysisRedirect() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Redirect href={`/commodity/${id}?tab=intelligence` as any} />;
}
