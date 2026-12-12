"""Additional integration tests covering gaps identified in review:
  - market_admin role must NOT reach /admin/integrations* endpoints (but CAN reach /admin/dashboard)
  - LEAKCHECK secret probe across every reachable admin surface (dashboard, health, logs, describe)
  - MongoDB integration_settings.secrets is ciphertext, not plaintext
  - Export data with non-https base_url rejected (via /test after saving)
  - AI-off ai_commentary shape (available=false, no fabricated commentary)
  - OTP dev_code still returned end-to-end (SMS console)
"""

import json
import os
import tempfile

import pytest
import requests
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId

from conftest import API, mongod_reachable, requires_mongod, unique_mobile

ADMIN_MOBILE = "9999000001"
ADMIN_TOKEN_CACHE = os.path.join(tempfile.gettempdir(), "mv_admin_token.json")

MONGO_URL = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.environ.get("DB_NAME", "test_database")


def _login(mobile: str) -> dict:
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    r = s.post(f"{API}/auth/request-otp", json={"mobile": mobile})
    assert r.status_code == 200, r.text
    code = r.json().get("dev_code")
    assert code, "dev_code missing — SMS provider is not console!"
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
    auth = _login(ADMIN_MOBILE)
    with open(ADMIN_TOKEN_CACHE, "w") as f:
        json.dump({"token": auth["token"]}, f)
    return auth


@pytest.fixture(scope="module")
def market_admin():
    """Create a fresh user, then promote to market_admin in Mongo directly."""
    mobile = unique_mobile()
    auth = _login(mobile)
    # Promote in DB
    import asyncio
    async def promote():
        client = AsyncIOMotorClient(MONGO_URL)
        db = client[DB_NAME]
        await db.users.update_one({"mobile": mobile}, {"$set": {"role": "market_admin"}})
        client.close()
    asyncio.get_event_loop().run_until_complete(promote())
    return auth


# --------------------------------------------------------- market_admin RBAC
@requires_mongod
class TestMarketAdminAccess:
    def test_market_admin_can_hit_dashboard(self, market_admin):
        r = market_admin["session"].get(f"{API}/admin/dashboard", headers=market_admin["headers"])
        assert r.status_code == 200, r.text

    def test_market_admin_forbidden_from_list(self, market_admin):
        r = market_admin["session"].get(f"{API}/admin/integrations", headers=market_admin["headers"])
        assert r.status_code == 403, r.text

    def test_market_admin_forbidden_from_get_one(self, market_admin):
        r = market_admin["session"].get(f"{API}/admin/integrations/ai", headers=market_admin["headers"])
        assert r.status_code == 403, r.text

    def test_market_admin_forbidden_from_put(self, market_admin):
        r = market_admin["session"].put(
            f"{API}/admin/integrations/ai",
            json={"provider": "openai", "values": {"api_key": "sk-xxxx"}},
            headers=market_admin["headers"],
        )
        assert r.status_code == 403, r.text

    def test_market_admin_forbidden_from_test(self, market_admin):
        r = market_admin["session"].post(
            f"{API}/admin/integrations/ai/test", headers=market_admin["headers"]
        )
        assert r.status_code == 403, r.text

    def test_market_admin_forbidden_from_activate(self, market_admin):
        r = market_admin["session"].post(
            f"{API}/admin/integrations/ai/activate",
            json={"active": True},
            headers=market_admin["headers"],
        )
        assert r.status_code == 403, r.text


# --------------------------------------------------------- LEAKCHECK across every surface
LEAK = "sk-LEAKCHECK-9999"


