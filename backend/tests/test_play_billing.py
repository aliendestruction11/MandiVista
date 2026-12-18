"""Google Play subscriptions: nothing is granted unless Google itself vouches for it."""

import asyncio
from datetime import datetime, timedelta, timezone

import pytest
from fastapi import HTTPException
from mongomock_motor import AsyncMongoMockClient

import conftest  # noqa: F401
from app.api import payments_google as pay
from app.api import plans as plans_api
from app.models.entities import User
from app.services import google_play as gp
from app.services import play_sync as sync

PACKAGE = "com.mandivista.app"
CONFIG = {
    "provider": "google_play",
    "package_name": PACKAGE,
    "service_account_json": "{}",
    "product_monthly": "pro_monthly",
    "product_yearly": "pro_yearly",
}


def run(coro):
    return asyncio.new_event_loop().run_until_complete(coro)


def _user(hex_id: str = "aaaaaaaaaaaaaaaaaaaaaaa1") -> User:
    u = User(mobile="9000000011", role="user", name="Trader")
    u.id = hex_id
    return u


def _google_says(
    state: str = "SUBSCRIPTION_STATE_ACTIVE",
    product: str = "pro_monthly",
    days: int = 31,
    acknowledged: bool = False,
    account_id: str = "",
    linked: str = "",
) -> dict:
    expiry = (datetime.now(timezone.utc) + timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")
    body = {
        "subscriptionState": state,
        "acknowledgementState": (
            "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED" if acknowledged else "ACKNOWLEDGEMENT_STATE_PENDING"
        ),
        "lineItems": [
            {"productId": product, "expiryTime": expiry, "autoRenewingPlan": {"autoRenewEnabled": True}}
        ],
    }
    if account_id:
        body["externalAccountIdentifiers"] = {"obfuscatedExternalAccountId": account_id}
    if linked:
        body["linkedPurchaseToken"] = linked
    return body


def _wire(monkeypatch, db, answer, acks: list):
    monkeypatch.setattr(pay, "get_db", lambda: db)
    for mod in (pay, sync):
        monkeypatch.setattr(mod, "get_active_config", lambda _db, _key: _async(CONFIG))
        monkeypatch.setattr(mod, "fetch_subscription", lambda _c, token: _async(answer))

    async def fake_ack(config, product_id, token):
        acks.append((product_id, token))

    monkeypatch.setattr(pay, "acknowledge", fake_ack)


def _google_now_says(monkeypatch, answer):
    """Change what Google reports for a later refresh."""
    for mod in (pay, sync):
        monkeypatch.setattr(mod, "fetch_subscription", lambda _c, _t: _async(answer))


def _async(value):
    async def go():
        return value

    return go()


# ------------------------------------------------------------------ the happy path
def test_a_verified_purchase_grants_pro_until_googles_own_expiry(monkeypatch):
    db = AsyncMongoMockClient()["t"]
    acks: list = []
    user = _user()
    _wire(monkeypatch, db, _google_says(), acks)

    async def go():
        result = await pay.verify(pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="pro_monthly"), user)
        assert result["plan"] == "pro" and result["cycle"] == "monthly"

        sub = await db.subscriptions.find_one({"user_id": user.id})
        assert sub["plan"] == "pro"
        assert sub["payment_source"] == "google_play"
        assert sub["play_purchase_token"] == "tok-abcdefghij"
        # Google's expiryTime, not a cycle length worked out here.
        assert abs((sub["expiry_date"].replace(tzinfo=timezone.utc) - datetime.now(timezone.utc)).days - 30) <= 1

        # Google refunds anything left unacknowledged for three days.
        assert acks == [("pro_monthly", "tok-abcdefghij")]

        # The grant is recorded once; verifying again must not raise or double-notify.
        await pay.verify(pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="pro_monthly"), user)
        assert await db.notifications.count_documents({"user_id": user.id}) == 1

    run(go())


def test_an_already_acknowledged_purchase_is_not_acknowledged_again(monkeypatch):
    db = AsyncMongoMockClient()["t"]
    acks: list = []
    _wire(monkeypatch, db, _google_says(acknowledged=True), acks)
    run(pay.verify(pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="pro_monthly"), _user()))
    assert acks == []


