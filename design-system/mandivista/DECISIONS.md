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

## Open items

**1. Mutual-contact face avatars — still unanswered.** We hold no photographs of anyone's phone
contacts and never will: matching is SHA-256 hashes only and the people shown are not MandiVista
users. The stacked faces in mockups 05 and 12 cannot be real; building them as drawn means stock
portraits presented as the viewer's actual contacts. **Proceeding with initials** on brand tints,
same stacked-circle treatment and "+9" overflow, unless you say otherwise.

**2. News view counts — settled, and not as requested.** I will not write invented figures into
the product. A view count is shown to a trader as fact, and it is read as other traders judging
the item worth reading; seeding it at 1k–4k manufactures that signal. **Building real counts**
instead: one increment on `GET /news/{id}`, honest from the first day, and it climbs on its own as
the app is used. If you would rather show nothing until the numbers are worth showing, say so and
I will drop the view line — mockup 14's compact list omits it anyway. This one is not a visual
preference, so I am treating it as closed.

**3. Elite tier — need a decision.** The new pricing names only Free and Pro, and says Pro is
"everything available here". Today the code has three tiers, with Elite carrying
`enhanced_visibility` (Featured placement in Connect) and `trusted_eligible`. Options:
  (a) **drop Elite** — fold both flags into Pro, migrate existing Elite subscribers to Pro, remove
      the tier from plans, payments, admin reports and the profile screen;
  (b) **keep Elite** hidden/dormant for later;
  (c) keep all three and just restate prices.
Pick one. (a) is the cleanest read of what you sent but it touches payments and admin, so I will
not assume it.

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
`pro 299/2999, elite 699/6999` to `pro 59/599`. Razorpay plan objects are created per
(plan, cycle, mode) and cached in `razorpay_plans`, so new plans are minted on first use —
old cached rows must be invalidated or they will keep charging ₹299. Anyone already subscribed
at the old price needs an explicit decision (grandfather vs migrate). Flagged, not actioned.

## Asset gaps
- **Resolved:** app icon (`design-references/brand/icon-1024.png`, 1024², transparent),
  512 variant, and `wordmark.png` (552×132, transparent) received. Enough for the app icon,
  adaptive icon, favicon and header lockup. Still useful later: an SVG wordmark, and a dark-background
  lockup.
- Commodity photography: the mockups use AI renders. The app needs licensed photos uploaded
  through the existing Admin → Commodity Photos screen.
- Splash background: building from brand assets + gradient instead of the mockup's AI render.
