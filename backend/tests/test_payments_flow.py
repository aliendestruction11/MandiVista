"""Razorpay entitlement flow, in process against an in-memory database.

Razorpay's own API is not reachable from a test run, so what is checked here is
everything on our side of the line: a plan is granted only against a signature we
verify ourselves, the same event arriving twice grants once, a cancellation takes
the plan away, and a coupon is spent when the payment lands rather than when the
checkout is opened.
"""

import asyncio
import hashlib
import hmac
import json
from datetime import datetime, timedelta, timezone

import pytest
from bson import ObjectId
from fastapi import FastAPI
from fastapi.testclient import TestClient
from mongomock_motor import AsyncMongoMockClient

from app.api import payments
from app.api.deps import get_current_user
from app.models.entities import User

KEY_SECRET = "rzp_test_secret_value"
WEBHOOK_SECRET = "whsec_test_value"
CONFIG = {
    "mode": "test",
    "key_id": "rzp_test_keyid",
    "key_secret": KEY_SECRET,
    "webhook_secret": WEBHOOK_SECRET,
}

USER = User(id=str(ObjectId()), mobile="9800000001", name="TEST_Pay", role="user")


def run(coro):
    """The suite carries no asyncio plugin, so the handful of database reads these
    synchronous tests make are driven on a loop of their own."""
    return asyncio.new_event_loop().run_until_complete(coro)


@pytest.fixture
def db(monkeypatch):
    database = AsyncMongoMockClient()["payments_test"]
    monkeypatch.setattr(payments, "get_db", lambda: database)

    async def _config(*_args, **_kwargs):
        return CONFIG

    monkeypatch.setattr(payments, "get_active_config", _config)
    monkeypatch.setattr(payments, "razorpay_credentials", _config)
    return database


@pytest.fixture
def client(db):
    app = FastAPI()
    app.include_router(payments.router, prefix="/api")
    app.dependency_overrides[get_current_user] = lambda: USER
    with TestClient(app) as test_client:
        yield test_client


def checkout(db, subscription_id: str, offer_id: str | None = None) -> str:
    """The row /payments/subscribe writes once Razorpay has accepted the subscription."""
    checkout_id = "chk_" + subscription_id
    run(
        db.payment_checkouts.insert_one(
            {
                "checkout_id": checkout_id,
                "user_id": USER.id,
                "plan": "pro",
                "cycle": "monthly",
                "amount": 5900,
                "offer_id": offer_id,
                "mode": "test",
                "subscription_id": subscription_id,
                "status": "created",
                "entitled": False,
                "created_at": datetime.now(timezone.utc),
            }
        )
    )
    return checkout_id


def row_for(db, checkout_id: str) -> dict:
    return run(db.payment_checkouts.find_one({"checkout_id": checkout_id}))


def subscription(db):
    return run(db.subscriptions.find_one({"user_id": USER.id}))


def notifications(db) -> int:
    return run(db.notifications.count_documents({"user_id": USER.id}))


def sign(message: bytes, secret: str) -> str:
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


def webhook_body(event: str, subscription_id: str) -> bytes:
    return json.dumps(
        {"event": event, "payload": {"subscription": {"entity": {"id": subscription_id}}}}
    ).encode()


def post_webhook(client, body: bytes, event_id: str, secret: str = WEBHOOK_SECRET):
    return client.post(
        "/api/payments/webhook",
        content=body,
        headers={"X-Razorpay-Signature": sign(body, secret), "X-Razorpay-Event-Id": event_id},
    )


# ------------------------------------------------------------------ callback
def test_callback_grants_pro_only_with_a_valid_signature(db, client):
    checkout_id = checkout(db, "sub_callback_1")
    payload = {
        "razorpay_payment_id": "pay_1",
        "razorpay_subscription_id": "sub_callback_1",
        "razorpay_signature": "not-the-signature",
    }
    r = client.post(f"/api/payments/callback/{checkout_id}", json=payload)
    assert r.status_code == 400 and "signature" in r.json()["detail"].lower()
    assert row_for(db, checkout_id)["entitled"] is False
    assert subscription(db) is None

    payload["razorpay_signature"] = sign(b"pay_1|sub_callback_1", KEY_SECRET)
    r = client.post(f"/api/payments/callback/{checkout_id}", json=payload)
    assert r.status_code == 200, r.text

    row = row_for(db, checkout_id)
    assert row["entitled"] is True and row["razorpay_payment_id"] == "pay_1"
    sub = subscription(db)
    assert sub["plan"] == "pro" and sub["billing_cycle"] == "monthly"
    # A monthly cycle is good for 31 days, so the expiry is a month out, not today.
    assert sub["expiry_date"] - sub["start_date"] > timedelta(days=29)
    assert notifications(db) == 1


