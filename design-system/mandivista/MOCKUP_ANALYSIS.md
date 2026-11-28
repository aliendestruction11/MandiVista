# MandiVista — Mockup Analysis (Stage 1 for the new designs)

> Source of truth: `design-references/*.png` (14 mockups + 1 non-mockup note).
> Status: READING ONLY. Nothing in `frontend/` or `backend/` has been changed.
> The earlier prototype in `design-prototype/` was rejected by the user and is superseded by these mockups.

## 0. What the mockups establish (design language)
- **Light, warm, very large UI.** Body ≈ 17–18px, card titles ≈ 20–22px, screen titles ≈ 30–34px, prices ≈ 24–30px bold. Meets the "readable for ages 45–60" brief.
- **Cards:** white, radius ≈ 20–24, soft shadow, 16–20px padding, 12–14px gaps. Pale-green tinted inner chips/tiles (`#EAF6EC`-like) for secondary data.
- **Colour:** deep green `#0F6B3A`-family primary, pale green tints, **price colours used on text, pills AND sparklines** (red line for falling commodities, green for rising — differs from my earlier "always green" rule). Orange/yellow accent.
- **Header (every tab screen):** hamburger · logo · bell with red count badge · green-tint circle avatar with initials ("SA").
- **Bottom nav:** 5 items, labels always visible, **active item = green filled icon + pale-green pill behind it**. Large icons.
- **Real commodity photography** on every commodity row/card/grid (the mockups are AI renders; the app needs licensed photos — PRD §57 / existing admin photo upload).
- **Vertical scroll** is the primary pattern; one horizontal carousel remains (Home → Explore Commodities, with dots).
- **Logo:** new mark (green bars + yellow arrow + leaf) with **orange "Vista"** — different from the current wordmark asset. The logo file itself is needed; I must not redraw it from a screenshot.
- Font appears to be a clean geometric sans (close to Plus Jakarta Sans). No font change is assumed.

## 1. Screen-by-screen reading