def test_the_yearly_product_is_recognised_as_the_yearly_cycle(monkeypatch):
    db = AsyncMongoMockClient()["t"]
    _wire(monkeypatch, db, _google_says(product="pro_yearly", days=366), [])
    result = run(pay.verify(pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="pro_yearly"), _user()))
    assert result["cycle"] == "yearly"


# ------------------------------------------------------------------ what must be refused
def test_one_purchase_token_cannot_unlock_two_accounts(monkeypatch):
    db = AsyncMongoMockClient()["t"]
    _wire(monkeypatch, db, _google_says(), [])

    async def go():
        await pay.verify(pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="pro_monthly"), _user())
        with pytest.raises(HTTPException) as refused:
            await pay.verify(
                pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="pro_monthly"),
                _user("bbbbbbbbbbbbbbbbbbbbbbb2"),
            )
        assert refused.value.status_code == 409
        assert "another MandiVista account" in refused.value.detail
        assert await db.subscriptions.count_documents({"plan": "pro"}) == 1

    run(go())


def test_a_purchase_carrying_someone_elses_account_id_is_refused(monkeypatch):
    db = AsyncMongoMockClient()["t"]
    stranger = sync.obfuscated_account_id("someone-else")
    _wire(monkeypatch, db, _google_says(account_id=stranger), [])

    with pytest.raises(HTTPException) as refused:
        run(pay.verify(pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="pro_monthly"), _user()))
    assert refused.value.status_code == 409


def test_a_purchase_carrying_this_accounts_own_id_is_accepted(monkeypatch):
    db = AsyncMongoMockClient()["t"]
    user = _user()
    _wire(monkeypatch, db, _google_says(account_id=sync.obfuscated_account_id(user.id)), [])
    assert run(pay.verify(pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="pro_monthly"), user))["plan"] == "pro"


@pytest.mark.parametrize(
    "state,words",
    [
        ("SUBSCRIPTION_STATE_PENDING", "not finished taking the payment"),
        ("SUBSCRIPTION_STATE_ON_HOLD", "could not take the payment"),
        ("SUBSCRIPTION_STATE_PAUSED", "paused in Google Play"),
        ("SUBSCRIPTION_STATE_EXPIRED", "has ended"),
    ],
)
def test_a_payment_google_has_not_confirmed_grants_nothing(monkeypatch, state, words):
    db = AsyncMongoMockClient()["t"]
    _wire(monkeypatch, db, _google_says(state=state), [])

    async def go():
        with pytest.raises(HTTPException) as refused:
            await pay.verify(pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="pro_monthly"), _user())
        assert refused.value.status_code == 402 and words in refused.value.detail
        assert await db.subscriptions.count_documents({"plan": "pro"}) == 0

    run(go())


def test_switching_off_auto_renewal_does_not_take_away_the_paid_period(monkeypatch):
    """Google: "the user retains access to the content until the end of the current
    billing cycle". Cutting a trader off the moment they switch off renewal would
    take away something they have paid for."""
    db = AsyncMongoMockClient()["t"]
    user = _user()
    _wire(monkeypatch, db, _google_says(state="SUBSCRIPTION_STATE_CANCELED", days=20), [])

    async def go():
        result = await pay.verify(pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="pro_monthly"), user)
        assert result["plan"] == "pro"
        assert (await db.subscriptions.find_one({"user_id": user.id}))["plan"] == "pro"

    run(go())


def test_a_cancellation_whose_paid_period_has_run_out_grants_nothing(monkeypatch):
    """Cancelling during an account hold leaves the state CANCELED with an expiry
    already in the past. That trader is owed nothing."""
    db = AsyncMongoMockClient()["t"]
    _wire(monkeypatch, db, _google_says(state="SUBSCRIPTION_STATE_CANCELED", days=-3), [])

    async def go():
        with pytest.raises(HTTPException) as refused:
            await pay.verify(pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="pro_monthly"), _user())
        assert refused.value.status_code == 402
        assert await db.subscriptions.count_documents({"plan": "pro"}) == 0

    run(go())


