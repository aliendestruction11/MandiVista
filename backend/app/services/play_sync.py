"""Putting a Google Play subscription onto an account, and keeping it current.

This sits in `services/` rather than beside the endpoint because the shared
subscription read in `entitlements.py` needs it too: Google renews a subscription
without telling us, so a Play-backed plan that looks finished has to be checked
again wherever entitlements are read, not only on the Plans screen.

It writes to the database directly rather than going through
`get_or_create_subscription`, which keeps `entitlements.py` free to call in here
without the two importing each other.
"""

import hashlib
import logging
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from app.models.entities import Notification
from app.services.google_play import PlayError, cycle_for_product, fetch_subscription, read_state
from app.services.integrations import get_active_config

logger = logging.getLogger(__name__)

#: Purchase tokens, one document each, so a token can never pay for two accounts.
COLLECTION = "play_purchases"

#: How long a lapsed-looking Play plan is left alone after being checked. Without
#: this, a trader whose subscription really has ended would have Google asked on
#: every request they make.
RECHECK_AFTER = timedelta(minutes=15)


def obfuscated_account_id(user_id: str) -> str:
    """A stable, meaningless-looking id for Google to carry alongside a purchase.

    Google stores and returns this, so it must not be the account id itself and must
    hold nothing personal. A purchase that comes back bearing somebody else's id is
    not this trader's to redeem.
    """
    return hashlib.sha256(f"mandivista:{user_id}".encode()).hexdigest()[:32]


async def apply_purchase(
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

    current = await db.subscriptions.find_one({"user_id": user_id}) or {}
    await db.subscriptions.update_one(
        {"user_id": user_id},
        {
            "$set": {
                "plan": "pro",
                "billing_cycle": cycle,
                "start_date": current.get("start_date") or now,
                "expiry_date": expiry,
                "auto_renew": state["auto_renewing"],
                "payment_reference": f"play:{purchase_token[:24]}",
                "payment_source": "google_play",
                "play_purchase_token": purchase_token,
                "play_checked_at": now,
                "trial_status": "used" if current.get("trial_status") == "active" else current.get("trial_status", "eligible"),
                "updated_at": now,
            }
        },
        upsert=True,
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


def _aware(value: Optional[datetime]) -> Optional[datetime]:
    if value is None:
        return None
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def needs_recheck(sub_doc: dict[str, Any]) -> bool:
    """Whether this account's Play plan looks finished and is due another look."""
    if not sub_doc.get("play_purchase_token"):
        return False
    now = datetime.now(timezone.utc)

    expiry = _aware(sub_doc.get("expiry_date"))
    if expiry and expiry > now:
        return False  # still inside the paid period; Google has nothing new to say

    checked = _aware(sub_doc.get("play_checked_at"))
    return not checked or (now - checked) >= RECHECK_AFTER


async def refresh_subscription(db, user_id: str) -> bool:
    """Re-ask Google about a Play-backed account. Returns True if anything changed.

    Fails open: a trader who has paid keeps what they have when Google cannot be
    reached, because the alternative is cutting off somebody mid-subscription over
    a network fault.
    """
    sub_doc = await db.subscriptions.find_one({"user_id": user_id})
    token = (sub_doc or {}).get("play_purchase_token")
    if not token:
        return False

    config = await get_active_config(db, "google_play")
    if not config:
        return False

    now = datetime.now(timezone.utc)
    try:
        purchase = await fetch_subscription(config, token)
    except PlayError as error:
        logger.warning("Could not refresh Play subscription for %s: %s", user_id, error)
        # Mark the attempt so a Google outage cannot drive one call per request.
        await db.subscriptions.update_one({"user_id": user_id}, {"$set": {"play_checked_at": now}})
        return False

    state = read_state(purchase)
    cycle = cycle_for_product(config, state["product_id"]) or sub_doc.get("billing_cycle") or "monthly"

    if state["entitled"] and state["expiry_at"]:
        await apply_purchase(db, user_id, cycle, state, token, state["expiry_at"])
        return True

    await db[COLLECTION].update_one(
        {"_id": token},
        {"$set": {"entitled": False, "state": state["state"], "checked_at": now, "updated_at": now}},
    )
    await db.subscriptions.update_one(
        {"user_id": user_id},
        {"$set": {"auto_renew": False, "play_checked_at": now, "updated_at": now}},
    )
    return True
