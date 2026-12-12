"""Price alerts (PRD §60, §61). Free accounts get 3 active alerts, paid plans unlimited.

Alerts are evaluated against stored market observations whenever the list is read and again
on a schedule, which is what sends the push. Either way a triggered alert reflects a real
observed price crossing the target — nothing is faked.
"""

from datetime import datetime, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.api.deps import get_current_user, to_object_id
from app.core.db import get_db
from app.models.entities import PriceAlert, User
from app.services.alerts import evaluate_user
from app.services.entitlements import effective_plan, get_or_create_subscription
from app.services.market import commodity_snapshot

router = APIRouter(prefix="/alerts", tags=["alerts"])

FREE_ACTIVE_ALERT_LIMIT = 3


class AlertIn(BaseModel):
    commodity_id: str
    direction: Literal["above", "below"]
    threshold: float = Field(gt=0)
    market_name: Optional[str] = None
    grade: Optional[str] = None


class AlertPatch(BaseModel):
    direction: Optional[Literal["above", "below"]] = None
    threshold: Optional[float] = Field(default=None, gt=0)
    status: Optional[Literal["active", "paused"]] = None


async def _limit_for(db, user_id: str) -> Optional[int]:
    sub = await get_or_create_subscription(db, user_id)
    return None if effective_plan(sub) != "free" else FREE_ACTIVE_ALERT_LIMIT


async def _card(db, doc: dict) -> dict:
    commodity = await db.commodities.find_one({"_id": to_object_id(doc["commodity_id"])})
    snapshot = await commodity_snapshot(db, commodity) if commodity else {}
    return {
        "id": str(doc["_id"]),
        "commodity_id": doc["commodity_id"],
        "commodity_name": snapshot.get("name"),
        "commodity_slug": snapshot.get("slug"),
        "category": snapshot.get("category"),
        "photo_url": snapshot.get("photo_url"),
        "market_name": doc.get("market_name") or snapshot.get("market_name"),
        "grade": doc.get("grade"),
        "direction": doc["direction"],
        "threshold": doc["threshold"],
        "status": doc["status"],
        "current_price": snapshot.get("price"),
        "change": snapshot.get("change"),
        "change_pct": snapshot.get("change_pct"),
        "created_at": doc.get("created_at"),
        "triggered_at": doc.get("triggered_at"),
    }


@router.get("")
async def list_alerts(user: User = Depends(get_current_user)):
    db = get_db()
    just_triggered = await evaluate_user(db, user.id)
    docs = await db.price_alerts.find({"user_id": user.id}).sort("created_at", -1).to_list(200)
    cards = [await _card(db, d) for d in docs]
    limit = await _limit_for(db, user.id)
    active = [c for c in cards if c["status"] == "active"]
    return {
        "active": active,
        "triggered": [c for c in cards if c["status"] == "triggered"],
        "paused": [c for c in cards if c["status"] == "paused"],
        "counts": {
            "active": len(active),
            "triggered": len([c for c in cards if c["status"] == "triggered"]),
            "paused": len([c for c in cards if c["status"] == "paused"]),
        },
        "limit": limit,
        "remaining": None if limit is None else max(0, limit - len(active)),
        "just_triggered": just_triggered,
    }


@router.post("")
async def create_alert(payload: AlertIn, user: User = Depends(get_current_user)):
    db = get_db()
    commodity = await db.commodities.find_one({"_id": to_object_id(payload.commodity_id)})
    if not commodity:
        raise HTTPException(status_code=404, detail="Commodity not found")

    limit = await _limit_for(db, user.id)
    if limit is not None:
        active = await db.price_alerts.count_documents({"user_id": user.id, "status": "active"})
        if active >= limit:
            raise HTTPException(
                status_code=403,
                detail=f"Free plan allows {limit} active alerts. Upgrade to Pro for unlimited alerts.",
            )

    duplicate = await db.price_alerts.find_one(
        {
            "user_id": user.id,
            "commodity_id": payload.commodity_id,
            "direction": payload.direction,
            "threshold": payload.threshold,
            "status": {"$in": ["active", "paused"]},
        }
    )
    if duplicate:
        raise HTTPException(status_code=409, detail="You already have this alert")

    alert = PriceAlert(
        user_id=user.id,
        commodity_id=payload.commodity_id,
        market_name=payload.market_name,
        grade=payload.grade,
        direction=payload.direction,
        threshold=payload.threshold,
    )
    result = await db.price_alerts.insert_one(alert.to_mongo())
    doc = await db.price_alerts.find_one({"_id": result.inserted_id})
    return {"success": True, "alert": await _card(db, doc)}


@router.patch("/{alert_id}")
async def update_alert(alert_id: str, payload: AlertPatch, user: User = Depends(get_current_user)):
    db = get_db()
    doc = await db.price_alerts.find_one({"_id": to_object_id(alert_id), "user_id": user.id})
    if not doc:
        raise HTTPException(status_code=404, detail="Alert not found")

    updates = payload.model_dump(exclude_unset=True)
    if updates.get("status") == "active" and doc["status"] != "active":
        limit = await _limit_for(db, user.id)
        if limit is not None:
            active = await db.price_alerts.count_documents({"user_id": user.id, "status": "active"})
            if active >= limit:
                raise HTTPException(
                    status_code=403,
                    detail=f"Free plan allows {limit} active alerts. Pause another alert first.",
                )
    if updates:
        if "threshold" in updates or "direction" in updates:
            updates.setdefault("status", "active")
            updates["triggered_at"] = None
        updates["updated_at"] = datetime.now(timezone.utc)
        await db.price_alerts.update_one({"_id": doc["_id"]}, {"$set": updates})

    fresh = await db.price_alerts.find_one({"_id": doc["_id"]})
    return {"success": True, "alert": await _card(db, fresh)}


@router.delete("/{alert_id}")
async def delete_alert(alert_id: str, user: User = Depends(get_current_user)):
    db = get_db()
    result = await db.price_alerts.delete_one({"_id": to_object_id(alert_id), "user_id": user.id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Alert not found")
    return {"success": True}
