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

import logging

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models.entities import User
from app.services.entitlements import entitlements, get_or_create_subscription
from app.services.google_play import (
    PlayError,
    acknowledge,
    cycle_for_product,
    fetch_subscription,
    read_state,
)
from app.services.integrations import get_active_config
from app.services.play_sync import COLLECTION, apply_purchase, obfuscated_account_id

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/payments/google", tags=["payments"])

#: Plain words for the states Google can report that do not entitle anyone.
STATE_MESSAGES = {
    "SUBSCRIPTION_STATE_PENDING": "Google has not finished taking the payment yet. Try again in a minute.",
    "SUBSCRIPTION_STATE_ON_HOLD": "Google could not take the payment. Update your payment method in Google Play.",
    "SUBSCRIPTION_STATE_PAUSED": "This subscription is paused in Google Play.",
    "SUBSCRIPTION_STATE_EXPIRED": "This subscription has ended.",
    # Cancelled but still inside the paid period is entitled, so this is only
    # reached once that period has run out.
    "SUBSCRIPTION_STATE_CANCELED": "This subscription has ended.",
}


class VerifyIn(BaseModel):
    purchase_token: str = Field(min_length=10, max_length=4000)
    product_id: str = Field(max_length=200)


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

    expiry = state["expiry_at"]
    if not expiry:
        raise HTTPException(status_code=502, detail="Google did not say when this subscription ends.")

    await apply_purchase(db, user.id, cycle, state, token, expiry)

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
