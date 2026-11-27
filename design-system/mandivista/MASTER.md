# MandiVista Design System — MASTER

> **Status:** PROPOSED — awaiting approval. Nothing here is implemented in the production app yet.
> **Logic:** building a screen? Check `pages/<screen>.md` first. If it exists, its rules override this file.
> **Product:** professional Indian commodity-market intelligence + B2B trading network. Mobile-first (Expo / React Native), web admin at ≥900px.
> **Method:** generated with UI/UX Pro Max (`search.py --design-system --persist`), then anchored to the locked MandiVista brand.
> The skill's raw suggestion (blue `#1E40AF`, Fira Sans/Code, landing-page sections) was **rejected**: it contradicts the locked brand sheet (PRD §4) and is a web-landing template, not a mobile data app. What we kept from the skill: accessibility, touch, chart, motion and anti-pattern rules.

**Design direction — "Calm Ledger":** a modern, confident, data-first look. Quiet off-white canvas, white cards with hairline borders and soft shadow, one deep-green hero surface per screen for the key number, tabular figures everywhere prices appear, restrained gold for trust/premium only. Professional B2B — not rustic, not social, not classifieds.

---

## 1. Brand colours

Brand hexes are locked (brand sheet): `#0F6B3A` `#22A06B` `#D4A017` `#0B1F3A` `#94A3B8` `#F8FAFC`. This system **adds** tints and text-safe variants; it removes nothing.

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `canvas` | `#F8FAFC` | App background | — |
| `surface` | `#FFFFFF` | Cards, sheets, inputs | — |
| `surfaceSunk` | `#F1F5F9` | Chip track, segmented control, skeleton | — |
| `ink` | `#0B1F3A` | Headlines, prices, primary text | 16.5:1 on white |
| `inkSoft` | `#5B6B80` | Secondary text, captions | 5.4:1 on white |
| `inkFaint` | `#94A3B8` | **Decorative/disabled only** — never body text | 2.6:1 ✗ |
| `brand` | `#0F6B3A` | Primary buttons, active tab, links | 6.6:1 on white |
| `brandDeep` | `#0B4E2A` | Hero gradient start, pressed | — |
| `brandLive` | `#22A06B` | Charts, icons, positive fills (non-text) | 3.3:1 (graphics ≥3:1 ✓) |
| `brandTint` | `#EAF2ED` | Selected chip, info strip, icon wells | brand on it 5.8:1 |
| `gold` | `#D4A017` | Trusted badge, premium accent, forecast line | navy on gold 7.0:1 |
| `goldTint` | `#FBF3E0` | Trusted/premium surfaces | — |
| `goldInk` | `#8A6100` | Gold-family **text** | 5.0:1 on goldTint |
| `upInk` | `#0E7A47` | Positive **text** (price change) | 5.4:1 on white |
| `upTint` | `#E8F6EF` | Positive pill background | upInk on it 4.8:1 |
| `downInk` | `#C62828` | Negative **text** | 5.6:1 on white |
| `downTint` | `#FDECEC` | Negative pill background | downInk on it 4.9:1 |
| `info` | `#3B82F6` | Links in news, informational icons only | — |
| `line` | `#E2E8F0` | Card borders, dividers | — |
| `lineStrong` | `#CBD5E1` | Input borders | — |

**Findings that drive changes to existing tokens**
- `priceUp #22A06B` (3.3:1) and `priceDown #EF4444` (3.8:1) fail 4.5:1 when used as *text*. Keep them for chart strokes/fills; use `upInk` / `downInk` for any text.
- `textMuted #94A3B8` (2.6:1) is used as readable text in several screens → replace with `inkSoft`; reserve `inkFaint` for placeholders-in-disabled, dividers and inactive icons.
- Never signal direction by colour alone: always pair with ▲/▼ glyph (Feather `arrow-up-right` / `arrow-down-right`) **and** a sign (+/−).

**Hero gradient** (one per screen max): `linear-gradient(135deg, #0B4E2A → #0F6B3A 55% → #14804A)`; text on it white (≥6.6:1), secondary text `rgba(255,255,255,.78)`.

**Dark mode:** out of scope for this phase (preference is stored but unused). Tokens are named semantically so a dark map can be added without renaming.

---

## 2. Typography

