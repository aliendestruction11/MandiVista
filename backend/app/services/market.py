"""Market analytics computed from the normalized `market_observations` collection.

Everything here is DERIVED from stored observations — no value is ever invented
(PRD §78, §92). When there is not enough history the payload says so instead of
guessing.
"""

# Only reviewed data is trader-facing: pending admin review never reaches the app (PRD §65).
PUBLISHED_STATUSES = ["auto_validated", "admin_approved"]

from datetime import datetime, timedelta, timezone
from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import to_object_id

SPARKLINE_POINTS = 24
HISTORY_DAYS = 45
#: Rough ceiling on how many mandis report one commodity on a single day. Used only to
#: size the fetch window so that HISTORY_DAYS distinct days are actually covered.
MARKETS_PER_DAY_CAP = 40


async def observations(
    db: AsyncIOMotorDatabase, commodity_id: str, days: int = HISTORY_DAYS
) -> list[dict[str, Any]]:
    """Recent published observations for a commodity, oldest first, every mandi included."""
    window = min(days * MARKETS_PER_DAY_CAP, 30000)
    cursor = (
        db.market_observations.find(
            {"commodity_id": commodity_id, "validation_status": {"$in": PUBLISHED_STATUSES}},
            {
                "observed_on": 1,
                "modal_price": 1,
                "min_price": 1,
                "max_price": 1,
                "arrivals": 1,
                "market_name": 1,
                "state": 1,
            },
        )
        .sort("observed_on", -1)
        .limit(window)
    )
    docs = await cursor.to_list(window)
    return list(reversed(docs))


def daily_series(
    docs: list[dict[str, Any]], preferred_market: str | None = None, days: int | None = None
) -> list[dict[str, Any]]:
    """Collapse multi-mandi observations down to one representative row per day.

    Several mandis report the same commodity on the same day. Left interleaved, two
    consecutive points can come from different mandis, which makes the day change and
    the chart line meaningless. Prefer the commodity's reference mandi so the series
    stays consistent; where it did not report, fall back to the busiest mandi that day.
    """
    by_day: dict[str, dict[str, Any]] = {}
    for doc in docs:
        day = doc.get("observed_on")
        if not day or doc.get("modal_price") is None:
            continue
        current = by_day.get(day)
        if current is None:
            by_day[day] = doc
            continue
        if preferred_market:
            if doc.get("market_name") == preferred_market:
                by_day[day] = doc
                continue
            if current.get("market_name") == preferred_market:
                continue
        if (doc.get("arrivals") or 0) > (current.get("arrivals") or 0):
            by_day[day] = doc
    series = [by_day[day] for day in sorted(by_day)]
    return series[-days:] if days else series


def top_markets(
    docs: list[dict[str, Any]], preferred_market: str | None = None, limit: int = 2
) -> list[dict[str, Any]]:
    """What the same commodity fetched in the busiest mandis on the most recent day.

    The reference mandi leads the list because the headline price is taken from it —
    if a different mandi came first, the big number would not match the first row.
    """
    if not docs:
        return []
    latest_day = max(d["observed_on"] for d in docs if d.get("observed_on"))
    rows = [
        d
        for d in docs
        if d.get("observed_on") == latest_day
        and d.get("modal_price") is not None
        and d.get("market_name")
    ]
    rows.sort(key=lambda d: (d.get("market_name") != preferred_market, -(d.get("arrivals") or 0)))
    out: list[dict[str, Any]] = []
    seen: set[str] = set()
    for row in rows:
        name = row["market_name"]
        if name in seen:
            continue
        seen.add(name)
        out.append(
            {
                "market_name": name,
                "state": row.get("state"),
                "price": round(row["modal_price"], 2),
                "arrivals": row.get("arrivals"),
            }
        )
        if len(out) >= limit:
            break
    return out


def pick_benchmark(docs: list[dict[str, Any]], reference_market: str | None, window_days: int = 90) -> str | None:
    """The one mandi whose own price history represents the commodity.

    The mandi that reported on the most days recently (the reference mandi wins ties and
    near-ties). Mixing mandis day to day makes the daily change meaningless.
    """
    if not docs:
        return None
    last = max(d["observed_on"] for d in docs if d.get("observed_on"))
    cutoff = (datetime.fromisoformat(last) - timedelta(days=window_days)).date().isoformat()
    days: dict[str, set[str]] = {}
    for d in docs:
        if d.get("observed_on") and d["observed_on"] >= cutoff and d.get("modal_price") is not None:
            days.setdefault(d.get("market_name") or "", set()).add(d["observed_on"])
    if not days:
        return None
    # A pinned benchmark mandi wins as soon as it has a usable history of its own, even if it
    # has not quoted in the last few days; swapping to another mandi makes the change meaningless.
    if reference_market in days and len(days[reference_market]) >= 3:
        return reference_market
    best = max(days, key=lambda m: len(days[m]))
    if len(days[best]) < 3:
        return None
    return best


