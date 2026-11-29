# MandiVista — Design Decisions (locked by the user, Nov 2026)

> Answers to the open questions in `MOCKUP_ANALYSIS.md`. These override the earlier PRD
> positions where they conflict: the user is the product owner and has lifted those locks
> deliberately. `design-references/*.png` is the visual source of truth.

## Resolved

| # | Question | Decision |
|---|---|---|
| A | Price forecast ranges (short/medium/long term) | **Build them.** PRD §37/§38 "direction only" is lifted. |
| B | Demand / Weather / Export / Policy factor narratives | **Build them.** Source = WhatsApp group messages + news articles, via AI extraction. |
| C | "MandiVista Brokerage" banner | **Build it.** It composes a message and hands off to WhatsApp — not a lead marketplace. PRD §86 not breached. |
| D | Business profile contact details | **Follow the mockup** — full phone, email, GSTIN visible. See open item 3 below. |
| E | Mutual contacts wording + avatars | **Follow the mockup** — "mutual connections", identities shown. See open item 2 below. |
| F | "Live" badge on My Market | **Show it.** See open item 1 below. |
| G | Quality params, producing regions/countries | **Build the UI.** Real figures to be fetched later; empty state until then. |
| H/I | Home + Market content | **Follow the mockup.** Market Pulse / Market Summary / Important Updates / Market Insights are dropped from the UI. Backend endpoints stay untouched. |
| — | Tab labels | **Home · Connect · My Market · Commodities · Profile** ("Contacts" label in the news mockups is wrong). |
| — | News list design | **Mockup 14** (compact list + detail view). Mockup 13 discarded. |
| — | Two market prices per commodity | Yes — additive backend field. |
| — | "All India" state filter | **Drop it.** |
| — | 6M chart period | Yes — add to `7D/1M/3M/6M/1Y/ALL`. |
| — | "My Requests" profile row | **Drop it.** No backend work needed. |
| — | Google / Apple sign-in | **Remove the buttons entirely.** |
| — | Splash screen | Keep the mockup-01 composition. Built from brand assets + gradient, not the AI render (unlicensed). |
| — | "Live" badge (was open item 1) | **Agreed:** green dot while newest observation < 6h old, otherwise "Updated 9:30 AM" in the same slot. |
| — | Phone/GSTIN vs Free quota (was open item 3) | **Agreed:** full details for Pro, masked for Free. Quota and upgrade path preserved. |
| — | Logo | New mark from `design-references/15-brand-logo-sheet.png`. Palette unchanged and confirmed identical to `src/theme/tokens.ts`. |
| — | Watchlist icon | Bookmark (per mockups 07 and 09), replacing the star. |

## Open items — all closed

**1. Mutual-contact avatars — closed.** Keep the app's current initials-based avatars (stacked
circles on brand tints, "+9" overflow). No stock portraits; we hold no photographs of anyone's
phone contacts.

**2. News view counts — closed.** Real counts only: one increment on `GET /news/{id}`. No seeded
or invented figures.

**3. Elite tier — closed: DROP IT.** Fold `enhanced_visibility` and `trusted_eligible` into Pro.
Remove the tier from `entitlements.py`, `plans.py`, `payments.py`, admin reports/subscriptions and
the profile screen. No subscriber migration needed — confirmed there are no live users.

## Pricing (new — supersedes PRD §23 and `PLAN_PRICING`)

```
FREE FOREVER — ₹0
  Create business profile
  Basic business directory
  Basic commodity prices
  Limited business discovery
  Limited market information
  Masked premium information

MANDIVISTA PRO — ₹59/month · ₹599/year
  Everything available
```

Code delta: `app/services/entitlements.py` `PLAN_PRICING` goes from
`pro 299/2999, elite 699/6999` to `pro 59/599`; the `elite` tier is removed entirely.
Razorpay plan objects are cached per (plan, cycle, mode) in `razorpay_plans`, so stale rows are
cleared on startup or they would keep charging ₹299. No grandfathering needed — no live users.

## Asset gaps
- **Resolved:** app icon (`design-references/brand/icon-1024.png`, 1024², transparent),
  512 variant, and `wordmark.png` (552×132, transparent) received. Enough for the app icon,
  adaptive icon, favicon and header lockup. Still useful later: an SVG wordmark, and a dark-background
  lockup.
- Commodity photography: the mockups use AI renders. The app needs licensed photos uploaded
  through the existing Admin → Commodity Photos screen.
- Splash background: building from brand assets + gradient instead of the mockup's AI render.
