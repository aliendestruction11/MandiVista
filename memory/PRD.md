# MandiVista — Master PRD & Build Plan (Working Memory)

Status: **Batch 1 delivered and verified. Awaiting user review + Batch 2 UI references.**
Last updated: 2026-06 (Batch 1)

---

## 1. Original Problem Statement

MandiVista — a mobile-first B2B commodity-trading network and market-intelligence platform for India.
One complete system: mobile app, backend, database, admin panel, AI/data-processing layer,
subscription/payment system, notification system, market-data ingestion architecture,
and a WhatsApp market-report ingestion module (a backend module, NOT a separate app).

The user supplied a 96-section Master PRD (V1) which is the **functional source of truth**.
The approved UI reference images are the **visual source of truth**.

Instruction (§96): build batch-wise, stop for review after each batch. Do not invent missing
business logic. Ask before changing locked product decisions.

---

## 2. Architecture (confirmed with user)

```
MandiVista Mobile App (Expo SDK 54 + expo-router)
        |
MandiVista Backend (FastAPI, all routes /api)
        |
Database (MongoDB / motor)
        |
AI / Market Intelligence Engine  (behind provider-agnostic interface)
        |
External Data Sources (source-adapter pattern — swappable)
        |
WhatsApp Market Report Ingestion (authorized WA Business API webhook)
```

Market data pipeline (layered, raw kept separate from normalized):
`SOURCE -> INGESTION -> RAW STORE -> AI EXTRACTION -> NORMALIZATION -> VALIDATION -> STRUCTURED DB -> ANALYTICS -> FORECAST -> AI REPORT GEN -> APP`

Key rules held throughout:
- No data provider hard-coded. Every source behind an adapter interface.
- Subscription/entitlement enforcement is **server-side only**. Never frontend flags.
- Phone numbers never rendered as plain text in normal profile UI.
- Forecast = direction only (Bullish/Neutral/Bearish · तेजी/स्थिर/मंदी). No fabricated targets.
- `Forecast unavailable — Insufficient data` when data is thin.
- Raw ingested inputs retained for audit; corrections happen on the normalized layer.

---

## 3. User Personas

- Trader, Exporter, Importer, Broker, Processor, Warehouse, Manufacturer
- Anyone may register with a mobile number; only admin-approved businesses appear in Connect.
- Admin roles: Super Admin, Verification Admin, Market Admin.

---

## 4. Core Requirements (static / locked)

Navigation: exactly 5 bottom tabs — Home, Connect, Market, Commodities, Profile.
No Search tab. No Alerts tab. No social connections system.

Auth: mobile + OTP mandatory, no email login. Immediate app access after registration;
status = Pending Verification until admin review.

Verification: GST mandatory for Verified. No visiting card. `Trusted by MandiVista` is a
separate admin-controlled premium distinction — never granted merely by paying.

Mutual Contacts: phone-number matching ONLY (no name matching), no connection requests.
Free = count only; Pro/Elite = identities.

Contact Business: Call + WhatsApp. Free = 3 businesses/day (one business = one contact even if
both channels used). Pro/Elite unlimited. WhatsApp opens with an editable pre-filled message.

Ranking: verified/reliable first, then relevance. Premium NEVER outranks relevance.
Recommended (organic) and Featured (premium, relevance-gated, BELOW Recommended) stay separate.

Subscriptions: FREE / PRO ₹299 mo · ₹2,999 yr / ELITE ₹699 mo · ₹6,999 yr.
7-day Pro trial only (no payment method, one per mobile, 1-day-before-expiry notice). Elite: no trial.
Billing: monthly/yearly, auto-renew, cancel anytime, 1-day grace on failure then downgrade.

Language: English + Hindi throughout. Loading / empty / error states on every screen.

Design: light-first, premium, professional B2B. Palette from the approved brand sheet —
`#0F6B3A` deep green, `#22A06B`, `#D4A017` gold, `#0B1F3A` charcoal-navy, `#94A3B8`, `#F8FAFC`.
Real commodity photographs only. Not farming/rustic, not social, not classifieds.

---

## 5. Data Model — Core Entities (§79)

All declared in `/app/backend/app/models/entities.py`:

Users · OtpChallenge · RefreshToken · BusinessProfile · BusinessContact · BusinessCommodity ·
BusinessPhoto (future, approval fields) · VerificationRecord · MutualContactMatch · SavedTrader ·
Commodity · CommodityGrade · MarketSource · RawMarketInput · MarketObservation · MarketReport ·
MarketNews · Forecast · ForecastOutcome · WatchlistItem · PriceAlert · Notification ·
Subscription · ContactEvent · AdminAuditLog · AnalyticsEvent · HelpRequest

Conventions: `PyObjectId` annotated type, `BaseDocument` with `to_mongo()` / `from_mongo()`,
`_id` → `id` as str, `datetime.now(timezone.utc)`, ISO date strings for date-only fields.

---

## 6. Explicitly Rejected — DO NOT BUILD (§86)

Public buy/sell leads · lead marketplace · brokerage lead distribution · deal calculator ·
transport marketplace · job-work marketplace · website-building module · AI procurement
assistant · mandatory visiting card · trader-uploaded personal profile photos · star ratings ·
reviews · reputation score · network strength score · shared commodity score · response-speed ·
deal-size · activity-level · recent-activity metrics · public source/confidence scores ·
public trader-data export · Recently Viewed · separate Preferences screen · separate Alerts tab ·
social connection requests · social messaging · duplicate market-wide AI dashboard ·
detailed price-chart screen · grade-by-grade pages · grade comparison.