Keep **Plus Jakarta Sans** (already shipped locally, weights 400–800). The skill suggested Fira; rejected — brand font is locked and PJS already covers Latin; Devanagari falls back to the system font (see Hindi note).

| Style | Size / line | Weight | Use |
|---|---|---|---|
| `display` | 32 / 38 | 800 | Splash, onboarding hero |
| `h1` | 24 / 30 | 700 | Screen titles |
| `h2` | 19 / 26 | 700 | Section titles |
| `h3` | 16 / 22 | 600 | Card titles, list rows |
| `body` | 15 / 22 | 400 | Paragraphs (≥15px on mobile) |
| `label` | 13 / 18 | 600 | Chips, field labels, tab labels |
| `caption` | 12 / 17 | 500 | Meta, timestamps (never below 12) |
| `num-xl` | 34 / 38 | 800, tabular | Hero price |
| `num-lg` | 22 / 28 | 700, tabular | Card price |
| `num-md` | 16 / 22 | 700, tabular | List price |

Rules
- **All prices, percentages, arrivals use tabular figures** (`fontVariant: ['tabular-nums']`; CSS `font-variant-numeric: tabular-nums`) so columns align and live updates don't jitter.
- Currency `₹` with Indian grouping (`₹7,450`, `₹1,24,500`) and unit as a caption (`/qtl`) — unit never omitted.
- Body line-height 1.45–1.5; max line length ≈ 38 characters on phones is fine; long copy (news body) uses `body` at 1.55.
- Hindi: Devanagari glyphs are taller — give Hindi `lineHeight +4px` and test every card for clipping. Locale switch must not change card heights by >1 line.
- Minimum tap-label size 13px.

---

## 3. Spacing, radius, elevation

4-pt grid. `xs 4 · sm 8 · md 12 · lg 16 · xl 20 · 2xl 24 · 3xl 32 · 4xl 48`.

| Thing | Value |
|---|---|
| Screen horizontal padding | **16** (≥390px), 20 (≥768px) |
| Gap between cards | 12 |
| Gap between sections | 24 |
| Card inner padding | 16 (dense list rows 12) |
| Radius | `sm 8` chips-inner · `md 12` inputs/buttons · `lg 16` cards · `xl 20` hero/sheets · `pill 999` |
| Touch target | **min 44×44** (primary 52, inputs 52, list rows ≥56) |
| Touch gap | ≥ 8 between adjacent targets |

Elevation (soft, layered; shadows are navy-tinted, never pure black)
- `e0` none + 1px `line` border — default card.
- `e1` `0 1px 2px rgba(11,31,58,.05), 0 4px 12px rgba(11,31,58,.05)` — raised/pressed-able card.
- `e2` `0 8px 24px rgba(11,31,58,.10)` — sheets, floating action, tab bar.
- Hero card: `e2` with brand-tinted shadow `0 12px 28px rgba(15,107,58,.22)`.

---

## 4. Components

### 4.1 Buttons
| Variant | Spec |
|---|---|
| Primary | h 52, radius 12, bg `brand`, text white 16/600, brand-tint shadow. Pressed: `brandDeep`, scale .98. Disabled: 45% opacity, no shadow. |
| Secondary | h 48, bg `brandTint`, text `brand`. |
| Outline | h 48, 1.5px `lineStrong`, text `ink`. |
| Ghost | h 44, text `inkSoft`. |
| Gold (premium only) | h 52, bg `gold`, text `ink`. Used only for Upgrade/Trusted. |
| Icon button | 44×44, radius 12, `surface` + `line` border. |
- One primary per screen region. Show spinner + disable during async (no double submit). Label never truncates: shrink icon before text.

### 4.2 Cards
- **Base card:** `surface`, 1px `line`, radius 16, padding 16, e0. Tappable cards add e1 + pressed state (bg `#F8FAFC`).
- **Hero card (Market Pulse / Price hero):** radius 20, brand gradient, white text, inner "stat tiles" on `rgba(255,255,255,.12)`.
- **Stat tile:** value `num-md`, caption below, optional delta pill.
- **Commodity card (snapshot, 152w):** thumb 40, name h3, price num-lg, delta pill, sparkline 100×28.
- **Commodity row (list):** 56+ high — thumb 44, name + grade/market caption, sparkline 72×24, price + delta right-aligned.
- **Business card:** avatar/initials 48, name h3 (1 line), type chips, location caption, verified/Trusted pill, mutual-contacts count, chevron.
- **Insight card:** icon well 36 (`brandTint`), title h3, 2-line body.

