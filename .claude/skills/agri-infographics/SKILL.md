---
name: agri-infographics
description: Create MandiVista-branded infographics, stat cards and carousel slides (1080x1350) for commodity data using the local renderer. Use for price/arrival/duty/stock visuals, carousel slides and Story cards. Every graphic carries a source line.
---

# agri-infographics

Renderer: `python3 .claude/skills/agri-infographics/render_card.py spec.json out_dir/` (Pillow, no network, no paid API).

## Brand tokens (from `design_guidelines.json`)
Green `#0F6B3A`, gold `#D4A017`, navy `#0B1F3A`, surface `#F8FAFC`, up `#22A06B`, down `#EF4444`, muted `#64748B`. Font: Plus Jakarta Sans preferred (falls back to Inter/DejaVu if not installed — note the substitution in the report).

## Spec
```json
{"format":"feed","slides":[
 {"type":"cover","kicker":"POLICY","title":"...","subtitle":"..."},
 {"type":"stat","label":"...","value":"₹X /qtl","delta":"+2.1%","direction":"up","note":"..."},
 {"type":"bars","title":"...","unit":"lakh tonnes","items":[["2024-25",12.3],["2025-26",10.1]]},
 {"type":"bullets","title":"...","items":["...","..."]},
 {"type":"source","items":["Name — URL (retrieved YYYY-MM-DD)"]}]}
```
`format`: `feed` 1080x1350, `story` 1080x1920. Every slide gets footer "MandiVista · Market information, not investment advice" and any `source` text.

## Rules
- Numbers only from the verified ledger. Never "illustrative" numbers on a news graphic; mark any sample data `SAMPLE — NOT REAL` (test runs only).
- Bars start at zero; label units and period; one message per slide; ≥ 30px body text.
- Indian formatting: ₹, lakh/crore, quintal, MT.
- Final PNGs are drafts for human review.
