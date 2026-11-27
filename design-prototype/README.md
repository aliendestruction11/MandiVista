# MandiVista visual prototype (isolated)

Static HTML/CSS prototype of the proposed design system (`../design-system/mandivista/`).

- **Not part of the app.** Lives outside `frontend/`, imports nothing from it except the brand fonts/logo files by relative path. No API calls, no Expo, no production code touched.
- **Representative data only** — all prices, names and businesses are invented samples for visual review.
- Screens: Home, Market, Commodities, Commodity Details, Connect, Profile, AI Market Analysis.

## Run
```bash
python3 design-prototype/build.py          # regenerates the HTML
open design-prototype/index.html           # or serve the folder: python3 -m http.server -d . 8000  → /design-prototype/
NODE_PATH=$(npm root -g) node design-prototype/screenshot.js   # screenshots/ at 390 + 430
```
`screenshots/<screen>-<width>.png` = full page; `-fold.png` = first viewport with the real sticky tab bar.
