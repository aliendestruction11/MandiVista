"""Market analytics computed from the normalized `market_observations` collection.

Everything here is DERIVED from stored observations — no value is ever invented
(PRD §78, §92). When there is not enough history the payload says so instead of
guessing.
"""

# Only reviewed data is trader-facing: pending admin review never reaches the app (PRD §65).
PUBLISHED_STATUSES = ["auto_validated", "admin_approved"]

from datetime import datetime, timezone
from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import to_object_id

SPARKLINE_POINTS = 24
HISTORY_DAYS = 45


async def _series(db: AsyncIOMotorDatabase, commodity_id: str) -> list[dict[str, Any]]:
    cursor = (
        db.market_observations.find(
            {"commodity_id": commodity_id, "validation_status": {"$in": PUBLISHED_STATUSES}},
            {"observed_on": 1, "modal_price": 1, "arrivals": 1, "market_name": 1, "state": 1},
        )
        .sort("observed_on", -1)
        .limit(HISTORY_DAYS)
    )
    docs = await cursor.to_list(HISTORY_DAYS)
    return list(reversed(docs))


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
    docs = await _series(db, commodity_id)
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
        }

    latest = docs[-1]
    price = prices[-1]
    previous = prices[-2] if len(prices) > 1 else price
    change = round(price - previous, 2)
    change_pct = round((change / previous * 100) if previous else 0, 2)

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
    tradeable = [s for s in snapshots if s["has_data"] and s["change_pct"] is not None]
    gainers = sorted(tradeable, key=lambda s: -s["change_pct"])[:limit]
    losers = sorted(tradeable, key=lambda s: s["change_pct"])[:limit]
    return {"gainers": gainers, "losers": [l for l in losers if l["change_pct"] < 0]}


def market_summary(snapshots: list[dict[str, Any]]) -> dict[str, Any]:
    """Plain-language summary assembled strictly from observed numbers.

    Replaced by the LLM-authored MandiVista summary once an AI provider key is set.
    """
    tradeable = [s for s in snapshots if s["has_data"]]
    if not tradeable:
        return {
            "available": False,
            "headline": "Market data unavailable",
            "body": "We do not have enough validated observations to summarise the market yet.",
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
