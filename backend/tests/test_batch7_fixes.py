"""End-to-end tests for the 7 targeted fixes (Jan 2026).

Items covered:
  1. Combined onboarding (4 steps) — final POST /api/onboarding succeeds.
  2. business_types: no 'manufacturer' anywhere (reference + backend reject).
  3. Hindi localization for News + Commodity content.
  4. Interactive price chart data (market endpoint enrichment).
  5. Connect page (directory endpoint unchanged still works).
  6. Admin session: super admin login + refresh-token revoke on logout.
  7. Admin businesses directory: add, dup 409, import preview/commit, list, RBAC.

Notes on xdist:
  pytest.ini pins -n 2 --dist loadscope. Every OTP login for the SUPER_ADMIN
  mobile is 30s-cooldown limited, so we mint the admin JWT directly (same
  pattern as test_admin.py's admin_auth fixture) and cache it in /tmp.
"""

import csv
import io
import json
import os
import random
import tempfile

import pytest
import requests

from conftest import API

SUPER_ADMIN_MOBILE = "9999000001"
ADMIN_TOKEN_CACHE = os.path.join(tempfile.gettempdir(), "mv_admin_token.json")


# ---------------- helpers ----------------

def _fresh_mobile():
    return f"97{random.randint(10, 99)}{random.randint(100000, 999999)}"


def _login(mobile):
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    r = s.post(f"{API}/auth/request-otp", json={"mobile": mobile}, timeout=15)
    assert r.status_code == 200, r.text
    code = r.json()["dev_code"]
    v = s.post(f"{API}/auth/verify-otp", json={"mobile": mobile, "code": code}, timeout=15)
    assert v.status_code == 200, v.text
    return v.json(), s


def _mint_admin_token():
    if os.path.exists(ADMIN_TOKEN_CACHE):
        try:
            with open(ADMIN_TOKEN_CACHE) as f:
                cached = json.load(f)
            probe = requests.get(
                f"{API}/admin/me",
                headers={"Authorization": f"Bearer {cached['token']}"},
                timeout=10,
            )
            if probe.status_code == 200:
                return cached["token"]
        except Exception:
            pass

    import asyncio
    from dotenv import load_dotenv

    load_dotenv("/app/backend/.env")
    from app.core.db import get_db
    from app.core.security import create_access_token

    async def _id():
        doc = await get_db().users.find_one({"mobile": SUPER_ADMIN_MOBILE})
        assert doc, "admin user not seeded"
        return str(doc["_id"])

    tok = create_access_token(asyncio.run(_id()), "super_admin")
    with open(ADMIN_TOKEN_CACHE, "w") as f:
        json.dump({"token": tok}, f)
    return tok


@pytest.fixture(scope="module")
def admin_headers():
    tok = _mint_admin_token()
    return {"Authorization": f"Bearer {tok}", "Content-Type": "application/json"}


@pytest.fixture(scope="module")
def user_headers():
    tokens, _s = _login(_fresh_mobile())
    return {"Authorization": f"Bearer {tokens['access_token']}", "Content-Type": "application/json"}


# ---------------- ITEM 2: business types ----------------

class TestBusinessTypes:
    def test_reference_returns_six_types_no_manufacturer(self):
        r = requests.get(f"{API}/reference/business-types", timeout=15)
        assert r.status_code == 200, r.text
        types = r.json()["business_types"]
        keys = [t["key"] for t in types]
        assert set(keys) == {"trader", "exporter", "importer", "broker", "processor", "warehouse"}
        assert "manufacturer" not in keys
        assert len(types) == 6

    def test_onboarding_rejects_manufacturer(self):
        tokens, _ = _login(_fresh_mobile())
        h = {"Authorization": f"Bearer {tokens['access_token']}"}
        payload = {
            "name": "T",
            "business_name": "TEST_MfgBiz",
            "business_types": ["manufacturer"],
            "commodity_ids": [],
            "state": "Rajasthan",
            "city": "Kota",
        }
        r = requests.post(f"{API}/onboarding", json=payload, headers=h, timeout=15)
        assert r.status_code in (400, 422), r.text


# ---------------- ITEM 1: onboarding e2e ----------------

