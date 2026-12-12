---
name: mandivista-reel-animation
description: Render a MandiVista Reel storyboard into an actual animated 1080x1920 MP4 with motion (count-ups, growing bars, filling rings, drawn timelines) and locally drawn flat-vector illustrations. Use when a Reel needs to be a video rather than static cards, or when an illustration is needed without a paid generation API.
---

# mandivista-reel-animation

Turns a storyboard into a real video. Local only: PIL draws the frames, ffmpeg/libx264 encodes.
No network, no paid API, nothing AI-generated. Illustrations are drawn in code as flat vector art.

```bash
python3 -I .claude/skills/mandivista-reel-animation/animate_reel.py <spec.json> <out.mp4>
```

Does **not** replace `agri-infographics` (static 1080x1350 carousel/story cards). That skill is unchanged; this one is for motion.

## Spec
```json
{"name":"...","scenes":[{"type":"countup","dur":2.8,"dark":true,"label":"...","value":10000,
  "suffix":" t","note":"...","caption":"burned-in on-screen text","source":"..."}]}
```
`dur` seconds · `dark` navy background (use for hook and source scenes so the frame changes) · `caption` burned-in, sound-off viewing · `source` printed on the frame.

| type | motion | fields |
|---|---|---|
| `countup` | number counts 0 -> value | label, value, suffix, note |
| `bars` | bars grow from zero, callout pops | title, unit, items `[[label,value]]`, callout, callout_note |
| `cartoon` | drawn flow: plants -> mill -> oil/meal, staggered entry, rising smoke | title, note |
| `percent` | ring fills, number counts | label, value, note |
| `timeline` | line draws, nodes pop in | title, items, note |
| `sources` | lines fade in, loop line pops | items, loop |

## Rules
- **Safe zone enforced**: content inside y 260..1400, x 80..850. The caption bar sits at y 1270 and the source/disclaimer lines at y 1352/1392, all inside it. (The static `render_card.py` puts its footer at y~1800, which Instagram's UI covers on a 1080x1920 frame - do not reuse that layout for Reels.)
- **Every illustration scene** carries a visible `ILLUSTRATION` tag and a `GENERATED_ILLUSTRATION`-equivalent label in the storyboard. Never draw a real event, person, place or document as if photographed.
- **Numbers come from the verified ledger.** A count-up animation makes a figure feel authoritative; only animate a figure that is sourced, and keep the attribution wording in the voiceover.
- Frame changes every beat (`beats.py` flags static beats over 4s). Alternate `dark` to force the change.
- **No audio track.** Voiceover is recorded by a human from `vo.final.txt`; no synthetic voice is added.
- Output is a **draft**. Human approval before publishing.

## Status
Working and tested on `news/history-soybean/reel_anim_spec.json` (21.2s, 636 frames, 6 scenes).
Known cosmetic limits: illustration occupies only the middle band so the lower third is sparse; the
soybean plants read as generic bushes; OIL/MEAL labels are small. Scene types are fixed - a new
visual needs a new renderer function.