Not V1 (§85, keep schema extensible): reporter network, procurement services, procurement
financing, logistics product, advanced proprietary data, additional AI tools, transaction workflows.

---

## 7. User Decisions Captured

| Question | Decision |
|---|---|
| Build approach | Batch-wise, user reviews each batch |
| OTP / SMS provider | User will supply provider details later → `SMS_PROVIDER=console` for now |
| AI provider | User's own key, decided at AI stage → `AI_PROVIDER=none`, AI behind an interface |
| Market data for V1 | Seed data now + WhatsApp webhook and admin ingestion UI ready for credentials |
| Payments | Plans + server-side entitlements + trial now; gateway wired later |
| Batch 1 scope | Backend foundation together with Batch 1 screens |

---

## 8. Approved Batch Plan

- **Batch 1 ✅ DONE** — Backend foundation + Splash, Login/OTP, Onboarding
- **Batch 2 ✅ DONE** — Home, Connect, Business Profile + 5-tab navigation
- **Batch 3** — Market, Commodity Market Page, Commodity AI Analysis, Market News, News Detail,
  Market Movers flow
- **Batch 4** — Commodities Home, Commodity Encyclopedia, Grades & Quality
- **Batch 5** — Profile, Notifications, Watchlist, Price Alerts, Business Information,
  Subscription/Plans
- **Batch 6** — Admin panel (3 roles, dashboard, audit log, duplicate review, CSV/Excel import)
  + WhatsApp ingestion module

---

## 9. Implemented So Far

### Batch 1 — 2026-06

**Brand assets**
- Authentic MandiVista mark and wordmark extracted from the supplied brand/splash references
  → `assets/images/brand-lockup.png`, `brand-wordmark.png` (background alpha-removed).
- App icon, Android adaptive icon, splash image and favicon generated from the mark.
- Plus Jakarta Sans static instances (400/500/600/700/800) generated from the variable font and
  shipped locally in `assets/fonts/` — loaded via `expo-font` (no `@expo-google-fonts` package).

**Backend** (`/app/backend/`)
- `server.py` — app assembly, `/api` router, lifespan runs index creation + idempotent seed.
- `app/core/` — `config.py` (all values from env, fails fast), `db.py` (motor + indexes for every
  collection), `security.py` (bcrypt OTP hashing, JWT access/refresh with `jti`, sha256 helper).
- `app/models/` — `base.py` (`PyObjectId`, `BaseDocument`), `entities.py` (all §79 entities).
- `app/services/sms.py` — `SmsProvider` ABC + `ConsoleSmsProvider` (dev, returns `dev_code`) +
  `Msg91SmsProvider` placeholder. Selected by `SMS_PROVIDER`.
- `app/services/ai.py` — `AiProvider` ABC + `UnavailableAiProvider` returning honest
  `{available:false}` / `Forecast unavailable — Insufficient data`. Selected by `AI_PROVIDER`.
- `app/services/entitlements.py` — FREE/PRO/ELITE feature matrix, `effective_plan()` (trial grants
  Pro, expiry falls back to Free), `start_pro_trial()` (one per account), daily contact quota.
- `app/api/auth.py` — `POST /auth/request-otp` (mobile normalisation, 30s resend cooldown,
  8 sends/hour cap), `POST /auth/verify-otp` (5-attempt limit, 5-min expiry, creates user +
  subscription, reactivates deactivated accounts), `POST /auth/refresh` (rotation + revocation),
  `POST /auth/logout`.
- `app/api/onboarding.py` — `POST /onboarding` (idempotent, creates business profile with
  `verification_status=pending`, `is_published=false`, auto initials, primary contact,
  verification record, seeds watchlist from traded commodities, raises a verification
  notification), `GET /me`, `PATCH /me/language`.
- `app/api/reference.py` — 7 business types with live counts, Indian states, commodities + the
  5 categories.
- `app/api/contacts.py` — `POST /contacts/sync` (mobile-number matching only, excludes own
  business), `GET /contacts/mutual` (Free = count only, identities hidden server-side).
- `app/seed.py` — 18 commodities across all 5 categories with Hindi names, 5 coriander grades,
  8 market sources (Market Wizard, Agriworld, Krishi Vyapaar Services, curated broker reports,
  AGMARKNET, UPAg, TRADESTAT/DGCI&S, IMD Weather), and 60 days of normalized
  `market_observations` (~1,080 docs) flowing through the real pipeline schema.

**Frontend** (`/app/frontend/`)
- `src/theme/tokens.ts` — colours, spacing, radius, type scale, shadows, control sizes.
- `src/i18n/index.tsx` — full English + Hindi dictionary with persisted language choice.
- `src/api/client.ts` — fetch wrapper with secure-store tokens and transparent refresh.
- `src/api/otpSession.ts` — in-memory OTP challenge holder (dev code never enters the URL).
- `src/context/AuthContext.tsx`, `src/context/OnboardingContext.tsx`.
- `src/components/` — `BrandBackground` (SVG dotted world-map watermark + pale-green waves),
  `BrandLogo`, `AppButton`, `TextField`, `PickerField` (searchable bottom sheet), `SelectChip`,
  `OtpInput`, `ProgressBar`, `Toast`, `AuthHeader`, `OnboardingStep` (sticky header + progress +
  keyboard-riding CTA).
