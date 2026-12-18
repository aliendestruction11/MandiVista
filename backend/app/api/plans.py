"""Plans, entitlements and the 7-day Pro trial (PRD §68-§75).

Payment-gateway wiring is deliberately absent: a plan can only be activated by a real
payment once the gateway is connected, so `upgrade` reports what is missing instead of
granting entitlements the user has not paid for.
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models.entities import User
from app.services.entitlements import (
    PLAN_PRICING,
    effective_plan,
    entitlements,
    get_or_create_subscription,
    start_pro_trial,
)
from app.api.payments_google import obfuscated_account_id, refresh_play_subscription
from app.services.integrations import get_active_config
from app.services.pricing import get_pricing, quote
from pydantic import BaseModel

router = APIRouter(prefix="/plans", tags=["plans"])


def _play_expiry_lapsed(sub) -> bool:
    """Whether a Play-backed plan looks finished and so is worth re-checking with Google."""
    if not sub.play_purchase_token or not sub.expiry_date:
        return True
    expiry = sub.expiry_date
    if not expiry.tzinfo:
        expiry = expiry.replace(tzinfo=timezone.utc)
    return expiry <= datetime.now(timezone.utc)

PLAN_CATALOGUE = [
    {
        "key": "free",
        "name": "Free Forever",
        "tagline": "Start discovering the market",
        "monthly": 0,
        "yearly": 0,
        "features": [
            "Create business profile",
            "Basic business directory",
            "Basic commodity prices",
            "Limited business discovery",
            "Limited market information",
        ],
        "limits": ["Masked premium information"],
    },
    {
        "key": "pro",
        "name": "MandiVista Pro",
        "tagline": "Everything available here",
        "monthly": PLAN_PRICING["pro"]["monthly"],  # overwritten from the database in list_plans
        "yearly": PLAN_PRICING["pro"]["yearly"],
        "features": [
            "Full contact details for every business",
            "Unlimited business contacts",
            "See who your mutual contacts are",
            "Full AI market analysis and price outlook",
            "Unlimited price alerts",
            "Enhanced profile visibility",
            "Eligible for Trusted by MandiVista review",
        ],
        # Search relevance is never for sale (PRD §26).
        "limits": ["Visibility never overrides search relevance"],
    },
]


@router.get("")
async def list_plans(user: User = Depends(get_current_user)):
    db = get_db()
    sub = await get_or_create_subscription(db, user.id)
    # Google renews a Play subscription without telling us, so a Play-backed plan that
    # looks finished is checked with Google before the trader is shown as Free.
    if sub.play_purchase_token and _play_expiry_lapsed(sub):
        if await refresh_play_subscription(db, user.id):
            sub = await get_or_create_subscription(db, user.id)
    ent = entitlements(sub)
    payments_enabled = bool(await get_active_config(db, "razorpay"))
    play = await get_active_config(db, "google_play")
    pricing = await get_pricing(db)
    quotes = {c: await quote(db, c) for c in ("monthly", "yearly")}
    catalogue = [
        {**p, "monthly": pricing["monthly"], "yearly": pricing["yearly"],
         "offer_monthly": quotes["monthly"], "offer_yearly": quotes["yearly"]} if p["key"] == "pro" else p
        for p in PLAN_CATALOGUE
    ]
    return {
        "trial_days": pricing["trial_days"],
        "current_plan": effective_plan(sub),
        "declared_plan": sub.plan,
        "billing_cycle": sub.billing_cycle,
        "trial_status": sub.trial_status,
        "trial_days_left": ent["trial_days_left"],
        "trial_expiry": sub.trial_expiry,
        "expiry_date": sub.expiry_date,
        "auto_renew": sub.auto_renew,
        "plans": catalogue,
        "trial_available": sub.trial_status == "eligible" and pricing["trial_days"] > 0,
        "payments_enabled": payments_enabled,
        # What the Android app needs to start a Play purchase. The product IDs come
        # from Play Console through the admin panel so the app never hardcodes them.
        "play": {
            "enabled": bool(play),
            "product_monthly": (play or {}).get("product_monthly") or "",
            "product_yearly": (play or {}).get("product_yearly") or "",
            "account_id": obfuscated_account_id(user.id) if play else "",
        },
        "payments_note": (
            "Pay securely through Razorpay. Your plan starts the moment Razorpay confirms the payment."
            if payments_enabled
            else "Online payment is not switched on yet, so plans cannot be purchased in-app."
        ),
    }


@router.post("/trial")
async def start_trial(user: User = Depends(get_current_user)):
    db = get_db()
    sub = await get_or_create_subscription(db, user.id)
    started, message = await start_pro_trial(db, sub)
    if not started:
        raise HTTPException(status_code=409, detail=message)
    fresh = await get_or_create_subscription(db, user.id)
    return {"success": True, "message": message, "entitlements": entitlements(fresh)}


@router.post("/upgrade")
async def upgrade(user: User = Depends(get_current_user)):
    raise HTTPException(
        status_code=503,
        detail=(
            "Payments are not connected yet. Share your Razorpay keys and Pro "
            "can be purchased in-app."
        ),
    )


class QuoteIn(BaseModel):
    cycle: str
    code: str | None = None


@router.post("/quote")
async def price_quote(payload: QuoteIn, user: User = Depends(get_current_user)):
    """Price after any offer or the typed coupon code. The server is the only place this is worked out."""
    if payload.cycle not in ("monthly", "yearly"):
        raise HTTPException(status_code=422, detail="Unknown billing cycle")
    return await quote(get_db(), payload.cycle, payload.code)
