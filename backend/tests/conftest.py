"""Shared fixtures for MandiVista backend tests."""
import os
import random
import time

# Some tests import app modules directly to exercise pure functions. app.core.config
# reads its required variables at import time and raises if one is missing, so the
# defaults below stand in for a deployed environment. They are only ever used by
# in-process imports; the HTTP tests talk to whatever EXPO_PUBLIC_BACKEND_URL names.
for _key, _value in {
    "MONGO_URL": "mongodb://localhost:27017",
    "DB_NAME": "test_database",
    "JWT_SECRET": "test-only-secret",
    "JWT_ALGORITHM": "HS256",
    "ACCESS_TOKEN_TTL_MINUTES": "60",
    "REFRESH_TOKEN_TTL_DAYS": "30",
    "OTP_LENGTH": "6",
    "OTP_TTL_SECONDS": "300",
    "OTP_MAX_ATTEMPTS": "5",
    "OTP_RESEND_COOLDOWN_SECONDS": "30",
    "OTP_MAX_SENDS_PER_HOUR": "10",
    "SMS_PROVIDER": "console",
    "AI_PROVIDER": "none",
    "FREE_DAILY_CONTACT_LIMIT": "3",
    "PRO_TRIAL_DAYS": "7",
}.items():
    os.environ.setdefault(_key, _value)

import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://market-data-12.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="session")
def base_url():
    return API


@pytest.fixture
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


def unique_mobile() -> str:
    """Return a fresh 10-digit Indian mobile (starts 6-9) for isolated tests."""
    # 9700000101..9700099999 style: prefix + random 6 digits
    return f"97{random.randint(10, 99)}{random.randint(100000, 999999)}"


@pytest.fixture
def new_mobile():
    return unique_mobile()


def request_otp(client, mobile):
    return client.post(f"{API}/auth/request-otp", json={"mobile": mobile})


def verify_otp(client, mobile, code):
    return client.post(f"{API}/auth/verify-otp", json={"mobile": mobile, "code": code})


def login(client, mobile=None):
    """Full flow: request-otp -> verify-otp. Returns (tokens dict, mobile)."""
    mobile = mobile or unique_mobile()
    r = request_otp(client, mobile)
    assert r.status_code == 200, r.text
    code = r.json()["dev_code"]
    v = verify_otp(client, mobile, code)
    assert v.status_code == 200, v.text
    return v.json(), mobile

_CONSENT_VERSION: str | None = None


def consent_version() -> str:
    """The policy version the app shows before contact matching.

    Contact sync is refused without a consent version (DPDP), so tests grant it
    exactly as the app does: read the notice, send back the version it carried.
    """
    global _CONSENT_VERSION
    if _CONSENT_VERSION is None:
        r = requests.get(f"{API}/legal/consent-notice", timeout=20)
        assert r.status_code == 200, r.text
        _CONSENT_VERSION = r.json()["version"]
    return _CONSENT_VERSION

WEBHOOK_SECRET = os.environ.get("TEST_WHATSAPP_APP_SECRET", "test-webhook-secret")


def post_signed_webhook(session, payload: dict, secret: str = WEBHOOK_SECRET):
    """POST to the WhatsApp webhook the way Meta does: raw JSON body signed with
    X-Hub-Signature-256. The server under test must run with the same
    WHATSAPP_APP_SECRET (TEST_WHATSAPP_APP_SECRET overrides the default)."""
    import hashlib
    import hmac
    import json

    body = json.dumps(payload).encode()
    signature = "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return session.post(
        f"{API}/admin/webhook/whatsapp",
        data=body,
        headers={"Content-Type": "application/json", "X-Hub-Signature-256": signature},
    )


def mongod_reachable() -> bool:
    """True when MONGO_URL answers. A few tests read the database directly."""
    try:
        from pymongo import MongoClient

        MongoClient(os.environ["MONGO_URL"], serverSelectionTimeoutMS=1500).admin.command("ping")
        return True
    except Exception:
        return False


requires_mongod = pytest.mark.skipif(
    not mongod_reachable(),
    reason="needs a reachable MongoDB at MONGO_URL (these tests read the database directly)",
)
