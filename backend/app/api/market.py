"""Market tab, Commodity Market Page and Commodity AI Analysis (PRD §31-§40).

Every number is derived from stored `market_observations`. Where evidence is
insufficient the payload says so instead of inventing a value (PRD §40, §78, §92).
"""

import re
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import get_current_user, to_object_id
from app.core.db import get_db
from app.data.commodity_guide import VARIETIES
from app.models.entities import User
from app.services.ai import get_ai_provider
from app.services.sea import export_prices_for, futures_for
from app.services.market import (
    PUBLISHED_STATUSES,
    arrivals_change,
    commodity_snapshot,
    dominant_arrivals_unit,
    series_for,
    market_summary,
    news_rows,
    observations,
    snapshots_for,
    top_movers,
)

router = APIRouter(tags=["market"])

PERIOD_DAYS = {"7D": 7, "1M": 30, "3M": 90, "6M": 180, "1Y": 365, "ALL": 3650}


@router.get("/market")
async def market_home(user: User = Depends(get_current_user)):
    db = get_db()
    watch = await db.watchlist.find({"user_id": user.id}).to_list(500)
    watch_ids = [w["commodity_id"] for w in watch]

    all_snapshots = await snapshots_for(db)
    by_id = {s["id"]: s for s in all_snapshots}
    pulse = [by_id[cid] for cid in watch_ids if cid in by_id]

    movers = top_movers(all_snapshots, limit=1)
    summary = market_summary(pulse or all_snapshots)

    return {
        "pulse": pulse,
        "movers": movers,
        "summary": summary,
        "news": await news_rows(db),
        "last_updated": max(
            (s["last_updated"] for s in all_snapshots if s["last_updated"]), default=None
        ),
        "watchlist_empty": len(pulse) == 0,
    }


