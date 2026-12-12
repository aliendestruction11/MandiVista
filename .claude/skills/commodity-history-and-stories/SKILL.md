---
name: commodity-history-and-stories
description: Turn a sourced commodity history (coriander, soybean, black pepper, any agri commodity) into a MandiVista Instagram story package - dated timeline, story arc, Reel storyboard, carousel and Story - using the existing history, storytelling, infographic and ig-* skills. Use for "history of X", "story behind X", origin/trade-route/boom-and-bust content. Not for breaking news.
---

# commodity-history-and-stories

A **layer on top of** existing skills; it does not replace or edit them.
Uses: `commodity-history` (research rules) -> `commodity-news-research` (claim ledger) -> `visual-news-storytelling` (scenes + provenance labels) -> `agri-infographics` (`render_card.py`) -> `ig-reel` / `ig-caption` / `ig-carousel` / `ig-story` / `ig-human` -> `mandivista-brand-voice` -> gate with `mandivista-news-production/check_package.py` + `check_history.py`.

Never fabricate dates, figures, quotes, photographs or footage. Human approval before publishing. No paid generation without approval.

## Output: `news/history-<commodity>/` (same file set the news gate expects, plus `timeline.json`)
`fact_check.md` (ledger rows `| C1 | ... | STATUS |`), `brief.md` (marked DRAFT), `impact.md`, `timeline.json`, `storyboard.json`, `vo.txt`, `hooks.txt`, `caption.txt`, `carousel_spec.json`, `story_spec.json`, `graphics/*.png`.

## Procedure
1. **Pick one angle** a trader cares about (origin, route, boom year, policy turning point, concentration of production). One story = one idea.
2. **Research** per `commodity-history` and `commodity-news-research` rules. Prefer primary/peer-reviewed/government series. Record in the ledger what the source *actually said*; if you read only a search snippet, status is **PARTIAL** and the narration must attribute ("According to...", "One analysis reports...").
3. **Exclude** contested or tentative claims from narration (list them in the ledger with a note). A conflict between sources is reported, never silently resolved.
4. **timeline.json**: `[{"date":"1970","event":"...","claim":"C2","confidence":"partial","source":"https://..."}]`. Every entry needs date, event, claim id, confidence, source URL.
5. **Arc** (30-40 s): Hook (dated, numeric fact) -> Origin/context -> Turning point -> Scale (data viz, zero-based) -> Where it sits today (must be a sourced current fact, else mark OPEN in `impact.md`) -> Source card, loop to hook.
6. **Storyboard** with provenance labels from `visual-news-storytelling`. Text/timeline/data cards = `DATA_VIZ`. Illustrations = `GENERATED_ILLUSTRATION`, caption includes "Illustration", never a depiction of a real historical event as if photographed. Real images only with author + licence in `asset_source` (Wikimedia Commons allowed host). Add `gen_prompt` + `gen_status: "prompt only - needs cost approval"` for illustrations destined for Open Generative AI; do not call it.
7. **Voice/script**: `mandivista-brand-voice`; time with `ig-reel/beats.py --wpm 150`; score hooks with `hookscore.py`; lint caption with `caption.py`; run `ig-human`.
8. **Graphics**: `agri-infographics/render_card.py` for carousel (feed) and Story (story format).
9. **Gate**: `python3 -I .claude/skills/mandivista-news-production/check_package.py news/history-<x>` and `python3 -I .claude/skills/commodity-history-and-stories/check_history.py news/history-<x>`. Status stays `DRAFT - awaiting human approval`.

## Rules
- No myth-as-fact (e.g. legends, "ransom" anecdotes) unless labelled as legend with source.
- No hype, no nostalgia/motivation framing; commercial relevance first.
- History is context, not a forecast; no price calls.
- Current-market link requires current sourced data; if unavailable, leave `OPEN:` in `impact.md` and flag as blocking approval.
