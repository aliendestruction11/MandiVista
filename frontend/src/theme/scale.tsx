import React, { createContext, useContext, useMemo } from "react";

/**
 * Per-page display scale. Each page is tuned on its own (text / spacing / element size, in
 * percent of the design tokens) because a dense market table and a roomy home feed need
 * different density. Styles stay written against the 100% tokens; `useScaledStyles`
 * returns a copy with the page's scale applied.
 */
export type Scale = { text: number; space: number; size: number };

export const PAGE_SCALES = {
  home: { text: 125, space: 125, size: 140 },
  connect: { text: 125, space: 125, size: 120 },
  market: { text: 120, space: 110, size: 110 },
  commodities: { text: 120, space: 110, size: 110 },
  profile: { text: 110, space: 100, size: 110 },
  news: { text: 120, space: 100, size: 100 },
  default: { text: 100, space: 100, size: 100 },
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

function scaleOne(style: Record<string, any>, s: Scale) {
  const out: Record<string, any> = {};
  for (const key of Object.keys(style)) {
    const value = style[key];
    if (typeof value !== "number") {
      out[key] = value;
    } else if (TEXT.has(key)) {
      out[key] = round((value * s.text) / 100);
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

export function scaleStyles<T extends Record<string, any>>(base: T, s: Scale): T {
  if (s.text === 100 && s.space === 100 && s.size === 100) return base;
  const id = `${s.text}/${s.space}/${s.size}`;
  let perBase = cache.get(base);
  if (!perBase) cache.set(base, (perBase = new Map()));
  const hit = perBase.get(id);
  if (hit) return hit;
  const out: Record<string, any> = {};
  for (const name of Object.keys(base)) out[name] = scaleOne(base[name], s);
  perBase.set(id, out);
  return out as T;
}

export function useScaledStyles<T extends Record<string, any>>(base: T): T {
  const s = useScale();
  return useMemo(() => scaleStyles(base, s), [base, s]);
}
