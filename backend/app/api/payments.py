"""Razorpay subscription payments.

Entitlements are granted only after Razorpay itself confirms the payment — either
through a signature-verified callback or a signature-verified webhook. A returning
browser, a redirect, or the client saying "done" is never enough.

Keys come from Admin → Integrations at request time, so rotating them needs no
deploy and nothing is read from the environment.
"""

import hashlib
import hmac
import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Literal, Optional

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel, Field

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models.entities import Notification, User
from app.services.entitlements import PLAN_PRICING, get_or_create_subscription
from app.services.integrations import get_active_config
from app.services.pricing import quote

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/payments", tags=["payments"])

RAZORPAY_API = "https://api.razorpay.com/v1"
# Razorpay works in paise.
CYCLE_DAYS = {"monthly": 31, "yearly": 366}


async def razorpay_credentials() -> dict[str, Any]:
    config = await get_active_config(get_db(), "razorpay")
    if not config:
        raise HTTPException(
            status_code=503,
            detail="Online payment is not switched on yet. Please try again shortly.",
        )
    return config


async def razorpay_request(method: str, path: str, config: dict[str, Any], **kwargs) -> dict:
    async with httpx.AsyncClient(timeout=25) as client:
        response = await client.request(
            method, RAZORPAY_API + path, auth=(config["key_id"], config["key_secret"]), **kwargs
        )
    if response.status_code >= 400:
        logger.error("razorpay %s %s -> %s %s", method, path, response.status_code, response.text[:300])
        raise HTTPException(status_code=502, detail="Razorpay could not start this payment")
    return response.json()


# ---------------------------------------------------------------- plans
async def ensure_plan(db, config: dict[str, Any], plan: str, cycle: str, amount: int) -> str:
    """Razorpay plans are created once per mode and reused."""
    mode = config.get("mode", "test")
    existing = await db.razorpay_plans.find_one({"mode": mode, "plan": plan, "cycle": cycle, "amount": amount})
    # Only reuse a cached plan that still carries the current price: when pricing
    # changes, a stale row would keep charging the old amount.
    if existing and existing.get("amount") == amount:
        return existing["razorpay_plan_id"]
    created = await razorpay_request(
        "POST",
        "/plans",
        config,
        json={
            "period": cycle,
            "interval": 1,
            "item": {
                "name": f"MandiVista {plan.title()} {cycle}",
                "amount": amount,
                "currency": "INR",
            },
            "notes": {"plan": plan, "cycle": cycle},
        },
    )
    await db.razorpay_plans.update_one(
        {"mode": mode, "plan": plan, "cycle": cycle, "amount": amount},
        {"$set": {"razorpay_plan_id": created["id"], "amount": amount, "created_at": datetime.now(timezone.utc)}},
        upsert=True,
    )
    return created["id"]


class SubscribeIn(BaseModel):
    plan: Literal["pro"]
    cycle: Literal["monthly", "yearly"]
    coupon: str | None = None


@router.post("/subscribe")
async def subscribe(payload: SubscribeIn, user: User = Depends(get_current_user)):
    """Create a Razorpay subscription and hand back its hosted checkout link."""
    db = get_db()
    config = await razorpay_credentials()
    priced = await quote(db, payload.cycle, payload.coupon)
    if priced["error"]:
        raise HTTPException(status_code=422, detail=priced["error"])
    amount = priced["final_price"] * 100  # paise; worked out here, never taken from the app
    plan_id = await ensure_plan(db, config, payload.plan, payload.cycle, amount)

    checkout_id = uuid.uuid4().hex
    created = await razorpay_request(
        "POST",
        "/subscriptions",
        config,
        json={
            "plan_id": plan_id,
            "total_count": 12 if payload.cycle == "monthly" else 5,
            "quantity": 1,
            "customer_notify": 1,
            "notes": {"user_id": user.id, "checkout_id": checkout_id},
        },
    )

    await db.payment_checkouts.insert_one(
        {
            "checkout_id": checkout_id,
            "user_id": user.id,
            "plan": payload.plan,
            "cycle": payload.cycle,
            "amount": amount,
            "offer_id": priced["offer"]["id"] if priced["offer"] else None,
            "mode": config.get("mode", "test"),
            "subscription_id": created["id"],
            "status": "created",
            "entitled": False,
            "created_at": datetime.now(timezone.utc),
        }
    )
    # The offer's use is counted when the payment actually goes through (see _grant),
    # not here: an abandoned checkout must not eat one of a coupon's limited uses.
    return {
        "checkout_id": checkout_id,
        "subscription_id": created["id"],
        "checkout_url": created.get("short_url"),
        "amount": amount / 100,
        "mode": config.get("mode", "test"),
    }


@router.get("/status/{checkout_id}")
async def checkout_status(checkout_id: str, user: User = Depends(get_current_user)):
    db = get_db()
    row = await db.payment_checkouts.find_one({"checkout_id": checkout_id, "user_id": user.id})
    if not row:
        raise HTTPException(status_code=404, detail="Payment not found")
    return {
        "status": row["status"],
        "entitled": bool(row.get("entitled")),
        "plan": row["plan"],
        "cycle": row["cycle"],
    }


