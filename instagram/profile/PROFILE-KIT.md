# MandiVista Instagram profile kit — copy-ready

Nothing here has been applied to Instagram. This session cannot reach instagram.com
and must not touch account settings. You paste each field in yourself.
Facts below come from `memory/PRD.md` and `design_guidelines.json`, not invented.

---
## Score of the account as it stands

Blank profile, scored against `ig-profile/rubric.json` (12 items, 100 points).

| item | now | after this kit | why the gap |
|---|---|---|---|
| name field (12) | 0 | 12 | ready below |
| bio first line (12) | 0 | 12 | ready below |
| bio body (8) | 0 | 8 | ready below |
| pinned three (10) | 0 | **0** | needs 3 posts to exist first |
| link (8) | 0 | 8 | ready, needs your URL |
| highlights (8) | 0 | **0** | covers rendered, but a highlight needs stories in it |
| grid legibility (8) | 0 | **0** | needs 9 posts |
| photo (6) | 0 | 6 | rendered, verified at 40px |
| handle (6) | 0 | 6 | needs your handle |
| category + contact (6) | 0 | 6 | ready below |
| recent activity (10) | 0 | **0** | needs posting in the last 7 days |
| story presence (6) | 0 | **0** | needs a story up |
| **total** | **0** | **58** | |

58 is the honest ceiling for day one. The missing 42 is not copy, it is posting:
three pinned posts, nine grid covers, stories, and a week of activity. No rewrite buys those.

---
## 1. Name field (the bold line, 30 char limit)

Instagram search matches this field. Pick one:

```
MandiVista | Mandi Prices          (25)
MandiVista | Commodity Prices      (29)
MandiVista | Mandi Rates India     (30)
MandiVista | Agri Trade India      (29)
```
Recommended: **`MandiVista | Mandi Prices`** — "mandi" and "prices" are what the audience types.

## 2. Bio (150 char limit)

Option A, recommended (145 chars):
```
For Indian commodity traders, processors and exporters.
Mandi prices, market reports and GST-verified businesses.
Free to start. English + Hindi.
```

Option B, proof-led (134):
```
Mandi prices and market reports for Indian agri trade.
Every business GST-verified before it is listed.
Free plan. Pro from Rs 299/mo.
```

Option C, audience-led (125):
```
Built for traders, processors, exporters and brokers in India.
Prices, reports and verified buyers in one app.
Free to start.
```
All three ran through `ig-human`: no em dashes, no slop words, nothing stripped.
The detector scores 55 REVIEW, but it reports "too short to judge" on a 145-character
bio, so that score is not meaningful here.

## 3. Link

One destination, matching what the bio promises. Needs your URL.
- If the app is live: the store listing (or a page that routes iOS/Android).
- If not live yet: a waitlist page. Do not point at a link tree on day one; a menu converts worse than a door.

## 4. Category and contact (professional account)

- Account type: **Business**
- Category: **Business Service** (alternatives: Financial Service, App Page)
- Contact: an email that is actually checked. Add it as the contact button, not only in the bio.
- Keep the phone button off unless someone answers it, per the PRD's rule that phone numbers are not shown plainly.

## 5. Highlights — six covers rendered

`highlight_1_prices.png` · `highlight_2_verified.png` · `highlight_3_commodities.png`
`highlight_4_how_it_works.png` · `highlight_5_plans.png` · `highlight_6_about.png`

Named for what a buyer asks, not for topics. A highlight is empty until you post a
story and add it, so these score 0 until then. Suggested first story per highlight:

| highlight | first story |
|---|---|
| Prices | one real mandi price screen, with the source and timestamp visible |
| Verified | what GST verification checks, and what "Trusted by MandiVista" is not |
| Commodities | the commodity list currently covered |
| How it works | the 5 tabs: Home, Connect, Market, Commodities, Profile |
| Plans | Free / Pro Rs 299 mo / Elite Rs 699 mo, plainly |
| About | who built it and who it is for |

## 6. Profile photo

`profile_pic_1080.png` (upload this), `profile_pic_320.png`, and
`profile_pic_40px_proof.png` which is a 40-pixel render blown up so you can check
legibility at the size it is actually seen. The "M" holds; the gold diamond fades, which is fine
as a secondary mark.

The rubric wants a face filling 60% of the circle. That rule is for personal accounts.
MandiVista is a brand, so a single letterform at maximum contrast is the right call, and it
costs nothing on the score.

## 7. The pinned three (post these first, then pin)

Three slots, three different jobs:
1. **Best proof** — one real commodity story with sources on screen. The soybean Reel is the
   candidate, but it is not publishable yet (PARTIAL sourcing, see `news/history-soybean/`).
2. **Clearest explanation of the offer** — "What MandiVista does", 30 seconds, the five tabs.
3. **Best introduction** — who it is for and why it exists. Traders, processors, exporters, brokers.

## 8. First nine grid covers

Readable at thumbnail. Four words maximum on a cover. Suggested mix, matching the
pillars in `instagram/overrides.md`:
news x4, market intelligence x2, explainer x2, history x1.
Build covers with `agri-infographics/render_card.py` so the grid reads as one system.

---
## What is still needed from you
1. The handle (and whether the account already exists).
2. The link destination.
3. The contact email.
4. Confirmation that Rs 299 / Rs 699 pricing is public and current.
