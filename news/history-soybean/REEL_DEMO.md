# Sample Reel: Soybean history (DRAFT - awaiting human approval)
Status: PARTIAL sourcing (secondary snippets, primary series not yet pulled). **Do not publish** until C1-C4 are checked against primary sources and the current-market link (`impact.md` OPEN) is added.
Format 1080x1920, ~21 s, 150 wpm, VO only. Hook score 50.6 OK (hookscore.py). Beats clean (beats.py). Caption lint PASS except search-term WARN.
Provenance: 5 DATA_VIZ + 1 GENERATED_ILLUSTRATION (tagged 'Illustration', prompt only, NOT generated - needs cost approval). No authentic footage used; none claimed.

| # | time | provenance | visual | voiceover | on-screen | claim |
|---|---|---|---|---|---|---|
| 1 |  0.0- 2.8s | DATA_VIZ | Big number card: 1970 -> 10,000 t, source tag | "Reportedly, India grew 10,000 tonnes of soybean." | 1970: 10,000 t (as reported) | C2 |
| 2 |  2.8- 6.4s | DATA_VIZ | Zero-based bar: 1970 vs 2022-23 production (million t) | "By 2022-23, 14 million tonnes, according to one analysis." | 2022-23: 14 million t | C2 |
| 3 |  6.4- 9.2s | GENERATED_ILLUSTRATION | Illustrated soybean field-to-mill flow (stylised, not a real place) | "Per those figures, about 1,400 times more." | Illustration: field to mill | C2 |
| 4 |  9.2-13.2s | DATA_VIZ | Map-style card: MP ~57% of area | "Reports put Madhya Pradesh at 57 percent of the area." | MP: ~57% of area | C3 |
| 5 | 13.2-17.2s | DATA_VIZ | Timeline card: 1979 OILFED, SOPA (Indore) | "Records show SOPA and OILFED were set up in 1979." | 1979: SOPA, OILFED | C4 |
| 6 | 17.2-21.2s | DATA_VIZ | Source card with 'Attributed - sources being verified' tag | "Reported soybean figures. Sources on the last slide. Save this." | SOURCES | C2 |

Safe zone: keep text between y=230 and y=1440, clear right 230 px. Burn captions in.
Assets: `graphics/carousel_*.png` (1080x1350), `graphics/story_*.png` (1080x1920). Reel scene cards can be cut from `render_card.py` with `format: story`.
Caption: `caption.final.txt`. Script: `vo.final.txt`.
