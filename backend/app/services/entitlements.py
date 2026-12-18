"""Server-side subscription entitlements (PRD §71, §75).

Nothing here trusts the client. The frontend receives a resolved capability map
purely for rendering; every gated action re-checks on the server.
"""

from datetime import datetime, timedelta, timezone
from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.config import settings
from app.models.entities import Subscription

PLAN_PRICING = {
    "pro": {"monthly": 59, "yearly": 599},
}

FEATURES = {
    "free": {
        "daily_business_contacts": settings.FREE_DAILY_CONTACT_LIMIT,
        "mutual_contact_identities": False,
        "full_market_ai": False,
        "price_forecast": False,
        "full_market_reports": False,
        "enhanced_visibility": False,
        "trusted_eligible": False,
    },
    # Pro is the single paid tier: it carries everything Elite used to.
    "pro": {
        "daily_business_contacts": None,
        "mutual_contact_identities": True,
        "full_market_ai": True,
        "price_forecast": True,
        "full_market_reports": True,
        "enhanced_visibility": True,
        "trusted_eligible": True,
    },
}

#: Plans that no longer exist, mapped onto the tier that replaced them. Keeps any
#: document written before the Elite tier was dropped readable instead of crashing.
LEGACY_PLANS = {"elite": "pro"}


def normalise_plan(plan: str | None) -> str:
    """Resolve a stored plan name onto a tier that still exists."""
    value = plan or "free"
    value = LEGACY_PLANS.get(value, value)
    return value if value in FEATURES else "free"


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _aware(value: datetime | None) -> datetime | None:
    """Mongo hands back naive datetimes; compare everything in UTC."""
    if value is None:
        return None
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


async def get_or_create_subscription(db: AsyncIOMotorDatabase, user_id: str) -> Subscription:
    doc = await db.subscriptions.find_one({"user_id": user_id})
    if doc:
        # Google renews a Play subscription without telling us, and there is no
        # Pub/Sub feed yet. Every entitlement check comes through here, so a
        # Play-backed plan whose paid period looks finished is checked with Google
        # here rather than only on the Plans screen — otherwise a trader who has
        # just been charged again would be treated as Free everywhere else.
        # Imported inside the function: play_sync writes subscriptions itself, and
        # a module-level import would have the two modules importing each other.
        from app.services.play_sync import needs_recheck, refresh_subscription

        if needs_recheck(doc):
            if await refresh_subscription(db, user_id):
                doc = await db.subscriptions.find_one({"user_id": user_id}) or doc
        return Subscription.from_mongo(doc)
    sub = Subscription(user_id=user_id)
    result = await db.subscriptions.insert_one(sub.to_mongo())
    sub.id = str(result.inserted_id)
    return sub


def effective_plan(sub: Subscription) -> str:
    """Trial grants Pro. Expired paid plans fall back to Free."""
    now = _now()
    trial_expiry = _aware(sub.trial_expiry)
    if sub.trial_status == "active" and trial_expiry and trial_expiry > now:
        return "pro"
    if normalise_plan(sub.plan) == "pro":
        expiry = _aware(sub.expiry_date)
        grace = _aware(sub.grace_until)
        if expiry and expiry > now:
            return normalise_plan(sub.plan)
        if grace and grace > now:
            return normalise_plan(sub.plan)
        return "free"
    return "free"


def entitlements(sub: Subscription) -> dict[str, Any]:
    plan = effective_plan(sub)
    trial_days_left = None
    if sub.trial_status == "active" and _aware(sub.trial_expiry):
        trial_days_left = max(0, (_aware(sub.trial_expiry) - _now()).days)
    return {
        "plan": plan,
        "declared_plan": sub.plan,
        "trial_status": sub.trial_status,
        "trial_days_left": trial_days_left,
        "trial_expiry": sub.trial_expiry,
        "expiry_date": sub.expiry_date,
        "features": FEATURES[plan],
        "pricing": PLAN_PRICING,
    }


async def start_pro_trial(db: AsyncIOMotorDatabase, sub: Subscription) -> tuple[bool, str]:
    """One 7-day Pro trial per account (PRD §72)."""
    if sub.trial_status != "eligible":
        return False, "Trial already used for this account"
    now = _now()
    from app.services.pricing import get_pricing

    trial_days = (await get_pricing(db))["trial_days"]
    if trial_days <= 0:
        return False, "There is no free trial right now"
    expiry = now + timedelta(days=trial_days)
    await db.subscriptions.update_one(
        {"_id": _oid(sub.id)},
        {
            "$set": {
                "trial_status": "active",
                "trial_start": now,
                "trial_expiry": expiry,
                "updated_at": now,
            }
        },
    )
    return True, "Trial started"


def _oid(value: str):
    from bson import ObjectId

    return ObjectId(value)


async def remaining_daily_contacts(
    db: AsyncIOMotorDatabase, user_id: str, sub: Subscription
) -> int | None:
    """None means unlimited."""
    limit = FEATURES[effective_plan(sub)]["daily_business_contacts"]
    if limit is None:
        return None
    today = _now().date().isoformat()
    used = await db.contact_events.count_documents({"user_id": user_id, "contact_date": today})
    return max(0, limit - used)
