"""Evaluating price alerts, for the screen that reads them and for the scheduler that pushes.

The same function serves both, so an alert can never be marked triggered by one path and
missed by the other. A notification row is always written; a push is sent only if the device
is registered and the user has not switched price alerts off.
"""

import logging
from datetime import datetime, timezone

from app.api.deps import to_object_id
from app.models.entities import Notification
from app.services.market import commodity_snapshot
from app.services.push import message_for, send, tokens_for

logger = logging.getLogger(__name__)


def _body(commodity_name: str, market: str | None, price: float) -> str:
    return (
        f"{commodity_name} in {market or 'the reference mandi'} "
        f"reached ₹{round(price):,} / quintal"
    )


async def evaluate_user(db, user_id: str, push: bool = False) -> int:
    """Flip active alerts whose target the latest observation has crossed."""
    now = datetime.now(timezone.utc)
    fired: list[tuple[str, str]] = []  # (title, body)

    async for doc in db.price_alerts.find({"user_id": user_id, "status": "active"}):
        commodity = await db.commodities.find_one({"_id": to_object_id(doc["commodity_id"])})
        if not commodity:
            continue
        snapshot = await commodity_snapshot(db, commodity)
        price = snapshot.get("price")
        if price is None:
            continue
        hit = price >= doc["threshold"] if doc["direction"] == "above" else price <= doc["threshold"]
        if not hit:
            continue
        await db.price_alerts.update_one(
            {"_id": doc["_id"]},
            {"$set": {"status": "triggered", "triggered_at": now, "updated_at": now}},
        )
        body = _body(commodity["name"], snapshot.get("market_name"), price)
        await db.notifications.insert_one(
            Notification(
                user_id=user_id,
                notif_type="price_alert",
                title="Price Alert Triggered",
                body=body,
                commodity_id=doc["commodity_id"],
            ).to_mongo()
        )
        fired.append(("Price Alert Triggered", body))

    if push and fired:
        await push_to_user(db, user_id, fired)
    return len(fired)


async def push_to_user(db, user_id: str, fired: list[tuple[str, str]]) -> int:
    """Send what just fired to this user's devices, unless they have turned alerts off."""
    prefs = await db.user_preferences.find_one({"user_id": user_id}) or {}
    if prefs.get("notify_price_alerts") is False:
        return 0
    tokens = (await tokens_for(db, [user_id])).get(user_id, [])
    if not tokens:
        return 0
    messages = [
        message_for(token, title, body, {"route": "/alerts"})
        for token in tokens
        for title, body in fired
    ]
    return await send(db, messages)


async def evaluate_all(db) -> dict:
    """Scheduled sweep: every user who has an active alert, pushing what fires."""
    user_ids = await db.price_alerts.distinct("user_id", {"status": "active"})
    triggered = 0
    for user_id in user_ids:
        try:
            triggered += await evaluate_user(db, user_id, push=True)
        except Exception as exc:  # one bad user must not stop the sweep
            logger.warning("Alert sweep failed for %s: %s", user_id, exc)
    return {"users": len(user_ids), "triggered": triggered}
