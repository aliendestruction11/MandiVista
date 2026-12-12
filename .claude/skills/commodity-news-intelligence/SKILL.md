---
name: commodity-news-intelligence
description: >-
  Build MandiVista's weekly commodity news desk: gather and verify Indian and
  global commodity news, rate each source, write India mandi implications as
  direction only, and draft news Reels and carousels. Use when the user asks
  for commodity news, a news digest, "what moved this week", mandi
  implications, a Mandi Pulse post, or to fact-check a market claim.
---

# Commodity News & Intelligence

The news desk behind the Mandi Pulse pillar (30% of the feed). It turns the
week's commodity news into a verified digest, India-specific implications and
ready-to-design story drafts.

**Drafts only. Nothing is published without Sanskar's approval. Not trading
advice, ever.**

## Before you start

1. Read `.claude/instagram/voice.md`.
2. Open the latest news desk doc (week of 12 Dec 2026:
   https://claude.ai/artifact/An2tFp6QaLyoM8pB9i7XAt) and carry forward its
   open questions. Do not re-report stories it already covers unless there is
   new data; update them instead.
3. Today's date sets the window: the last 7 to 14 days.

## Gather

Search, then open each page you take a number from. Cover at least:

- Official: USDA WASDE, FAO Food Price Index, Agriculture Ministry (UPAg,
  sowing reports), Consumer Affairs price monitoring, IMD monsoon data,
  AGMARKNET, DGFT notifications, CCI, FCI.
- Industry bodies: ISMA (sugar), SEA (edible oils), Rice Exporters
  Association, Spices Board, Cotton Association of India.
- Wires and trade press: Reuters, Business Line, Economic Times, Rural Voice.

Focus on commodities MandiVista traders deal in (jeera, chana, coriander,
cotton, pepper, turmeric, rice, wheat, mustard, soybean, sugar, edible oils).

## Verify and rate

| Tier | Meaning | Use |
| --- | --- | --- |
| **High** | Official agency or a primary statement (USDA, FAO, ministry, ISMA) | Use as stated |
| **Medium** | Reputable outlet quoting dealer or trader estimates (Reuters) | Attribute on screen: "traders estimate" |
| **Low** | Unnamed sources, aggregator sites (e.g. commodity-board.com / CMB News) | Mark **[verify]**; cross-check before use |

- A Low claim can appear in a post only after a High or Medium source confirms it.
- Anything from general knowledge rather than an opened page is flagged
  **[verify]** too.
- Record for every number: value, unit, date of the data, source link, tier.

## Output (a dated news desk doc)

1. **Status:** one paragraph, what is ready, what is flagged.
2. **News digest:** table, newest first: date · story · key numbers · source
   (linked) · confidence.
3. **India market implications:** table: commodity · direction for Indian
   mandis · why · watch next. Directions are words only ("firm to higher",
   "lower near term", "upward risk"); label them MandiVista analysis, not the
   source's forecast. Never a price target.
4. **Story drafts:** 3 to 5, in suggested posting order. Carousel = slide-by-
   slide text; Reel = timed beats (0-3 s hook with the number on screen,
   drivers, close). Every draft ends with a source slide and "Data as of
   [date]. Not trading advice." Caption uses the Mandi Pulse template below.
5. **Open questions:** check-list of every [verify] item and data due soon
   (e.g. SEA monthly imports mid-month).
6. **Sources:** pages actually opened, with dates.

### Mandi Pulse caption template

```
[Commodity] [up/down/steady] at [mandi] this week. Here's why.

1. [Driver one, with number]
2. [Driver two]
3. [What traders are watching next]

सार: [one-line Hindi summary]

Signal: [Bullish / Neutral / Bearish]. Direction only, not advice.
Source: [source], [date].

Track [commodity] daily on MandiVista. Link in bio.
#[commodity] #mandibhav #commoditynews #[state]agri #mandivista
```

## Hand-off

Story drafts that need visuals go to `/visual-news-storytelling`. On the
morning a news post goes live, re-check every number against its source,
because markets move.