- Routes: `index.tsx` (Splash), `login.tsx`, `otp.tsx`, `onboarding/profile.tsx`,
  `onboarding/business-type.tsx`, `onboarding/location.tsx`, `onboarding/commodities.tsx`,
  `onboarding/contacts.tsx`, `onboarding/done.tsx`, `home.tsx` (Batch 1 landing surface).
- Contacts permission follows the full contract: check → contextual primer with the three
  privacy points → request → honour `canAskAgain` → Open Settings on block → never dead-ends.
- `app.json` — MandiVista name, `mandivista` scheme, contacts permission + iOS usage string,
  branded splash/icons. Bundle identifier and Android package unchanged.

**Testing** — two full testing-agent passes. Backend 27/27 pytest tests pass
(`/app/backend/tests/test_batch1.py`). Frontend verified end-to-end at 390×844: Splash →
Login → OTP → 5-step onboarding → "You're in" → Home, plus Hindi toggle, session persistence,
returning-user path, back navigation with state retention, sticky filter chip row, and
loading/empty/error states. Reports: `/app/test_reports/iteration_1.json`, `iteration_2.json`.

**Bugs found and fixed during Batch 1**
- Business Type is now a **multi-select** (user request): a business can be Trader + Exporter +
  Processor simultaneously. `business_profiles.business_types` is an array, the compound index and
  the Connect business-type counts query the array, `POST /onboarding` requires at least one type
  (400 if empty, 422 for an unknown type), and the step-2 UI shows a live "N selected" count.
- CRITICAL: `POST /auth/refresh` returned 500 (DuplicateKeyError) when two refresh tokens were
  minted in the same second — fixed with a `jti` claim.
- Login showed no inline error for an invalid mobile because Continue was disabled — validation
  now runs on press.
- Dev OTP code leaked into the navigation URL — moved to an in-memory session store.
- Duplicate `header-*` testIDs across stacked screens — namespaced per screen.
- Filter chip row scrolled away with the list — moved into the sticky header.

---

### Batch 2 — 2026-06 (Home, Connect, Business Profile)

**Backend**
- `app/services/market.py` — analytics derived strictly from `market_observations`: latest modal
  price, ₹/% day change, arrivals, 24-point sparkline, and a deterministic short-vs-medium
  momentum signal (bullish/neutral/bearish/unavailable). Also market-wide top movers and a
  template market summary assembled only from observed numbers. Nothing is fabricated (PRD §78).
- `app/services/directory.py` — card shaping, `mask_mobile()`, `mask_gst()`, mutual-contact
  counting, and `relevance_score()` (commodity overlap 6pts, same state 3, verified 5, trusted 2).
- `app/api/home.py` — `GET /home` (pulse, snapshot=watchlist only, summary, movers, explore=non
  watchlist), `GET /notifications`, `POST /notifications/read-all`.
- `app/api/watchlist.py` — `GET /watchlist`, `POST|DELETE /watchlist/{id}` (unlimited, idempotent).
- `app/api/connect.py` — `GET /connect/home` (7 types with counts, organic Recommended, separate
  relevance-gated Featured), `GET /connect/search` (multi-token match on name/city/state/type/
  commodity + location, type, commodity and verified-only filters), `POST /help-requests` (private).
- `app/api/businesses.py` — `GET /businesses/{id}` (masked mobile + masked GST, mutual contacts
  gated by plan, relevance-filtered Related), `POST /businesses/{id}/contact` (Free 3/day quota,
  one business counts once across both channels, tel:/wa.me deep links, PRD-worded prefilled
  message, 402 when exhausted), `POST /businesses/{id}/save`, `GET /saved-traders`.
- `app/seed_directory.py` — 28 placeholder businesses across all 7 types and 12 states plus 5
  market-news items. Skipped once real businesses arrive via the Batch 6 admin import.
- Seed volatility raised so the demo shows realistic daily movement.

**Frontend**
- `app/(tabs)/_layout.tsx` — 5-tab bottom navigation with per-tab testIDs, selected/unselected
  colour separation, and a signed-out redirect guard.
- `app/(tabs)/home.tsx` — Market Pulse card (headline + 4 stats + View Market + per-commodity
  outlook), horizontal Market Snapshot with sparklines, Market Summary, Top Gainers/Losers,
  Explore Commodities with add-to-watchlist stars, pull-to-refresh, loading/empty/error states.
- `app/(tabs)/connect.tsx` — sticky title + search + Filters, Find by Business Type row,
  Recommended list, Featured row, private "Find for Me" request sheet, filters bottom sheet.
- `app/(tabs)/business/[id].tsx` — full profile with verified/trusted pills, masked contacts,
  Call/WhatsApp with quota feedback, Business Details, Top Commodities, Related Businesses,
  Save Trader and View on Map.
- `app/notifications.tsx`, `app/saved-traders.tsx`, `src/components/AppHeader.tsx` (menu sheet,
  unread bell dot, initials avatar), `CommodityThumb`, `Sparkline`, `BusinessBits`, `TabStub`.
- Full English/Hindi coverage for every Batch 2 string.

