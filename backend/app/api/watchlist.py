"""Watchlist — unlimited for everyone, doubles as the notification set (PRD §60)."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import get_current_user, to_object_id
from app.core.db import get_db
from app.models.entities import AnalyticsEvent, User
from app.services.market import commodity_snapshot

router = APIRouter(prefix="/watchlist", tags=["watchlist"])


@router.get("")
async def list_watchlist(user: User = Depends(get_current_user)):
    db = get_db()
    docs = await db.watchlist.find({"user_id": user.id}).to_list(500)
    items = []
    for doc in docs:
        commodity = await db.commodities.find_one({"_id": to_object_id(doc["commodity_id"])})
        if commodity:
            items.append(await commodity_snapshot(db, commodity))
    return {"items": items}


@router.post("/{commodity_id}")
async def add(commodity_id: str, user: User = Depends(get_current_user)):
    db = get_db()
    commodity = await db.commodities.find_one({"_id": to_object_id(commodity_id)})
    if not commodity:
        raise HTTPException(status_code=404, detail="Commodity not found")
    now = datetime.now(timezone.utc)
    await db.watchlist.update_one(
        {"user_id": user.id, "commodity_id": commodity_id},
        {
            "$setOnInsert": {
                "user_id": user.id,
                "commodity_id": commodity_id,
                "created_at": now,
                "updated_at": now,
            }
        },
        upsert=True,
    )
    await db.analytics_events.insert_one(
        AnalyticsEvent(
            user_id=user.id, event="watchlist_added", props={"commodity": commodity["slug"]}
        ).to_mongo()
    )
    return {"success": True, "in_watchlist": True}


@router.delete("/{commodity_id}")
async def remove(commodity_id: str, user: User = Depends(get_current_user)):
    db = get_db()
    await db.watchlist.delete_one({"user_id": user.id, "commodity_id": commodity_id})
    return {"success": True, "in_watchlist": False}
