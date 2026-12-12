"""Notification centre (PRD §58, §59).

Rows are real account events: onboarding, triggered price alerts, mutual-contact matches
and market moves derived from stored observations. Nothing is invented for display.
"""

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from app.api.deps import get_current_user, to_object_id
from app.core.db import get_db
from app.models.entities import Notification, User
from app.services.market import snapshots_for, top_movers
from app.services.push import forget_token, save_token

router = APIRouter(prefix="/notifications", tags=["notifications"])

CATEGORY_TYPES = {
    "price_alerts": ["price_alert"],
    "market": ["market_update", "news"],
    "contacts": ["mutual_contact", "saved_trader"],
    "system": ["system", "welcome", "verification"],
}

ICONS = {
    "price_alert": "bell",
    "market_update": "trending-up",
    "news": "file-text",
    "mutual_contact": "users",
    "saved_trader": "bookmark",
    "verification": "shield",
    "welcome": "gift",
    "system": "info",
}


def _category_of(notif_type: str) -> str:
    for category, types in CATEGORY_TYPES.items():
        if notif_type in types:
            return category
    return "system"


def _bucket(created_at: datetime) -> str:
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)
    now = datetime.now(timezone.utc)
    today = now.date()
    day = created_at.date()
    if day == today:
        return "Today"
    if day == today - timedelta(days=1):
        return "Yesterday"
    return "Earlier"


async def _ensure_market_updates(db, user_id: str) -> None:
    """Give the notification centre real content: today's movers on watched commodities."""
    watch = await db.watchlist.find({"user_id": user_id}).to_list(500)
    if not watch:
        return
    since = datetime.now(timezone.utc) - timedelta(hours=20)
    existing = await db.notifications.count_documents(
        {"user_id": user_id, "notif_type": "market_update", "created_at": {"$gte": since}}
    )
    if existing:
        return

    watch_ids = {w["commodity_id"] for w in watch}
    snapshots = [s for s in await snapshots_for(db) if s["id"] in watch_ids and s["has_data"]]
    if not snapshots:
        return
    movers = top_movers(snapshots, limit=1)
    seen: set[str] = set()
    for group in ("gainers", "losers"):
        for item in movers[group]:
            if item["id"] in seen or not item.get("change_pct"):
                continue
            seen.add(item["id"])
            label = "up" if item["change_pct"] > 0 else "down"
            await db.notifications.insert_one(
                Notification(
                    user_id=user_id,
                    notif_type="market_update",
                    title="Market Update",
                    body=(
                        f"{item['name']} is {label} {abs(item['change_pct'])}% at "
                        f"₹{round(item['price']):,} / quintal in {item['market_name']}"
                    ),
                    commodity_id=item["id"],
                ).to_mongo()
            )


@router.get("")
async def list_notifications(
    category: str | None = Query(default=None),
    user: User = Depends(get_current_user),
):
    db = get_db()
    await _ensure_market_updates(db, user.id)

    docs = await db.notifications.find({"user_id": user.id}).sort("created_at", -1).to_list(200)

    counts = {"all": len(docs)}
    for key, types in CATEGORY_TYPES.items():
        counts[key] = len([d for d in docs if d.get("notif_type") in types])

    if category and category != "all":
        types = CATEGORY_TYPES.get(category, [])
        docs = [d for d in docs if d.get("notif_type") in types]

    groups: list[dict] = []
    for doc in docs:
        created = doc.get("created_at") or datetime.now(timezone.utc)
        bucket = _bucket(created)
        if not groups or groups[-1]["label"] != bucket:
            groups.append({"label": bucket, "items": []})
        groups[-1]["items"].append(
            {
                "id": str(doc["_id"]),
                "type": doc.get("notif_type"),
                "category": _category_of(doc.get("notif_type", "system")),
                "icon": ICONS.get(doc.get("notif_type", "system"), "bell"),
                "title": doc.get("title"),
                "body": doc.get("body"),
                "commodity_id": doc.get("commodity_id"),
                "read": bool(doc.get("read")),
                "created_at": created,
            }
        )

    return {
        "groups": groups,
        "counts": counts,
        "unread": len([d for d in docs if not d.get("read")]),
        "active_category": category or "all",
    }


@router.post("/{notification_id}/read")
async def mark_read(notification_id: str, user: User = Depends(get_current_user)):
    db = get_db()
    result = await db.notifications.update_one(
        {"_id": to_object_id(notification_id), "user_id": user.id},
        {"$set": {"read": True, "updated_at": datetime.now(timezone.utc)}},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Notification not found")
    return {"success": True}


@router.post("/read-all")
async def mark_all_read(user: User = Depends(get_current_user)):
    db = get_db()
    await db.notifications.update_many(
        {"user_id": user.id, "read": False},
        {"$set": {"read": True, "updated_at": datetime.now(timezone.utc)}},
    )
    return {"success": True}


class PushTokenIn(BaseModel):
    token: str = Field(min_length=8, max_length=256)
    platform: str | None = Field(default=None, max_length=16)


@router.post("/push-token")
async def register_push_token(payload: PushTokenIn, user: User = Depends(get_current_user)):
    """A device registers here after the user allows notifications on the phone."""
    db = get_db()
    await save_token(db, user.id, payload.token, payload.platform)
    return {"registered": True}


@router.delete("/push-token")
async def unregister_push_token(payload: PushTokenIn, user: User = Depends(get_current_user)):
    db = get_db()
    removed = await forget_token(db, payload.token)
    return {"removed": removed}