**Testing** — `/app/test_reports/iteration_3.json`; backend 28/28 in
`/app/backend/tests/test_batch2.py`, frontend verified at 390×844. Privacy scan confirmed zero
10-digit numbers and zero unmasked GSTINs anywhere in the rendered UI or API responses.

**Batch 2 fixes** — trailing arrow overlapped narrow button labels; deep-linking to a tab while
signed out rendered an error shell; tab labels were vertically clipped; per-tab testIDs added.

---

## 10. Backlog / Next Tasks

## Batch 3 — Market, Commodity Market Page, Commodity AI Analysis (DELIVERED)

Backend: `/app/backend/app/api/market.py`
- `GET /api/market` — Market Pulse (watchlist snapshots + sparkline), 1 top gainer + 1 top loser,
  market summary, Market Insights (7-day price trend, arrivals today vs yesterday, trend signal),
  Market News, `last_updated`, `watchlist_empty`.
- `GET /api/commodities/{id}/market?period=7D|1M|3M|1Y|ALL` — price, change, chart series,
  arrivals series, day/period high-low, prev close, observation count, arrivals today/yesterday,
  reporting mandis, grades, export snapshot (returns `available: false` — no licensed
  TRADESTAT/DGCI&S feed), summary, commodity news, `in_watchlist`.
- `GET /api/commodities/{id}/analysis` — factor engine over stored observations. Price momentum,
  price position and arrivals/supply carry real signals with the evidence numbers they were
  derived from; demand, weather and policy return `signal: "unavailable"` until those sources are
  connected. Outlook returns a DIRECTION plus the observed range and days of history — never a
  target price and never a confidence percentage (PRD §37, §38, §41). Under 20 observations the
  endpoint returns `available: false` with "Forecast unavailable — Insufficient data".

Frontend:
- `/app/frontend/app/(tabs)/market.tsx` — Market tab.
- `/app/frontend/app/(tabs)/commodity/[id].tsx` — Commodity Market Page (period chips, price/
  arrivals chart toggle, stats grid, mandi list, grade chips, export placeholder, summary, news).
- `/app/frontend/app/(tabs)/analysis/[id].tsx` — Commodity AI Analysis (summary, key factors with
  signal pills, outlook, what to watch next, disclaimer).
- Home now deep-links: snapshot cards and Explore cards open the Commodity Market Page, and
  "Read Full Summary" opens the Analysis page. The Explore star still toggles the watchlist only.
- Fixed: `Sparkline` and `CommodityThumb` now render with `pointerEvents="none"` — on web the SVG
  was swallowing taps meant for the card Pressable wrapping it.

Tests: 78 passed (`tests/test_batch3.py` adds 23).

### Batch 3 — reference vs PRD deltas awaiting your decision
- The reference shows exact scenario target prices (₹7,800+ / ₹7,300–7,800 / ₹7,000-) and a
  "Confidence: 72%" bar. PRD §37 forbids fabricated target prices and §41 forbids publishing
  accuracy, so the Outlook shows direction + the observed price range + days of history instead.
- The reference Overview has a 1D intraday chart. Observations are daily, so periods start at 7D.
- Export Snapshot, Season Outlook, Weather, Global Prices and Government/Policy factors render as
  "source not connected" rather than invented numbers.
- Market News has no dedicated News Detail screen yet (it was listed in your Batch 3 sequence but
  no reference image was supplied) — headlines render inline; bookmarking is not wired.
- New Batch 3 labels are English-only; Hindi strings for these screens are still to be added.


## Batch 4 — Market News, News Detail, Commodities, Encyclopedia (DELIVERED)

Backend:
- `app/api/news.py` — `GET /api/news` (category facet, search over headline/summary/body,
  commodity filter), `GET /api/news/{id}` (paragraphs, takeaways, related commodities with live
  snapshots, related news), `GET /api/news/saved`, `POST|DELETE /api/news/{id}/bookmark`.
  Rows carry `is_sample: true` — preview news is MandiVista desk copy, disclosed in the UI.
- `app/api/commodities.py` — `GET /api/commodities` (watchlist strip, category facet, search
  including Hindi names) and `GET /api/commodities/{id}/encyclopedia`.
- `app/seed_encyclopedia.py` — encyclopedia entries for all 18 commodities (botanical name,
  family, origin, major producers, about, highlights, quick facts incl. HSN heading, cultivation,
  uses), coriander grade characteristics + commercial use, and 12 news items across categories.
  Quality parameter VALUES are deliberately null, and export/nutrition sections return
  `available: false` with a reason — no invented specs, tonnages or nutrition tables (PRD §40).
- `saved_news` collection with a unique (user_id, news_id) index.

Frontend:
- `app/(tabs)/news/index.tsx` — Market News list (search, category chips with counts, bookmark
  toggle, empty state, sample-source note).
- `app/(tabs)/news/[id].tsx` — News Detail (paragraphs, Key Takeaways, source, related commodities,
  more related news, analysis CTA, share, bookmark).
- `app/(tabs)/commodities.tsx` — Commodities tab (search, category chips, My Watchlist strip,
  All Commodities table with sparklines and star toggles, plans teaser).
- `app/(tabs)/encyclopedia/[id].tsx` — Encyclopedia with Encyclopedia/Market segmented control and
  7 sections: Overview, Varieties & Grades, Cultivation, Quality, Uses, Trade & Export, Nutrition.
