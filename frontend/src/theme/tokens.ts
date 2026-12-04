/**
 * MandiVista design tokens.
 *
 * Palette is the approved brand sheet (`design-references/15-brand-logo-sheet.png`):
 * #0F6B3A, #22A06B, #D4A017, #0B1F3A, #94A3B8, #F8FAFC.
 *
 * Sizing is measured from the approved mockups in `design-references/` (887px-wide
 * renders read as a 390pt screen): body 13, row titles 12.5-13.5 bold, section
 * titles 18, prices 14-15 bold, list rows about 34pt tall, a 33pt avatar and a
 * 50pt tab bar. The previous larger scale (body 17, rows 80pt) is in git history.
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
  logoGreen: "#073F27", // the logo wordmark's deep green
  logoGold: "#E39B00", // the logo wordmark's gold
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
  sm: 7,
  md: 10,
  lg: 14,
  xl: 16,
  xxl: 20,
  xxxl: 28,
  huge: 44,
} as const;

export const radius = {
  sm: 8,
  md: 10,
  lg: 12, // standard card
  xl: 16, // hero card, bottom sheet
  pill: 999,
} as const;

export const fonts = {
  regular: "Inter-400",
  medium: "Inter-500",
  semibold: "Inter-600",
  bold: "Inter-700",
  extrabold: "Inter-800",
} as const;

/** Proportional figures read evenly in running text and standalone prices. */
const TABULAR = {};
/** Only for figures stacked in a column (tables); elsewhere tabular digits look unevenly spaced. */
export const tabularNums = { fontVariant: ["tabular-nums" as const] };

export const type = {
  // One ramp for the whole app: 10 / 11.5 / 13.5 / 15.5 / 17.5 / 19 / 24, line height 1.35.
  display: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 32, letterSpacing: -0.3 },
  h1: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 26, letterSpacing: -0.2 }, // screen titles
  h2: { fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 21, letterSpacing: -0.2 }, // section titles
  h3: { fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 18, letterSpacing: -0.15 }, // card titles
  body: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, letterSpacing: -0.1 },
  bodyMedium: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 16, letterSpacing: -0.1 },
  label: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, letterSpacing: -0.1 }, // chips, field labels
  caption: { fontFamily: fonts.regular, fontSize: 10, lineHeight: 14, letterSpacing: -0.05 }, // meta, timestamps
  tiny: { fontFamily: fonts.semibold, fontSize: 10, lineHeight: 14 }, // smallest

  // Numbers (proportional figures).
  numXl: { fontFamily: fonts.extrabold, fontSize: 19, lineHeight: 26, ...TABULAR },
  numLg: { fontFamily: fonts.bold, fontSize: 17.5, lineHeight: 24, ...TABULAR },
  numMd: { fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 18, ...TABULAR },
  numSm: { fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, ...TABULAR },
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

/** Control sizing, measured from the mockups. */
export const control = {
  inputHeight: 44,
  primaryButtonHeight: 46,
  secondaryButtonHeight: 40,
  minTouch: 40,
  tabBarHeight: 54,
  headerHeight: 52,
  screenPadding: 14,
} as const;
