# Home Dashboard — page overrides

> Overrides `../MASTER.md` only where listed. Everything else follows MASTER.
> Status: PROPOSED — awaiting approval.

## Overrides
- **Hero:** Market Pulse card is the single gradient surface (radius 20). Contains headline (h2 white), 4 stat tiles (watchlist up/down, key updates, market positive %), and a "View Market" ghost-on-green link.
- **Order:** header → Market Pulse → Market Snapshot carousel (watchlist only) → Market Summary → Top Gainers/Losers → Explore Commodities.
- **Snapshot card:** 156w, shows price, delta pill, **arrivals caption** (PRD §28 requires it) and sparkline; peek next card 28px.
- **Movers:** PRD §27 says 1 gainer + 1 loser; reference showed 3 each. Prototype uses a 2-row compact list (3+3) pending your decision — card styling is identical either way.
- **Important Updates:** dedicated 2–3 row list (PRD §30) shown as Insight cards; flagged as open decision.
- Why override: Home is the only screen with a hero gradient + carousel; everything else is Master.