### 4.3 Pills, chips, badges
- **Delta pill:** radius 999, h 24, padding 0 8, glyph + `+1.8%`; `upTint/upInk`, `downTint/downInk`, neutral `surfaceSunk/inkSoft`.
- **Filter chip:** h 36 (44 hit area via padding), radius 999; idle `surface`+`line`; selected `brand` bg / white text. Chip rows scroll horizontally with a fade on the trailing edge and are **sticky** below the header.
- **Verified:** brand check-circle + "Verified" on `brandTint`. **Trusted by MandiVista:** gold shield on `goldTint` with `goldInk` text — never shown for paid status alone.
- **Trend pill (Bullish / Neutral / Bearish):** same as delta pill with text label; neutral uses `goldTint/goldInk`.

### 4.4 Inputs
h 52, radius 12, 1.5px `lineStrong`, bg `surface`; focus 2px `brand` ring; error 1.5px `downInk` + message below (12/500) with icon; label above (13/600), never placeholder-only. Search field: h 48, leading `search` icon, trailing filter button 48×48.

### 4.5 Navigation
- **Bottom tab bar (locked: exactly 5 — Home, Connect, Market, Commodities, Profile):** h 64 + safe-area, `surface`, top hairline + `e2` up-shadow. Icon 22 + label 11/600 (labels always visible). Active: `brand` icon+label with a 28×4 `brand` indicator bar on top **and** a `brandTint` 40×28 pill behind the icon (colour is not the only cue). Inactive `inkSoft` (not `inkFaint`).
- **Header (tab screens):** h 56 content, logo/wordmark left, bell (unread dot 8px `downInk`) + initials avatar right. Large title screens (Market, Commodities, Connect, Profile) use a 24/30 title row under the header.
- **Back:** 44×44 chevron-left, label-less. Detail screens keep the tab bar.
- **Sticky:** header + chip row stay; content scrolls beneath.
- **Web admin ≥900px:** left sidebar 248px; phones use top nav (existing behaviour — unchanged).

### 4.6 Lists & tables
Rows separated by 1px `divider` (inset 16), no zebra. Column header row in `caption` uppercase 0.04em `inkSoft`. Mandi table: name left, band centre, arrivals, price right-aligned tabular.

### 4.7 Sheets, toasts, states
- Bottom sheet: radius-top 20, grabber 36×4, max 85% height, backdrop 40%.
- Toast: top, radius 12, icon + text, auto-dismiss 3.5s, `role=status`.
- **Every data surface has loading (skeleton with shimmer ≤1.2s, reduced-motion → static), empty (icon + one sentence + action), error (icon + message + Retry), and stale ("Updated 10:42 AM") states.** Skeletons reserve final height (no layout jump).

---

## 5. Iconography
Single set: **Feather** (already in the app via `@expo/vector-icons`). Stroke 1.75–2, sizes 16 / 20 / 22 / 24. Never emoji as UI icons. Icon-only buttons carry `accessibilityLabel`. Tab icons: home, users, bar-chart-2, feather (commodities), user. Direction: arrow-up-right / arrow-down-right. Commodity imagery = real photography (PRD §57); until licensed, a neutral grain tile placeholder — **never illustrations**.

---

## 6. Charts & data visualisation
(Skill: *Trend Over Time → line/area; forecast → dashed + band, legend required, add data-table alternative.*)

- **Price chart:** smooth line `brandLive` 2.5px, area gradient `brandLive` 22% → 0%, 4 horizontal hairline gridlines (`line`), y labels `caption inkSoft` on the right, x labels 4–5 ticks. Last-point marker: 8px dot, white ring. The line stays brand-green for every commodity, rising or falling: direction is carried by the delta pill (glyph + sign + colour), and a red line would make a routine dip look alarming.
- **Interaction:** press-and-hold shows a vertical rule + tooltip (date · modal price · min–max · market/state); haptic tick on index change; period chips 7D/1M/3M/1Y/ALL beneath.
- **Arrivals:** bar series `brandLive` 60% with today's bar solid; toggle Price | Arrivals via segmented control.
- **Sparkline:** 1.75px, no axes, no fill on lists; end dot only on cards. `pointerEvents: none` so taps pass through.
- **Forecast/outlook:** **direction only** (PRD §37–38). Show observed range as a shaded band, forecast direction as a dashed `gold` segment with legend "Observed / Outlook". No target prices, no confidence %.
- **Min–max range bar:** 6px track `surfaceSunk`, fill `brandTint`, marker for today's modal.
- Always provide the numbers as text too (screen reader summary: "Coriander ₹7,450 per quintal, up 1.8% today").
- Max 1 hero chart per screen; chart height 180 (mobile), 240 (≥768).

