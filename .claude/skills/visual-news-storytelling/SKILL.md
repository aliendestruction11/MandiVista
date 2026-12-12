---
name: visual-news-storytelling
description: Turn a verified commodity story into a scene-by-scene Instagram Reel storyboard where every scene communicates information visually, with each visual labelled authentic footage, sourced image, generated illustration or data visualization. Includes narration and on-screen captions.
---

# visual-news-storytelling

Input: `fact_check.md` + `impact.md`. Output: `storyboard.md` (and optionally `storyboard.json` for the checker).

## Provenance labels (mandatory on every scene)
- `AUTHENTIC_FOOTAGE` — real video of the real event/place, with owner, URL, licence/permission status. Never implied from generated content.
- `SOURCED_IMAGE` — real photo/document/screenshot (PIB image, Wikimedia Commons PD/CC with licence, official notification page). Credit + licence required.
- `GENERATED_ILLUSTRATION` — AI/vector explanatory art (e.g. generic grain flow, ship, warehouse). Must be visibly stylised illustration, never photoreal depiction of a real event, person, official or place. On-screen tag "Illustration".
- `DATA_VIZ` — chart/map/table built from ledger numbers (use `agri-infographics`). Source line on screen.

Rules: no AI faces of real people; no fake "news footage"; no invented documents; no stock "faceless AI montage". If authentic footage is unavailable, use sourced document/data scenes — say so in the report.

## Scene table (one row per scene)
`# | time | visual (specific) | provenance | asset source/licence | narration (VO) | on-screen caption | claim ref (ledger #)`

## Structure (30–45s default, 150 wpm)
1. 0–3s **Hook**: the verifiable fact + number/date on screen.
2. What happened (policy/document scene — real).
3. Key figures (data viz).
4. Why it matters (transmission diagram/chart).
5. Who is affected (trader/processor/exporter split).
6. What to watch (dates).
7. Source card + "MandiVista analysis" tag, loop back to hook.

## Checks
- Every narrated fact maps to a ledger row (`claim ref`).
- Time the VO: `python3 .claude/skills/ig-reel/beats.py vo.txt --target 40 --wpm 150`.
- Score hooks: `python3 .claude/skills/ig-reel/hookscore.py hooks.txt`.
- Generated visuals: write prompts, estimate cost first; **do not generate with paid APIs without approval**.
- Captions burned in for sound-off viewing, high-contrast, brand colours.
