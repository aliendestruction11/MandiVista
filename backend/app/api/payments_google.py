"""Google Play subscription purchases.

Play's own billing is the only way Google allows an Android app to charge for a
subscription, so this is the Android counterpart to the Razorpay flow in
`payments.py`. The shapes are deliberately different: Razorpay is driven from a
checkout we create, while Play hands the app a purchase token that Google alone
can vouch for.

Nothing here believes the app. The token is checked against Google, and the
expiry written onto the account is Google's own `expiryTime`, never a cycle
length worked out locally.
"""

import hashlib
import logging
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models.entities import Notification, User
from app.services.entitlements import entitlements, get_or_create_subscription
from app.services.google_play import (
    PlayError,
    acknowledge,
    cycle_for_product,
    fetch_subscription,
    read_state,
)
from app.services.integrations import get_active_config

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/payments/google", tags=["payments"])

#: Purchase tokens, one document each, so that a token can never pay for two accounts.
COLLECTION = "play_purchases"

#: Plain words for the states Google can report that do not entitle anyone.
STATE_MESSAGES = {
    "SUBSCRIPTION_STATE_PENDING": "Google has not finished taking the payment yet. Try again in a minute.",
    "SUBSCRIPTION_STATE_ON_HOLD": "Google could not take the payment. Update your payment method in Google Play.",
    "SUBSCRIPTION_STATE_PAUSED": "This subscription is paused in Google Play.",
    "SUBSCRIPTION_STATE_EXPIRED": "This subscription has ended.",
    "SUBSCRIPTION_STATE_CANCELED": "This subscription has been cancelled.",
}


def obfuscated_account_id(user_id: str) -> str:
    """A stable, meaningless-looking id for Google to carry alongside a purchase.

    Google stores and returns this, so it must not be the account id itself and must
    hold nothing personal. A purchase that comes back bearing somebody else's id is
    not this trader's to redeem.
    """
    return hashlib.sha256(f"mandivista:{user_id}".encode()).hexdigest()[:32]


def _parse_expiry(value: str) -> Optional[datetime]:
    """Google's RFC3339 timestamp, tolerant of the trailing Z and fractional seconds."""
    if not value:
        return None
    text = value.replace("Z", "+00:00")
    try:
        parsed = datetime.fromisoformat(text)
    except ValueError:
        return None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


class VerifyIn(BaseModel):
    purchase_token: str = Field(min_length=10, max_length=4000)
    product_id: str = Field(max_length=200)


async def _apply(
    db,
    user_id: str,
    cycle: str,
    state: dict[str, Any],
    purchase_token: str,
    expiry: datetime,
) -> bool:
    """Put the plan on the account. Returns True the first time this token grants it."""
    now = datetime.now(timezone.utc)

    existing = await db[COLLECTION].find_one({"_id": purchase_token})
    first_grant = not (existing or {}).get("entitled")

    await db[COLLECTION].update_one(
        {"_id": purchase_token},
        {
            "$set": {
                "user_id": user_id,
                "product_id": state["product_id"],
                "cycle": cycle,
                "state": state["state"],
                "entitled": True,
                "expiry": expiry,
                "auto_renewing": state["auto_renewing"],
                "test_purchase": state["test_purchase"],
                "checked_at": now,
                "updated_at": now,
            },
            "$setOnInsert": {"created_at": now},
        },
        upsert=True,
    )

    # An upgrade or downgrade issues a fresh token that supersedes the old one.
    if state["linked_token"]:
        await db[COLLECTION].update_one(
            {"_id": state["linked_token"]},
            {"$set": {"entitled": False, "state": "SUPERSEDED", "updated_at": now}},
        )

    sub = await get_or_create_subscription(db, user_id)
    await db.subscriptions.update_one(
        {"user_id": user_id},
        {
            "$set": {
                "plan": "pro",
                "billing_cycle": cycle,
                "start_date": sub.start_date or now,
                "expiry_date": expiry,
                "auto_renew": state["auto_renewing"],
                "payment_reference": f"play:{purchase_token[:24]}",
                "payment_source": "google_play",
                "play_purchase_token": purchase_token,
                "trial_status": "used" if sub.trial_status == "active" else sub.trial_status,
                "updated_at": now,
            }
        },
    )

    if first_grant:
        await db.notifications.insert_one(
            Notification(
                user_id=user_id,
                notif_type="subscription_update",
                title="Pro plan active",
                body=f"Your Pro {cycle} plan is active until {expiry.date().isoformat()}.",
            ).to_mongo()
        )
    return first_grant


