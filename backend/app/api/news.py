"""Market News list, News Detail and news bookmarks (PRD §32-§34).

News rows carry `is_sample` while the preview build runs on desk copy rather than a
licensed feed; the client surfaces that instead of passing it off as live wire copy.
"""

import re
from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import get_current_user, to_object_id
from app.core.db import get_db
from app.models.entities import User
from app.services.market import commodity_snapshot

router = APIRouter(prefix="/news", tags=["news"])

CATEGORIES = ["Top News", "Spices", "Pulses", "Oilseeds", "Grains", "Others"]


def _card(doc: dict, bookmarked: set[str]) -> dict:
    return {
        "id": str(doc["_id"]),
        "headline": doc["headline"],
        "headline_hi": doc.get("headline_hi"),
        "summary": doc.get("summary"),
        "summary_hi": doc.get("summary_hi"),
        "category": doc.get("category"),
        "is_top": bool(doc.get("is_top")),
        "is_sample": bool(doc.get("is_sample")),
        "source_name": doc.get("source_name"),
        "image_url": doc.get("image_url"),
        "views": doc.get("views") or 0,
        "published_at": doc.get("published_at"),
        "commodity_ids": doc.get("commodity_ids", []),
        "bookmarked": str(doc["_id"]) in bookmarked,
    }


async def _bookmarked_ids(db, user_id: str) -> set[str]:
    docs = await db.saved_news.find({"user_id": user_id}).to_list(500)
    return {d["news_id"] for d in docs}


@router.get("")
async def list_news(
    category: str | None = Query(default=None),
    q: str | None = Query(default=None),
    commodity_id: str | None = Query(default=None),
    limit: int = Query(default=30, le=60),
    user: User = Depends(get_current_user),
):
    db = get_db()
    query: dict = {}
    if category and category != "All News":
        if category == "Top News":
            query["is_top"] = True
        else:
            query["category"] = category
    if commodity_id:
        query["commodity_ids"] = commodity_id
    if q:
        # Escaped: a news search is plain text, not a pattern a user can
        # use to make the database do expensive work.
        term = re.escape(q.strip()[:80])
        if term:
            query["$or"] = [
                {"headline": {"$regex": term, "$options": "i"}},
                {"summary": {"$regex": term, "$options": "i"}},
                {"body": {"$regex": term, "$options": "i"}},
            ]

    docs = await db.market_news.find(query).sort("published_at", -1).to_list(limit)
    bookmarked = await _bookmarked_ids(db, user.id)

    counts = {}
    for name in CATEGORIES:
        counts[name] = await db.market_news.count_documents(
            {"is_top": True} if name == "Top News" else {"category": name}
        )

    return {
        "items": [_card(d, bookmarked) for d in docs],
        "categories": [{"label": "All News", "count": await db.market_news.count_documents({})}]
        + [{"label": name, "count": counts[name]} for name in CATEGORIES if counts[name]],
        "active_category": category or "All News",
        "query": q,
    }


@router.get("/saved")
async def saved_news(user: User = Depends(get_current_user)):
    db = get_db()
    saved = await db.saved_news.find({"user_id": user.id}).sort("created_at", -1).to_list(200)
    ids = [to_object_id(s["news_id"]) for s in saved]
    docs = await db.market_news.find({"_id": {"$in": ids}}).sort("published_at", -1).to_list(200)
    bookmarked = {s["news_id"] for s in saved}
    return {"items": [_card(d, bookmarked) for d in docs]}


@router.get("/{news_id}")
async def news_detail(news_id: str, user: User = Depends(get_current_user)):
    db = get_db()
    doc = await db.market_news.find_one({"_id": to_object_id(news_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="News item not found")

    # One real view per open. The figure starts at zero and only ever reflects
    # articles actually opened — nothing is seeded to make the app look busier.
    await db.market_news.update_one({"_id": doc["_id"]}, {"$inc": {"views": 1}})
    doc["views"] = (doc.get("views") or 0) + 1

    bookmarked = await _bookmarked_ids(db, user.id)
    commodity_ids = doc.get("commodity_ids", [])
    related_commodities = []
    for cid in commodity_ids:
        commodity = await db.commodities.find_one({"_id": to_object_id(cid)})
        if commodity:
            related_commodities.append(await commodity_snapshot(db, commodity))

    related_query: dict = {"_id": {"$ne": doc["_id"]}}
    if commodity_ids:
        related_query["$or"] = [
            {"commodity_ids": {"$in": commodity_ids}},
            {"category": doc.get("category")},
        ]
    else:
        related_query["category"] = doc.get("category")
    related_docs = await db.market_news.find(related_query).sort("published_at", -1).to_list(4)

    body = doc.get("body") or ""
    body_hi = doc.get("body_hi") or ""
    return {
        **_card(doc, bookmarked),
        "paragraphs": [p for p in body.split("\n\n") if p.strip()],
        "paragraphs_hi": [p for p in body_hi.split("\n\n") if p.strip()],
        "takeaways": doc.get("takeaways", []),
        "takeaways_hi": doc.get("takeaways_hi", []),
        "related_commodities": related_commodities,
        "related_news": [_card(d, bookmarked) for d in related_docs],
    }


@router.post("/{news_id}/bookmark")
async def add_bookmark(news_id: str, user: User = Depends(get_current_user)):
    db = get_db()
    if not await db.market_news.find_one({"_id": to_object_id(news_id)}):
        raise HTTPException(status_code=404, detail="News item not found")
    await db.saved_news.update_one(
        {"user_id": user.id, "news_id": news_id},
        {"$setOnInsert": {"user_id": user.id, "news_id": news_id}},
        upsert=True,
    )
    return {"success": True, "bookmarked": True}


@router.delete("/{news_id}/bookmark")
async def remove_bookmark(news_id: str, user: User = Depends(get_current_user)):
    db = get_db()
    await db.saved_news.delete_one({"user_id": user.id, "news_id": news_id})
    return {"success": True, "bookmarked": False}