| # | Mockup | Content | Maps to existing route | Delta from today |
|---|---|---|---|---|
| 01 | Splash | Full-bleed sunrise-mandi photo, new logo, 3-line tagline with yellow highlighter on "Better Decisions.", 5 feature cards, progress bar, wave footer with tractor/silos | `app/index.tsx` | Photo background replaces dotted-map/waves. Needs hero photo asset. |
| 02 | OTP | White sheet over photo header, "Verify your number", masked number + "Change number", 6 boxes, Verify & Continue, "Resend code in 00:28" | `app/otp.tsx` | Visual only. |
| 03 | 4-up: OTP (compact), onboarding step 1, step 2 commodities, contacts primer | Stepper has **2 steps** ("Your Business", "Commodities"); step 1 = name, business name, state, city **+ business activities grid**; Hindi toggle "हिन्दी" top-right; contacts primer "Allow contact access" / "Not now" | `onboarding/profile, business-type, commodities, contacts` | **Merge today's steps 1+2** into one screen; stepper 4 → 2 (+ primer). Commodity rows get photos + Hindi names. |
| 04 | Home | Top Gainers/Losers (3 each, green/red tinted boxes); My Watchlist (5) rows w/ photo, market, price/qtl, % pill, chevron; Market News (2 rows w/ photo, category pill, source, time, bookmark); Explore Commodities carousel + dots | `(tabs)/home.tsx` | **Removes** Market Pulse hero, Snapshot cards w/ sparklines, Market Summary, Important Updates (see §3). 3 gainers/losers already supported by API. |
| 05 | Connect | Search + outlined "Filters"; business-type chips w/ counts (All 12.4K, Traders, **Importer/Exporter**, Brokers, Processors); commodity chips; "Businesses for You" + count; cards: logo, name + verified tick, type · city, commodity tags, "N mutual connections" + face avatars | `(tabs)/connect.tsx` | Wording + avatars conflict with PRD (§3). No Featured section shown. |
| 06 | My Market | Title "My Market", "Your watchlist (6)", date-time + **Live**, **"All India" location filter**; per commodity: photo, name, **two market chips each with price**, big price, "+₹112 (+1.52%) ↗" pill, coloured sparkline | `(tabs)/market.tsx` (new content) | Market tab becomes watchlist-centric. Loses insights/news/summary from today's Market (§3). |
| 07 | Commodities | Title+subtitle, search, category chips w/ icons (All, Spices, Oilseeds, Pulses, Grains), rows: photo, name, category tag, two market chips, % pill, sparkline, **bookmark** toggle; **"Find for Me" CTA card** at bottom | `(tabs)/commodities.tsx` | Star → bookmark icon; Find-for-Me moves here (today it is in Connect). |
| 08 | Profile | "My Profile"; identity card (avatar w/ edit pencil, name, Verified pill, business, Trader · city, chevron); rows: Business Profile, My Watchlist, **My Requests**, Saved Contacts, Notifications (badge), Account & Settings; **Upgrade to Pro** card; Log Out (red outline) | `(tabs)/profile.tsx` | Fewer top-level rows; Alerts, Mutual Contacts, Language, Plans, Help, Privacy must sit under "Account & Settings". "My Requests" has no backend list endpoint. |
| 09 | Commodity — Overview | Header w/ back; photo + name + "Spice · Dhaniya", bookmark, share; 3 tabs **Overview / Market Intelligence ✨ / Commodity Guide**; table Market·Yesterday·Today·Change·Arrivals with **₹/Quintal ↔ ₹/Ton** toggle; Price History chart (1W/1M/3M/6M/1Y) + Highest/Lowest/Average/Change; **"MandiVista Brokerage — Trade with Confidence" banner** | `commodity/[id].tsx` | Existing periods are 7D/1M/3M/1Y/ALL — no 6M. Brokerage banner conflicts with PRD §86. |
| 10 | Commodity — AI Market Intelligence | Market Outlook "Bullish" + text; Key Market Factors (Supply, Demand, Weather, Export, Policy) with Supportive/Neutral pills; **Price Forecast ranges** (short/medium/long term); Risks to Watch; Brokerage banner | `analysis/[id].tsx` | Forecast ranges + narrative factors conflict with PRD §37/§38/§41 and the data we actually have (§3). |
| 11 | Commodity — Guide | Hero; Varieties & Grades w/ photos; Quality Parameters table with numbers; Producing Regions % bars; Producing Countries % bars w/ flags; Crop Cycle; Uses; Storage & Handling; Major Buyers; About | `encyclopedia/[id].tsx` | Single long page. Numeric specs/shares are data we do not have (§3). |
| 12 | Business Profile | Verified pill, logo, name, "Since 2012", type, city, commodity chips, description, Mutual Connections card w/ faces; Business Type/Company Type/GSTIN row; **Owners with photos, full phone numbers and emails, WhatsApp buttons**; About; Verification & Registrations; Commodities Dealt In photo grid (+ "Main Commodity"); Business Location map; Related Businesses | `business/[id].tsx` | Several PRD §77/§86 conflicts (§3). |
| 13 | Market News list A | Dark-green hero header w/ search + Filter, chips (All News, Spices, Grains, Pulses, Oilseeds), cards w/ photo, category pill, ⚡Top News, headline, summary, date · **views** | `news/index.tsx` | "Views" not tracked. Categories Export/Weather not in the data (existing: Top News, Spices, Pulses, Oilseeds, Grains, Others). |
| 14 | Market News list B + detail | Compact list w/ relative times, "View All News"; detail: tag chips, body, Key Takeaways, Source, Related Commodities (price + %), More Related News | `news/index.tsx`, `news/[id].tsx` | Two list variants differ (A vs B) — pick one. Detail matches existing structure well. |
| 00 | ChatGPT screenshot (NOT a mockup) | 6-step "prediction engine": data collection (Agmarknet, CEDA, NCDEX, IMD, USDA, govt) → cleaning → feature engine → forecasting models → backtesting → "MandiVista Commodity Intelligence: price predictions, outlook, signals, alerts, explanations" | — | Signals a product direction (§3, item A). |