- `src/utils/time.ts` — relative and long date formatting.
- Market tab news rows and "View all" now open the news screens.

Tests: 97 passed, 1 skipped (`tests/test_batch4.py` adds 19).

### Batch 4 — open items
- Encyclopedia grade standards exist only for coriander; other commodities show "not published yet".
- Quality numeric limits, export volumes and nutrition tables await your standards / licensed feeds.
- News is desk copy until a licensed news feed is connected.
- Batch 4 labels are English-only; Hindi strings pending.


## Batch 5 — Profile, Notifications, Watchlist, Price Alerts, Plans, Hindi (DELIVERED)

Backend:
- `app/api/profile.py` — `GET /api/profile` (identity with masked mobile, business summary, plan,
  entitlements, quick-access counts, mutual contacts, unread count, preferences),
  `GET|PATCH /api/profile/personal` (mobile is not editable), `GET|PATCH /api/profile/business`
  (multi-select types; a new GSTIN resets verification to pending — Verified is never
  self-declared), `GET|PATCH /api/profile/preferences` (4 notification toggles, price unit, theme).
- `app/api/alerts.py` — full CRUD. Free plan is capped at 3 ACTIVE alerts server-side (4th → 403,
  resuming past the cap → 403); duplicates → 409. Alerts are evaluated against stored observations
  on each list read, flipping to `triggered` and writing a real notification.
- `app/api/notifications.py` — Today/Yesterday/Earlier grouping, category counts, mark one /
  mark all read. Market-update rows are derived from the user's watchlist movers with the correct
  direction. The old `/api/home/notifications` route was removed.
- `app/api/plans.py` — Free/Pro/Elite catalogue (₹299/₹2999, ₹699/₹6999), 7-day Pro trial
  (`POST /api/plans/trial`, 409 on reuse). `POST /api/plans/upgrade` returns 503 —
  no entitlement is ever granted without a real payment.
- Fixed: `services/entitlements.py` compared naive Mongo datetimes with aware ones and crashed
  `/api/profile` once a trial existed; all comparisons are normalised to UTC now.
- New collections: `price_alerts`, `user_preferences` (indexed).

Frontend:
- `app/(tabs)/profile.tsx` — identity, verification state, mutual contacts, saved traders, plan
  card with trial CTA, quick-access tiles, Account / App Settings / Support rows, sign out.
- `app/(tabs)/watchlist.tsx`, `app/(tabs)/alerts.tsx` (tabs + create/edit bottom sheet),
  `app/(tabs)/notifications.tsx` (moved into the tab group; `?from=` preserves the back target).
- `app/(tabs)/settings/` — personal, business, preferences, appearance, language, plans, help,
  privacy, saved-news, mutual-contacts, all on the shared `src/components/SettingsShell.tsx`.
- Hindi: `src/i18n` now carries ~130 additional keys in both languages; the Language screen
  switches instantly and syncs to `PATCH /api/me/language`. Profile, Notifications, Watchlist,
  Alerts, Settings and the tab bar are translated. Market / News / Commodities screens are still
  English — their strings are the remaining translation work.
- Navigation note: tab routes share one history stack, so Settings/Watchlist/Alerts back buttons
  replace to `/profile` rather than calling `back()`.

Tests: 130 passed, 1 skipped (`tests/test_batch5.py` adds 33).

### Batch 5 — open items
- Payments: Razorpay/Stripe keys needed before Pro/Elite can be bought in-app.
- Dark theme saves the preference only; the dark palette needs the theme-context refactor.
- `price_unit: kg` is stored but price displays still render per quintal.
- Push delivery of alerts needs a build with notifications enabled.
- Support WhatsApp number and email are not configured, so Help contact buttons show a note.


## Batch 6 (part 1) — Admin Panel, Mutual Contacts correction, Hindi completion (DELIVERED)

### Admin panel — responsive web dashboard at `/admin`
- `app/api/admin.py`: `/admin/me`, `/admin/dashboard`, `/admin/ingestion/pending` (filters +
  pagination), `/admin/ingestion/messages` (paste a mandi message), `/admin/ingestion/run`
  (parse pipeline), `/admin/ingestion/review` (single + bulk approve/reject),
  `/admin/verifications` + `POST /admin/verifications/{id}` (verify / reject / publish — verifying
  requires a GSTIN), `/admin/subscriptions`, `/admin/logs`, `/admin/messages/recent`,
  `/admin/market-prices`.
- Real shorthand parser: commodity aliases (dhaniya, jeera, saunf, sarson, kapas…), mandi names,
  grade words, price bands, arrivals. Confidence = share of the four key fields actually read
  (measured, never invented). Unparseable chatter is marked failed rather than guessed.
- `app/seed_admin.py`: super admin `9999000001`, five WhatsApp group sources, 16 raw messages
  (two deliberately unparseable). Everything stays in the pending queue until an admin approves,
  so nothing sample-shaped can reach traders unreviewed.
- Frontend: `app/admin/` (Dashboard, WhatsApp Ingestion & Review, Traders & Verification,
  Subscriptions, Logs) on `src/components/AdminShell.tsx` — sidebar ≥900px, top nav on phones.
  Admins land on `/admin` after OTP login (role-based routing in `app/index.tsx` and `app/otp.tsx`).