@router.post("/verify")
async def verify(payload: VerifyIn, user: User = Depends(get_current_user)):
    """Check a Play purchase with Google and, if it is good, switch the account to Pro."""
    db = get_db()
    config = await get_active_config(db, "google_play")
    if not config:
        raise HTTPException(status_code=503, detail="Android payments are not switched on yet.")

    token = payload.purchase_token.strip()

    # Bind a token to one account for good. Without this, a token shared between
    # phones would unlock Pro on every account it was pasted into.
    owner = await db[COLLECTION].find_one({"_id": token})
    if owner and owner.get("user_id") not in (None, user.id):
        raise HTTPException(
            status_code=409,
            detail="This Google Play purchase is already on another MandiVista account.",
        )

    try:
        purchase = await fetch_subscription(config, token)
    except PlayError as error:
        raise HTTPException(status_code=502, detail=str(error))

    state = read_state(purchase)

    # Google's own id for the buyer must match this account, when Google has one.
    expected_id = obfuscated_account_id(user.id)
    if state["obfuscated_account_id"] and state["obfuscated_account_id"] != expected_id:
        raise HTTPException(
            status_code=409,
            detail="This Google Play purchase belongs to another MandiVista account.",
        )

    cycle = cycle_for_product(config, state["product_id"] or payload.product_id)
    if not cycle:
        logger.warning("Play purchase for unknown product %s", state["product_id"])
        raise HTTPException(
            status_code=422,
            detail="That subscription is not one of MandiVista's plans.",
        )

    if not state["entitled"]:
        message = STATE_MESSAGES.get(state["state"], "Google has not confirmed this payment.")
        raise HTTPException(status_code=402, detail=message)

    expiry = _parse_expiry(state["expiry"])
    if not expiry:
        raise HTTPException(status_code=502, detail="Google did not say when this subscription ends.")

    await _apply(db, user.id, cycle, state, token, expiry)

    # Google refunds a subscription that is not acknowledged within three days.
    if not state["acknowledged"]:
        try:
            await acknowledge(config, state["product_id"], token)
        except PlayError as error:
            # The plan is already on the account; losing the acknowledgement would cost
            # the trader their money, so this is loud.
            logger.error("Play purchase %s could not be acknowledged: %s", token[:12], error)

    fresh = await get_or_create_subscription(db, user.id)
    return {
        "success": True,
        "plan": "pro",
        "cycle": cycle,
        "expiry": expiry,
        "entitlements": entitlements(fresh),
    }


async def refresh_play_subscription(db, user_id: str) -> bool:
    """Re-ask Google about a Play-backed account whose stored expiry has run out.

    Google extends `expiryTime` when it renews, and MandiVista has no Pub/Sub feed
    yet, so a lapsed-looking Play subscription is checked again before the trader is
    dropped to Free. Returns True if anything changed.
    """
    sub_doc = await db.subscriptions.find_one({"user_id": user_id})
    token = (sub_doc or {}).get("play_purchase_token")
    if not token:
        return False

    config = await get_active_config(db, "google_play")
    if not config:
        return False

    try:
        purchase = await fetch_subscription(config, token)
    except PlayError as error:
        # Fail open: a trader who has paid keeps what they have if Google is unreachable.
        logger.warning("Could not refresh Play subscription for %s: %s", user_id, error)
        return False

    state = read_state(purchase)
    cycle = cycle_for_product(config, state["product_id"]) or sub_doc.get("billing_cycle") or "monthly"
    now = datetime.now(timezone.utc)

    if state["entitled"]:
        expiry = _parse_expiry(state["expiry"])
        if expiry:
            await _apply(db, user_id, cycle, state, token, expiry)
            return True
        return False

    await db[COLLECTION].update_one(
        {"_id": token},
        {"$set": {"entitled": False, "state": state["state"], "checked_at": now, "updated_at": now}},
    )
    await db.subscriptions.update_one(
        {"user_id": user_id},
        {"$set": {"auto_renew": False, "updated_at": now}},
    )
    return True
