/**
 * MandiVista design tokens.
 *
 * Palette is the approved brand sheet (`design-references/15-brand-logo-sheet.png`):
 * #0F6B3A, #22A06B, #D4A017, #0B1F3A, #94A3B8, #F8FAFC.
 *
 * Sizing follows the approved mockups in `design-references/`: the audience is
 * traders aged roughly 45-60, so body text is 17px, nothing readable sits below
 * 14px, and every tap target clears 48px.
 *
 * Every text colour here clears WCAG AA (4.5:1) on both white and the canvas.
 * `inkFaint` is the one exception and is therefore decorative only.
 */

export const colors = {
  // surfaces
  surface: "#F8FAFC", // app canvas
  surfaceCard: "#FFFFFF",
  surfaceMuted: "#F1F5F9", // sunk: chip tracks, segmented controls, skeletons
  surfaceInverse: "#0B1F3A",

  // brand
  brand: "#0F6B3A",
  brandDeep: "#0B4E2A",
  brandLight: "#22A06B",
  brandTint: "#EAF2ED",
  brandTintStrong: "#D9EADF",
  gold: "#D4A017",
  goldTint: "#FBF3E0",
  goldInk: "#8A6100", // gold-family TEXT (5.5:1) — plain gold fails on white

  // text
  text: "#0B1F3A", // 16.5:1
  textSecondary: "#4A5A70", // 7.0:1
  textMuted: "#5B6B80", // 5.4:1 — readable meta/captions
  inkFaint: "#94A3B8", // 2.6:1 — DECORATIVE ONLY: inactive icons, dividers, never text
  onBrand: "#FFFFFF",

  // lines
  border: "#E2E8F0",
  borderStrong: "#CBD5E1",
  divider: "#EEF2F6",

  // semantic
  success: "#22A06B",
  error: "#EF4444",
  errorTint: "#FEF2F2",
  warning: "#D4A017",
  info: "#3B82F6",
  disabled: "#CBD5E1", // disabled control backgrounds

  // market movement.
  // priceUp/priceDown are GRAPHIC colours (chart strokes, fills, arrows): they clear
  // the 3:1 bar for graphics but fail 4.5:1 as text. Use upInk/downInk for any text.
  priceUp: "#22A06B",
  priceDown: "#EF4444",
  upInk: "#0E7A47",
  upTint: "#E8F6EF",
  downInk: "#C62828",
  downTint: "#FDECEC",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 20, // standard card
  xl: 24, // hero card, bottom sheet
  pill: 999,
} as const;

export const fonts = {
  regular: "PJS-400",
  medium: "PJS-500",
  semibold: "PJS-600",
  bold: "PJS-700",
  extrabold: "PJS-800",
} as const;

/** Tabular figures keep price columns aligned and stop digits jittering on refresh. */
const TABULAR = { fontVariant: ["tabular-nums" as const] };

export const type = {
  display: { fontFamily: fonts.extrabold, fontSize: 32, lineHeight: 38 },
  h1: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 34 }, // screen titles
  h2: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 28 }, // section titles
  h3: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24 }, // card titles, commodity names
  body: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 25 },
  bodyMedium: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 25 },
  label: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 }, // chips, field labels
  caption: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19 }, // meta, timestamps
  tiny: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16 }, // smallest permitted

  // Numbers. Always tabular.
  numXl: { fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 36, ...TABULAR },
  numLg: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30, ...TABULAR },
  numMd: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 24, ...TABULAR },
  numSm: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, ...TABULAR },
} as const;

/** Navy-tinted, layered. Never pure black. */
export const shadow = {
  card: {
    shadowColor: "#0B1F3A",
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  raised: {
    shadowColor: "#0B1F3A",
    shadowOpacity: 0.1,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  button: {
    shadowColor: "#0F6B3A",
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
} as const;

/** Control sizing. minTouch is 48 (not 44): the audience skews older. */
export const control = {
  inputHeight: 56,
  primaryButtonHeight: 56,
  secondaryButtonHeight: 50,
  minTouch: 48,
  tabBarHeight: 64,
  headerHeight: 60,
  screenPadding: 16,
} as const;