### Mutual Contacts — corrected semantics
- `app/services/mutual.py`: a mutual contact is any number present in BOTH users' permitted
  phonebooks; MandiVista membership is irrelevant. Only SHA-256 hashes are compared, and the name
  shown comes from the VIEWER's own phonebook, so nobody learns a new name.
- `POST /api/contacts/sync` now accepts `contacts: [{mobile, name}]` (numbers-only payloads still
  work) and stores them in `user_contacts` (unique per user+hash). Onboarding sends names.
- Counts on business cards, business profile, `/api/profile` and onboarding all read from the
  overlap. Free plan sees counts; Pro/Elite see names.

### Hindi
- `src/i18n/phrases.ts` + `p()` in the i18n context: phrase-level Hindi for Market, Commodities,
  Commodity Market, AI Analysis, News, News Detail and Encyclopedia, falling back to English when
  a phrase is missing. Combined with the Batch 5 keys, the whole UI now switches to Hindi.
- Still English: backend-supplied CONTENT (news copy, encyclopedia prose, AI summaries, commodity
  display names). That needs Hindi content, not UI strings.

Tests: 130 passed, 1 skipped.


### Batch 6 (part 1) additions
- Trader-facing market data now only reads `auto_validated` or `admin_approved` observations —
  pending review can no longer leak into the app (`PUBLISHED_STATUSES` in services/market.py).
- Approving a record whose mandi name could not be read is blocked (422) so nothing publishes as
  "Unknown".
- `GET /api/commodities/{id}/mandis` + `app/(tabs)/mandis/[id].tsx` — Major Mandi Prices screen
  (per-mandi price, band, arrivals, change, spread summary, sort by price/arrivals/name) with an
  Export Snapshot tab that states the missing DGCI&S/TRADESTAT/APEDA feed instead of inventing
  export figures. Linked from the commodity market page.
- Tests: 172 passed (`tests/test_admin.py` adds 42; its fixture mints an admin token in-process so
  the 8/hour OTP cap cannot block reruns).

### Open questions for the user
- Subscription reference shows ₹499 / ₹999 monthly and a 5-commodity watchlist cap; the locked PRD
  says ₹299 / ₹699 and an unlimited watchlist. PRD values are still in force — needs a decision.
- Export Data screens (Export Snapshot tabs, Major Market Prices) are not built yet; export volumes
  need a TRADESTAT / DGCI&S or APEDA feed.

### P0 — blocked on user input
1. Batch 2 review sign-off.
2. UI reference images for Batch 3 (Market, Commodity Market Page, Commodity AI Analysis,
   Market News, News Detail, Market Movers flow).
3. **Reference vs PRD conflicts awaiting your decision** (built to the reference, flagged here):
   - Home shows THREE top gainers and THREE top losers; PRD §27 says only one of each.
   - Home Market Snapshot cards omit arrivals, which PRD §28 lists as a required field.
   - Home has no separate "Important Updates" list; PRD §30 requires one. Currently surfaced as
     the "Key Market Updates" count in the pulse card.
   - Business Profile reference shows the full phone number and full GSTIN as plain text; PRD §77
     forbids it, so both are masked with Call/WhatsApp deep links instead.
   - Business Profile reference shows Call and WhatsApp as two direct buttons; PRD §21 specifies a
     single "Contact Business" action that then offers both. Built as two buttons, quota enforced
     on either.
   - Connect reference labels the mutual count "mutual connections"; PRD §22 bans "connections"
     language, so it reads "mutual contacts".
   - Header shows a hamburger menu, which is not part of the 5-tab architecture. Implemented as a
     small quick-access sheet (Saved Traders, Notifications, Language, Sign out).
   - Business Location shows a real map in the reference. Real tiles need react-native-maps plus a
     Google Maps key; currently the address with a "View on Map" deep link.
4. Confirmation on the Google/Apple buttons on Login (still explanatory-toast only).

### P1 — blocked on credentials
- SMS/OTP provider credentials (MSG91 or Twilio) → flip `SMS_PROVIDER`, removes the dev-code chip.
- AI provider key (OpenAI / Anthropic / Gemini) → real `AiProvider`, real AI Market Brief, real
  commodity analysis, and the PRD §38 forecasting engine.
- Payment gateway credentials (Razorpay or RevenueCat).
- WhatsApp Business API (Meta) approval + credentials.
- Market data source API keys (AGMARKNET, UPAg, TRADESTAT, weather).
- Licensed authentic commodity photography (PRD §57) — temporary Wikimedia photographs are in
  place (see Batch 6 part 2). Admin can replace any of them; illustrations were rejected manually.
- Google Maps key if the Business Location map is wanted in-app.

### P2
- Internal analytics event coverage (§93) — `analytics_events` collection is live, currently
  recording signup, login, onboarding_completed and mutual_contacts_synced.
- Forecast accuracy tracking (internal only until enough observations).
- Backup/export tooling for authorized admins (§76).
- Duplicate business detection surface (§67) — schema ready, admin UI is Batch 6.


## Batch 6 (part 2) — Pricing locked, WhatsApp infrastructure, Weekly Reports, Commodity Photos (DELIVERED)

### Pricing (locked by user, June 2026)
- Pro ₹299/month, ₹2,999/year. Elite ₹699/month, ₹6,999/year — `PLAN_PRICING` in
  `app/services/entitlements.py` is the single source; `/api/plans` serves it and
  `settings/plans.tsx` renders whatever the API returns (no prices in the frontend).
