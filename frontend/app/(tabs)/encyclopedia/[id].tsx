import { Redirect, useLocalSearchParams } from "expo-router";
import React from "react";

/**
 * The encyclopedia is the Commodity Guide tab of the commodity screen now
 * (mockup 11), not its own route. Kept so existing links keep working.
 */
export default function EncyclopediaRedirect() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Redirect href={`/commodity/${id}?tab=guide` as any} />;
}
