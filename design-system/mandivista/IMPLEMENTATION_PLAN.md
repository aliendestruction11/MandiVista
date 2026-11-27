# MandiVista — Component Architecture & Implementation Plan

> Status: PROPOSAL. Nothing here has been applied to `frontend/`. Implementation starts only after approval.
> Companion to `MASTER.md` and `pages/*.md`. Visual targets: `design-prototype/` (+ `screenshots/`).

## 1. Proposed component architecture

Principle: **change the foundation once, so all ~45 screens inherit it**, then migrate screens in reviewed batches. No route, API, schema, testID or i18n key changes.

```
frontend/src/
  theme/
    tokens.ts            ← EXTEND (not replace): add ink/line/up/down/gold-ink tokens, radius xl, elevation e0–e2, type.num* styles
    useTheme.ts          ← (later) thin hook so a dark map can be added without touching screens
  ui/                    ← NEW. Primitive, presentational, no data fetching, no i18n, no routing
    Card.tsx             (variants: base | tap | hero | tile | insight)
    DeltaPill.tsx        (glyph + sign + colour; replaces ad-hoc up/down colouring)
    Badge.tsx            (verified | trusted | warn | neutral | on-dark)
    Chip.tsx             (+ ChipRow: sticky, trailing fade)
    SegmentedControl.tsx
    IconWell.tsx
    Money.tsx            (₹ + Indian grouping + unit caption + tabular figures)
    Skeleton.tsx         (reserves height; reduced-motion aware)
    StateView.tsx        (loading | empty | error | stale, one API)
    SectionHeader.tsx    (title + optional "See all" with 44px hit area)
    ListRow.tsx          (thumb | title+caption | trailing)
  components/            ← existing, RESTYLED in place (same props, same testIDs)
    AppButton, TextField, PickerField, SelectChip, AppHeader, Toast, Sparkline, PriceChart, CommodityThumb, BusinessBits, SettingsShell, AdminShell
  components/composed/   ← NEW. Domain compositions built from ui/ (no API calls)
    CommoditySnapshotCard, CommodityRow, MarketPulseHero, MoverCard, BusinessCard,
    PriceHero, StatTile, FactorCard, OutlookChart, InsightCard, QuickAccessTile, SettingsRow
app/(tabs)/_layout.tsx   ← tab bar restyle only (indicator pill + bar, labels stay)
```

Rules
- `ui/` imports only `theme/` and React Native. `components/composed/` imports `ui/` + types. Screens fetch data and pass plain props.
- Existing components keep their **public props and `testID`s** so the 11 UI test iterations and Emergent's testing agent keep working.
- Charts: `PriceChart`/`Sparkline` keep react-native-svg; add gradient fill, 4 hairline gridlines, scrub tooltip band above plot, optional dashed outlook segment. `pointerEvents="none"` on sparklines stays.
- Fonts unchanged (Plus Jakarta Sans). Add `fontVariant: ['tabular-nums']` to `type.num*`.
- Icons: keep `@expo/vector-icons` Feather; no new icon dependency.
- No new runtime dependencies required.

## 2. Changes required in the real application

