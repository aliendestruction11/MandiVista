---
name: commodity-history-stories
description: >-
  Research and draft MandiVista's commodity history series (working name
  "Vyapaar Ki Virasat") as Hinglish-narrated Reel scripts and 8-slide carousels
  that end on today's mandi price. Use when the user asks for a history story,
  "the story of jeera/pepper/cotton", a Chronicles post, a trade-route or
  origin story for a commodity, or the next batch of history drafts.
---

# Commodity History & Stories

Drafts for MandiVista's history pillar (Commodity Chronicles, 25% of the feed).
Every story starts in the past and ends in an Indian mandi today, so the
history always leads back to the app.

**Drafts only. Never post, schedule or upload anything. Sanskar approves
every piece first.**

## Before you write

1. Read `.claude/instagram/voice.md` (brand, voice, hard rules).
2. Check what already exists so you do not redo it. Batch 1 (black pepper,
   cotton, sugar) and a backlog table live in the history drafts doc:
   https://claude.ai/artifact/GUYAJGbjv7bRZaHVLopkJ7. Pick a commodity that is
   not already drafted unless the user asks for a rewrite.
3. Confirm the open decisions are still open or settled: series name
   ("Vyapaar Ki Virasat" proposed, awaiting OK), who narrates, footage source.
   Use the settled answer if there is one; otherwise keep the working default.

## Research rules

- Open every source you cite. A search snippet is not a source.
- Prefer museums, university presses, peer-reviewed papers, archaeological
  survey reports, and primary texts (Pliny, Periplus, Herodotus) over blogs.
  Wikipedia is a pointer to sources, not the source.
- Facts historians debate get "likely" or "by one account" on screen.
- Mark any claim you could not confirm with an opened source **[Check]** and
  list it under "Checks before posting". Never quietly drop the flag.
- Skip chapters that are mainly about atrocity or slavery unless Sanskar asks
  for them (the Atlantic sugar chapter was dropped by default).
- The "today" beat uses a dated, sourced price or arrival figure (AGMARKNET,
  a commodity board, or MandiVista's own data) or a direction only. Never a
  forecast price.

## Output per commodity

### Reel script (45 to 60 s, 9:16)

A table with columns: time · Hinglish narration (Roman script) · on-screen
text (English) · visual.

1. Hook, 0 to 3 s: one surprising fact on screen, no logo.
2. Origin, 3 to 15 s: where and when it was first grown or made.
3. The route, 15 to 35 s: an animated gold map line of how it travelled.
4. The twist, 35 to 50 s: the fact people remember and share.
5. Today, 50 to 60 s: the mandi today, then the end card "Track today's price
   on MandiVista".

Narration is Hinglish written in Roman script for a human narrator: short
spoken lines, about 150 words a minute, numbers said the way a trader says
them ("dus hazaar saal", "lakh tonne"). If `/ig-reel` is installed, run its
`hookscore.py` on three hook options and `beats.py --target 55` on the script,
and report the scores.

### Carousel (8 slides, 4:5)

Cover with the hook · origin · map · three story slides · mandi-today slide ·
sources and a save prompt. One idea per slide, 25 words max.

### Caption

Use the Chronicles template:

```
[Surprising fact in one line, under 125 characters]

[3-5 short lines of story]

आज: [how this crop trades today, one Hindi line]

Part [N] of [series name]. Save it for later.
Sources: [book / paper / museum]
#commodityhistory #[commodity] #[series hashtag] #indianhistory #mandivista
```

Max 5 hashtags. If `/ig-caption` is installed, lint the caption with it.

### Checks before posting

Bullets: every [Check] claim, image rights to confirm, and any figure that
needs refreshing on posting day.

### Sources

Linked list of pages actually opened, with the date opened.

## Visual direction (brief only; production is the visual skill's job)

Deep green #0F6B3A main colour, gold #D4A017 for map lines and highlights, navy
#0B1F3A text on off-white #F8FAFC, Plus Jakarta Sans. Old maps and museum
objects get a light sepia overlay so brand colours stay on top. Real and
public-domain images only; note the licence of each image you suggest.

## Where drafts go

Add new commodities to the history drafts doc (or a new batch doc if asked),
in the same section layout as batch 1. Do not edit existing drafts without
being asked.
