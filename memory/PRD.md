# MandiVista — Master PRD & Build Plan (Working Memory)

Status: **PRD accepted. Implementation NOT started — awaiting approved UI reference images from user.**
Last updated: 2026-06

---

## 1. Original Problem Statement (verbatim summary of intent)

MandiVista — a mobile-first B2B commodity-trading network and market-intelligence platform for India.
One complete system: mobile app, backend, database, admin panel, AI/data-processing layer,
subscription/payment system, notification system, market-data ingestion architecture,
and a WhatsApp market-report ingestion module (a backend module, NOT a separate app).

The user supplied a 96-section Master PRD (V1) which is the **functional source of truth**.
The approved UI reference images (to be supplied) are the **visual source of truth**.

Explicit instruction (§96): do not implement until UI references + explicit go-ahead are given.
Do not invent missing business logic. Ask before changing locked product decisions.

---

## 2. Architecture (confirmed with user)

```
MandiVista Mobile App (Expo + expo-router)
        |
MandiVista Backend (FastAPI, all routes /api)
        |
Database (MongoDB)
        |
AI / Market Intelligence Engine  (behind provider-agnostic interface)
        |
External Data Sources (adapter pattern — swappable)
        |
WhatsApp Market Report Ingestion (authorized WA Business API webhook)
```

Market data pipeline (kept strictly layered, raw separate from normalized):
`SOURCE -> INGESTION -> RAW STORE -> AI EXTRACTION -> NORMALIZATION -> VALIDATION -> STRUCTURED DB -> ANALYTICS -> FORECAST ENGINE -> AI REPORT GEN -> MOBILE APP`

Key architectural rules:
- No data provider hard-coded. Every source behind a source-adapter interface.
- Subscription/entitlement enforcement is **server-side only**. Never frontend flags.
- Phone numbers never exposed as plain text in normal profile UI.
- Forecast = direction only (Bullish/Neutral/Bearish · तेजी/स्थिर/मंदी). No fabricated target prices.
- `Forecast unavailable — Insufficient data` when data is thin.
- Raw ingested inputs retained for audit; corrections happen on normalized layer.

---

## 3. User Personas

- Trader, Exporter, Importer, Broker, Processor, Warehouse, Manufacturer
- Anyone may register with a mobile number; only admin-approved businesses appear in Connect.
- Admin roles: Super Admin, Verification Admin, Market Admin.

---

## 4. Core Requirements (static / locked)

Navigation: exactly 5 bottom tabs — Home, Connect, Market, Commodities, Profile.
No Search tab. No Alerts tab. No social connections system.

Auth: mobile + OTP mandatory. No email login. Immediate app access after registration;
profile status = Pending Verification until admin review.

Verification: GST mandatory for Verified. No visiting card. `Trusted by MandiVista` is a
separate admin-controlled premium distinction — never granted merely by paying.

Mutual Contacts: phone-number matching ONLY (no business-name matching). No connection
requests, no accept/decline, no social messaging. Free = count only; Pro/Elite = identities.

Contact Business: Call + WhatsApp. Free = 3 businesses/day (one business = one contact even if
both channels used). Pro/Elite unlimited. WhatsApp opens with editable pre-filled message.

Ranking: verified/reliable first, then relevance. Premium NEVER outranks relevance.
Recommended (organic) and Featured (premium, relevance-gated, shown BELOW Recommended) are separate.

Subscriptions: FREE / PRO ₹299 mo · ₹2,999 yr / ELITE ₹699 mo · ₹6,999 yr.
7-day Pro trial only (no payment method, one per mobile, 1-day-before-expiry notice). Elite: no trial.
Billing: monthly/yearly, auto-renew, cancel anytime, 1-day grace on failure then downgrade.

Language: English + Hindi across all screens. Every screen needs loading / empty / error states.

Design direction: light-first, premium, professional B2B. White/neutral bg, deep sophisticated
green primary, restrained gold accent, charcoal text, subtle borders, soft shadows, clean charts.
Real commodity photographs only — no AI-generated/cartoon commodity imagery.
Not farming/rustic, not social-media, not classifieds, not generic-AI looking.

---

## 5. Data Model — Core Entities (§79)

Users · Business Profiles · Business Contacts · Business Commodities · Business Photos (future,
approval fields) · Verification Records · Business Mutual-Contact Matches · Saved Traders ·
Commodities · Commodity Grades · Market Observations · Market Sources · Market Reports ·
Forecasts · Forecast Outcomes · Watchlist · Price Alerts · Notifications · Subscriptions ·
Admin Audit Logs

MongoDB conventions: `PyObjectId` annotated type, `BaseDocument` base model with
`to_mongo()` / `from_mongo()`, `_id` -> `id` as str, `datetime.now(timezone.utc)`.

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

## 7. User Decisions Captured (ask_human)

| Question | Decision |
|---|---|
| Build approach | Batch-wise, user reviews each batch |
| OTP / SMS provider | User will supply provider details later |
| AI provider | User's own key; decided at AI stage. Build AI layer behind an interface meanwhile |
| Market data for V1 | Seed realistic dataset now + build WhatsApp ingestion webhook and admin ingestion UI ready for credentials |
| Payments | Build plans + server-side entitlements + trial logic now; wire gateway later |
| Batch 1 scope | Backend foundation (all §79 collections, auth, entitlement middleware, seed dataset) together with Batch 1 screens |

---

## 8. Approved Batch Plan (execution order, starts on user go-ahead + UI refs)

- **Batch 1** — Backend foundation (all §79 collections, mobile+OTP auth with pluggable SMS
  interface, entitlement middleware, seed dataset) + Splash, Login/OTP, Onboarding
- **Batch 2** — Home, Connect, Business Profile
- **Batch 3** — Market, Commodity Market Page, Commodity AI Analysis, Market News, News Detail,
  Market Movers flow
- **Batch 4** — Commodities Home, Commodity Encyclopedia, Grades & Quality
- **Batch 5** — Profile, Notifications, Watchlist, Price Alerts, Business Information,
  Subscription/Plans
- **Batch 6** — Admin panel (3 roles, dashboard, audit log, duplicate review, CSV/Excel import)
  + WhatsApp ingestion module (webhook, raw store, AI/OCR extraction, normalization,
  cross-check, admin review queue)

---

## 9. Implemented So Far

Nothing yet. Awaiting approved UI reference images and explicit instruction to begin (per §96).

---

## 10. Backlog / Next Tasks

P0 (blocked on user input):
1. Receive approved UI reference images for the 20-screen initial set (§88)
2. Receive design system tokens (§89)
3. Begin Batch 1 on explicit go-ahead

P1 (blocked on credentials):
- SMS/OTP provider credentials
- AI provider key (OpenAI / Anthropic / Gemini)
- Payment gateway credentials
- WhatsApp Business API (Meta) approval + credentials
- Market data source API keys (AGMARKNET, UPAg, TRADESTAT, weather)

P2:
- Internal analytics events (§93)
- Forecast accuracy tracking (internal only until enough observations)
- Backup/export tooling for authorized admins (§76)