- The subscription visual reference showed ₹499/₹999 and a 5-commodity watchlist cap; the user
  confirmed the PRD numbers and an unlimited watchlist win.

### WhatsApp ingestion infrastructure (built without Meta credentials)
- `GET /api/admin/webhook/whatsapp` — Meta's `hub.mode/hub.verify_token/hub.challenge` handshake.
  Returns 503 only while `WHATSAPP_VERIFY_TOKEN` is unset; nothing else has to change later.
- `POST /api/admin/webhook/whatsapp` — accepts Meta's real payload shape
  (`entry[].changes[].value.messages[]`), stores each message as a `raw_market_input`
  (`via_webhook: true`), maps the sender to a `market_source` by `external_id`, skips empty
  bodies and audit-logs the batch. Webhook messages land in the SAME pending queue as pasted
  ones, so the review → approve → publish path is already proven.
- Group management: `GET/POST /api/admin/sources`, `PATCH /api/admin/sources/{id}?active=`
  (add, pause, resume; duplicate names rejected).
- Frontend `app/admin/sources.tsx` — "WhatsApp Connection": webhook state, messages received via
  webhook, the endpoint to paste into Meta, add/pause groups.
- Env keys (placeholders until the account is connected): `WHATSAPP_VERIFY_TOKEN`,
  `WHATSAPP_APP_SECRET`.

### Weekly admin report
- `GET /api/admin/reports/weekly?weeks_back=0..12` — messages received, prices parsed, approved,
  rejected, traders verified, new sign-ups, alerts created, each with a week-on-week % change,
  plus per-group usable-message share and plan mix. Every number is counted from recorded
  activity; revenue is explicitly withheld until a payment gateway exists.
- Frontend `app/admin/reports.tsx` with This week / Last week / 2–3 weeks ago.

### Commodity photo system (data-driven, admin-replaceable)
- `app/services/storage.py` — Emergent Managed Object Storage (init → `X-Storage-Key` → objects),
  key stays in `backend/.env`.
- `POST /api/admin/commodities/{id}/photo/upload` — multipart upload (JPEG/PNG/WebP, ≤5 MB),
  stored at `mandivista/commodities/{id}/{uuid}.{ext}`, writes `photo_url = /api/media/...`.
- `PATCH /api/admin/commodities/{id}/photo` — set/clear a hosted https URL instead.
- `app/api/media.py` — public read route, restricted to the `mandivista/commodities/` prefix and
  cached for a day. Commodity photos are public by design; nothing private is served here.
- `app/seed_commodity_photos.py` — TEMPORARY photographs for all 18 commodities, pulled from
  Wikimedia and copied into our own storage (no hotlinking). Every image was reviewed by eye:
  botanical illustrations (Köhler plates for coriander, cumin, maize, tur, peanut, mustard) were
  rejected and replaced with real photographs of the traded good via `COMMONS_FILES`.
- No screen contains an image: `CommodityThumb` resolves `photo_url` through `mediaUrl()` and
  falls back to the grain tile, so one admin change updates Home, Market, Commodities, Watchlist,
  Alerts, News, Encyclopedia and Business profiles at once.
- `frontend/app/admin/commodities.tsx` — "Commodity Photos": per-commodity upload (photo-library
  permission handled with pre-explanation, `canAskAgain` and an Open Settings fallback) or URL.
- `app.json`: `NSPhotoLibraryUsageDescription`, `android.permission.READ_MEDIA_IMAGES`.

Tests: 180 passed, 1 skipped.


## Batch 6 (part 3) — Super Admin Integrations / API Settings (DELIVERED)

User instruction: configure Razorpay, SMS/OTP, AI, WhatsApp/Meta, Market Data and Export Data
credentials from the Super Admin panel, secrets server-side only, per-integration status,
save/update and test-connection, nothing hardcoded. Chosen behaviour: **save → test → activate**
(a credential is dormant until an admin explicitly activates it), both MSG91 and Twilio, all three
AI providers, and Razorpay wired end to end for live subscription payments.

### Secret handling
- `app/services/crypto.py` — Fernet encryption with `APP_ENCRYPTION_KEY` from `backend/.env`
  (never in the database, so a DB dump alone is useless). `mask()` returns `••••••` + last 4.
- Secrets are encrypted before insert, decrypted only inside the calling process, and **never**
  returned by any endpoint — `GET /admin/integrations` and `PUT` responses carry masked values
  only. Audit rows record the action and provider, never the value.
- Blank secret field on save = keep the stored secret; switching provider clears carried-over
  secrets so a required-field check cannot be fooled.

### Integration registry — `app/services/integrations.py`
Six integrations, each with providers, typed fields (text / secret / choice) and where to obtain
the credential:
| key | providers | real connection test |
|---|---|---|
| `razorpay` | Razorpay (test/live mode) | `GET /v1/payments?count=1` (authenticated, charges nothing) |
| `sms` | MSG91, Twilio | MSG91 balance API; Twilio `Accounts/{sid}.json` |
| `ai` | OpenAI, Anthropic, Gemini | provider `GET /models` with the supplied key |
| `whatsapp` | Meta | Graph API phone-number lookup, or verify-token-only acceptance |
| `market_data` | AGMARKNET (data.gov.in), Custom API | live request for 1 record |
| `export_data` | DGCI&S, APEDA, Custom API | live request against the configured test path |
- `get_active_config(db, key)` is the ONLY way the backend reads a credential and returns None
  until the integration is both tested and activated. Nothing falls back to a hardcoded value.