class TestOnboardingFlow:
    def test_new_user_full_onboarding_succeeds(self):
        tokens, _ = _login(_fresh_mobile())
        h = {"Authorization": f"Bearer {tokens['access_token']}"}
        me = requests.get(f"{API}/me", headers=h, timeout=15)
        assert me.status_code == 200
        # /me returns {user, business, entitlements, ...}. Before onboarding business is None.
        assert me.json().get("business") in (None, {}), me.json()

        payload = {
            "name": "TEST User",
            "business_name": "TEST_LaxmiTraders_ONB",
            "business_types": ["trader", "exporter"],
            "commodity_ids": [],
            "state": "Rajasthan",
            "city": "Kota",
        }
        r = requests.post(f"{API}/onboarding", json=payload, headers=h, timeout=15)
        assert r.status_code == 200, r.text

        me2 = requests.get(f"{API}/me", headers=h, timeout=15)
        assert me2.status_code == 200
        body = me2.json()
        biz = body.get("business") or {}
        assert biz.get("business_name") == "TEST_LaxmiTraders_ONB"
        assert biz.get("city") == "Kota"
        assert biz.get("state") == "Rajasthan"
        assert "trader" in biz.get("business_types", [])

    def test_onboarding_requires_business_types(self):
        tokens, _ = _login(_fresh_mobile())
        h = {"Authorization": f"Bearer {tokens['access_token']}"}
        payload = {
            "name": "Test",
            "business_name": "TEST_NoTypes",
            "business_types": [],
            "commodity_ids": [],
            "state": "Rajasthan",
            "city": "Kota",
        }
        r = requests.post(f"{API}/onboarding", json=payload, headers=h, timeout=15)
        assert r.status_code == 400, r.text


# ---------------- ITEM 3: Hindi localization ----------------

class TestHindiLocalization:
    def test_news_detail_has_hindi_fields(self, user_headers):
        lst = requests.get(f"{API}/news?limit=20", headers=user_headers, timeout=15)
        assert lst.status_code == 200, lst.text
        items = lst.json().get("items", [])
        assert len(items) > 0, "no news items seeded"

        found_hi = False
        checked = 0
        for it in items[:20]:
            nid = it["id"]
            d = requests.get(f"{API}/news/{nid}", headers=user_headers, timeout=15)
            assert d.status_code == 200, d.text
            body = d.json()
            checked += 1
            if any(body.get(k) for k in ("headline_hi", "summary_hi", "paragraphs_hi", "takeaways_hi")):
                found_hi = True
                if body.get("paragraphs_hi"):
                    assert isinstance(body["paragraphs_hi"], list)
                if body.get("takeaways_hi"):
                    assert isinstance(body["takeaways_hi"], list)
                break
        assert found_hi, f"none of the {checked} checked articles had *_hi fields"

    def test_commodity_has_hindi_name(self, user_headers):
        r = requests.get(f"{API}/commodities?limit=50", headers=user_headers, timeout=15)
        assert r.status_code == 200, r.text
        j = r.json()
        items = j.get("items") if isinstance(j, dict) else j
        assert isinstance(items, list) and len(items) > 0
        with_hi = [c for c in items if c.get("name_hi")]
        assert len(with_hi) > 0, "no commodities have name_hi populated"


# ---------------- ITEM 4: interactive price chart ----------------

class TestCommodityMarketChart:
    def test_market_endpoint_returns_enriched_chart_points(self, user_headers):
        r = requests.get(f"{API}/commodities?limit=5", headers=user_headers, timeout=15)
        assert r.status_code == 200
        j = r.json()
        items = j.get("items") if isinstance(j, dict) else j
        assert items

        errors = []
        for c in items:
            cid = c["id"]
            m = requests.get(f"{API}/commodities/{cid}/market?period=1M", headers=user_headers, timeout=15)
            assert m.status_code == 200, m.text
            data = m.json()
            points = (
                data.get("chart")
                or data.get("points")
                or data.get("chart_points")
                or data.get("history")
                or []
            )
            if not points:
                errors.append(f"{cid}: no chart points; keys={list(data.keys())}")
                continue
            p0 = points[0]
            if not ({"date", "price"}.issubset(p0.keys())):
                errors.append(f"{cid}: missing date/price in {list(p0.keys())}")
                continue
            enrichers = ("min_price", "max_price", "market_name", "state")
            if not any(k in p0 for k in enrichers):
                errors.append(f"{cid}: no enrichers in {list(p0.keys())}")
                continue
            # success on at least one commodity
            return
        pytest.fail("No commodity had enriched chart points. " + "; ".join(errors))


# ---------------- ITEM 5: Connect endpoints unchanged ----------------