@router.get("/commodities/{commodity_id}/market")
async def commodity_market(
    commodity_id: str,
    period: str = Query(default="1M"),
    user: User = Depends(get_current_user),
):
    db = get_db()
    commodity = await db.commodities.find_one({"_id": to_object_id(commodity_id)})
    if not commodity:
        raise HTTPException(status_code=404, detail="Commodity not found")

    snapshot = await commodity_snapshot(db, commodity)
    days = PERIOD_DAYS.get(period.upper(), 30)

    docs = series_for(await observations(db, commodity_id, days=days), (commodity.get("encyclopedia") or {}).get("reference_market"), days)
    chart = [
        {
            "date": d["observed_on"],
            "price": d.get("modal_price"),
            "min_price": d.get("min_price"),
            "max_price": d.get("max_price"),
            "market_name": d.get("market_name"),
            "state": d.get("state"),
        }
        for d in docs
        if d.get("modal_price") is not None
    ]
    # Sacks and quintals on one line would not be a chart of anything, so only the
    # measure this commodity is most often reported in is plotted.
    chart_unit = dominant_arrivals_unit(docs)
    arrivals_chart = [
        {
            "date": d["observed_on"],
            "arrivals": d.get("arrivals"),
            "unit": d.get("arrivals_unit"),
            "market_name": d.get("market_name"),
            "state": d.get("state"),
        }
        for d in docs
        if d.get("arrivals") is not None and d.get("arrivals_unit") == chart_unit
    ]

    # Two views of the same history: one representative row per day for the price
    # figures, and every mandi row for the per-mandi table.
    raw = await observations(db, commodity_id, days=400)
    series = series_for(raw, (commodity.get("encyclopedia") or {}).get("reference_market"))
    prices = [d["modal_price"] for d in series if d.get("modal_price") is not None]
    latest = series[-1] if series else None
    # Today's arrivals, and the day before's, only if they were counted in the mandi's
    # own measure. A reading posted without a measure is left out rather than labelled
    # with one nobody stated — a sack is not a quintal — and the figure shown stays the
    # figure for that day rather than the newest one that happens to have a measure.
    def arrivals_on(row: Optional[dict]) -> Optional[float]:
        if not row or row.get("arrivals") is None:
            return None
        return row["arrivals"] if row.get("arrivals_unit") == chart_unit else None

    arrivals_today = arrivals_on(latest)
    arrivals_prev = arrivals_on(series[-2] if len(series) > 1 else None)

    # Per mandi: today's price beside yesterday's, so the table can show a change.
    by_market: dict[str, list[dict]] = {}
    for d in raw:
        name = d.get("market_name")
        if name and d.get("modal_price") is not None:
            by_market.setdefault(name, []).append(d)

    mandis: list[dict] = []
    for name, rows in by_market.items():
        rows.sort(key=lambda d: d.get("observed_on") or "")
        today_row = rows[-1]
        previous = rows[-2] if len(rows) > 1 else None
        change_pct = None
        if previous and previous.get("modal_price"):
            change_pct = round(
                (today_row["modal_price"] - previous["modal_price"]) / previous["modal_price"] * 100,
                2,
            )
        mandis.append(
            {
                "market_name": name,
                "state": today_row.get("state"),
                "price": today_row.get("modal_price"),
                "yesterday_price": previous.get("modal_price") if previous else None,
                "change_pct": change_pct,
                "arrivals": today_row.get("arrivals"),
                "arrivals_unit": today_row.get("arrivals_unit"),
                "min_price": today_row.get("min_price"),
                "max_price": today_row.get("max_price"),
                "direction": today_row.get("direction"),
                "observed_on": today_row.get("observed_on"),
            }
        )
    # Show the benchmark mandi first, then the markets that actually quote this commodity most
    # often. A long tail of one-off markets is noise, so the table stops at four.
    bench = (commodity.get("encyclopedia") or {}).get("reference_market")
    coverage = {name: len({d.get("observed_on") for d in rows}) for name, rows in by_market.items()}
    mandis.sort(key=lambda m: (m["market_name"] != bench, -coverage.get(m["market_name"], 0)))
    mandis = mandis[:4]
    # Grade-level quotes (Khoj lists them regularly for dals, wheat, chana...): newest day's most
    # regularly quoted variants per mandi, so a row can expand to show them.
    for m in mandis:
        vrows = await db.price_variants.find(
            {"commodity_slug": commodity.get("slug"), "market_name": m["market_name"]}
        ).sort("observed_on", -1).to_list(2500)
        if not vrows:
            continue
        variant_day = vrows[0]["observed_on"]
        freq: dict[str, int] = {}
        for v in vrows:
            freq[v["variant"]] = freq.get(v["variant"], 0) + 1
        todays = [v for v in vrows if v["observed_on"] == variant_day]
        todays.sort(key=lambda v: -freq[v["variant"]])
        grades = []
        for v in todays[:6]:
            prev = next((p for p in vrows if p["variant"] == v["variant"] and p["observed_on"] < variant_day), None)
            chg = round((v["modal_price"] - prev["modal_price"]) / prev["modal_price"] * 100, 2) if prev and prev["modal_price"] else None
            grades.append({"grade": v["variant"], "price": v["modal_price"], "min_price": v["min_price"],
                           "max_price": v["max_price"], "change_pct": chg})
        if len(grades) >= 2 and variant_day == m.get("observed_on"):
            m["grades"] = sorted(grades, key=lambda g: -g["price"])

    # Rate lists that name their grades ("Eagle", "Scooter", "Badami" for dhaniya) are not
    # Khoj lists, so they have no variant rows. Their grade labels are too noisy to show
    # as they stand ("HIGH", "LOW", "भाव", a futures month), so only a label that is one of
    # this commodity's own varieties — the ones the admin curates — becomes a grade price.
    names = [g["grade_name"] for g in await db.commodity_grades.find(
        {"commodity_id": commodity_id}).to_list(100)] or [v[0] for v in VARIETIES.get(commodity.get("slug", ""), [])]
    lowered = {n.lower(): n for n in names}
    for m in mandis:
        if m.get("grades") or not lowered:
            continue
        day = [d for d in by_market[m["market_name"]] if d.get("observed_on") == m.get("observed_on")]
        found: dict[str, dict] = {}
        for d in day:
            label = (d.get("grade") or "").lower().strip()
            hit = lowered.get(label) or next((n for k, n in lowered.items() if k and re.search(rf"\b{re.escape(k)}\b", label)), None)
            if hit and hit not in found and d.get("modal_price"):
                found[hit] = d
        if len(found) >= 2:
            m["grades"] = sorted(
                [{"grade": n, "price": d["modal_price"], "min_price": d.get("min_price"),
                  "max_price": d.get("max_price"), "change_pct": None} for n, d in found.items()],
                key=lambda g: -g["price"])

    # Stats describe the SELECTED period, which is what the screen labels them with.
    period_prices = [d["modal_price"] for d in docs if d.get("modal_price") is not None]
    period_change_pct = (
        round((period_prices[-1] - period_prices[0]) / period_prices[0] * 100, 2)
        if len(period_prices) > 1 and period_prices[0]
        else None
    )

    # sorted so an admin's ordering of the varieties is what the trader sees
    grades = await db.commodity_grades.find({"commodity_id": commodity_id}).sort("sort_order", 1).to_list(50)

    return {
        **snapshot,
        "description": commodity.get("description"),
        "in_watchlist": bool(
            await db.watchlist.find_one({"user_id": user.id, "commodity_id": commodity_id})
        ),
        "period": period.upper(),
        "available_periods": ["7D", "1M", "3M", "6M", "1Y", "ALL"],
        "chart": chart,
        "arrivals_chart": arrivals_chart,
        "stats": {
            "day_high": latest.get("max_price") if latest else None,
            "day_low": latest.get("min_price") if latest else None,
            "period_high": round(max(period_prices), 2) if period_prices else None,
            "period_low": round(min(period_prices), 2) if period_prices else None,
            "period_average": round(sum(period_prices) / len(period_prices), 2) if period_prices else None,
            "period_change_pct": period_change_pct,
            "prev_close": round(prices[-2], 2) if len(prices) > 1 else None,
            "observations": len(prices),
        },
        "arrivals": {
            # Today against yesterday only makes sense inside one measure, so both
            # figures come from the newest rows counted in the mandi's own measure.
            # A reading posted without a measure is skipped rather than labelled
            # with a measure nobody stated: a sack is not a quintal.
            "today": arrivals_today,
            "yesterday": arrivals_prev,
            "unit": chart_unit if arrivals_today is not None else None,
            "chart_unit": chart_unit,
        },
        "mandis": mandis,
        "export_prices": await export_prices_for(db, commodity.get("slug")),
        "futures": await futures_for(db, commodity.get("slug")),
        "price_unit": "ton" if commodity.get("category") == "meals" else "quintal",
        "grades": [
            {
                "id": str(g["_id"]),
                "grade_name": g["grade_name"],
                "description": g.get("description"),
                "colour": g.get("colour"),
                "commercial_use": g.get("commercial_use"),
                "photo_url": g.get("photo_url"),
            }
            for g in grades
        ],
        # Export data requires a licensed TRADESTAT/DGCI&S feed (PRD §36, §43).
        "export_snapshot": {"available": False, "reason": "Export data source not connected"},
        "summary": market_summary([snapshot]),
        "news": await news_rows(db, commodity_id, limit=6),
    }


