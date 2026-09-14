import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { api, clearTokens, saveTokens, REFRESH_TOKEN_KEY } from "@/src/api/client";
import { storage } from "@/src/utils/storage";

export type MvUser = {
  id: string;
  name: string | null;
  mobile: string;
  language: "en" | "hi";
  role: string;
  account_status: string;
  onboarding_completed: boolean;
  contacts_permission_granted: boolean;
};

export type MvBusiness = {
  id: string;
  business_name: string;
  business_types: string[];
  city: string;
  state: string;
  verification_status: string;
  trusted_by_mandivista: boolean;
  initials: string | null;
  is_published: boolean;
  commodities: { id: string; name: string; slug: string }[];
};

export type Entitlements = {
  plan: "free" | "pro" | "elite";
  trial_status: string;
  trial_days_left: number | null;
  features: Record<string, unknown>;
  pricing: Record<string, Record<string, number>>;
};

type Ctx = {
  bootstrapped: boolean;
  bootstrapError: boolean;
  user: MvUser | null;
  business: MvBusiness | null;
  entitlements: Entitlements | null;
  mutualContactsCount: number;
  unreadNotifications: number;
  requestOtp: (mobile: string) => Promise<RequestOtpResult>;
  verifyOtp: (mobile: string, code: string) => Promise<MvUser>;
  refreshMe: () => Promise<void>;
  signOut: () => Promise<void>;
  bootstrap: () => Promise<void>;
};

export type RequestOtpResult = {
  masked_mobile: string;
  resend_after: number;
  is_new_user: boolean;
  dev_code?: string;
};

type MeResponse = {
  user: MvUser;
  business: MvBusiness | null;
  entitlements: Entitlements;
  mutual_contacts_count: number;
  unread_notifications: number;
};

const AuthContext = createContext<Ctx | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [bootstrapped, setBootstrapped] = useState(false);
  const [bootstrapError, setBootstrapError] = useState(false);
  const [user, setUser] = useState<MvUser | null>(null);
  const [business, setBusiness] = useState<MvBusiness | null>(null);
  const [entitlements, setEntitlements] = useState<Entitlements | null>(null);
  const [mutualContactsCount, setMutualContactsCount] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const applyMe = useCallback((data: MeResponse) => {
    setUser(data.user);
    setBusiness(data.business);
    setEntitlements(data.entitlements);
    setMutualContactsCount(data.mutual_contacts_count ?? 0);
    setUnreadNotifications(data.unread_notifications ?? 0);
  }, []);

  const bootstrap = useCallback(async () => {
    setBootstrapError(false);
    try {
      await api("/health");
    } catch {
      setBootstrapError(true);
      setBootstrapped(true);
      return;
    }
    try {
      const data = await api<MeResponse>("/me", { auth: true });
      applyMe(data);
    } catch {
      setUser(null);
      setBusiness(null);
      setEntitlements(null);
    }
    setBootstrapped(true);
  }, [applyMe]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const requestOtp = useCallback(async (mobile: string) => {
    return api<RequestOtpResult>("/auth/request-otp", { method: "POST", body: { mobile } });
  }, []);

  const verifyOtp = useCallback(
    async (mobile: string, code: string) => {
      const data = await api<{
        access_token: string;
        refresh_token: string;
        user: MvUser;
        entitlements: Entitlements;
      }>("/auth/verify-otp", { method: "POST", body: { mobile, code } });
      await saveTokens(data.access_token, data.refresh_token);
      const me = await api<MeResponse>("/me", { auth: true });
      applyMe(me);
      return me.user;
    },
    [applyMe],
  );

  const refreshMe = useCallback(async () => {
    const data = await api<MeResponse>("/me", { auth: true });
    applyMe(data);
  }, [applyMe]);

  const signOut = useCallback(async () => {
    // Invalidate the session server-side (revoke the refresh token) before clearing
    // local tokens, so a stolen refresh token cannot be reused after logout.
    try {
      const refreshToken = await storage.secureGet(REFRESH_TOKEN_KEY, "");
      if (refreshToken) {
        await api("/auth/logout", {
          method: "POST",
          auth: true,
          body: { refresh_token: refreshToken },
          retryOn401: false,
        });
      }
    } catch {
      // Network/expired token — local clear below still signs the user out.
    }
    await clearTokens();
    setUser(null);
    setBusiness(null);
    setEntitlements(null);
    setMutualContactsCount(0);
    setUnreadNotifications(0);
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      bootstrapped,
      bootstrapError,
      user,
      business,
      entitlements,
      mutualContactsCount,
      unreadNotifications,
      requestOtp,
      verifyOtp,
      refreshMe,
      signOut,
      bootstrap,
    }),
    [
      bootstrapped,
      bootstrapError,
      user,
      business,
      entitlements,
      mutualContactsCount,
      unreadNotifications,
      requestOtp,
      verifyOtp,
      refreshMe,
      signOut,
      bootstrap,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Ctx {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