- `set_active()` refuses to activate without `last_test_ok`, so a wrong key cannot break traders.

### Runtime wiring (credentials actually do something)
- `app/services/sms.py` — real `Msg91SmsProvider` / `TwilioSmsProvider`; when neither is active the
  console provider keeps `dev_code` flowing for development. A live provider stops exposing the OTP.
- `app/services/ai.py` — real `LlmAiProvider` for OpenAI / Anthropic / Gemini with a prompt that
  forbids inventing prices; `/api/market/commodities/{id}/analysis` now carries `ai_commentary`,
  `{available: false}` until a provider is live. Message parsing deliberately stays deterministic.
- WhatsApp webhook verify + status now read the admin-supplied verify token (env vars remain a
  fallback), so Meta's handshake starts working the moment the token is saved and activated.
- `GET /api/health` reports what is actually live: `sms_provider`, `ai_provider`, `payments`.

### Razorpay subscription payments — `app/api/payments.py`
- `POST /api/payments/subscribe` → creates (and caches per mode) the Razorpay Plan, creates a
  Subscription, returns the hosted `short_url`. Amounts are computed from `PLAN_PRICING` in paise.
- Plans screen opens that URL (`WebBrowser` on native, new tab on web) and then polls
  `GET /api/payments/status/{checkout_id}`; entitlement is never granted by the client.
- `POST /api/payments/callback/{checkout_id}` verifies `payment_id|subscription_id` HMAC-SHA256
  with the key secret; `POST /api/payments/webhook` verifies the **raw body** against the webhook
  secret, de-duplicates on `x-razorpay-event-id`, and handles activated/charged/halted/cancelled.
- Granting is idempotent: sets plan, cycle, expiry (31/366 days), consumes an active trial and
  notifies the trader. Without keys the endpoint returns 503 with a plain-English message.

### Frontend
- `app/admin/integrations/index.tsx` — six cards with live status (Live / Tested / Test failed /
  Saved / Not set up).
- `app/admin/integrations/[key].tsx` — provider picker, per-field form (secret boxes show
  `Saved (••••1234) — type to replace`), Test connection, Activate / Switch off, and the last test
  message verbatim from the provider.
- Sidebar/top nav gained "Integrations"; nested detail routes keep the parent highlighted.
- `settings/plans.tsx` — real Razorpay checkout + polling; `payments_note` now depends on whether
  Razorpay is live.

Security posture: super-admin-only (`market_admin` / `verification_admin` are refused), 403 for
traders, no secret in any response or log, activation gated on a passing test, unsigned or forged
Razorpay webhooks rejected.

Tests: 222 passed, 1 skipped (`tests/test_integrations.py` adds 22, including secret-leak and
signature-forgery checks).

## Batch 7 — Seven targeted fixes (June 2026)

1. Onboarding condensed to 4 steps: step 1 (`/onboarding/profile`) now collects Name +
   Business Name + State + City; step 2 Business Type; then Commodities, Contacts.
   `/onboarding/location.tsx` deleted. `ONBOARDING_STEPS = 4`.
2. "Manufacturer" business type removed everywhere (reference API, BusinessType Literal,
   directory labels, seed_directory). Existing DB docs migrated (manufacturer pulled).
3. Hindi localization for News + Commodity content. `MarketNews` gained
   `headline_hi/summary_hi/body_hi/takeaways_hi`; 12 sample news translated (`NEWS_HI` in
   seed_encyclopedia). News list/detail + commodity title/name now render *_hi when lang=hi.
4. Interactive historical chart: new `src/components/PriceChart.tsx` (SVG + touch layer)
   replaces the static Sparkline on commodity detail. Tooltip shows date, price, min–max
   range and reporting market/state. Backend `chart`/`arrivals_chart` points enriched with
   min_price/max_price/market_name/state.
5. Connect tab: fixed top header height reduced (subtitle removed, smaller title/paddings,
   44px search/filter) so more business rows are visible. Card/filter/ranking logic unchanged.
6. Admin session: Exit leaves /admin without logout; Profile now has an "Admin Panel" row
   (`row-admin-panel`) for admin roles to re-enter /admin without a new OTP; `signOut()` now
   calls `POST /api/auth/logout` to revoke the refresh token server-side.
7. Super Admin → Businesses/Traders (`/admin/businesses`, super_admin only): Add Business
   form + Bulk Import (`/admin/businesses/import`) with CSV/Excel upload, downloadable
   template, preview (summary + per-row ok/duplicate/error + duplicate detection), and commit.
   Admin-created records are Pending + Unclaimed (owner_user_id null, is_published false) and
   only go public via the existing verify/publish queue. Onboarding claim flow: a user whose
   mobile matches an unclaimed record claims/updates it instead of creating a duplicate.
   Backend: `AdminBusinessIn`/`BulkImportCommitIn`; `owner_user_id` + `source_reference`
   added to BusinessProfile. Requires `openpyxl`.

Tests: backend pytest green (batch7 suite 19/19; full suite passes sequentially — the
test_integrations_extra failures seen under xdist are parallel-runner flakiness).
Testing agent verified all 7 items; fixed AdminShell narrow-header title collapse.
