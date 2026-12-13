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
                "arrivals_unit": 1,
                "market_name": 1,
                "state": 1,
                "grade": 1,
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

    # One mandi can be quoted in sacks on one day and quintals on another. Mixing the two
    # would make the arrivals line meaningless, so the series keeps only the measure this
    # mandi reports most often and says which one it is.
    unit = dominant_arrivals_unit(d for rows in by_day.values() for d in rows)

    out = []
    for day in sorted(by_day):
        rows = by_day[day]
        same_unit = [r["arrivals"] for r in rows if r.get("arrivals") and r.get("arrivals_unit") == unit]
        out.append({
            "observed_on": day,
            "market_name": market,
            "state": rows[0].get("state"),
            "modal_price": round(statistics.median(r["modal_price"] for r in rows), 2),
            "min_price": min((r["min_price"] for r in rows if r.get("min_price")), default=None),
            "max_price": max((r["max_price"] for r in rows if r.get("max_price")), default=None),
            "arrivals": max(same_unit, default=None),
            "arrivals_unit": unit if same_unit else None,
        })
    return out


def dominant_arrivals_unit(docs) -> str | None:
    """The measure a set of observations reports arrivals in most often, if any does."""
    counts: dict[str, int] = {}
    for d in docs:
        unit = d.get("arrivals_unit")
        if unit and d.get("arrivals") is not None:
            counts[unit] = counts.get(unit, 0) + 1
    if not counts:
        return None
    return max(counts, key=lambda u: (counts[u], u))


#: An arrivals comparison needs enough readings on both sides of the window to mean
#: anything. Traders report arrivals far less often than prices, so these are low.
ARRIVALS_RECENT_DAYS = 7
ARRIVALS_BASELINE_DAYS = 30
ARRIVALS_MIN_RECENT = 2
ARRIVALS_MIN_BASELINE = 5


def arrivals_change(series: list[dict[str, Any]]) -> dict[str, Any]:
    """Compare the last week's arrivals with the month before it, in one measure.

    The series is one row per day, so the two windows are real calendar windows. The
    old code took "the last 5 readings" out of a list with the empty days removed,
    which on a commodity whose arrivals are quoted twice a month compared one season
    against another and called it today's supply.
    """
    rows = [r for r in series if r.get("arrivals") and r.get("observed_on")]
    unit = dominant_arrivals_unit(rows)
    if not unit:
        # Readings from before the measure was recorded, or messages that gave a figure
        # with no measure. A number whose measure is unknown cannot be compared.
        return {
            "available": False,
            "reason": "Arrivals here were posted without saying whether they were sacks, quintals or tonnes."
            if rows else "No arrivals reported for this commodity yet.",
        }
    rows = [r for r in rows if r.get("arrivals_unit") == unit]

    last_day = datetime.fromisoformat(rows[-1]["observed_on"]).date()
    recent_from = last_day - timedelta(days=ARRIVALS_RECENT_DAYS)
    base_from = last_day - timedelta(days=ARRIVALS_BASELINE_DAYS)

    def window(start, end):
        return [r["arrivals"] for r in rows
                if start < datetime.fromisoformat(r["observed_on"]).date() <= end]

    recent, baseline = window(recent_from, last_day), window(base_from, recent_from)
    if len(recent) < ARRIVALS_MIN_RECENT or len(baseline) < ARRIVALS_MIN_BASELINE:
        return {
            "available": False,
            "reason": "Arrivals are reported too rarely here to compare one week with the next.",
            "unit": unit,
            "readings": len(recent) + len(baseline),
        }
    recent_avg = sum(recent) / len(recent)
    base_avg = sum(baseline) / len(baseline)
    if not base_avg:
        return {"available": False, "reason": "No arrivals reported for this commodity yet."}
    return {
        "available": True,
        "unit": unit,
        "change_pct": round((recent_avg - base_avg) / base_avg * 100, 1),
        "recent_average": round(recent_avg),
        "baseline_average": round(base_avg),
        "recent_days": ARRIVALS_RECENT_DAYS,
        "baseline_days": ARRIVALS_BASELINE_DAYS,
        "as_of": rows[-1]["observed_on"],
    }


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
            "arrivals_unit": None,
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
        "arrivals_unit": latest.get("arrivals_unit"),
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
        if only.get("arrivals") and only.get("arrivals_unit"):
            measure = {"bags": "bags", "quintal": "quintals", "ton": "tonnes"}[only["arrivals_unit"]]
            body += f" Arrivals stand near {only['arrivals']:,.0f} {measure}."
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
    # No cross-commodity arrivals sentence here: one mandi reports sacks and the next
    # quintals, and averaging jeera's arrivals with wheat's says nothing either way.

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