class TestConnect:
    def test_connect_home(self, user_headers):
        r = requests.get(f"{API}/connect/home", headers=user_headers, timeout=15)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "business_types" in body
        assert "recommended" in body
        assert "featured" in body
        # business_types on /connect/home also must not include manufacturer
        keys = [t["key"] for t in body["business_types"]]
        assert "manufacturer" not in keys
        assert set(keys) == {"trader", "exporter", "importer", "broker", "processor", "warehouse"}

    def test_connect_search_filters(self, user_headers):
        # Filter by business_type
        r = requests.get(
            f"{API}/connect/search?business_type=trader&limit=5",
            headers=user_headers,
            timeout=15,
        )
        assert r.status_code == 200, r.text

        # verified_only filter
        r2 = requests.get(
            f"{API}/connect/search?verified_only=true&limit=5",
            headers=user_headers,
            timeout=15,
        )
        assert r2.status_code == 200, r2.text

        # state filter
        r3 = requests.get(
            f"{API}/connect/search?state=Rajasthan&limit=5",
            headers=user_headers,
            timeout=15,
        )
        assert r3.status_code == 200, r3.text


# ---------------- ITEM 6: admin session / logout ----------------

class TestAdminSession:
    def test_super_admin_role(self, admin_headers):
        r = requests.get(f"{API}/admin/me", headers=admin_headers, timeout=15)
        assert r.status_code == 200, r.text
        body = r.json()
        # /admin/me returns { role: ... } or nested; accept either.
        role = body.get("role") or (body.get("user") or {}).get("role")
        assert role == "super_admin", body

    def test_logout_revokes_refresh_token(self):
        # Fresh non-admin login to safely test logout without invalidating admin session
        tokens, _s = _login(_fresh_mobile())
        h = {"Authorization": f"Bearer {tokens['access_token']}", "Content-Type": "application/json"}
        refresh = tokens.get("refresh_token")
        assert refresh, tokens

        r = requests.post(
            f"{API}/auth/logout",
            json={"refresh_token": refresh},
            headers=h,
            timeout=15,
        )
        assert r.status_code in (200, 204), r.text

        rr = requests.post(f"{API}/auth/refresh", json={"refresh_token": refresh}, timeout=15)
        assert rr.status_code in (401, 403), (
            f"expected auth failure after logout, got {rr.status_code}: {rr.text}"
        )

    def test_admin_route_forbidden_for_regular_user(self):
        tokens, _s = _login(_fresh_mobile())
        h = {"Authorization": f"Bearer {tokens['access_token']}"}
        r = requests.get(f"{API}/admin/businesses", headers=h, timeout=15)
        assert r.status_code == 403, r.text


# ---------------- ITEM 7: admin businesses directory ----------------

