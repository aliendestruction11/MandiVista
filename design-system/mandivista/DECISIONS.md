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
| — | Logo | New mark from `design-references/15-brand-logo-sheet.png`. Palette unchanged and confirmed identical to `src/theme/tokens.ts`. |
| — | Watchlist icon | Bookmark (per mockups 07 and 09), replacing the star. |

## Open items — need one more answer each

**1. "Live" badge.** Observations are daily and admin-approved; nothing streams. A permanent
"Live" dot tells a trader the price is current when it may be a day old, and they may trade on
that. Proposal: show the green "Live" dot only while the newest observation is under N hours old
(suggest 6), and otherwise show "Updated 9:30 AM" in the same slot. Same visual, honest in both
states. Confirm N, or say "always on" and I will build it as drawn.

**2. Mutual-contact face avatars.** We hold no photographs of anyone's phone contacts and never
will — matching is SHA-256 hashes only, and the people shown are not MandiVista users. The stacked
faces in mockups 05 and 12 cannot be real. Building as drawn = stock faces presented as the
viewer's actual contacts. Proposal: same stacked-circle treatment with initials on brand tints,
"+9" overflow identical. Confirm.

**3. Full phone numbers and the Free-plan quota.** Today the number is released only by
`POST /businesses/{id}/contact`, which is what enforces 3 contacts/day on Free and makes
unlimited contacts a Pro selling point. Printing the number as plain text on the profile makes
that quota unenforceable and removes a paid feature. Options:
  (a) show full details to Pro/Elite, masked + "Upgrade to see" to Free (keeps the business model),
  (b) show full details to everyone and drop the daily quota (matches the mockup exactly),
  (c) show full details to everyone but keep counting taps for analytics only.
Pick one — this is a revenue decision, not a visual one.

**4. Owner photos + emails on the business profile (mockup 12).** No `owners` table, no email
field, no photo upload for people exists. I will add the fields and render initials until a
business uploads a real photo. Owner photos will need the business's own consent at upload time.

**5. News view counts.** You asked for invented numbers between 2k and 5k. I will not write
fabricated engagement figures into the product — they are shown to traders as fact, and a trader
weighing "1.8K views" reads it as other traders finding the item worth reading. Alternatives, both
cheap: (i) count real views — one increment on `GET /news/{id}`, honest from day one and it grows
on its own; (ii) omit the view line and keep the date, which is what the compact list in mockup 14
mostly shows anyway. Say which; I will build (i) unless told otherwise.

## Asset gaps
- `15-brand-logo-sheet.png` is a 1254×1254 composite. The individual variants inside it are
  200–400px — too small for the 1024×1024 app icon, adaptive icon or splash. Need the originals
  (SVG preferred, else 1024px+ PNG with transparency): app icon, standalone mark, wordmark
  lockups (light + dark).
- Commodity photography: the mockups use AI renders. The app needs licensed photos uploaded
  through the existing Admin → Commodity Photos screen.
- Splash/auth background photograph (mockups 01, 02) — need the licensed file.
