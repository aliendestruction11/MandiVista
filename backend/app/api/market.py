"""Market tab, Commodity Market Page and Commodity AI Analysis (PRD §31-§40).

Every number is derived from stored `market_observations`. Where evidence is
insufficient the payload says so instead of inventing a value (PRD §40, §78, §92).
"""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import get_current_user, to_object_id
from app.core.db import get_db
from app.models.entities import User
from app.services.ai import get_ai_provider
from app.services.sea import export_prices_for, futures_for
from app.services.market import (
    PUBLISHED_STATUSES,
    commodity_snapshot,
    daily_series,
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

    lead = pulse[0] if pulse else next((s for s in all_snapshots if s["has_data"]), None)
    insights = None
    if lead:
        series = lead["sparkline"]
        window = series[-7:] if len(series) >= 7 else series
        pct = (
            round((window[-1] - window[0]) / window[0] * 100, 2)
            if len(window) > 1 and window[0]
            else None
        )
        # One row per day: several mandis report the same commodity daily, so the two
        # newest raw rows can both be today.
        recent = daily_series(await observations(db, lead["id"], days=3))
        yesterday = recent[-2].get("arrivals") if len(recent) > 1 else None
        arrivals_pct = (
            round((lead["arrivals"] - yesterday) / yesterday * 100, 1)
            if yesterday and lead["arrivals"]
            else None
        )
        insights = {
            "commodity": {"id": lead["id"], "name": lead["name"], "name_hi": lead.get("name_hi"), "slug": lead["slug"]},
            "price_trend_pct": pct,
            "price_trend_series": window,
            "arrivals_today": lead["arrivals"],
            "arrivals_yesterday": yesterday,
            "arrivals_change_pct": arrivals_pct,
            "market_name": lead.get("market_name"),
            "outlook": lead["trend"],
        }

    return {
        "pulse": pulse,
        "movers": movers,
        "summary": summary,
        "insights": insights,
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
    arrivals_chart = [
        {
            "date": d["observed_on"],
            "arrivals": d.get("arrivals"),
            "market_name": d.get("market_name"),
            "state": d.get("state"),
        }
        for d in docs
        if d.get("arrivals") is not None
    ]

    # Two views of the same history: one representative row per day for the price
    # figures, and every mandi row for the per-mandi table.
    raw = await observations(db, commodity_id, days=400)
    series = series_for(raw, (commodity.get("encyclopedia") or {}).get("reference_market"))
    prices = [d["modal_price"] for d in series if d.get("modal_price") is not None]
    latest = series[-1] if series else None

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

    # Stats describe the SELECTED period, which is what the screen labels them with.
    period_prices = [d["modal_price"] for d in docs if d.get("modal_price") is not None]
    period_change_pct = (
        round((period_prices[-1] - period_prices[0]) / period_prices[0] * 100, 2)
        if len(period_prices) > 1 and period_prices[0]
        else None
    )

    grades = await db.commodity_grades.find({"commodity_id": commodity_id}).to_list(20)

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
            "today": latest.get("arrivals") if latest else None,
            "yesterday": series[-2].get("arrivals") if len(series) > 1 else None,
            "unit": "bags",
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
    arrivals = [d["arrivals"] for d in full if d.get("arrivals") is not None]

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

    arrivals_pct = None
    if len(arrivals) > 20:
        a_recent = sum(arrivals[:5]) / 5
        a_medium = sum(arrivals[:20]) / 20
        arrivals_pct = round((a_recent - a_medium) / a_medium * 100, 1)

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
            "signal": "bullish" if position > 66 else "bearish" if position < 33 else "neutral",
            "detail": f"Trading {position}% of the way up the observed range.",
            "evidence": {"observed_high": hist_high, "observed_low": hist_low},
        },
    ]
    if arrivals_pct is not None:
        factors.append(
            {
                "key": "arrivals",
                "label": "Arrivals / Supply",
                "signal": "bullish" if arrivals_pct < -5 else "bearish" if arrivals_pct > 5 else "neutral",
                "detail": f"Recent arrivals are {arrivals_pct:+.1f}% against the 20-day average.",
                "evidence": {
                    "recent_average_bags": round(sum(arrivals[:5]) / 5),
                    "benchmark_bags": round(sum(arrivals[:20]) / 20),
                },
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
            "basis": f"{len(scored)} of {len(factors)} factors have connected data.",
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
