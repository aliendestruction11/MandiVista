---
name: visual-news-storytelling
description: >-
  Turn verified MandiVista news or history drafts into on-brand visuals: slide
  layouts, chart specs, Reel storyboards and 1080x1350 carousel files built
  from HTML templates. Use when the user asks to design or visualise a news
  story, make carousel slides or a Pulse/News card, chart a price move, build a
  storyboard for a Reel, or render slides to images.
---

# Visual News Storytelling

Takes a draft that already passed the news or history skill and turns it into
visuals a designer or editor can use. It does not research or change facts.

**Draft files only. Never upload, post or schedule. No AI-generated images of
crops, mandis or people. No paid generation services without Sanskar's
go-ahead.**

## Inputs

- A story draft with sources and confidence tiers (from
  `/commodity-news-intelligence` or `/commodity-history-stories`). If a claim
  is still marked [verify] or [Check], keep the flag visible on the slide
  in the draft and list it in the hand-off; do not design around it silently.
- `.claude/instagram/voice.md` for colours, type and hard rules.

## Pick the visual for the point

| The story's point | Visual |
| --- | --- |
| One big change (−41%, 15-month high) | Number-first card: the figure in gold, 160 px+, one line of context |
| Level over time | Line chart, last point labelled, source + date under it |
| Before vs after (sowing area, output) | Two bars, same axis, difference labelled |
| Parts of a whole (import mix) | Horizontal bars sorted by size, not a pie |
| Where it happened / travelled | India or world map, gold route line, max 4 labels |
| Direction call | Pulse card with the Bullish / Neutral / Bearish badge |

Chart rules: start bar axes at zero; green #22A06B only for up, red #EF4444
only for down; label the data directly instead of a legend; units in the
label; every chart carries "Source: X, as of DATE" in muted grey #94A3B8.
Direction and range only, never a projected price.

## Templates

`templates/` holds HTML slides at 1080x1350 that use the brand tokens:

- `news-card.html`: navy background, white headline, gold accent number,
  source line. Add the gold "Verified" tag only when two sources agree.
- `pulse-card.html`: off-white, commodity in navy, direction badge with
  तेजी / स्थिर / मंदी, mandi and date in grey.

Copy a template, fill the text, keep one gold accent per slide. Render each
`<section>` to PNG with headless Chrome or Playwright if available, e.g.

```bash
npx playwright screenshot --viewport-size=1080,1350 file://$PWD/slide-1.html slide-1.png
```

Fonts load from Google Fonts (Plus Jakarta Sans, Noto Sans Devanagari); if the
machine is offline, say the render used a fallback font.

## Reel storyboard

Table: time · shot (real footage or still) · on-screen text (burned-in) ·
Hinglish narration line · motion (e.g. bar grows, map line draws). Keep the
hook text on screen by 0.5 s; one text change at least every 4 s; end on the
CTA card (deep green, M mark, one line plus "Link in bio"). Cover frame uses
the Pulse or Chronicles template so the grid stays consistent.

## Output

1. Slide-by-slide spec (layout, text, accent, image source and licence).
2. Filled HTML files and rendered PNGs in a new folder named
   `ig-drafts/YYYY-MM-DD-<slug>/`, outside the app code.
3. Reel storyboard table, if the story is a Reel.
4. Hand-off list: open [verify]/[Check] flags, images needing rights checks,
   numbers to refresh on posting day.

If `/ig-carousel` or `/ig-caption` is installed, use them for cover copy and
caption lint; this skill's brand rules win where they differ.