@router.get("/commodities/{commodity_id}/analysis")
async def commodity_analysis(commodity_id: str, user: User = Depends(get_current_user)):
    """The automatic analysis, with the desk's own call laid over it while one is in force."""
    result = await _automatic_analysis(commodity_id, user)
    override = await db_active_override(get_db(), commodity_id)
    if override:
        result["outlook"] = {
            **result.get("outlook", {}),
            "direction": override["direction"],
            "manual": True,
            "basis": override.get("note") or "Set by the MandiVista desk from market information.",
            "as_of": override["set_at"].date().isoformat() if override.get("set_at") else None,
            "automatic_direction": result.get("outlook", {}).get("direction"),
        }
        result["available"] = True
    return result


async def db_active_override(db, commodity_id: str):
    """The desk's outlook for a commodity if one is set and has not run out."""
    doc = await db.outlook_overrides.find_one({"commodity_id": str(commodity_id)})
    if not doc:
        return None
    expires = doc.get("expires_at")
    if expires:
        if expires.tzinfo is None:
            expires = expires.replace(tzinfo=timezone.utc)
        if expires < datetime.now(timezone.utc):
            return None
    return doc


async def _automatic_analysis(commodity_id: str, user: User):
    """Factor-based analysis. Direction only — no fabricated target prices (PRD §37, §38)."""
    db = get_db()
    commodity = await db.commodities.find_one({"_id": to_object_id(commodity_id)})
    if not commodity:
        raise HTTPException(status_code=404, detail="Commodity not found")

    snapshot = await commodity_snapshot(db, commodity)
    # One representative row per day, newest first — the factor maths below indexes
    # from the latest day ([:5] = this week, [0] = today).
    full = list(
        reversed(
            series_for(
                await observations(db, commodity_id, days=400),
                (commodity.get("encyclopedia") or {}).get("reference_market"),
            )
        )
    )
    prices = [d["modal_price"] for d in full if d.get("modal_price") is not None]
    # Arrivals are compared on the day-ordered series, in one measure, by `arrivals_change`.

    if len(prices) < 20:
        return {
            **snapshot,
            "in_watchlist": bool(
                await db.watchlist.find_one({"user_id": user.id, "commodity_id": commodity_id})
            ),
            "available": False,
            "message": "Forecast unavailable — Insufficient data",
            "factors": [],
            "outlook": {"direction": "unavailable"},
            "watch_next": [],
        }

    avg_recent = sum(prices[:5]) / 5
    avg_medium = sum(prices[:20]) / 20
    price_pct = round((avg_recent - avg_medium) / avg_medium * 100, 2)
    hist_high = round(max(prices), 2)
    hist_low = round(min(prices), 2)
    position = round((prices[0] - hist_low) / (hist_high - hist_low) * 100) if hist_high > hist_low else 50

    supply = arrivals_change(list(reversed(full)))

    factors = [
        {
            "key": "price",
            "label": "Price momentum",
            "signal": "bullish" if price_pct > 0.75 else "bearish" if price_pct < -0.75 else "neutral",
            "detail": f"5-day average is {price_pct:+.2f}% against the 20-day average.",
            "evidence": {
                "5_day_average": round(avg_recent, 2),
                "20_day_average": round(avg_medium, 2),
            },
        },
        {
            "key": "position",
            "label": "Price position",
            "signal": "context",
            "detail": f"Trading {position}% of the way up the range seen in {len(prices)} days of readings.",
            "evidence": {"observed_high": hist_high, "observed_low": hist_low, "position_pct": position},
        },
    ]
    if supply.get("available"):
        pct = supply["change_pct"]
        measure = {"bags": "sacks", "quintal": "quintals", "ton": "tonnes"}[supply["unit"]]
        factors.append(
            {
                "key": "arrivals",
                "label": "Arrivals / Supply",
                "signal": "bullish" if pct < -5 else "bearish" if pct > 5 else "neutral",
                "detail": (
                    f"Arrivals over the last {supply['recent_days']} days are {pct:+.1f}% "
                    f"against the {supply['baseline_days']} days before them "
                    f"({supply['recent_average']:,} vs {supply['baseline_average']:,} {measure} a day)."
                ),
                "evidence": {
                    "recent_average": supply["recent_average"],
                    "baseline_average": supply["baseline_average"],
                    "unit": supply["unit"],
                    "as_of": supply["as_of"],
                },
            }
        )
    else:
        factors.append(
            {
                "key": "arrivals",
                "label": "Arrivals / Supply",
                "signal": "unavailable",
                "detail": supply.get("reason") or "No arrivals reported for this commodity yet.",
                "evidence": {},
            }
        )
    for key, label in (
        ("demand", "Domestic & export demand"),
        ("weather", "Weather"),
        ("policy", "Government & policy"),
    ):
        factors.append(
            {
                "key": key,
                "label": label,
                "signal": "unavailable",
                "detail": "Data source not connected yet.",
                "evidence": {},
            }
        )

    scored = [f for f in factors if f["signal"] in ("bullish", "bearish", "neutral")]
    bull = len([f for f in scored if f["signal"] == "bullish"])
    bear = len([f for f in scored if f["signal"] == "bearish"])
    direction = "bullish" if bull > bear else "bearish" if bear > bull else "neutral"
    voted = [f["label"] for f in scored]

    # Narrative commentary only when a super admin has activated an AI provider.
    ai_commentary = await (await get_ai_provider()).analyse_commodity(
        {
            "commodity": commodity["name"],
            "latest_price": snapshot.get("modal_price"),
            "unit": snapshot.get("unit"),
            "day_change_pct": snapshot.get("change_pct"),
            "five_day_average": round(avg_recent, 2),
            "twenty_day_average": round(avg_medium, 2),
            "observed_low": hist_low,
            "observed_high": hist_high,
            "factors": [{"label": f["label"], "signal": f["signal"], "detail": f["detail"]} for f in factors],
        }
    )

    return {
        **snapshot,
        "in_watchlist": bool(
            await db.watchlist.find_one({"user_id": user.id, "commodity_id": commodity_id})
        ),
        "available": True,
        "summary": market_summary([snapshot]),
        "ai_commentary": ai_commentary,
        "factors": factors,
        "outlook": {
            "direction": direction,
            "basis": (
                f"From {' and '.join(voted)} — {len(scored)} of {len(factors)} factors have "
                f"connected data. Price position is shown for context and does not vote."
            ),
            "as_of": snapshot.get("last_updated"),
            # Observed range only — never a fabricated target price (PRD §37).
            "observed_range": {"low": hist_low, "high": hist_high},
            "days_of_history": len(prices),
        },
        "watch_next": [
            {"key": "arrivals", "label": "Daily arrivals"},
            {"key": "export", "label": "Export demand"},
            {"key": "weather", "label": "Weather updates"},
            {"key": "global", "label": "Global prices"},
            {"key": "policy", "label": "Policy & market news"},
        ],
        "disclaimer": (
            "Analysis is generated from stored market observations and historical trends. "
            "For information only, not financial advice."
        ),
    }


