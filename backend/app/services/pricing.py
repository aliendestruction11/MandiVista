"""Editable plan prices, offers and coupon codes.

Prices and offers live in the database so the owner can change them from the admin
panel without a deploy. `PLAN_PRICING` / `PRO_TRIAL_DAYS` are only the defaults used
until someone saves a value. Every discount is worked out here, on the server: the app
only displays what it is told.
"""

from datetime import datetime, timezone
from typing import Any, Optional

from app.core.config import settings
from app.services.entitlements import PLAN_PRICING

CYCLES = ("monthly", "yearly")


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _aware(value: datetime | None) -> datetime | None:
    return value if value is None or value.tzinfo else value.replace(tzinfo=timezone.utc)


async def get_pricing(db) -> dict[str, Any]:
    doc = await db.pricing_config.find_one({"_id": "pricing"}) or {}
    return {
        "monthly": int(doc.get("monthly", PLAN_PRICING["pro"]["monthly"])),
        "yearly": int(doc.get("yearly", PLAN_PRICING["pro"]["yearly"])),
        "trial_days": int(doc.get("trial_days", settings.PRO_TRIAL_DAYS)),
        "updated_at": doc.get("updated_at"),
    }


def offer_is_live(offer: dict, cycle: str, now: datetime | None = None) -> bool:
    now = now or _now()
    if not offer.get("active", True):
        return False
    if offer.get("applies_to", "both") not in ("both", cycle):
        return False
    start, end = _aware(offer.get("starts_at")), _aware(offer.get("ends_at"))
    if start and start > now:
        return False
    if end and end < now:
        return False
    limit = offer.get("max_uses")
    return not (limit and offer.get("used", 0) >= limit)


def apply_offer(list_price: int, offer: Optional[dict]) -> int:
    if not offer:
        return list_price
    if offer["kind"] == "percent":
        final = round(list_price * (100 - offer["value"]) / 100)
    else:
        final = list_price - offer["value"]
    return max(final, 1)  # Razorpay will not take a zero-rupee plan


async def quote(db, cycle: str, code: str | None = None) -> dict[str, Any]:
    """Price for one cycle: the typed coupon if valid, otherwise the best automatic offer."""
    pricing = await get_pricing(db)
    list_price = pricing[cycle]
    offers = await db.offers.find({}).to_list(200)
    offer: Optional[dict] = None
    error: Optional[str] = None
    code = (code or "").strip().upper()
    if code:
        match = next((o for o in offers if (o.get("code") or "").upper() == code), None)
        if match and offer_is_live(match, cycle):
            offer = match
        else:
            error = "This code is not valid for this plan, or it has expired."
    else:
        autos = [o for o in offers if not o.get("code") and offer_is_live(o, cycle)]
        if autos:
            offer = min(autos, key=lambda o: apply_offer(list_price, o))
    final = apply_offer(list_price, offer)
    return {
        "cycle": cycle,
        "list_price": list_price,
        "final_price": final,
        "discount": list_price - final,
        "offer": {"id": str(offer["_id"]), "title": offer.get("title"), "code": offer.get("code"),
                  "ends_at": offer.get("ends_at")} if offer else None,
        "error": error,
    }
