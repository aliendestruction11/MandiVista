import { Feather } from "@expo/vector-icons";
import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import { Text } from "@/src/ui/Text";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, fonts, radius, shadow, spacing } from "@/src/theme/tokens";

type ToastKind = "info" | "success" | "error";
type ToastState = { message: string; kind: ToastKind } | null;

type Ctx = { show: (message: string, kind?: ToastKind) => void };

const ToastContext = createContext<Ctx | undefined>(undefined);

const ICONS: Record<ToastKind, keyof typeof Feather.glyphMap> = {
  info: "info",
  success: "check-circle",
  error: "alert-circle",
};

const ACCENTS: Record<ToastKind, string> = {
  info: colors.brand,
  success: colors.success,
  error: colors.error,
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastState>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();

  const show = useCallback((message: string, kind: ToastKind = "info") => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ message, kind });
    timer.current = setTimeout(() => setToast(null), 4200);
  }, []);

  const value = useMemo<Ctx>(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <Animated.View
          entering={FadeInUp.duration(220)}
          exiting={FadeOutUp.duration(180)}
          pointerEvents="box-none"
          style={[styles.wrap, { top: insets.top + spacing.sm }]}
        >
          <Pressable
            testID="app-toast"
            onPress={() => setToast(null)}
            style={[styles.toast, { borderLeftColor: ACCENTS[toast.kind] }]}
          >
            <Feather name={ICONS[toast.kind]} size={18} color={ACCENTS[toast.kind]} />
            <Text style={styles.message}>{toast.message}</Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): Ctx {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 9999,
  },
  toast: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    borderLeftWidth: 4,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    ...shadow.card,
  },
  message: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13.5,
    lineHeight: 18,
    color: colors.text,
  },
});