### A. Foundation (low risk, high leverage) — Batch D1
| File | Change |
|---|---|
| `src/theme/tokens.ts` | Add `ink`, `inkSoft`, `upInk/upTint`, `downInk/downTint`, `goldInk`, `line*`, `radius.xl`, elevation e0–e2, `type.num-*`, spacing `xl 20`. Keep every existing key (alias old → new) so nothing breaks. |
| `colors.textMuted` usages | **Accessibility fix:** `#94A3B8` is 2.6:1. Replace readable-text uses with `inkSoft` (#5B6B80, 5.4:1). Audit with `grep textMuted`. |
| `colors.priceUp/priceDown` as **text** | Fails 4.5:1 (3.3 / 3.8). Use `upInk`/`downInk` for text; keep old for chart strokes/fills. |
| `src/components/AppButton.tsx` | Heights 52/48/44, radius 12, pressed colour + android ripple, new `gold` variant. Same props. |
| `TextField`, `PickerField`, `SelectChip` | h 52, 1.5px border, brand focus ring, error icon+text, chip h 36 with 44px hit area. |
| `app/(tabs)/_layout.tsx` | Tab bar: h 64+inset, top hairline + e2 shadow, active icon pill + top indicator, inactive colour `inkSoft`. Still exactly 5 tabs. |
| `src/components/AppHeader.tsx` | h 56, 44px icon buttons with border, unread dot. |
| New `src/ui/*` | As listed above. |

### B. Screens (each batch ends with your review)
| Batch | Screens | Notes |
|---|---|---|
| D2 | Home (`home.tsx`), Market (`market.tsx`) | Hero Pulse card, snapshot cards **with arrivals** (PRD §28), movers, Important Updates list (PRD §30). Movers count (1 vs 3) pending your decision. |
| D3 | Commodities (`commodities.tsx`), Commodity Details (`commodity/[id].tsx`), Major Mandis (`mandis/[id].tsx`) | New price hero, chart w/ scrub tooltip band, sticky Watchlist/Alert bar. |
| D4 | AI Analysis (`analysis/[id].tsx`), Encyclopedia (`encyclopedia/[id].tsx`), News list/detail | FactorCard with signal pills; outlook chart w/ dashed gold segment. |
| D5 | Connect (`connect.tsx`), Business profile (`business/[id].tsx`), Saved Traders | BusinessCard, trust badges, Recommended vs Featured separation. |
| D6 | Profile + `settings/*`, Notifications, Watchlist, Alerts, Plans | Identity card, quick-access tiles, grouped settings rows. |
| D7 | Splash/Login/OTP/Onboarding, then Admin (`app/admin/*`, `AdminShell`) | Lowest priority; auth flow is approved and working. |

### C. Cross-cutting
- **Hindi:** Devanagari line-height +4px, verify no clipping on every card (esp. `CommodityRow`, `MoverCard`, `BusinessCard`). Hindi commodity names shown instead of English when `lang==='hi'` (existing `name_hi`).
- **States:** replace per-screen ad-hoc loading/error blocks with `StateView`, add *stale* ("Updated 10:42 AM").
- **Accessibility:** `accessibilityLabel` on all icon buttons; direction never colour-only (already glyph + sign).
- **Motion:** 150–250ms; respect Reduce Motion (`AccessibilityInfo.isReduceMotionEnabled`).
- **Tablet/web:** ≥768 two-column grids for snapshot/list sections; admin unchanged.

## 3. Explicitly NOT changing
Backend APIs, DB schemas, routes, 5-tab structure, auth/onboarding flow logic, entitlement checks, masking rules, i18n keys, testIDs, brand colours/logo/font, forecast-direction-only rule.

## 4. Gaps and decisions needed from you
1. **Approved reference screenshots were not available** in the repo or container (only brand assets exist). The prototype is built from the code, `design_guidelines.json`, `PRD.md` and the design rules — **not** pixel-compared to your images. Please add them (e.g. `design-references/`) so I can do the true side-by-side before D1.
2. No screenshots of the *current running app* could be produced (no MongoDB in this container, no Expo install). Provide a few from Emergent preview for the before/after comparison.
3. PRD conflicts still open: Home movers 1 vs 3; "Contact Business" as one action vs Call+WhatsApp buttons; dedicated Important Updates list; Google/Apple buttons.
4. Real commodity photography is still temporary Wikimedia; prototype uses neutral grain tiles.
5. Dark mode remains out of scope.

## 5. Verification plan once approved
- `npx tsc --noEmit` and `expo lint` in CI-less cloud container after `yarn install` (not yet tried in this container — to be confirmed).
- Update/keep testIDs; run Emergent testing agent per batch on the preview.
- Screenshots at 390 and 430 per screen, EN and HI, attached to each batch.
