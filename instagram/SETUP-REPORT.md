# MandiVista Instagram automation — setup report (2026-12-12)

Status legend: **TESTED** = actually executed here · **LOADED** = skill recognised by Claude Code in this session · **UNTESTED** = not run.

## 1. Installed
| What | Where |
|---|---|
| Upstream repo, unmodified, with MIT LICENSE + pinned commit `d03c56b` | `third_party/instagram-agent-skill/` |
| 13 `ig-*` skills (project-local) | `.claude/skills/ig-*` — identical to upstream except a delimited `MANDIVISTA-OVERLAY` block appended to each SKILL.md |
| MandiVista voice + overrides | `instagram/voice.md`, `instagram/overrides.md` |
| 7 custom skills | `.claude/skills/{commodity-news-research, commodity-market-impact, visual-news-storytelling, agri-infographics, commodity-history, mandivista-brand-voice, mandivista-news-production}` |
| Tools written by us | `agri-infographics/render_card.py`, `mandivista-news-production/check_package.py` |
| Test fixture (not real news) | `news/_sample-test-NOT-REAL/` |

Upstream audit: all 21 files read/grepped. Python tools use stdlib only, no network, no subprocess, no eval. SKILL.md files contain no hidden instructions; they explicitly forbid auto-posting, auto-DMs and scraping. License MIT (Jake Schincariol) preserved.

## 2. What works (evidence)
- **TESTED** `hookscore.py`, `beats.py`, `caption.py`, `humanize.py`, `detect.py` ran on the fixture and returned sensible output (e.g. rejected "Stop scrolling…" hook; flagged link in caption, missing CTA, missing loop).
- **TESTED** `render_card.py` produced 5 on-brand 1080x1350 PNGs (cover/stat/bars/bullets/source). Font fell back to Inter (Plus Jakarta Sans not installed).
- **TESTED** `check_package.py`: PASS on the good fixture; FAIL when a scene cited an UNVERIFIED claim.
- **LOADED** All 13 `ig-*` skills and 6 of the custom ones appeared in the live skill list; `/ig-reel` was invoked and its instructions + overlay loaded (`mandivista-news-production` was added to the list a moment later; not separately invoked).
- **NOT fully tested as requested:** `/ig-carousel`, `/ig-story`, `/ig-plan`, `/ig-profile` are instruction-only skills. They were recognised but I did **not** run them end-to-end (profile/plan need the real account; carousel/story specs in the fixture are placeholders). `/ig-caption` and `/ig-reel` were exercised via their scripts, not through a full slash-command session.

## 3. NOT done / blocked
- **Instagram account not inspected.** No handle was provided and `instagram.com` is blocked by this environment's network policy. Nothing was changed, posted, followed or DM'd.
- **No real news story was run through the 12-step workflow.** Primary sources (dgft.gov.in, taxguru.in etc.) are DNS-blocked here, so claims could not be verified. A web search surfaced candidate DGFT items (sugar/wheat/urad) but with conflicting dates; I deliberately used none. The fixture is clearly labelled NOT REAL.
- **Open Generative AI: image generation and image-to-video were not tested** — they need a paid MuAPI key (api.muapi.ai also not reachable) and approval. Local engines need GPU/large downloads (below).

## 4. Open Generative AI evaluation (code read, nothing installed or run)
- **Architecture:** MIT, v2.1.0. Next.js 15 web app + Vite/Electron desktop app + npm workspaces (`packages/studio` etc.; 3 git submodules **not fetched/inspected**). It is a **client for the paid MuAPI (muapi.ai) aggregator**; models run on MuAPI, not locally. Server routes are thin proxies to `api.muapi.ai`; upload proxy validates target host and blocks dangerous file types.
- **API/security:** API key kept in browser `localStorage` (readable by any script on that origin; CSP allows `unsafe-eval/inline`), sent as `x-api-key` to MuAPI only. Electron: `contextIsolation:true`, `nodeIntegration:false`. No analytics/telemetry found in grep. Not done: `npm audit`, submodule review. Marketing stresses "no content filters" — a brand-risk point for a B2B account; we apply our own provenance rules.
- **Costs:** App is free; **generation is pay-per-use via MuAPI.** I could not retrieve per-model prices (README gives none; app has an `estimate-cost` call and balance display). Check muapi.ai pricing and use the in-app estimate before each run. Ignore "White Label $49/mo" (reselling feature, not needed).
- **Local hardware (from README):** sd.cpp image models: 16 GB RAM recommended for Z-Image, SD1.5 ~2 GB; Wan2GP video: CUDA/ROCm GPU, Wan 2.1 1.3B ~8 GB VRAM at 480p; desktop-only. This container (4 CPU, 15 GB RAM, no GPU) cannot do local video.
- **Recommendation:** use the **desktop app (or hosted site) on a human's machine with a spend-capped MuAPI key**, for *explanatory illustrations only*. Self-hosted Docker adds no capability (still calls MuAPI) and a server holding keys is more exposure. Never use it for photoreal news scenes.

## 5. Needs configuration / subscriptions / approvals
1. Instagram handle + three sample captions → fill `TODO(owner)` in `instagram/voice.md`; keyword CTA, link, platform stats.
2. Network allowlist (if wanted): instagram.com (read-only inspection), pib.gov.in, dgft.gov.in, apeda.gov.in, usda.gov, fao.org, major news sites — otherwise research must be done with pasted source text.
3. MuAPI key + budget (approval required; store in password manager, not repo — `.env` is gitignored).
4. Plus Jakarta Sans font for exact brand match (fonts.gstatic.com is allowed).
5. Video assembly tool for final Reels (CapCut/Premiere/ffmpeg script) — ffmpeg exists here.

## 6. Remains to be built
Real-story dry run end-to-end · carousel/story spec → render mapping · storyboard→video assembly (ffmpeg) · caption `Sources` link-in-bio handling · richer chart types (line/price series) · authentic-footage sourcing/licence log · approval/publish checklist.