---

## 7. Information hierarchy (per screen)
1. **Answer first:** the one number/decision the screen is for (price, outlook, trader) in the hero zone.
2. **Context:** change, time, source, plan state in captions directly beneath.
3. **Actions:** primary CTA in thumb reach (bottom third or sticky bar); secondary inline.
4. **Detail:** lists/tables below the fold.
Rules: ≤ 3 text sizes per card; ≤ 1 accent colour per component; headlines are sentences ("Coriander firm on lower arrivals"), data sources named ("Updated 10:42 AM · 6 mandis").

---

## 8. Responsive layout
| Width | Layout |
|---|---|
| 360–430 (design targets **390 / 430**) | Single column, 16px gutters, horizontal carousels for snapshots (card 152–164w, peek next card ≥24px so scroll affordance is obvious) |
| 431–767 | Same, content centred, max-width 560 |
| 768–1023 | 2-column grids for cards/lists; chart 240h; tab bar stays |
| ≥900 (admin only) | Sidebar 248px + 12-col content ≤1280 |
No horizontal page scroll at any width. Test at 360, 390, 430, 768.

---

## 9. Interaction states
- **Pressed:** opacity .92 / bg shift; never scale layout. 100ms in, 150ms out. Android ripple on tappables.
- **Focus (web/keyboard):** 2px `brand` ring + 2px offset — visible, never `outline:none` without replacement.
- **Disabled:** 45% opacity, not focusable, explanatory helper text when action is blocked (e.g. quota).
- **Loading:** buttons show spinner and lock; lists show skeletons; pull-to-refresh uses `brand` tint.
- **Success/error:** inline + toast; errors say what to do ("Check your connection and retry").
- **Motion:** 150–250ms ease-out for state, 280ms for sheets; transform/opacity only; honour reduced-motion (fade only). No auto-playing loops. Number changes cross-fade, don't count-up.
- **Haptics:** light on primary buttons, tab change and chart scrub; none on scroll.

---

## 10. UX rules (from skill, adapted) & anti-patterns
**Do**
- 44px targets, 8px gaps; primary actions in thumb zone.
- Contrast ≥4.5:1 text, ≥3:1 graphics; colour never the only signal.
- Show loading/empty/error/stale everywhere; reserve space for async content.
- Mask phone numbers and GSTIN in all profile UI (PRD §77); Call/WhatsApp via deep links.
- English + Hindi on every string; no truncation of Hindi labels.
- Premium never outranks relevance: *Recommended* (organic) and *Featured* (premium, relevance-gated, below) stay visually distinct sections.

**Don't**
- ✗ Emoji as icons; mixed icon sets.
- ✗ Muted grey (`inkFaint`) for readable text.
- ✗ Red/green as sole indicator.
- ✗ Fabricated precision: target prices, confidence %, ratings, reviews, scores (PRD §86).
- ✗ Shadows/gradients on every card (one hero per screen); glass blur on data cards.
- ✗ Layout shift on hover/press; scale transforms on list rows.
- ✗ Social feel: avatars with photos, likes, "connections".
- ✗ Dense 5-column tables on phones — collapse to two-line rows.
- ✗ Rustic/farming imagery, stock illustrations.

---

## 11. Pre-delivery checklist (apply to every implemented screen)
- [ ] 390 and 430 widths: no horizontal scroll, no clipped text (EN + HI)
- [ ] All text ≥4.5:1; tap targets ≥44; gaps ≥8
- [ ] Loading / empty / error / stale states present
- [ ] Prices tabular, with unit and Indian grouping
- [ ] Direction = glyph + sign + colour
- [ ] Icons Feather only; `accessibilityLabel` on icon buttons
- [ ] Reduced-motion respected
- [ ] No locked-PRD rule broken (masking, no forecasts with targets, 5 tabs)
