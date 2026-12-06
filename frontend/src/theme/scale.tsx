import React, { createContext, useContext, useMemo } from "react";

import { useI18n } from "@/src/i18n";

/**
 * Display scale (text / spacing / element size, in percent of the design tokens). One global
 * value keeps every page at the same density. Styles stay written against the 100% tokens; `useScaledStyles`
 * returns a copy with the page's scale applied.
 */
export type Scale = { text: number; space: number; size: number };

/** The one display scale for the whole app (percent of the design tokens). */
export const GLOBAL_SCALE: Scale = { text: 125, space: 115, size: 120 };

// Kept so pages can still declare a page key; every page currently uses the global scale.
export const PAGE_SCALES = {
  home: GLOBAL_SCALE,
  connect: GLOBAL_SCALE,
  market: GLOBAL_SCALE,
  commodities: GLOBAL_SCALE,
  profile: GLOBAL_SCALE,
  news: GLOBAL_SCALE,
  default: GLOBAL_SCALE,
} as const satisfies Record<string, Scale>;

export type PageKey = keyof typeof PAGE_SCALES;

const ScaleContext = createContext<Scale>(PAGE_SCALES.default);

export function ScalePage({ page, children }: { page: PageKey; children: React.ReactNode }) {
  return <ScaleContext.Provider value={PAGE_SCALES[page]}>{children}</ScaleContext.Provider>;
}

export const useScale = () => useContext(ScaleContext);

const TEXT = new Set(["fontSize", "lineHeight", "letterSpacing"]);
const SPACE = new Set([
  "padding", "paddingTop", "paddingBottom", "paddingLeft", "paddingRight", "paddingHorizontal", "paddingVertical",
  "margin", "marginTop", "marginBottom", "marginLeft", "marginRight", "marginHorizontal", "marginVertical",
  "gap", "rowGap", "columnGap",
]);
const SIZE = new Set([
  "width", "height", "minWidth", "minHeight",
  "borderRadius", "borderTopLeftRadius", "borderTopRightRadius", "borderBottomLeftRadius", "borderBottomRightRadius",
]);

const round = (n: number) => Math.round(n * 100) / 100;

/** Hindi screens swap Inter for Noto Sans Devanagari (it also carries Latin letters and digits). */
const HI_FAMILY: Record<string, string> = {
  "Inter-400": "NotoSansDevanagari-400",
  "Inter-500": "NotoSansDevanagari-500",
  "Inter-600": "NotoSansDevanagari-600",
  "Inter-700": "NotoSansDevanagari-700",
  "Inter-800": "NotoSansDevanagari-800",
};
/** Devanagari has tall headroom and matras below the line, so it needs a little more leading. */
const HI_LEADING = 1.12;

function scaleOne(style: Record<string, any>, s: Scale, hi = false) {
  const out: Record<string, any> = {};
  for (const key of Object.keys(style)) {
    const value = style[key];
    if (typeof value !== "number") {
      out[key] = hi && key === "fontFamily" && HI_FAMILY[value] ? HI_FAMILY[value] : value;
    } else if (TEXT.has(key)) {
      out[key] = round((value * s.text * (hi && key === "lineHeight" ? HI_LEADING : 1)) / 100);
    } else if (SPACE.has(key)) {
      out[key] = round((value * s.space) / 100);
    } else if (SIZE.has(key) && Math.abs(value) > 2 && Math.abs(value) <= 160) {
      // Hairlines (<=2) and pill radii / full-bleed sizes are left alone.
      out[key] = round((value * s.size) / 100);
    } else {
      out[key] = value;
    }
  }
  return out;
}

const cache = new WeakMap<object, Map<string, any>>();

export function scaleStyles<T extends Record<string, any>>(base: T, s: Scale, hi = false): T {
  if (!hi && s.text === 100 && s.space === 100 && s.size === 100) return base;
  const id = `${s.text}/${s.space}/${s.size}${hi ? "/hi" : ""}`;
  let perBase = cache.get(base);
  if (!perBase) cache.set(base, (perBase = new Map()));
  const hit = perBase.get(id);
  if (hit) return hit;
  const out: Record<string, any> = {};
  for (const name of Object.keys(base)) out[name] = scaleOne(base[name], s, hi);
  perBase.set(id, out);
  return out as T;
}

export function useScaledStyles<T extends Record<string, any>>(base: T): T {
  const s = useScale();
  const { lang } = useI18n();
  return useMemo(() => scaleStyles(base, s, lang === "hi"), [base, s, lang]);
}
