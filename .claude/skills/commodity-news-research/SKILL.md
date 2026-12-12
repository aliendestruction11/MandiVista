---
name: commodity-news-research
description: Find and verify the original source of an Indian/global agricultural commodity news story before MandiVista makes content from it. Use for any news item, policy change, price move, export/import rule, MSP, stock/arrival figure. Produces a claim ledger and fact-check report. Never fabricates.
---

# commodity-news-research

Goal: for one story, establish **what actually happened**, from the **original** source, with every date, place, person, policy and figure verified.

## Rules (non-negotiable)
- Never invent news, numbers, quotes, announcements, photos or footage. Unknown = `UNVERIFIED`, and it stays out of the script.
- Prefer primary sources. A news article is a pointer to the primary, not the proof.
- Use WebSearch/WebFetch. If a page can't be fetched, say so; do not reconstruct its content from memory.
- Today's date comes from the session, not memory. Check the story is not stale.

## Source hierarchy
1. **Primary (India)**: PIB (pib.gov.in), DGFT notifications/trade notices, CBIC customs notifications, Gazette of India, Ministry of Agriculture & Farmers Welfare, Dept. of Food & Public Distribution, Dept. of Consumer Affairs, FCI, APEDA, Spices/Coffee/Tea/Rubber/Tobacco Boards, SEBI/NCDEX/MCX circulars, Agmarknet/eNAM, IMD, RBI, Lok Sabha/Rajya Sabha replies, state govt orders.
2. **Primary (global)**: USDA (WASDE, FAS GAIN), FAO (Food Price Index), IGC, ICO, ISO, ISMA, SEA, IOPEPA, national customs/ministry notices.
3. **Wire/quality press (corroboration)**: Reuters, PTI, Business Line, Economic Times, Financial Express, Mint, Hindu, Bloomberg.
4. **Trade bodies/analysts**: use for context only, label as opinion.
5. Social posts, WhatsApp forwards, unsourced aggregators: lead only, never evidence.

## Procedure
1. Capture the lead (URL, outlet, publish time).
2. Trace to the original: notification number/date, press release ID, dataset.
3. Fill the **claim ledger** — one row per checkable claim:
   `# | claim | type(date/place/person/policy/figure/quote) | primary source URL | corroboration URL | status(VERIFIED/PARTIAL/UNVERIFIED/CONTRADICTED) | note`
4. Check specifics: effective date vs announcement date; unit (quintal vs MT; ₹/qtl vs ₹/kg; lakh tonnes vs MT); marketing/fiscal year vs calendar year; person's exact designation; geography (state/district/port).
5. Cross-check each figure against ≥1 independent source or the primary document. Conflicts: report both, don't pick silently.
6. Record what is *not* known (e.g. no HS code given, no duration).
7. Output the **fact-check report**: summary verdict, ledger, open questions, retrieval timestamp, all URLs. Save as `fact_check.md` in the story folder.

## Gate
Only VERIFIED (or clearly labelled PARTIAL) claims may enter narration, captions or graphics. Any UNVERIFIED/CONTRADICTED item blocks production until resolved or removed.