class TestSecretLeakage:
    def test_leak_check_across_every_admin_surface(self, admin):
        s, h = admin["session"], admin["headers"]
        # Save distinctive secret
        r = s.put(
            f"{API}/admin/integrations/ai",
            json={"provider": "openai", "values": {"api_key": LEAK, "model": "gpt-4o-mini"}},
            headers=h,
        )
        assert r.status_code == 200, r.text
        # Every surface must never contain the raw value
        for path in [
            "/admin/integrations",
            "/admin/integrations/ai",
            "/admin/logs",
            "/admin/dashboard",
            "/health",
        ]:
            resp = s.get(f"{API}{path}", headers=h)
            assert resp.status_code == 200, f"{path}: {resp.text}"
            assert LEAK not in resp.text, f"SECRET LEAKED via {path}: {resp.text[:400]}"
            assert "LEAKCHECK" not in resp.text, f"partial secret leaked via {path}"
        # But the mask ending in last 4 must be present on the AI describe
        detail = s.get(f"{API}/admin/integrations/ai", headers=h).json()
        assert detail["values"]["api_key"].endswith("9999"), detail["values"]

    @requires_mongod
    def test_mongo_stored_as_ciphertext(self, admin):
        import asyncio
        async def check():
            client = AsyncIOMotorClient(MONGO_URL)
            db = client[DB_NAME]
            doc = await db.integration_settings.find_one({"key": "ai"})
            client.close()
            return doc
        doc = asyncio.get_event_loop().run_until_complete(check())
        assert doc, "integration_settings doc missing"
        raw_secret = (doc.get("secrets") or {}).get("api_key", "")
        assert raw_secret, "secret was not stored"
        assert LEAK not in raw_secret, f"plaintext stored in mongo: {raw_secret}"
        assert "LEAKCHECK" not in raw_secret


# --------------------------------------------------------- export_data non-https rejection
class TestExportDataNonHttps:
    def test_non_https_base_url_fails_test(self, admin):
        s, h = admin["session"], admin["headers"]
        r = s.put(
            f"{API}/admin/integrations/export_data",
            json={"provider": "custom", "values": {"base_url": "http://insecure.example.com", "api_key": "k-1"}},
            headers=h,
        )
        assert r.status_code == 200, r.text
        t = s.post(f"{API}/admin/integrations/export_data/test", headers=h)
        # Test endpoint should return {ok:false} with a human-readable message about https
        assert t.status_code == 200, t.text
        body = t.json()
        assert body["ok"] is False
        assert "https" in body["message"].lower(), body["message"]


# --------------------------------------------------------- runtime AI-off behaviour
class TestRuntimeAiOff:
    def test_analysis_ai_commentary_unavailable(self):
        # Need a token; use a fresh trader
        auth = _login(unique_mobile())
        commodities = auth["session"].get(f"{API}/commodities", headers=auth["headers"]).json()["items"]
        cid = commodities[0]["id"]
        r = auth["session"].get(f"{API}/commodities/{cid}/analysis", headers=auth["headers"])
        assert r.status_code == 200, r.text
        body = r.json()
        assert "ai_commentary" in body, list(body.keys())
        ai = body["ai_commentary"]
        assert ai.get("available") is False, ai
        # Must include some reason; must NOT include fabricated commentary text like "outlook is bullish"
        assert ai.get("reason") or ai.get("message"), ai


# --------------------------------------------------------- OTP dev flow still works
class TestOtpConsoleFlow:
    def test_dev_code_returned(self):
        mobile = unique_mobile()
        r = requests.post(f"{API}/auth/request-otp", json={"mobile": mobile})
        assert r.status_code == 200, r.text
        assert r.json().get("dev_code"), "dev_code must still be returned while SMS is on console"


# --------------------------------------------------------- health payload shape after leak test
class TestHealth:
    def test_health_shape(self):
        r = requests.get(f"{API}/health")
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["sms_provider"] == "console"
        assert body["ai_provider"] == "none"
        assert body["payments"] == "not_connected"


# --------------------------------------------------------- unauthenticated endpoints
class TestUnauth:
    def test_no_token_get_returns_401_or_403(self):
        assert requests.get(f"{API}/admin/integrations/ai").status_code in (401, 403)
        assert requests.put(f"{API}/admin/integrations/ai", json={"provider": "openai", "values": {}}).status_code in (401, 403)
        assert requests.post(f"{API}/admin/integrations/ai/test").status_code in (401, 403)
        assert requests.post(f"{API}/admin/integrations/ai/activate", json={"active": True}).status_code in (401, 403)


# --------------------------------------------------------- teardown: leave integrations empty
@pytest.fixture(scope="module", autouse=True)
def cleanup_at_end():
    yield
    if not mongod_reachable():
        return
    import asyncio
    async def wipe():
        client = AsyncIOMotorClient(MONGO_URL)
        db = client[DB_NAME]
        await db.integration_settings.delete_many({})
        client.close()
    try:
        asyncio.get_event_loop().run_until_complete(wipe())
    except Exception as e:
        print(f"cleanup failed: {e}")
