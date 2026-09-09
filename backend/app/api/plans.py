"""Plans, entitlements and the 7-day Pro trial (PRD §68-§75).

Payment-gateway wiring is deliberately absent: a plan can only be activated by a real
payment once the gateway is connected, so `upgrade` reports what is missing instead of
granting entitlements the user has not paid for.
"""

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
from app.services.integrations import get_active_config

router = APIRouter(prefix="/plans", tags=["plans"])

PLAN_CATALOGUE = [
    {
        "key": "free",
        "name": "Free",
        "tagline": "Start discovering the market",
        "monthly": 0,
        "yearly": 0,
        "features": [
            "Market prices for every commodity",
            "Unlimited watchlist",
            "3 business contacts a day",
            "3 active price alerts",
            "Mutual contact counts",
        ],
        "limits": ["No full AI analysis", "No mutual contact identities"],
    },
    {
        "key": "pro",
        "name": "Pro",
        "tagline": "For traders who act on the market daily",
        "monthly": PLAN_PRICING["pro"]["monthly"],
        "yearly": PLAN_PRICING["pro"]["yearly"],
        "features": [
            "Unlimited business contacts",
            "See mutual contact identities",
            "Full AI market analysis",
            "Unlimited price alerts",
            "Full market reports",
        ],
        "limits": [],
    },
    {
        "key": "elite",
        "name": "Elite",
        "tagline": "For businesses that want to be found",
        "monthly": PLAN_PRICING["elite"]["monthly"],
        "yearly": PLAN_PRICING["elite"]["yearly"],
        "features": [
            "Everything in Pro",
            "Enhanced profile visibility",
            "Eligible for Trusted by MandiVista review",
            "Priority support",
        ],
        # Search relevance is never for sale (PRD §26).
        "limits": ["Visibility never overrides search relevance"],
    },
]


@router.get("")
async def list_plans(user: User = Depends(get_current_user)):
    db = get_db()
    sub = await get_or_create_subscription(db, user.id)
    ent = entitlements(sub)
    payments_enabled = bool(await get_active_config(db, "razorpay"))
    return {
        "current_plan": effective_plan(sub),
        "declared_plan": sub.plan,
        "billing_cycle": sub.billing_cycle,
        "trial_status": sub.trial_status,
        "trial_days_left": ent["trial_days_left"],
        "trial_expiry": sub.trial_expiry,
        "expiry_date": sub.expiry_date,
        "auto_renew": sub.auto_renew,
        "plans": PLAN_CATALOGUE,
        "trial_available": sub.trial_status == "eligible",
        "payments_enabled": payments_enabled,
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
            "Payments are not connected yet. Share your Razorpay or Stripe keys and Pro and Elite "
            "can be purchased in-app."
        ),
    )
