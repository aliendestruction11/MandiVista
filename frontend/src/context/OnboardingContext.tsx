import React, { createContext, useContext, useMemo, useState } from "react";

export type OnboardingDraft = {
  name: string;
  businessName: string;
  businessTypes: string[];
  state: string;
  city: string;
  commodityIds: string[];
  contactsGranted: boolean;
};

const EMPTY: OnboardingDraft = {
  name: "",
  businessName: "",
  businessTypes: [],
  state: "",
  city: "",
  commodityIds: [],
  contactsGranted: false,
};

type Ctx = {
  draft: OnboardingDraft;
  update: (patch: Partial<OnboardingDraft>) => void;
  reset: () => void;
};

const OnboardingContext = createContext<Ctx | undefined>(undefined);

export const ONBOARDING_STEPS = 2;

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const [draft, setDraft] = useState<OnboardingDraft>(EMPTY);

  const value = useMemo<Ctx>(
    () => ({
      draft,
      update: (patch) => setDraft((prev) => ({ ...prev, ...patch })),
      reset: () => setDraft(EMPTY),
    }),
    [draft],
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding(): Ctx {
  const ctx = useContext(OnboardingContext);
  if (!ctx) throw new Error("useOnboarding must be used inside OnboardingProvider");
  return ctx;
}