## 2. Cross-screen inconsistencies inside the mockups (need one answer each)
1. Tab labels differ: **Market vs "My Market"**; **Connect vs "Contacts"** (news mockups). PRD locks Home / Connect / Market / Commodities / Profile.
2. Two different Market News list designs (A vs B).
3. Logo "Vista" colour is orange in some, yellow-gold in others.
4. Watchlist/bookmark icon: star (existing), bookmark (Commodities, Commodity header). Pick one.
5. Header: hamburger present, but no defined destination in any mockup (today it opens a quick-access sheet).

## 3. Conflicts with locked PRD rules / data we do not have
**Decisions required before I can build these screens faithfully. I will not silently build or silently drop any of them.**

A. **Price forecast ranges (mockup 10) + the prediction-engine note (00).** PRD §37/§38/§41: direction only, no target prices, no published accuracy. Today there is no forecasting model, no NCDEX/IMD/USDA/CEDA data, and AI is off. I can build the UI, but ranges can only appear if you (1) lift the locked rule and (2) a real forecast engine exists. Until then the card would honestly read "Forecast unavailable — insufficient data".
B. **Factor narratives** (Demand "steady from masala processors", Weather, Export "UAE, Malaysia, Indonesia", Policy; "Risks to Watch"). Today only Supply/Price are derived from data; the others are explicitly "source not connected" so nothing is invented. These sentences would be fabricated unless an AI provider + sources are connected.
C. **"MandiVista Brokerage — Trade with Confidence"** (mockups 09, 10). PRD §86 rejects brokerage lead distribution and public buy/sell leads. Need your explicit confirmation to build it, and what the button does.
D. **Business profile privacy (mockup 12):** full phone numbers, emails, **personal owner photos**, full GSTIN. PRD §77 requires masked phone/GST; §86 bans trader personal photos; there is no email or owners table in the data model.
E. **"N mutual connections" + face avatars (mockups 05, 12).** PRD §22 bans the word "connections"; Free plan sees the **count only**, never identities; personal photos are banned. I would show "N mutual contacts" with initials/anonymous markers, identities only for Pro/Elite.
F. **"Live" indicator (06).** Data is daily, admin-approved — not live. I would show "Updated 9:30 AM".
G. **Quality-parameter numbers, producing-region %, producing-country %** (11). Earlier batches deliberately left these null to avoid invented figures. Need your approved sources/numbers (or I keep "not published yet").
H. **Home content removed:** Market Pulse, Market Summary, Important Updates, Snapshot sparklines. "Keep all existing functionality" — do I relocate these (e.g. into the Market tab) or drop them from the UI?
I. **Market tab replaced by "My Market"** (watchlist only): today's Market Insights / news / summary would disappear unless relocated.

## 4. Backend/API gaps the mockups imply (you said keep backend intact — each needs your OK)
| Need | Today | Option |
|---|---|---|
| Two top mandi prices per commodity (06, 07) | Only per-commodity `/commodities/{id}/mandis` | Add a field to existing list responses (additive), or N calls (slow) |
| "All India" state filter (06) | No state filter on `/market` | Additive query param |
| 6M period; Average stat (09) | `7D/1M/3M/1Y/ALL`; no average | Additive param + computed average, or client-side from the series |
| ₹/Ton toggle (09) | `price_unit` stored (kg) | Client-side ×10, no backend change |
| News views, "Top News" flag, Export/Weather categories (13) | No views field; categories fixed | Additive fields, or hide views |
| "My Requests" list (08) | Help requests are write-only | New read endpoint (small) |
| Company Type, owners list, "Main commodity" (12) | Not in model | New fields — or omit |
| Importer/Exporter combined chip (05) | Separate types | UI-only grouping |

## 5. "Make every button functional" — items that cannot be fully functional today
Google/Apple sign-in (no provider), Upgrade Now (needs Razorpay keys activated), Business map (needs Maps key), hamburger (no destination), share (needs a defined link target), Brokerage banner (see C), Forecast ranges (see A), Live badge (see F). I will wire everything that has a backend route; the rest will show a clear, honest message instead of a dead button.