def benchmark_daily(docs: list[dict[str, Any]], market: str) -> list[dict[str, Any]]:
    """One row per day for a single mandi: median across that day's grades/lines."""
    import statistics

    by_day: dict[str, list[dict[str, Any]]] = {}
    for d in docs:
        if d.get("market_name") == market and d.get("observed_on") and d.get("modal_price") is not None:
            by_day.setdefault(d["observed_on"], []).append(d)
    out = []
    for day in sorted(by_day):
        rows = by_day[day]
        out.append({
            "observed_on": day,
            "market_name": market,
            "state": rows[0].get("state"),
            "modal_price": round(statistics.median(r["modal_price"] for r in rows), 2),
            "min_price": min((r["min_price"] for r in rows if r.get("min_price")), default=None),
            "max_price": max((r["max_price"] for r in rows if r.get("max_price")), default=None),
            "arrivals": max((r["arrivals"] for r in rows if r.get("arrivals")), default=None),
        })
    return out


def series_for(raw: list[dict[str, Any]], reference_market: str | None, days: int | None = None) -> list[dict[str, Any]]:
    bench = pick_benchmark(raw, reference_market)
    if bench:
        series = benchmark_daily(raw, bench)
        if len(series) >= 2:
            return series[-days:] if days else series
    return daily_series(raw, reference_market, days)


def _trend(prices: list[float]) -> str:
    """Deterministic short-vs-medium momentum signal. Not the AI forecast engine."""
    if len(prices) < 12:
        return "unavailable"
    short = sum(prices[-5:]) / 5
    medium = sum(prices[-20:]) / len(prices[-20:])
    if medium == 0:
        return "unavailable"
    delta = (short - medium) / medium * 100
    if delta >= 0.75:
        return "bullish"
    if delta <= -0.75:
        return "bearish"
    return "neutral"


