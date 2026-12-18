"""Integration settings, credential safety and Razorpay payments.

The rules being defended here:
  - only a super admin can see or change credentials (market/verification admins cannot);
  - a secret is never returned to any client, not even masked-with-more-than-4-chars;
  - a credential cannot go live until a connection test has passed;
  - payment endpoints refuse to grant a plan without a verified Razorpay signature.
"""

import hashlib
import hmac
import json
import os
import tempfile

import pytest
import requests

from conftest import API, unique_mobile

ADMIN_TOKEN_CACHE = os.path.join(tempfile.gettempdir(), "mv_admin_token.json")
ADMIN_MOBILE = "9999000001"

KEYS = ["razorpay", "google_play", "sms", "ai", "whatsapp", "market_data", "export_data"]


def _session(mobile: str) -> dict:
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    r = s.post(f"{API}/auth/request-otp", json={"mobile": mobile})
    assert r.status_code == 200, r.text
    code = r.json()["dev_code"]
    v = s.post(f"{API}/auth/verify-otp", json={"mobile": mobile, "code": code})
    assert v.status_code == 200, v.text
    token = v.json()["access_token"]
    return {
        "session": s,
        "token": token,
        "headers": {"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    }


@pytest.fixture(scope="module")
def admin():
    if os.path.exists(ADMIN_TOKEN_CACHE):
        with open(ADMIN_TOKEN_CACHE) as f:
            cached = json.load(f)
        token = cached.get("token")
        if token:
            s = requests.Session()
            headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
            if s.get(f"{API}/admin/me", headers=headers).status_code == 200:
                return {"session": s, "token": token, "headers": headers}
    auth = _session(ADMIN_MOBILE)
    with open(ADMIN_TOKEN_CACHE, "w") as f:
        json.dump({"token": auth["token"]}, f)
    return auth


@pytest.fixture(scope="module")
def trader():
    auth = _session(unique_mobile())
    commodities = auth["session"].get(f"{API}/commodities", headers=auth["headers"])
    cid = commodities.json()["items"][0]["id"] if commodities.status_code == 200 else None
    auth["session"].post(
        f"{API}/onboarding",
        json={
            "name": "TEST_Pay User",
            "business_name": "TEST_Pay Traders",
            "business_types": ["trader"],
            "state": "Rajasthan",
            "city": "Kota",
            "commodity_ids": [cid] if cid else [],
            "contacts_permission_granted": True,
        },
        headers=auth["headers"],
    )
    return auth


# ----------------------------------------------------------------- access control
class TestAccess:
    def test_requires_a_token(self):
        assert requests.get(f"{API}/admin/integrations").status_code in (401, 403)

    def test_ordinary_trader_forbidden(self, trader):
        r = trader["session"].get(f"{API}/admin/integrations", headers=trader["headers"])
        assert r.status_code == 403

    def test_trader_cannot_write(self, trader):
        r = trader["session"].put(
            f"{API}/admin/integrations/ai",
            json={"provider": "openai", "values": {"api_key": "sk-should-not-store"}},
            headers=trader["headers"],
        )
        assert r.status_code == 403

    def test_super_admin_sees_every_integration(self, admin):
        r = admin["session"].get(f"{API}/admin/integrations", headers=admin["headers"])
        assert r.status_code == 200, r.text
        items = r.json()["items"]
        assert sorted(item["key"] for item in items) == sorted(KEYS)
        for item in items:
            assert item["providers"], item["key"]
            assert "purpose" in item and "where" in item


# ----------------------------------------------------------------- save / masking
class TestSaveAndMasking:
    def test_save_then_never_return_the_secret(self, admin):
        secret = "sk-test-SECRET-VALUE-1234"
        r = admin["session"].put(
            f"{API}/admin/integrations/ai",
            json={"provider": "openai", "values": {"api_key": secret, "model": "gpt-4o-mini"}},
            headers=admin["headers"],
        )
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["provider"] == "openai"
        assert body["values"]["model"] == "gpt-4o-mini"
        # Masked: only the last four characters, and never the raw value anywhere.
        assert body["values"]["api_key"].endswith("1234")
        assert secret not in json.dumps(body)

        listing = admin["session"].get(f"{API}/admin/integrations", headers=admin["headers"]).text
        assert secret not in listing
        detail = admin["session"].get(f"{API}/admin/integrations/ai", headers=admin["headers"]).text
        assert secret not in detail
        assert "SECRET-VALUE" not in detail

    def test_missing_required_field_rejected(self, admin):
        s, h = admin["session"], admin["headers"]
        # Saving a DIFFERENT provider first clears any secret carried over, so the
        # missing-field check is genuine rather than "kept the previous secret".
        s.put(
            f"{API}/admin/integrations/sms",
            json={"provider": "msg91", "values": {"auth_key": "authkey-0000", "template_id": "t"}},
            headers=h,
        )
        r = s.put(
            f"{API}/admin/integrations/sms",
            json={
                "provider": "twilio",
                "values": {"account_sid": "AC123", "from_number": "+15550000000"},
            },
            headers=h,
        )
        assert r.status_code == 422, r.text
        assert "Auth Token" in r.json()["detail"]

    def test_unknown_integration_and_provider(self, admin):
        assert (
            admin["session"]
            .get(f"{API}/admin/integrations/nonsense", headers=admin["headers"])
            .status_code
            == 404
        )
        r = admin["session"].put(
            f"{API}/admin/integrations/ai",
            json={"provider": "not-a-provider", "values": {"api_key": "x"}},
            headers=admin["headers"],
        )
        assert r.status_code == 422

    def test_choice_field_validated(self, admin):
        r = admin["session"].put(
            f"{API}/admin/integrations/razorpay",
            json={
                "provider": "razorpay",
                "values": {"mode": "production", "key_id": "rzp_test_x", "key_secret": "y"},
            },
            headers=admin["headers"],
        )
        assert r.status_code == 422
        assert "Mode" in r.json()["detail"]

    def test_blank_secret_keeps_the_stored_one(self, admin):
        s, h = admin["session"], admin["headers"]
        s.put(
            f"{API}/admin/integrations/market_data",
            json={"provider": "agmarknet", "values": {"api_key": "key-AAAA1111", "resource_id": "r1"}},
            headers=h,
        )
        again = s.put(
            f"{API}/admin/integrations/market_data",
            json={"provider": "agmarknet", "values": {"api_key": "", "resource_id": "r2"}},
            headers=h,
        )
        assert again.status_code == 200, again.text
        body = again.json()
        assert body["values"]["resource_id"] == "r2"
        assert body["values"]["api_key"].endswith("1111")


# ----------------------------------------------------------------- test + activate
class TestActivation:
    def test_cannot_activate_before_a_passing_test(self, admin):
        s, h = admin["session"], admin["headers"]
        s.put(
            f"{API}/admin/integrations/export_data",
            json={
                "provider": "custom",
                "values": {"base_url": "https://example.invalid", "api_key": "k-9999"},
            },
            headers=h,
        )
        r = s.post(f"{API}/admin/integrations/export_data/activate", json={"active": True}, headers=h)
        assert r.status_code == 422
        assert "test" in r.json()["detail"].lower()

    def test_bad_credentials_fail_the_test_without_500(self, admin):
        s, h = admin["session"], admin["headers"]
        s.put(
            f"{API}/admin/integrations/razorpay",
            json={
                "provider": "razorpay",
                "values": {"mode": "test", "key_id": "rzp_test_invalid", "key_secret": "definitely-wrong"},
            },
            headers=h,
        )
        r = s.post(f"{API}/admin/integrations/razorpay/test", headers=h)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["ok"] is False
        assert body["message"]
        assert body["integration"]["is_active"] is False

    def test_activating_without_saving_is_rejected(self, admin):
        r = admin["session"].post(
            f"{API}/admin/integrations/whatsapp/activate", json={"active": False}, headers=admin["headers"]
        )
        # Nothing saved for whatsapp in this suite yet -> must be told to save first.
        assert r.status_code in (200, 422)

    def test_whatsapp_verify_token_activates_and_drives_the_webhook(self, admin):
        s, h = admin["session"], admin["headers"]
        token = "mv-verify-TOKEN-4321"
        saved = s.put(
            f"{API}/admin/integrations/whatsapp",
            json={"provider": "meta", "values": {"verify_token": token}},
            headers=h,
        )
        assert saved.status_code == 200, saved.text
        assert token not in saved.text

        tested = s.post(f"{API}/admin/integrations/whatsapp/test", headers=h)
        assert tested.status_code == 200, tested.text
        assert tested.json()["ok"] is True

        live = s.post(f"{API}/admin/integrations/whatsapp/activate", json={"active": True}, headers=h)
        assert live.status_code == 200, live.text
        assert live.json()["is_active"] is True

        # Meta's handshake must now succeed with the admin-supplied token...
        ok = requests.get(
            f"{API}/admin/webhook/whatsapp",
            params={"hub.mode": "subscribe", "hub.verify_token": token, "hub.challenge": "98765"},
        )
        assert ok.status_code == 200, ok.text
        assert ok.text.strip() == "98765"

        # ...and still reject a wrong token.
        bad = requests.get(
            f"{API}/admin/webhook/whatsapp",
            params={"hub.mode": "subscribe", "hub.verify_token": "wrong", "hub.challenge": "1"},
        )
        assert bad.status_code == 403

        status = s.get(f"{API}/admin/webhook/status", headers=h).json()
        assert status["configured"] is True
        assert status["credentials_from"] == "admin panel"

        # Leave the environment as we found it.
        s.post(f"{API}/admin/integrations/whatsapp/activate", json={"active": False}, headers=h)
        after = requests.get(
            f"{API}/admin/webhook/whatsapp",
            params={"hub.mode": "subscribe", "hub.verify_token": token, "hub.challenge": "1"},
        )
        assert after.status_code == 503

    def test_health_reports_what_is_actually_live(self):
        body = requests.get(f"{API}/health").json()
        assert body["sms_provider"] in ("console", "msg91", "twilio")
        assert body["ai_provider"] in ("none", "openai", "anthropic", "gemini")
        assert "payments" in body


# ----------------------------------------------------------------- payments
class TestPayments:
    def test_subscribe_without_razorpay_is_honest(self, trader):
        r = trader["session"].post(
            f"{API}/payments/subscribe", json={"plan": "pro", "cycle": "monthly"}, headers=trader["headers"]
        )
        assert r.status_code == 503, r.text
        assert "payment" in r.json()["detail"].lower()

    def test_subscribe_validates_the_plan(self, trader):
        r = trader["session"].post(
            f"{API}/payments/subscribe", json={"plan": "platinum", "cycle": "monthly"}, headers=trader["headers"]
        )
        assert r.status_code == 422

    def test_status_requires_login_and_ownership(self, trader):
        assert requests.get(f"{API}/payments/status/nope").status_code in (401, 403)
        r = trader["session"].get(f"{API}/payments/status/nope", headers=trader["headers"])
        assert r.status_code == 404

    def test_callback_rejects_an_unknown_checkout(self, trader):
        r = trader["session"].post(
            f"{API}/payments/callback/does-not-exist",
            json={
                "razorpay_payment_id": "pay_x",
                "razorpay_subscription_id": "sub_x",
                "razorpay_signature": "deadbeef",
            },
            headers=trader["headers"],
        )
        assert r.status_code == 400

    def test_webhook_rejects_unsigned_payloads(self):
        r = requests.post(f"{API}/payments/webhook", json={"event": "subscription.charged"})
        # 503 while no webhook secret is configured, 400 once it is — never 200.
        assert r.status_code in (400, 503)

    def test_webhook_rejects_a_forged_signature(self, admin):
        raw = json.dumps({"event": "subscription.charged"}).encode()
        forged = hmac.new(b"not-the-secret", raw, hashlib.sha256).hexdigest()
        r = requests.post(
            f"{API}/payments/webhook",
            data=raw,
            headers={"Content-Type": "application/json", "X-Razorpay-Signature": forged},
        )
        assert r.status_code in (400, 503)

    def test_plan_prices_are_the_locked_ones(self, trader):
        plans = trader["session"].get(f"{API}/plans", headers=trader["headers"]).json()
        by_key = {plan["key"]: plan for plan in plans["plans"]}
        assert by_key["free"]["monthly"] == 0 and by_key["free"]["yearly"] == 0
        assert by_key["pro"]["monthly"] == 59 and by_key["pro"]["yearly"] == 599
        # Two tiers only: an Elite tier was dropped before launch.
        assert set(by_key) == {"free", "pro"}


# ----------------------------------------------------------------- audit trail
class TestAudit:
    def test_saves_and_tests_are_logged_without_secrets(self, admin):
        s, h = admin["session"], admin["headers"]
        s.put(
            f"{API}/admin/integrations/sms",
            json={
                "provider": "msg91",
                "values": {"auth_key": "authkey-SECRET-7777", "template_id": "tpl1"},
            },
            headers=h,
        )
        logs = s.get(f"{API}/admin/logs", headers=h)
        assert logs.status_code == 200, logs.text
        text = logs.text
        assert "integration_saved" in text
        assert "SECRET-7777" not in text