class TestAdminBusinesses:
    def test_list_businesses_super_admin(self, admin_headers):
        r = requests.get(f"{API}/admin/businesses", headers=admin_headers, timeout=15)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "items" in body
        assert "counts" in body
        counts = body["counts"]
        for k in ("total", "unclaimed", "pending"):
            assert k in counts

    def test_list_status_filters(self, admin_headers):
        for status in ("all", "unclaimed", "pending", "verified"):
            r = requests.get(
                f"{API}/admin/businesses?status={status}", headers=admin_headers, timeout=15
            )
            assert r.status_code == 200, f"status={status}: {r.text}"

    def test_create_business_and_reject_duplicates(self, admin_headers):
        suffix = random.randint(10000, 99999)
        mobile = f"9800{random.randint(100000, 999999)}"
        payload = {
            "business_name": f"TEST_AdminBiz_{suffix}",
            "contact_name": "TEST Owner",
            "mobile": mobile,
            "state": "Rajasthan",
            "city": "Kota",
            "business_types": ["trader"],
            "commodities": "",
            "gst_number": "",
            "source_reference": "pytest",
        }
        r = requests.post(f"{API}/admin/businesses", json=payload, headers=admin_headers, timeout=15)
        assert r.status_code == 200, r.text
        assert r.json().get("success") is True

        # Duplicate by same name+city → 409
        dup = requests.post(f"{API}/admin/businesses", json=payload, headers=admin_headers, timeout=15)
        assert dup.status_code == 409, dup.text

        # Duplicate by mobile (different name+city) → 409
        dup2 = requests.post(
            f"{API}/admin/businesses",
            json={**payload, "business_name": f"TEST_OtherName_{suffix}", "city": "Jaipur"},
            headers=admin_headers,
            timeout=15,
        )
        assert dup2.status_code == 409, dup2.text

    def test_reject_manufacturer_business_type(self, admin_headers):
        payload = {
            "business_name": "TEST_MfgReject",
            "contact_name": "x",
            "state": "Rajasthan",
            "city": "Kota",
            "business_types": ["manufacturer"],
        }
        r = requests.post(f"{API}/admin/businesses", json=payload, headers=admin_headers, timeout=15)
        assert r.status_code in (400, 422), r.text

    def test_template_csv(self, admin_headers):
        r = requests.get(f"{API}/admin/businesses/template", headers=admin_headers, timeout=15)
        assert r.status_code == 200, r.text
        assert "text/csv" in r.headers.get("content-type", "")
        assert "Business Name" in r.text

    def test_import_preview_and_commit(self, admin_headers):
        s = random.randint(100000, 999999)
        buf = io.StringIO()
        w = csv.writer(buf)
        w.writerow([
            "Business Name", "Contact/Owner Name", "Mobile", "State", "City",
            "Business Type(s)", "Commodities Dealt", "GSTIN", "Source/Reference", "Status",
        ])
        good_name = f"TEST_BulkBiz_A_{s}"
        w.writerow([good_name, "Owner A", f"9800{random.randint(100000, 999999)}",
                    "Rajasthan", "Kota", "Trader", "", "", "pytest", "Pending"])
        w.writerow([good_name, "Owner A2", "", "Rajasthan", "Kota", "Trader",
                    "", "", "pytest", "Pending"])  # dup within file
        w.writerow(["", "no-name", "", "Rajasthan", "Kota", "Trader",
                    "", "", "pytest", "Pending"])  # invalid

        # multipart upload: don't send JSON content-type
        hdrs = {"Authorization": admin_headers["Authorization"]}
        files = {"file": ("bulk.csv", buf.getvalue().encode(), "text/csv")}
        r = requests.post(
            f"{API}/admin/businesses/import/preview",
            headers=hdrs,
            files=files,
            timeout=30,
        )
        assert r.status_code == 200, r.text
        body = r.json()
        summary = body.get("summary", {})
        assert summary.get("total") == 3
        assert summary.get("ok") == 1
        assert summary.get("duplicates") == 1
        assert summary.get("invalid") == 1
        rows = body.get("rows", [])
        assert len(rows) == 3
        assert rows[0]["status"] == "ok"
        assert rows[1]["status"] == "duplicate"
        assert rows[2]["status"] == "error"

        # Commit only the ok row (payload rows must match AdminBusinessIn)
        good = rows[0]["data"]
        bt = good.get("business_types")
        if not isinstance(bt, list):
            bt = ["trader"]
        commit_payload = {
            "rows": [
                {
                    "business_name": good.get("business_name") or good_name,
                    "contact_name": good.get("contact_name"),
                    "mobile": good.get("mobile"),
                    "state": good.get("state") or "Rajasthan",
                    "city": good.get("city") or "Kota",
                    "business_types": bt,
                    "commodities": good.get("commodities") or "",
                    "gst_number": good.get("gst_number") or "",
                    "source_reference": good.get("source_reference") or "pytest",
                }
            ]
        }
        c = requests.post(
            f"{API}/admin/businesses/import/commit",
            json=commit_payload,
            headers=admin_headers,
            timeout=30,
        )
        assert c.status_code == 200, c.text
        cbody = c.json()
        assert cbody.get("created") == 1, cbody
        assert cbody.get("skipped") == 0, cbody

        # A second commit of the same row must be skipped (duplicate).
        c2 = requests.post(
            f"{API}/admin/businesses/import/commit",
            json=commit_payload,
            headers=admin_headers,
            timeout=30,
        )
        assert c2.status_code == 200, c2.text
        cb2 = c2.json()
        assert cb2.get("created") == 0, cb2
        assert cb2.get("skipped") == 1, cb2

    def test_admin_businesses_forbid_non_super_admin(self):
        tokens, _ = _login(_fresh_mobile())
        h = {"Authorization": f"Bearer {tokens['access_token']}"}
        r1 = requests.get(f"{API}/admin/businesses", headers=h, timeout=15)
        r2 = requests.get(f"{API}/admin/businesses/template", headers=h, timeout=15)
        assert r1.status_code == 403
        assert r2.status_code == 403