class CallbackIn(BaseModel):
    razorpay_payment_id: str = Field(max_length=80)
    razorpay_subscription_id: str = Field(max_length=80)
    razorpay_signature: str = Field(max_length=200)


@router.post("/callback/{checkout_id}")
async def callback(checkout_id: str, payload: CallbackIn, user: User = Depends(get_current_user)):
    """Verify what Razorpay's checkout returned, then grant the plan."""
    db = get_db()
    row = await db.payment_checkouts.find_one({"checkout_id": checkout_id, "user_id": user.id})
    if not row or row["subscription_id"] != payload.razorpay_subscription_id:
        raise HTTPException(status_code=400, detail="Payment does not match this account")

    config = await razorpay_credentials()
    message = f"{payload.razorpay_payment_id}|{payload.razorpay_subscription_id}".encode()
    expected = hmac.new(config["key_secret"].encode(), message, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, payload.razorpay_signature):
        raise HTTPException(status_code=400, detail="Payment signature did not verify")

    await _grant(db, row, "authenticated", payment_id=payload.razorpay_payment_id)
    return {"success": True, "plan": row["plan"], "cycle": row["cycle"]}


ACTIVE_EVENTS = {"subscription.authenticated", "subscription.activated", "subscription.charged"}
ENDED_EVENTS = {"subscription.halted", "subscription.cancelled", "subscription.completed"}


@router.post("/webhook")
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: Optional[str] = Header(default=None),
    x_razorpay_event_id: Optional[str] = Header(default=None),
):
    """Razorpay's authoritative notification. Verified against the raw body."""
    raw = await request.body()
    db = get_db()
    config = await get_active_config(db, "razorpay")
    secret = (config or {}).get("webhook_secret")
    if not secret:
        raise HTTPException(status_code=503, detail="Webhook secret is not configured")
    if not x_razorpay_signature:
        raise HTTPException(status_code=400, detail="Missing signature")

    expected = hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, x_razorpay_signature):
        raise HTTPException(status_code=400, detail="Invalid webhook signature")

    event_id = x_razorpay_event_id or hashlib.sha256(raw).hexdigest()
    if await db.processed_webhooks.find_one({"_id": event_id}):
        return {"received": True, "duplicate": True}

    event = await request.json()
    event_type = event.get("event", "")
    entity = ((event.get("payload") or {}).get("subscription") or {}).get("entity") or {}
    subscription_id = entity.get("id")

    if subscription_id:
        row = await db.payment_checkouts.find_one({"subscription_id": subscription_id})
        if row:
            if event_type in ACTIVE_EVENTS:
                await _grant(db, row, event_type)
            elif event_type in ENDED_EVENTS:
                await db.payment_checkouts.update_one(
                    {"_id": row["_id"]},
                    {"$set": {"status": event_type, "entitled": False, "updated_at": datetime.now(timezone.utc)}},
                )

    await db.processed_webhooks.insert_one(
        {"_id": event_id, "event": event_type, "received_at": datetime.now(timezone.utc)}
    )
    return {"received": True}


async def _grant(db, row: dict, status: str, payment_id: Optional[str] = None) -> None:
    """Idempotently put the paid plan on the account."""
    now = datetime.now(timezone.utc)
    expiry = now + timedelta(days=CYCLE_DAYS[row["cycle"]])

    update: dict[str, Any] = {"status": status, "entitled": True, "updated_at": now}
    if payment_id:
        update["razorpay_payment_id"] = payment_id
    await db.payment_checkouts.update_one({"_id": row["_id"]}, {"$set": update})

    # Count the coupon once, on the first successful grant. Razorpay sends
    # authenticated, activated and charged for the same subscription.
    if row.get("offer_id") and not row.get("offer_counted"):
        from bson import ObjectId

        counted = await db.payment_checkouts.update_one(
            {"_id": row["_id"], "offer_counted": {"$ne": True}}, {"$set": {"offer_counted": True}}
        )
        if counted.modified_count:
            await db.offers.update_one({"_id": ObjectId(row["offer_id"])}, {"$inc": {"used": 1}})

    sub = await get_or_create_subscription(db, row["user_id"])
    await db.subscriptions.update_one(
        {"user_id": row["user_id"]},
        {
            "$set": {
                "plan": row["plan"],
                "billing_cycle": row["cycle"],
                "start_date": now,
                "expiry_date": expiry,
                "auto_renew": True,
                "payment_reference": row["subscription_id"],
                "trial_status": "used" if sub.trial_status == "active" else sub.trial_status,
                "updated_at": now,
            }
        },
    )
    await db.notifications.insert_one(
        Notification(
            user_id=row["user_id"],
            notif_type="subscription_update",
            title=f"{row['plan'].title()} plan active",
            body=f"Your {row['plan'].title()} {row['cycle']} plan is active until {expiry.date().isoformat()}.",
        ).to_mongo()
    )
