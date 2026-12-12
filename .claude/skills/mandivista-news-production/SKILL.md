---
name: mandivista-news-production
description: Mandatory 12-step MandiVista workflow for every news story — research, verify, explain, market impact, storyboard, visuals, narration, graphics, caption/hashtags/cover, carousel + Story adaptation, sources and fact-check report. Use whenever turning a news item into Instagram content.
---

# mandivista-news-production

Never fabricate news, statistics, government announcements, photographs or footage. Human approval before publishing. Nothing is posted, DM'd, followed or paid for by this workflow.

Create `news/<YYYY-MM-DD>-<slug>/` with:

| Step | Do | Skill | File |
|---|---|---|---|
| 1 | Find original news + authoritative sources | commodity-news-research | fact_check.md |
| 2 | Verify date, location, people, policy, figures | commodity-news-research | fact_check.md (ledger) |
| 3 | Explain what happened | — | brief.md |
| 4 | Why it matters to commodity markets | commodity-market-impact | impact.md |
| 5 | Scene-by-scene storyboard | visual-news-storytelling | storyboard.json + .md |
| 6 | Visual per scene | visual-news-storytelling | storyboard |
| 7 | Label authentic / sourced / generated / data viz | visual-news-storytelling | provenance field |
| 8 | Narration + on-screen captions | ig-reel (beats.py, hookscore.py) | vo.txt, hooks.txt |
| 9 | Graphics and visual assets | agri-infographics | graphics/*.png |
| 10 | Caption, hashtags, cover | mandivista-brand-voice, ig-caption, ig-human | caption.txt, cover |
| 11 | Carousel + Story adaptation | ig-carousel, ig-story | carousel_spec.json, story_spec.json |
| 12 | Source links + fact-check report | commodity-news-research | fact_check.md |

Then run the gate:
`python3 .claude/skills/mandivista-news-production/check_package.py news/<folder>`
It fails on missing files, scenes without provenance/claim refs, unlabelled generated scenes, UNVERIFIED claims in use, >5 hashtags, no sources. Fix until PASS, then present to a human with status `DRAFT — awaiting approval`.

Paid generation (image/video APIs): list the prompts and estimated cost, **stop and ask** first.