def test_callback_refuses_a_checkout_of_another_subscription(db, client):
    checkout_id = checkout(db, "sub_callback_2")
    r = client.post(
        f"/api/payments/callback/{checkout_id}",
        json={
            "razorpay_payment_id": "pay_2",
            "razorpay_subscription_id": "sub_somebody_else",
            "razorpay_signature": sign(b"pay_2|sub_somebody_else", KEY_SECRET),
        },
    )
    assert r.status_code == 400
    assert subscription(db) is None


# ------------------------------------------------------------------- webhook
def test_webhook_needs_a_signature_that_matches_the_raw_body(db, client):
    checkout(db, "sub_hook_1")
    body = webhook_body("subscription.charged", "sub_hook_1")

    assert client.post("/api/payments/webhook", content=body).status_code == 400
    r = client.post(
        "/api/payments/webhook",
        content=body,
        headers={"X-Razorpay-Signature": sign(b'{"event":"tampered"}', WEBHOOK_SECRET)},
    )
    assert r.status_code == 400
    assert subscription(db) is None

    r = post_webhook(client, body, "evt_1")
    assert r.status_code == 200 and r.json() == {"received": True}
    assert subscription(db)["plan"] == "pro"


def test_webhook_refuses_a_signature_made_with_the_api_key_secret(db, client):
    """The webhook secret is a separate credential; the key secret must not pass."""
    checkout(db, "sub_hook_wrong_secret")
    body = webhook_body("subscription.charged", "sub_hook_wrong_secret")
    assert post_webhook(client, body, "evt_wrong", secret=KEY_SECRET).status_code == 400
    assert subscription(db) is None


def test_the_same_event_twice_grants_once(db, client):
    checkout(db, "sub_hook_2")
    body = webhook_body("subscription.activated", "sub_hook_2")
    first = post_webhook(client, body, "evt_repeat")
    second = post_webhook(client, body, "evt_repeat")
    assert first.json() == {"received": True}
    assert second.json() == {"received": True, "duplicate": True}
    assert notifications(db) == 1


def test_cancellation_takes_the_entitlement_off_the_checkout(db, client):
    checkout_id = checkout(db, "sub_hook_3")
    for event, event_id in (("subscription.charged", "evt_a"), ("subscription.cancelled", "evt_b")):
        r = post_webhook(client, webhook_body(event, "sub_hook_3"), event_id)
        assert r.status_code == 200, r.text
    row = row_for(db, checkout_id)
    assert row["status"] == "subscription.cancelled" and row["entitled"] is False


def test_an_unknown_subscription_is_acknowledged_and_grants_nothing(db, client):
    r = post_webhook(client, webhook_body("subscription.charged", "sub_never_seen"), "evt_x")
    assert r.status_code == 200 and r.json() == {"received": True}
    assert subscription(db) is None


# -------------------------------------------------------------------- coupon
def test_a_coupon_is_spent_when_the_payment_lands_not_when_checkout_opens(db, client):
    offer = {"_id": ObjectId(), "code": "LAUNCH", "kind": "percent", "value": 20, "used": 0}
    run(db.offers.insert_one(offer))
    checkout_id = checkout(db, "sub_coupon_1", offer_id=str(offer["_id"]))

    # The checkout exists but nothing has been paid yet.
    assert run(db.offers.find_one({"_id": offer["_id"]}))["used"] == 0

    body = webhook_body("subscription.charged", "sub_coupon_1")
    for event_id in ("evt_c1", "evt_c2"):  # two events, one subscription
        assert post_webhook(client, body, event_id).status_code == 200
    assert run(db.offers.find_one({"_id": offer["_id"]}))["used"] == 1
    assert row_for(db, checkout_id)["offer_counted"] is True


# -------------------------------------------------------------------- status
def test_status_is_only_readable_by_the_account_that_paid(db, client):
    checkout_id = checkout(db, "sub_status_1")
    r = client.get(f"/api/payments/status/{checkout_id}")
    assert r.status_code == 200 and r.json()["entitled"] is False
    assert client.get("/api/payments/status/chk_someone_else").status_code == 404