def test_an_active_state_with_a_past_expiry_grants_nothing(monkeypatch):
    """Google reports a past expiry during an account hold; the state alone is not enough."""
    db = AsyncMongoMockClient()["t"]
    _wire(monkeypatch, db, _google_says(days=-1), [])
    with pytest.raises(HTTPException) as refused:
        run(pay.verify(pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="pro_monthly"), _user()))
    assert refused.value.status_code == 402


def test_a_product_that_is_not_one_of_our_plans_is_refused(monkeypatch):
    db = AsyncMongoMockClient()["t"]
    _wire(monkeypatch, db, _google_says(product="somebody_elses_plan"), [])
    with pytest.raises(HTTPException) as refused:
        run(pay.verify(pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="somebody_elses_plan"), _user()))
    assert refused.value.status_code == 422


def test_nothing_is_granted_until_an_admin_has_connected_google_play(monkeypatch):
    db = AsyncMongoMockClient()["t"]
    monkeypatch.setattr(pay, "get_db", lambda: db)
    monkeypatch.setattr(pay, "get_active_config", lambda _db, _key: _async(None))
    with pytest.raises(HTTPException) as refused:
        run(pay.verify(pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="pro_monthly"), _user()))
    assert refused.value.status_code == 503


def test_a_purchase_google_will_not_vouch_for_is_refused(monkeypatch):
    db = AsyncMongoMockClient()["t"]
    monkeypatch.setattr(pay, "get_db", lambda: db)
    monkeypatch.setattr(pay, "get_active_config", lambda _db, _key: _async(CONFIG))

    async def angry(_config, _token):
        raise gp.PlayError("Google does not recognise this purchase.")

    monkeypatch.setattr(pay, "fetch_subscription", angry)
    with pytest.raises(HTTPException) as refused:
        run(pay.verify(pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="pro_monthly"), _user()))
    assert refused.value.status_code == 502


# ------------------------------------------------------------------ renewals and changes
def test_a_renewal_extends_the_plan_when_the_stored_expiry_has_run_out(monkeypatch):
    db = AsyncMongoMockClient()["t"]
    user = _user()
    _wire(monkeypatch, db, _google_says(), [])

    async def go():
        await pay.verify(pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="pro_monthly"), user)
        # Time passes and the stored expiry lapses, while Google has quietly renewed.
        await db.subscriptions.update_one(
            {"user_id": user.id},
            {"$set": {"expiry_date": datetime.now(timezone.utc) - timedelta(days=2)}},
        )
        _google_now_says(monkeypatch, _google_says(days=62))

        assert await sync.refresh_subscription(db, user.id) is True
        sub = await db.subscriptions.find_one({"user_id": user.id})
        assert sub["expiry_date"].replace(tzinfo=timezone.utc) > datetime.now(timezone.utc)

    run(go())


def test_a_subscription_google_now_calls_expired_stops_renewing(monkeypatch):
    db = AsyncMongoMockClient()["t"]
    user = _user()
    _wire(monkeypatch, db, _google_says(), [])

    async def go():
        await pay.verify(pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="pro_monthly"), user)
        _google_now_says(monkeypatch, _google_says(state="SUBSCRIPTION_STATE_EXPIRED"))
        assert await sync.refresh_subscription(db, user.id) is True
        assert (await db.subscriptions.find_one({"user_id": user.id}))["auto_renew"] is False
        assert (await db.play_purchases.find_one({"_id": "tok-abcdefghij"}))["entitled"] is False

    run(go())


def test_a_paid_trader_keeps_pro_when_google_cannot_be_reached(monkeypatch):
    db = AsyncMongoMockClient()["t"]
    user = _user()
    _wire(monkeypatch, db, _google_says(), [])

    async def go():
        await pay.verify(pay.VerifyIn(purchase_token="tok-abcdefghij", product_id="pro_monthly"), user)

        async def unreachable(_config, _token):
            raise gp.PlayError("Google refused the service account.")

        for mod in (pay, sync):
            monkeypatch.setattr(mod, "fetch_subscription", unreachable)
        assert await sync.refresh_subscription(db, user.id) is False
        assert (await db.subscriptions.find_one({"user_id": user.id}))["plan"] == "pro"

    run(go())


