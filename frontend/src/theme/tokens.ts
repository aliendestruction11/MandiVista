/**
 * MandiVista design tokens — derived from the approved brand identity sheet.
 * Hexes are canonical (printed on the brand sheet): #0F6B3A, #22A06B, #D4A017,
 * #0B1F3A, #94A3B8, #F8FAFC.
 */

export const colors = {
  // surfaces
  surface: "#F8FAFC",
  surfaceCard: "#FFFFFF",
  surfaceMuted: "#F1F5F9",
  surfaceInverse: "#0B1F3A",

  // brand
  brand: "#0F6B3A",
  brandDeep: "#0B4E2A",
  brandLight: "#22A06B",
  brandTint: "#EAF2ED",
  gold: "#D4A017",
  goldTint: "#FBF3E0",

  // text
  text: "#0B1F3A",
  textSecondary: "#64748B",
  textMuted: "#94A3B8",
  onBrand: "#FFFFFF",

  // lines
  border: "#E2E8F0",
  borderStrong: "#CBD5E1",
  divider: "#F1F5F9",

  // semantic
  success: "#22A06B",
  error: "#EF4444",
  errorTint: "#FEF2F2",
  warning: "#D4A017",
  info: "#3B82F6",

  // market movement (used from Batch 3 onward)
  priceUp: "#22A06B",
  priceDown: "#EF4444",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  pill: 999,
} as const;

export const fonts = {
  regular: "PJS-400",
  medium: "PJS-500",
  semibold: "PJS-600",
  bold: "PJS-700",
  extrabold: "PJS-800",
} as const;

export const type = {
  display: { fontFamily: fonts.extrabold, fontSize: 34, lineHeight: 40 },
  h1: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 32 },
  h2: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 27 },
  h3: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyMedium: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19 },
  tiny: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 15 },
} as const;

export const shadow = {
  card: {
    shadowColor: "#0B1F3A",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  button: {
    shadowColor: "#0F6B3A",
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
} as const;

/** Approved control sizes from the reference screens. */
export const control = {
  inputHeight: 56,
  primaryButtonHeight: 60,
  secondaryButtonHeight: 52,
  minTouch: 48,
} as const;
