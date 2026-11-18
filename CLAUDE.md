# MandiVista — Claude Code Instructions

MandiVista is a mobile-first B2B commodity trading and market-intelligence platform for India:
business directory (Connect), commodity prices and analysis (Market), commodity encyclopedia,
news, WhatsApp market-report ingestion, admin panel, and subscriptions.

**Source of truth:** `memory/PRD.md` (96-section product spec, locked decisions, batch history,
open questions). Read it before any feature work. If it conflicts with a UI reference or an
instruction here, flag the conflict — do not silently pick one.

## Stack (do not change without approval)
- Frontend: Expo SDK 54 + expo-router (React Native, web export), TypeScript — `frontend/`
- Backend: FastAPI, all routes under `/api` — `backend/` (`server.py`, `app/api`, `app/services`,
  `app/models`, `app/core`)
- Database: MongoDB via motor. Models in `backend/app/models/entities.py`
- Hosting/preview: Emergent. GitHub is the backup and source of truth for code.

## Working rules
1. **Reliable data over AI guesses.** Never fabricate prices, targets, confidence scores, news or
   export figures. If a source isn't connected, return `available: false` / "source not connected".
2. **Preserve source attribution.** Keep raw ingested data separate from normalized data; fix
   errors on the normalized layer; record source and timestamp on every data point.
3. **Adapter pattern.** No data, SMS, AI or payment provider is hard-coded; each sits behind an
   interface chosen by env config (`SMS_PROVIDER`, `AI_PROVIDER`, etc).
4. **Entitlements are server-side only** (`app/services/entitlements.py`). Never trust frontend flags.
5. **Privacy:** mobile numbers and GSTINs are always masked in UI/API responses; mutual contacts
   use phone-number matching only.
6. **Locked product rules** (PRD §4): exactly 5 tabs (Home, Connect, Market, Commodities, Profile);
   OTP login only; no social connections; premium never outranks relevance.
7. **Do not build** anything in the PRD §6 "Explicitly Rejected" list.
8. **Never overwrite working code without approval.** Make small, reviewable changes on a feature
   branch; do not push to `main` directly. Don't invent missing business logic — ask.
9. **English + Hindi** for all user-facing strings (`frontend/src/i18n`). Every screen needs
   loading, empty and error states.
10. **Secrets** live in `backend/.env` / `frontend/.env` (gitignored). Never commit them.

## Build process
- Work batch by batch; stop for the user's review after each batch.
- Test every significant change. Backend: `cd backend && pytest` (config in `pytest.ini` —
  do not modify `addopts`; needs a reachable MongoDB and the env vars from `app/core/config.py`).
  Add tests under `backend/tests/` for new endpoints.
- Frontend: `cd frontend && yarn start` / `npx expo lint`.
- Document architectural decisions and each delivered batch in `memory/PRD.md`.

## Current status (update when it changes)
Batches 1–7 delivered (auth/onboarding, Home, Connect, Market, commodity pages and analysis,
news, encyclopedia, profile/alerts/plans, admin panel, WhatsApp ingestion infrastructure,
integrations settings, bulk business import). Open items are listed at the end of the PRD:
pending decisions on reference-vs-PRD conflicts, export data feed, and credentials for SMS,
AI, payments, WhatsApp and market data sources.