def test_changing_plan_supersedes_the_old_purchase_token(monkeypatch):
    db = AsyncMongoMockClient()["t"]
    user = _user()
    _wire(monkeypatch, db, _google_says(), [])

    async def go():
        await pay.verify(pay.VerifyIn(purchase_token="tok-monthlyaaa", product_id="pro_monthly"), user)
        _google_now_says(monkeypatch, _google_says(product="pro_yearly", days=366, linked="tok-monthlyaaa"))
        await pay.verify(pay.VerifyIn(purchase_token="tok-yearlybbbb", product_id="pro_yearly"), user)

        assert (await db.play_purchases.find_one({"_id": "tok-monthlyaaa"}))["entitled"] is False
        assert (await db.play_purchases.find_one({"_id": "tok-yearlybbbb"}))["entitled"] is True
        assert (await db.subscriptions.find_one({"user_id": user.id}))["billing_cycle"] == "yearly"

    run(go())


def test_a_trader_with_no_play_purchase_is_never_asked_about(monkeypatch):
    db = AsyncMongoMockClient()["t"]

    def must_not_be_called(*_args, **_kwargs):
        raise AssertionError("Google must not be asked about an account that never bought on Play")

    for mod in (pay, sync):
        monkeypatch.setattr(mod, "fetch_subscription", must_not_be_called)
    assert run(sync.refresh_subscription(db, "cccccccccccccccccccccca")) is False


# ------------------------------------------------------------------ what the app is told
def test_the_app_is_told_the_product_ids_rather_than_hardcoding_them(monkeypatch):
    db = AsyncMongoMockClient()["t"]
    user = _user()
    for mod in (plans_api, pay):
        monkeypatch.setattr(mod, "get_db", lambda: db)

    async def config_for(_db, key):
        return CONFIG if key == "google_play" else None

    monkeypatch.setattr(plans_api, "get_active_config", config_for)

    async def go():
        body = await plans_api.list_plans(user)
        assert body["play"]["enabled"] is True
        assert body["play"]["product_monthly"] == "pro_monthly"
        assert body["play"]["product_yearly"] == "pro_yearly"
        # The id Google carries for this buyer is not the account id itself.
        assert body["play"]["account_id"] == sync.obfuscated_account_id(user.id)
        assert user.id not in body["play"]["account_id"]

    run(go())


def test_the_app_is_told_android_payments_are_off_until_they_are_connected(monkeypatch):
    db = AsyncMongoMockClient()["t"]
    monkeypatch.setattr(plans_api, "get_db", lambda: db)
    monkeypatch.setattr(plans_api, "get_active_config", lambda _db, _key: _async(None))
    body = run(plans_api.list_plans(_user()))
    assert body["play"]["enabled"] is False and body["play"]["account_id"] == ""


# ------------------------------------------------------------------ the key file itself
def test_a_damaged_service_account_file_is_explained_not_crashed():
    for bad, words in [
        ("not json at all", "valid JSON"),
        ("[]", "not a service-account"),
        ('{"client_email": "a@b.c"}', "private_key"),
        ('{"client_email":"a@b.c","private_key":"short","token_uri":"https://x"}', "truncated"),
    ]:
        with pytest.raises(gp.PlayError) as complaint:
            gp.parse_service_account(bad)
        assert words in str(complaint.value)


def test_entitlement_needs_both_a_good_state_and_a_paid_period_still_running():
    def answer(state: str, days: int):
        return _google_says(state=state, days=days)

    for state in (
        "SUBSCRIPTION_STATE_ACTIVE",
        "SUBSCRIPTION_STATE_IN_GRACE_PERIOD",
        "SUBSCRIPTION_STATE_CANCELED",
    ):
        assert gp.read_state(answer(state, 10))["entitled"] is True, state
        # The same state with the paid period behind us entitles nobody.
        assert gp.read_state(answer(state, -1))["entitled"] is False, state

    for state in ("SUBSCRIPTION_STATE_PAUSED", "SUBSCRIPTION_STATE_EXPIRED", "SUBSCRIPTION_STATE_ON_HOLD", ""):
        assert gp.read_state(answer(state, 10))["entitled"] is False, state

    # No line items at all: Google has said nothing about an expiry.
    assert gp.read_state({"subscriptionState": "SUBSCRIPTION_STATE_ACTIVE"})["entitled"] is False
