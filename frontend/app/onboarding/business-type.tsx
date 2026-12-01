import { Redirect } from "expo-router";
import React from "react";

/** Business activities moved into step 1 (design-references/03). */
export default function BusinessTypeRedirect() {
  return <Redirect href="/onboarding/profile" />;
}