async def commodity_snapshot(db: AsyncIOMotorDatabase, commodity: dict) -> dict[str, Any]:
    commodity_id = str(commodity["_id"])
    raw = await observations(db, commodity_id)
    reference_market = (commodity.get("encyclopedia") or {}).get("reference_market")
    docs = series_for(raw, reference_market, HISTORY_DAYS)
    prices = [d["modal_price"] for d in docs if d.get("modal_price") is not None]

    base = {
        "id": commodity_id,
        "slug": commodity["slug"],
        "name": commodity["name"],
        "name_hi": commodity.get("name_hi"),
        "category": commodity["category"],
        "photo_url": commodity.get("photo_url"),
        "reference_market": (commodity.get("encyclopedia") or {}).get("reference_market"),
        "reference_state": (commodity.get("encyclopedia") or {}).get("reference_state"),
    }

    if not prices:
        return {
            **base,
            "has_data": False,
            "price": None,
            "change": None,
            "change_pct": None,
            "arrivals": None,
            "sparkline": [],
            "trend": "unavailable",
            "last_updated": None,
            "top_markets": [],
        }

    latest = docs[-1]
    price = prices[-1]
    previous = prices[-2] if len(prices) > 1 else price
    change = round(price - previous, 2)
    change_pct = round((change / previous * 100) if previous else 0, 2)
    pinned = pick_benchmark(raw, reference_market)
    if not pinned or len(benchmark_daily(raw, pinned)) < 2:
        # No single mandi to follow: consecutive points come from different mandis, so a
        # "change" between them is not a market move. Show the price, not a made-up change.
        change, change_pct = None, None

    step = max(1, len(prices) // SPARKLINE_POINTS)
    sparkline = [round(p, 2) for p in prices[::step]][-SPARKLINE_POINTS:]

    return {
        **base,
        "has_data": True,
        "price": round(price, 2),
        "change": change,
        "change_pct": change_pct,
        "arrivals": latest.get("arrivals"),
        "market_name": latest.get("market_name"),
        "sparkline": sparkline,
        "trend": _trend(prices),
        "last_updated": latest.get("observed_on"),
        # The same good priced across the busiest reporting mandis.
        "top_markets": top_markets(raw, reference_market),
    }


async def snapshots_for(
    db: AsyncIOMotorDatabase, commodity_ids: list[str] | None = None
) -> list[dict[str, Any]]:
    query: dict[str, Any] = {"publication_status": "published"}
    if commodity_ids is not None:
        if not commodity_ids:
            return []
        query["_id"] = {"$in": [to_object_id(cid) for cid in commodity_ids]}
    docs = await db.commodities.find(query).to_list(200)
    out = [await commodity_snapshot(db, doc) for doc in docs]
    return out


def top_movers(snapshots: list[dict[str, Any]], limit: int = 3) -> dict[str, list[dict]]:
    # Only fresh, like-for-like moves: quoted within 5 days of the newest price, and a one-day move
    # beyond 15% is far more likely a bad line than a real market move.
    dates = [s["last_updated"] for s in snapshots if s.get("last_updated")]
    newest = max(dates) if dates else None
    def fresh(s: dict) -> bool:
        if not newest or not s.get("last_updated"):
            return False
        return (datetime.fromisoformat(newest) - datetime.fromisoformat(s["last_updated"])).days <= 5
    tradeable = [s for s in snapshots if s["has_data"] and s["change_pct"] is not None and abs(s["change_pct"]) <= 15 and fresh(s)]
    gainers = sorted(tradeable, key=lambda s: -s["change_pct"])[:limit]
    losers = sorted(tradeable, key=lambda s: s["change_pct"])[:limit]
    return {"gainers": gainers, "losers": [l for l in losers if l["change_pct"] < 0]}


def market_summary(snapshots: list[dict[str, Any]]) -> dict[str, Any]:
    """Plain-language summary assembled strictly from observed numbers.

    Replaced by the LLM-authored MandiVista summary once an AI provider key is set.
    """
    tradeable = [s for s in snapshots if s["has_data"] and s["change_pct"] is not None]
    if not tradeable:
        return {
            "available": False,
            "headline": "Market data unavailable",
            "body": "We do not have enough validated observations to summarise the market yet.",
            "generated_at": datetime.now(timezone.utc),
            "source": "observations",
        }

    # A single commodity needs its own sentence: with one row, "firmest" and "weakest"
    # are the same commodity, which reads as both leading the gains and under pressure.
    if len(tradeable) == 1:
        only = tradeable[0]
        pct = only["change_pct"]
        direction = "firmer" if pct > 0 else "softer" if pct < 0 else "unchanged"
        body = (
            f"{only['name']} is {direction} at ₹{only['price']:,.0f} ({pct:+.2f}%)"
            f"{' in ' + only['market_name'] if only.get('market_name') else ''}."
        )
        if only.get("arrivals"):
            body += f" Arrivals stand near {only['arrivals']:,.0f} bags."
        return {
            "available": True,
            "headline": f"{only['name']} is {direction} today",
            "body": body,
            "generated_at": datetime.now(timezone.utc),
            "source": "observations",
        }

    up = [s for s in tradeable if s["change_pct"] > 0]
    down = [s for s in tradeable if s["change_pct"] < 0]
    firmest = max(tradeable, key=lambda s: s["change_pct"])
    weakest = min(tradeable, key=lambda s: s["change_pct"])

    if len(up) > len(down):
        headline = "Markets are mostly firm today"
    elif len(down) > len(up):
        headline = "Markets are mostly soft today"
    else:
        headline = "Markets are mixed today"

    parts = [
        f"{firmest['name']} leads the gains at ₹{firmest['price']:,.0f} "
        f"({firmest['change_pct']:+.2f}%)."
    ]
    if weakest["change_pct"] < 0:
        parts.append(
            f"{weakest['name']} is under pressure at ₹{weakest['price']:,.0f} "
            f"({weakest['change_pct']:+.2f}%)."
        )
    arrivals = [s for s in tradeable if s.get("arrivals")]
    if arrivals:
        avg = sum(s["arrivals"] for s in arrivals) / len(arrivals)
        parts.append(f"Average arrivals across tracked mandis stand near {avg:,.0f} bags.")

    return {
        "available": True,
        "headline": headline,
        "body": " ".join(parts),
        "generated_at": datetime.now(timezone.utc),
        "source": "observations",
    }


async def news_rows(
    db: AsyncIOMotorDatabase, commodity_id: str | None = None, limit: int = 8
) -> list[dict[str, Any]]:
    """Market news cards. Shared by Home, Market and the news list so one change
    to the card shape reaches every screen that renders it."""
    query = {} if commodity_id is None else {"commodity_ids": commodity_id}
    # Limit on the cursor, not just in to_list(): the cursor limit is what the server
    # actually enforces, and it is explicit about intent.
    docs = await db.market_news.find(query).sort("published_at", -1).limit(limit).to_list(limit)
    return [
        {
            "id": str(d["_id"]),
            "headline": d["headline"],
            "headline_hi": d.get("headline_hi"),
            "summary": d.get("summary"),
            "summary_hi": d.get("summary_hi"),
            "category": d.get("category"),
            "source_name": d.get("source_name"),
            "image_url": d.get("image_url"),
            "views": d.get("views") or 0,
            "published_at": d.get("published_at"),
        }
        for d in docs
    ]
