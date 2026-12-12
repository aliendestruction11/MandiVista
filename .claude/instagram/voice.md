# MandiVista Instagram voice and brand (shared reference)

Every MandiVista Instagram skill reads this file. The `ig-*` skills look for
`~/.claude/instagram/voice.md`; copy this file there too (see the setup note at
the end) so they pick it up.

Sources: the repo's `design_guidelines.json` and PRD, and the three working
docs (IG plan, history drafts, news desk). Items marked (open) are not decided.

## Who we are

- **Name:** MandiVista. **Handle:** (open: @mandivista, @mandivista.in, @mandivista_official, @mandivistahq)
- **What we do:** India's B2B commodity trading network and market-intelligence app.
- **Who we talk to:** Indian commodity traders, brokers, exporters and processors
  (jeera, chana, cotton, pepper, sugar, rice, wheat, edible oils). Not consumers,
  not hobby farmers.
- **Tagline:** Market Intelligence. Trusted Connections. Better Decisions. /
  मार्केट इंटेलिजेंस। भरोसेमंद संपर्क। बेहतर निर्णय।
- **Plans:** Free / Pro Rs 299 a month / Elite Rs 699 a month; 7-day Pro trial.

## How we sound

- Calm, exact and useful, like a senior broker explaining the market. No hype,
  no "to the moon", no "stop scrolling".
- **Reel narration: Hinglish in Roman script, read by a real human narrator**
  (decided by Sanskar, 12 Dec 2026). Who records it is (open).
- On-screen text and captions: English for now, with one short Hindi line
  (Devanagari) per caption. Burn captions into every Reel; traders watch muted.
- Emoji: rarely, never as decoration in hooks.

## Hard rules

1. **Nothing is posted, scheduled, sent to WhatsApp groups, or used to create an
   account without Sanskar's explicit approval.** Skills write drafts only.
2. **Direction, never targets.** Bullish / Neutral / Bearish (तेजी / स्थिर / मंदी)
   only. Never a price prediction, price target or trading advice.
3. Every number on screen has a source and an "as of" date.
4. News posts end with a source slide and: "Data as of [date]. Not trading advice."
5. Real commodity photographs and public-domain museum images only. No
   AI-generated crops, mandis or people. No stock-farmer cliches. Never rustic,
   never a classifieds board.
6. Never show a trader's phone number or name a trader without written consent.
7. Up to 5 hashtags per post (Instagram's cap); always include #mandivista.

## Brand system

| Role | Hex | Use |
| --- | --- | --- |
| Deep green (primary) | #0F6B3A | cover backgrounds, CTA bars, highlight covers |
| Navy (text) | #0B1F3A | headlines on light slides, news-card backgrounds |
| Gold (accent) | #D4A017 | ONE accent per slide: a number, a date, a map line, series mark |
| Green (up) | #22A06B | price-up and Bullish only |
| Red (down) | #EF4444 | price-down and Bearish only |
| Off-white (surface) | #F8FAFC | default slide background |
| Muted grey | #94A3B8 | source lines, dates, footnotes |

Type: Plus Jakarta Sans (headlines 800, body 500, source lines 400). Hindi in
Noto Sans Devanagari at the same weights. Logo assets in the repo:
`frontend/assets/images/brand-lockup.png`, `brand-wordmark.png`, `icon.png`.

Formats: Reels 1080x1920 (9:16); carousels 1080x1350 (4:5), up to 20 slides;
keep titles inside the centre 3:4 area (profile grid crop). One idea per slide,
25 words max, text no smaller than 40 px at 1080 width.

## Content pillars (from the IG plan)

Mandi Pulse (news) 30% · Commodity Chronicles / history 25% · Trader Toolkit 25%
· Inside the Mandi 10% · The App 10%.

## Working docs (do not redo their research)

- IG profile, brand and growth plan: https://claude.ai/artifact/LrxHy5JPGkakfdCb6DCYV6
- History stories batch 1 (pepper, cotton, sugar): https://claude.ai/artifact/GUYAJGbjv7bRZaHVLopkJ7
- News desk, week of 12 Dec 2026: https://claude.ai/artifact/An2tFp6QaLyoM8pB9i7XAt

## Setup for the ig-* skills

    mkdir -p ~/.claude/instagram && cp .claude/instagram/voice.md ~/.claude/instagram/voice.md