@router.get("/commodities/{commodity_id}/mandis")
async def commodity_mandis(
    commodity_id: str,
    sort: str = Query(default="price", pattern="^(price|name|arrivals)$"),
    user: User = Depends(get_current_user),
):
    """Major Market Prices — every mandi reporting reviewed data for this commodity."""
    db = get_db()
    commodity = await db.commodities.find_one({"_id": to_object_id(commodity_id)})
    if not commodity:
        raise HTTPException(status_code=404, detail="Commodity not found")

    docs = (
        await db.market_observations.find(
            {"commodity_id": commodity_id, "validation_status": {"$in": PUBLISHED_STATUSES}}
        )
        .sort("observed_on", -1)
        .to_list(2000)
    )

    by_market: dict[str, list[dict]] = {}
    for doc in docs:
        by_market.setdefault(doc.get("market_name") or "Unknown", []).append(doc)

    rows = []
    for market, entries in by_market.items():
        latest = entries[0]
        previous = entries[1] if len(entries) > 1 else None
        price = latest.get("modal_price")
        prev_price = (previous or {}).get("modal_price")
        change = round(price - prev_price, 2) if price and prev_price else None
        rows.append(
            {
                "market_name": market,
                "state": latest.get("state"),
                "grade": latest.get("grade"),
                "price": price,
                "min_price": latest.get("min_price"),
                "max_price": latest.get("max_price"),
                "arrivals": latest.get("arrivals"),
                "arrivals_unit": latest.get("arrivals_unit"),
                "change": change,
                "change_pct": round(change / prev_price * 100, 2) if change and prev_price else None,
                "observed_on": latest.get("observed_on"),
                "observations": len(entries),
            }
        )

    if sort == "name":
        rows.sort(key=lambda r: r["market_name"])
    elif sort == "arrivals":
        rows.sort(key=lambda r: -(r["arrivals"] or 0))
    else:
        rows.sort(key=lambda r: -(r["price"] or 0))

    prices = [r["price"] for r in rows if r["price"]]
    return {
        "commodity": {"id": commodity_id, "name": commodity["name"], "slug": commodity["slug"],
                      "name_hi": commodity.get("name_hi"), "category": commodity.get("category")},
        "rows": rows,
        "summary": {
            "markets": len(rows),
            "highest": max(prices) if prices else None,
            "lowest": min(prices) if prices else None,
            "average": round(sum(prices) / len(prices), 2) if prices else None,
            "spread": round(max(prices) - min(prices), 2) if len(prices) > 1 else None,
        },
        "sort": sort,
        # Export volumes need a licensed TRADESTAT / DGCI&S / APEDA feed (PRD §36, §43).
        "export": {
            "available": False,
            "reason": "Export data source not connected",
            "hsn_heading": (commodity.get("encyclopedia") or {}).get("quick_facts", {}).get("hsn_heading"),
        },
    }
