"""Commodities tab listing and the Commodity Encyclopedia (PRD §44-§53)."""

import re
from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import get_current_user, to_object_id
from app.core.db import get_db
from app.data.commodity_about import ABOUT
from app.data.commodity_guide import GUIDE, STORAGE_BY_CATEGORY, VARIETIES
from app.services.guide_format import parse_specs, parse_uses, parse_varieties
from app.models.entities import User
from app.services.market import commodity_snapshot, snapshots_for

router = APIRouter(prefix="/commodities", tags=["commodities"])

CATEGORY_LABELS = {
    "spices": "Spices",
    "oilseeds": "Oilseeds",
    "pulses": "Pulses",
    "grains": "Grains",
    "oils": "Edible Oils",
    "meals": "Oilmeal & DOC",
    "cotton": "Others",
}


@router.get("")
async def list_commodities(
    category: str | None = Query(default=None),
    q: str | None = Query(default=None),
    user: User = Depends(get_current_user),
):
    db = get_db()
    snapshots = await snapshots_for(db)

    watch_docs = await db.watchlist.find({"user_id": user.id}).to_list(500)
    watch_ids = {d["commodity_id"] for d in watch_docs}

    items = snapshots
    if category and category != "all":
        items = [s for s in items if s["category"] == category]
    if q:
        term = q.strip().lower()
        if term:
            items = [
                s
                for s in items
                if term in s["name"].lower()
                or term in (s.get("name_hi") or "")
                or term in s["slug"].replace("-", " ")
            ]

    counts: dict[str, int] = {}
    for snapshot in snapshots:
        counts[snapshot["category"]] = counts.get(snapshot["category"], 0) + 1

    def decorate(rows: list[dict]) -> list[dict]:
        return [{**row, "in_watchlist": row["id"] in watch_ids} for row in rows]

    return {
        "watchlist": decorate([s for s in snapshots if s["id"] in watch_ids]),
        "items": decorate(sorted(items, key=lambda s: s["name"])),
        "categories": [{"key": "all", "label": "All", "count": len(snapshots)}]
        + [
            {"key": key, "label": CATEGORY_LABELS.get(key, key.title()), "count": counts[key]}
            for key in sorted(counts)
        ],
        "active_category": category or "all",
        "total": len(snapshots),
    }


@router.get("/{commodity_id}/encyclopedia")
async def commodity_encyclopedia(commodity_id: str, user: User = Depends(get_current_user)):
    db = get_db()
    commodity = await db.commodities.find_one({"_id": to_object_id(commodity_id)})
    if not commodity:
        raise HTTPException(status_code=404, detail="Commodity not found")

    enc = commodity.get("encyclopedia", {})
    snapshot = await commodity_snapshot(db, commodity)
    # sorted so an admin's ordering of the varieties is what the trader sees
    grades = await db.commodity_grades.find({"commodity_id": commodity_id}).sort("sort_order", 1).to_list(50)
    news_count = await db.market_news.count_documents({"commodity_ids": commodity_id})
    # Seeded grades (coriander) win; otherwise fall back to the general variety guide.
    slug = commodity.get("slug", "")
    photos = {p["key"]: p.get("photo_url") async for p in db.variety_photos.find({"key": {"$regex": f"^{re.escape(slug)}::"}})}
    varieties = [
        {"name": g["grade_name"], "qualifier": None, "description": g.get("description"), "use": g.get("commercial_use")}
        for g in grades
    ] or [
        {"name": n, "qualifier": None, "description": d, "use": u}
        for n, d, u in VARIETIES.get(slug, [])
    ]
    g = GUIDE.get(slug)
    written = ABOUT.get(slug, {})  # written copy for commodities the seeded encyclopedia misses
    # Seed codes are shown as their own chip groups, never mixed into the trade grades.
    guide_grades, cultivar_groups = parse_varieties(g) if g else ([], [])
    if not varieties:  # curated trade grades win; the uploaded guide fills the gaps
        varieties = guide_grades
    for v in varieties:
        v["photo_url"] = photos.get(f"{slug}::{v['name'].strip().lower()}")

    return {
        **snapshot,
        "in_watchlist": bool(
            await db.watchlist.find_one({"user_id": user.id, "commodity_id": commodity_id})
        ),
        "botanical_name": enc.get("botanical_name") or written.get("botanical_name"),
        "family": enc.get("family") or written.get("family"),
        "origin": enc.get("origin"),
        "type": enc.get("type"),
        "major_producers": enc.get("major_producers", []),
        "about": enc.get("about") or written.get("about") or commodity.get("description"),
        "highlights": enc.get("highlights", []),
        "quick_facts": enc.get("quick_facts", {}),
        "cultivation": enc.get("cultivation", {}),
        "uses": enc.get("uses") or (parse_uses(g) if g else []),
        "grades": [
            {
                "id": str(g["_id"]),
                "grade_name": g["grade_name"],
                "description": g.get("description"),
                "colour": g.get("colour"),
                "characteristics": g.get("characteristics", []),
                "commercial_use": g.get("commercial_use"),
                "quality_parameters": g.get("quality_parameters", {}),
                "photo_url": g.get("photo_url"),
            }
            for g in grades
        ],
        # Sections that need a licensed source stay explicitly unavailable (PRD §40).
        "trade_export": {
            "hsn_heading": enc.get("quick_facts", {}).get("hsn_heading"),
            "available": False,
            "reason": "Export volume data source not connected",
        },
        "nutrition": {
            "available": False,
            "reason": "Nutrition data source not connected",
        },
        "varieties": varieties,
        "cultivar_groups": cultivar_groups,
        "storage": (g or {}).get("storage_handling") or STORAGE_BY_CATEGORY.get(commodity.get("category", ""), []),
        "reference": _reference(g),
        "news_count": news_count,
        "has_encyclopedia": bool(enc.get("about")),
    }


def _reference(g: dict | None) -> dict | None:
    """Trade reference from the uploaded guide: shares carry their own basis and confidence."""
    if not g:
        return None
    return {
        "local_name": g.get("local_name"),
        "hs_code": g.get("hs_code"),
        "futures": g.get("futures"),
        "benchmark_markets": g.get("benchmark_markets", []),
        "grade_specs": parse_specs(g),
        "producing_regions": g.get("producing_regions"),
        "top_states": g.get("top_states", []),
        "top_states_basis": g.get("top_states_basis"),
        "top_states_confidence": g.get("top_states_confidence"),
        "top_countries": g.get("top_countries", []),
        "top_countries_basis": g.get("top_countries_basis"),
        "top_countries_confidence": g.get("top_countries_confidence"),
        "calendar": g.get("crop_calendar", {}),
    }
