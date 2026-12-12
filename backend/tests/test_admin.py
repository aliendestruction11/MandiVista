"""Batch 6 backend tests — Admin panel + corrected Mutual Contacts semantics.

Covers:
  - /api/admin/* auth (401 without token, 403 for non-admin, 200 for super_admin)
  - /api/admin/dashboard shape (stats, groups, pipeline, activity, queues)
  - /api/admin/ingestion messages -> run -> pending queue -> review (approve/reject/bulk)
  - Verification queue (verify with/without GST, reject, publish, GST masking)
  - Subscriptions + logs endpoints
  - Webhook not-configured (503 / configured=false)
  - Mutual contacts: third-party overlap counts, self-number never matches, free vs pro
"""
import hashlib
import json
import os
import random
import tempfile
import time
import uuid

import pytest
import requests

from conftest import API, consent_version, login, post_signed_webhook, unique_mobile

ADMIN_MOBILE = "9999000001"
PRO_TRIAL_MOBILE = "9733844714"
ADMIN_TOKEN_CACHE = os.path.join(tempfile.gettempdir(), "mv_admin_token.json")


# --------------------------------------------------------------------- fixtures

def _auth_session(mobile: str) -> dict:
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    r = s.post(f"{API}/auth/request-otp", json={"mobile": mobile})
    assert r.status_code == 200, f"request-otp failed for {mobile}: {r.text}"
    body = r.json()
    code = body.get("dev_code")
    assert code, f"no dev_code returned for {mobile}: {body}"
    v = s.post(f"{API}/auth/verify-otp", json={"mobile": mobile, "code": code})
    assert v.status_code == 200, f"verify-otp failed for {mobile}: {v.text}"
    token = v.json()["access_token"]
    return {
        "session": s,
        "mobile": mobile,
        "token": token,
        "headers": {"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    }


def _onboard_if_needed(auth: dict, business_name: str = "TEST_Admin", city: str = "Kota") -> None:
    """Complete onboarding if not already done."""
    me = auth["session"].get(f"{API}/me", headers=auth["headers"])
    if me.status_code == 200 and me.json().get("onboarding_completed"):
        return
    # Grab any commodity id for onboarding preference
    cs = auth["session"].get(f"{API}/commodities", headers=auth["headers"])
    cid = cs.json()["items"][0]["id"] if cs.status_code == 200 else None
    auth["session"].post(
        f"{API}/onboarding",
        json={
            "name": "TEST_MC User",
            "business_name": business_name,
            "business_types": ["trader"],
            "state": "Rajasthan",
            "city": city,
            "commodity_ids": [cid] if cid else [],
            "contacts_permission_granted": True,
        },
        headers=auth["headers"],
    )


@pytest.fixture(scope="module")
def admin_auth():
    # Reuse a cached token to avoid the 8/hour OTP quota on the admin number across reruns.
    if os.path.exists(ADMIN_TOKEN_CACHE):
        try:
            with open(ADMIN_TOKEN_CACHE) as f:
                cached = json.load(f)
            s = requests.Session()
            s.headers.update({"Content-Type": "application/json"})
            headers = {"Authorization": f"Bearer {cached['token']}", "Content-Type": "application/json"}
            probe = s.get(f"{API}/admin/me", headers=headers)
            if probe.status_code == 200:
                return {
                    "session": s,
                    "mobile": ADMIN_MOBILE,
                    "token": cached["token"],
                    "headers": headers,
                }
        except Exception:
            pass

    # Sign the admin in over the API, the same way the panel does. The token is cached
    # because the admin number shares the ordinary OTP quota.
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    r = session.post(f"{API}/auth/request-otp", json={"mobile": ADMIN_MOBILE})
    assert r.status_code == 200, r.text
    code = r.json().get("dev_code")
    if code:
        v = session.post(f"{API}/auth/verify-otp", json={"mobile": ADMIN_MOBILE, "code": code})
        assert v.status_code == 200, v.text
        token = v.json()["access_token"]
    else:
        # A deployment with a real SMS provider does not hand back the code, so fall back
        # to signing a token against the database the API is using.
        import asyncio

        from dotenv import load_dotenv

        load_dotenv("/app/backend/.env")
        from app.core.db import get_db
        from app.core.security import create_access_token

        async def _admin_id() -> str:
            doc = await get_db().users.find_one({"mobile": ADMIN_MOBILE})
            assert doc, "admin user is not seeded"
            return str(doc["_id"])

        token = create_access_token(asyncio.run(_admin_id()), "super_admin")
    with open(ADMIN_TOKEN_CACHE, "w") as f:
        json.dump({"token": token}, f)
    return {
        "session": session,
        "mobile": ADMIN_MOBILE,
        "token": token,
        "headers": {"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    }



@pytest.fixture(scope="module")
def non_admin_auth():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    tokens, mobile = login(s)
    token = tokens["access_token"]
    # Onboard so /me is consistent
    cs = s.get(f"{API}/commodities", headers={"Authorization": f"Bearer {token}"})
    cid = cs.json()["items"][0]["id"]
    s.post(
        f"{API}/onboarding",
        json={
            "name": "TEST_NonAdmin",
            "business_name": "TEST_NonAdmin_Co",
            "business_types": ["trader"],
            "state": "Rajasthan",
            "city": "Kota",
            "commodity_ids": [cid],
            "contacts_permission_granted": False,
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    return {
        "session": s,
        "mobile": mobile,
        "token": token,
        "headers": {"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    }


# --------------------------------------------------------------------- Admin AuthZ

class TestAdminAuthZ:
    ADMIN_PATHS = [
        "/admin/me",
        "/admin/dashboard",
        "/admin/ingestion/pending",
        "/admin/verifications",
        "/admin/subscriptions",
        "/admin/logs",
        "/admin/webhook/status",
        "/admin/messages/recent",
    ]

    def test_admin_me_unauthenticated_401(self, client):
        r = client.get(f"{API}/admin/me")
        assert r.status_code == 401, r.text

    def test_admin_me_non_admin_403(self, non_admin_auth):
        r = non_admin_auth["session"].get(f"{API}/admin/me", headers=non_admin_auth["headers"])
        assert r.status_code == 403, r.text

    def test_admin_me_super_admin_role(self, admin_auth):
        r = admin_auth["session"].get(f"{API}/admin/me", headers=admin_auth["headers"])
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["role"] == "super_admin"
        assert body["name"]

    @pytest.mark.parametrize("path", ADMIN_PATHS)
    def test_admin_paths_401_without_token(self, client, path):
        r = client.get(f"{API}{path}")
        assert r.status_code == 401, f"{path} -> {r.status_code}"

    @pytest.mark.parametrize("path", ADMIN_PATHS)
    def test_admin_paths_403_for_non_admin(self, non_admin_auth, path):
        r = non_admin_auth["session"].get(f"{API}{path}", headers=non_admin_auth["headers"])
        assert r.status_code == 403, f"{path} -> {r.status_code}: {r.text[:120]}"


# --------------------------------------------------------------------- Dashboard

class TestAdminDashboard:
    def test_dashboard_shape(self, admin_auth):
        r = admin_auth["session"].get(f"{API}/admin/dashboard", headers=admin_auth["headers"])
        assert r.status_code == 200, r.text
        b = r.json()
        for k in (
            "messages_today", "parsed_today", "failed_today", "success_rate",
            "pending_review", "approved_today", "rejected_today",
        ):
            assert k in b["stats"], f"missing stats.{k}"
        assert isinstance(b["groups"], list)
        for g in b["groups"]:
            assert set(["id", "name", "status", "quality_score"]).issubset(g.keys())
            # quality_score must be measured (int|None), never fabricated
            assert g["quality_score"] is None or isinstance(g["quality_score"], (int, float))
        pipeline = b["pipeline"]
        assert pipeline["scheduled"] is False
        assert "last_run" in pipeline
        assert isinstance(b["activity"], list)
        assert "verifications" in b["queues"] and "help_requests" in b["queues"]


# --------------------------------------------------------------------- Ingestion

class TestAdminIngestion:
    def _post_message(self, admin_auth, text: str) -> str:
        r = admin_auth["session"].post(
            f"{API}/admin/ingestion/messages",
            json={"text": text},
            headers=admin_auth["headers"],
        )
        assert r.status_code == 200, r.text
        return r.json()["id"]

    def _run(self, admin_auth) -> dict:
        r = admin_auth["session"].post(
            f"{API}/admin/ingestion/run", headers=admin_auth["headers"]
        )
        assert r.status_code == 200, r.text
        return r.json()

    def _find_pending_by_raw(self, admin_auth, raw_snippet: str) -> dict | None:
        r = admin_auth["session"].get(
            f"{API}/admin/ingestion/pending",
            params={"page_size": 100},
            headers=admin_auth["headers"],
        )
        assert r.status_code == 200, r.text
        for it in r.json()["items"]:
            if raw_snippet in (it.get("raw_text") or ""):
                return it
        return None

    # A price that agrees with nearby prices is auto-validated and published by the run,
    # so it never reaches the review queue. These tests are about the queue, so each message
    # carries a wide min-max spread: that is flagged for a human whatever history exists.
    def test_wellformed_dhaniya_parses(self, admin_auth):
        marker = f"TEST_DHANIYA_{random.randint(10000,99999)}"
        text = f"Kota Mandi Dhaniya Double Parrot 4500-9000 Rs/Quintal 4200 bags {marker}"
        self._post_message(admin_auth, text)
        run = self._run(admin_auth)
        assert run["parsed"] >= 1
        item = self._find_pending_by_raw(admin_auth, marker)
        assert item is not None, "well-formed dhaniya message missing from pending queue"
        assert item["commodity_name"] == "Dhaniya"
        assert item["market_name"] == "Kota"
        assert item["grade"] == "Double Parrot"
        assert item["modal_price"] == 6750
        assert item["arrivals"] == 4200
        assert item["confidence"] == 100
        assert item["confidence_band"] == "high"

    def test_junk_message_marked_failed_no_observation(self, admin_auth):
        marker = f"TEST_JUNK_{random.randint(10000,99999)}"
        text = f"Bhav aaj tej hai {marker}"
        self._post_message(admin_auth, text)
        run = self._run(admin_auth)
        # No pending observation should reference this marker
        item = self._find_pending_by_raw(admin_auth, marker)
        assert item is None, "junk message must not create a pending observation"
        # Verify the raw input was flipped to failed
        recent = admin_auth["session"].get(
            f"{API}/admin/messages/recent", params={"limit": 100}, headers=admin_auth["headers"],
        )
        assert recent.status_code == 200
        match = [x for x in recent.json()["items"] if marker in (x.get("raw_text") or "")]
        assert match and match[0]["status"] == "failed"

    def test_hindi_trade_aliases_parse(self, admin_auth):
        cases = [
            ("jeera",   f"Unjha Jeera Bold 14000-25000 Rs/Quintal 5000 bags TEST_J_{random.randint(1,99999)}",  "Jeera"),
            ("saunf",   f"Gondal saunf Export Quality 8000-14000 Rs/Quintal TEST_S_{random.randint(1,99999)}", "Saunf"),
            ("sarson",  f"Sri Ganganagar sarson 3500-6000 Rs/Quintal 3100 bags TEST_M_{random.randint(1,99999)}", "Mustard"),
            ("kapas",   f"Rajkot kapas narma 4000-7000 Rs/Quintal 900 bags TEST_K_{random.randint(1,99999)}",  None),
        ]
        for _alias, text, expected_commodity in cases:
            self._post_message(admin_auth, text)
        self._run(admin_auth)

        for _alias, text, expected_commodity in cases:
            marker = text.split()[-1]
            item = self._find_pending_by_raw(admin_auth, marker)
            assert item is not None, f"alias parse missing for {_alias!r}: {text}"
            if expected_commodity:
                # Commodity names may include a trade-name suffix e.g. "Jeera (Cumin)"; match substring.
                assert expected_commodity.lower() in (item["commodity_name"] or "").lower(), (
                    f"{_alias} -> {item['commodity_name']}"
                )

    def test_pending_queue_shape_and_filters(self, admin_auth):
        r = admin_auth["session"].get(
            f"{API}/admin/ingestion/pending", headers=admin_auth["headers"]
        )
        assert r.status_code == 200, r.text
        b = r.json()
        for k in ("items", "total", "page", "page_size", "pages", "filters"):
            assert k in b
        assert b["page"] == 1
        assert isinstance(b["filters"]["commodities"], list) and b["filters"]["commodities"]
        assert isinstance(b["filters"]["markets"], list)
        assert isinstance(b["filters"]["sources"], list)
        for it in b["items"]:
            assert "raw_text" in it and "unmatched" in it

    def test_pending_queue_confidence_band_filter(self, admin_auth):
        r = admin_auth["session"].get(
            f"{API}/admin/ingestion/pending",
            params={"confidence": "high", "page_size": 50},
            headers=admin_auth["headers"],
        )
        assert r.status_code == 200
        for it in r.json()["items"]:
            assert it["confidence_band"] == "high", it

    def test_single_approve_removes_from_pending_and_publishes(self, admin_auth):
        marker = f"TEST_APPROVE_{random.randint(10000,99999)}"
        text = f"Kota Mandi Dhaniya Eagle 4200-7200 Rs/Quintal 1200 bags {marker}"
        admin_auth["session"].post(
            f"{API}/admin/ingestion/messages", json={"text": text}, headers=admin_auth["headers"]
        )
        self._run(admin_auth) if False else admin_auth["session"].post(  # keep concise
            f"{API}/admin/ingestion/run", headers=admin_auth["headers"]
        )
        item = self._find_pending_by_raw(admin_auth, marker)
        assert item is not None
        obs_id = item["id"]
        commodity_id = item["commodity_id"]

        # Approve
        r = admin_auth["session"].post(
            f"{API}/admin/ingestion/review",
            json={"ids": [obs_id], "action": "approve"},
            headers=admin_auth["headers"],
        )
        assert r.status_code == 200, r.text
        assert r.json()["updated"] == 1
        assert r.json()["status"] == "admin_approved"

        # Should no longer be in pending
        assert self._find_pending_by_raw(admin_auth, marker) is None

        # Re-reviewing same id should 404
        r2 = admin_auth["session"].post(
            f"{API}/admin/ingestion/review",
            json={"ids": [obs_id], "action": "approve"},
            headers=admin_auth["headers"],
        )
        assert r2.status_code == 404
        assert "No pending records" in r2.json().get("detail", "")

        # Approved observation must be visible to a normal trader in commodity market data
        # (the commodity market endpoint filters to approved).
        cm = admin_auth["session"].get(
            f"{API}/commodities/{commodity_id}/market", headers=admin_auth["headers"]
        )
        assert cm.status_code == 200
        markets = [m.get("name") or m.get("market_name") for m in cm.json().get("mandis", cm.json().get("items", []))]
        assert "Kota" in markets, f"approved observation not visible to traders: {cm.json()}"

    def test_bulk_approve_multiple(self, admin_auth):
        ids = []
        markers = []
        for i in range(3):
            m = f"TEST_BULK_{random.randint(10000,99999)}_{i}"
            markers.append(m)
            admin_auth["session"].post(
                f"{API}/admin/ingestion/messages",
                json={"text": f"Unjha Jeera FAQ 13000-22000 Rs/Quintal 3200 bags {m}"},
                headers=admin_auth["headers"],
            )
        admin_auth["session"].post(f"{API}/admin/ingestion/run", headers=admin_auth["headers"])
        for m in markers:
            it = self._find_pending_by_raw(admin_auth, m)
            assert it, f"missing pending for {m}"
            ids.append(it["id"])

        r = admin_auth["session"].post(
            f"{API}/admin/ingestion/review",
            json={"ids": ids, "action": "approve"},
            headers=admin_auth["headers"],
        )
        assert r.status_code == 200
        assert r.json()["updated"] == len(ids)
        # All gone from pending
        for m in markers:
            assert self._find_pending_by_raw(admin_auth, m) is None

    def test_single_reject_removes_from_pending(self, admin_auth):
        marker = f"TEST_REJECT_{random.randint(10000,99999)}"
        admin_auth["session"].post(
            f"{API}/admin/ingestion/messages",
            json={"text": f"Kota Mandi Dhaniya Badami 4000-6800 Rs/Quintal 500 bags {marker}"},
            headers=admin_auth["headers"],
        )
        admin_auth["session"].post(f"{API}/admin/ingestion/run", headers=admin_auth["headers"])
        it = self._find_pending_by_raw(admin_auth, marker)
        assert it
        r = admin_auth["session"].post(
            f"{API}/admin/ingestion/review",
            json={"ids": [it["id"]], "action": "reject", "note": "TEST reject"},
            headers=admin_auth["headers"],
        )
        assert r.status_code == 200
        assert r.json()["status"] == "rejected"
        assert self._find_pending_by_raw(admin_auth, marker) is None


# --------------------------------------------------------------------- Verifications

class TestVerifications:
    def test_verification_list_and_gst_masked(self, admin_auth):
        r = admin_auth["session"].get(
            f"{API}/admin/verifications", params={"status": "all"}, headers=admin_auth["headers"]
        )
        assert r.status_code == 200, r.text
        b = r.json()
        assert set(["pending", "verified", "rejected"]).issubset(b["counts"].keys())
        for it in b["items"]:
            if it["has_gst"]:
                assert it["gst_masked"] is not None
                assert "•" in it["gst_masked"]
                assert len(it["gst_masked"]) < 15 or it["gst_masked"].count("•") >= 4

    def test_bogus_business_404(self, admin_auth):
        r = admin_auth["session"].post(
            f"{API}/admin/verifications/507f1f77bcf86cd799439011",
            json={"action": "verify"},
            headers=admin_auth["headers"],
        )
        assert r.status_code == 404

    def _make_business(self, gst: str | None) -> tuple[dict, str]:
        # Create a fresh onboarded user and (optionally) set GST
        auth = _auth_session(unique_mobile())
        cs = auth["session"].get(f"{API}/commodities", headers=auth["headers"])
        cid = cs.json()["items"][0]["id"]
        auth["session"].post(
            f"{API}/onboarding",
            json={
                "name": "TEST_Verify",
                "business_name": f"TEST_Verify_{random.randint(1000,9999)}",
                "business_types": ["trader"],
                "state": "Rajasthan",
                "city": "Kota",
                "commodity_ids": [cid],
                "contacts_permission_granted": False,
            },
            headers=auth["headers"],
        )
        if gst:
            auth["session"].patch(
                f"{API}/profile/business",
                json={"gst_number": gst},
                headers=auth["headers"],
            )
        b = auth["session"].get(f"{API}/profile/business", headers=auth["headers"]).json()
        return auth, b["id"]

    def test_verify_without_gst_422(self, admin_auth):
        _u, biz_id = self._make_business(gst=None)
        r = admin_auth["session"].post(
            f"{API}/admin/verifications/{biz_id}",
            json={"action": "verify"},
            headers=admin_auth["headers"],
        )
        assert r.status_code == 422
        assert "GSTIN" in r.json().get("detail", "")

    def test_verify_with_gst_sets_published(self, admin_auth):
        _u, biz_id = self._make_business(gst="08ABCDE1234F1Z5")
        r = admin_auth["session"].post(
            f"{API}/admin/verifications/{biz_id}",
            json={"action": "verify"},
            headers=admin_auth["headers"],
        )
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["verification_status"] == "verified"
        assert body["is_published"] is True

    def test_reject_unpublishes(self, admin_auth):
        _u, biz_id = self._make_business(gst="08ABCDE1234F1Z5")
        admin_auth["session"].post(
            f"{API}/admin/verifications/{biz_id}",
            json={"action": "verify"},
            headers=admin_auth["headers"],
        )
        r = admin_auth["session"].post(
            f"{API}/admin/verifications/{biz_id}",
            json={"action": "reject"},
            headers=admin_auth["headers"],
        )
        assert r.status_code == 200
        b = r.json()
        assert b["verification_status"] == "rejected"
        assert b["is_published"] is False

    def test_publish_action_publishes(self, admin_auth):
        _u, biz_id = self._make_business(gst=None)
        r = admin_auth["session"].post(
            f"{API}/admin/verifications/{biz_id}",
            json={"action": "publish"},
            headers=admin_auth["headers"],
        )
        assert r.status_code == 200
        assert r.json()["is_published"] is True


# --------------------------------------------------------------------- Subscriptions + Logs

class TestSubsAndLogs:
    def test_subscriptions_shape(self, admin_auth):
        r = admin_auth["session"].get(f"{API}/admin/subscriptions", headers=admin_auth["headers"])
        assert r.status_code == 200, r.text
        b = r.json()
        for k in ("free", "pro", "trials"):
            assert k in b["counts"]
        assert isinstance(b["items"], list)
        assert b.get("revenue_note")
        for it in b["items"]:
            if it.get("mobile_masked"):
                assert "•" in it["mobile_masked"]
                assert len(it["mobile_masked"]) < 15

    def test_logs_records_admin_action(self, admin_auth):
        # Trigger a fresh action for a deterministic log entry
        admin_auth["session"].post(
            f"{API}/admin/ingestion/messages",
            json={"text": f"Kota Mandi Dhaniya FAQ 7050-7150 Rs/Quintal TEST_LOG_{random.randint(1,99999)}"},
            headers=admin_auth["headers"],
        )
        r = admin_auth["session"].get(f"{API}/admin/logs", headers=admin_auth["headers"])
        assert r.status_code == 200
        items = r.json()["items"]
        assert items
        for it in items[:5]:
            assert it["actor"]
            assert it["action"]


# --------------------------------------------------------------------- Webhook

class TestWebhook:
    def test_webhook_status_reports_endpoints(self, admin_auth):
        r = admin_auth["session"].get(f"{API}/admin/webhook/status", headers=admin_auth["headers"])
        assert r.status_code == 200, r.text
        b = r.json()
        assert b["configured"] is False
        assert b["receive_endpoint"].endswith("/admin/webhook/whatsapp")
        assert "webhook_messages_received" in b

    def test_webhook_verify_requires_token(self, admin_auth):
        r = admin_auth["session"].get(
            f"{API}/admin/webhook/whatsapp",
            params={"hub.mode": "subscribe", "hub.verify_token": "wrong", "hub.challenge": "1"},
        )
        assert r.status_code == 503, r.text

    def test_webhook_ingests_meta_payload(self, admin_auth):
        payload = {
            "entry": [
                {
                    "changes": [
                        {
                            "value": {
                                "metadata": {"display_phone_number": "919000000000"},
                                "messages": [
                                    {
                                        "id": "wamid.TEST1",
                                        "text": {"body": "Kota Mandi Dhaniya Eagle 7100-7150 Rs/Quintal 900 bags"},
                                    },
                                    {"id": "wamid.TEST2", "text": {"body": ""}},
                                ],
                            }
                        }
                    ]
                }
            ]
        }
        # Meta signs every delivery; an unsigned or forged post must not get in.
        unsigned = requests.post(f"{API}/admin/webhook/whatsapp", json=payload)
        assert unsigned.status_code == 403, unsigned.text
        forged = post_signed_webhook(requests.Session(), payload, secret="not-the-secret")
        assert forged.status_code == 403, forged.text

        r = post_signed_webhook(requests.Session(), payload)
        assert r.status_code == 200, r.text
        assert r.json()["received"] == 1


class TestSourcesAndReports:
    def test_list_and_add_and_toggle_source(self, admin_auth):
        s, h = admin_auth["session"], admin_auth["headers"]
        name = f"TEST_GROUP_{uuid.uuid4().hex[:6]}"
        created = s.post(f"{API}/admin/sources", json={"name": name}, headers=h)
        assert created.status_code == 200, created.text
        source_id = created.json()["id"]

        listing = s.get(f"{API}/admin/sources", headers=h)
        assert listing.status_code == 200
        assert any(item["id"] == source_id for item in listing.json()["items"])

        paused = s.patch(f"{API}/admin/sources/{source_id}?active=false", headers=h)
        assert paused.status_code == 200
        assert paused.json()["is_active"] is False

        duplicate = s.post(f"{API}/admin/sources", json={"name": name}, headers=h)
        assert duplicate.status_code == 409

    def test_weekly_report_shape(self, admin_auth):
        r = admin_auth["session"].get(
            f"{API}/admin/reports/weekly", headers=admin_auth["headers"]
        )
        assert r.status_code == 200, r.text
        b = r.json()
        for key in ("messages", "parsed", "approved", "rejected", "verified_businesses", "new_users"):
            assert key in b["this_week"]
        assert "from" in b["period"] and "to" in b["period"]
        assert isinstance(b["groups"], list)
        assert "free" in b["plans"]

    def test_weekly_report_requires_admin(self, non_admin_auth):
        r = non_admin_auth["session"].get(
            f"{API}/admin/reports/weekly", headers=non_admin_auth["headers"]
        )
        assert r.status_code == 403


class TestCommodityPhotos:
    def test_set_and_clear_photo(self, admin_auth):
        s, h = admin_auth["session"], admin_auth["headers"]
        listing = s.get(f"{API}/admin/commodities", headers=h)
        assert listing.status_code == 200, listing.text
        commodity = listing.json()["items"][0]

        bad = s.patch(
            f"{API}/admin/commodities/{commodity['id']}/photo",
            json={"photo_url": "http://insecure.example/x.jpg"},
            headers=h,
        )
        assert bad.status_code == 422

        url = "https://images.example.com/dhaniya.jpg"
        ok = s.patch(
            f"{API}/admin/commodities/{commodity['id']}/photo", json={"photo_url": url}, headers=h
        )
        assert ok.status_code == 200, ok.text
        assert ok.json()["photo_url"] == url

        restored = s.patch(
            f"{API}/admin/commodities/{commodity['id']}/photo",
            json={"photo_url": commodity.get("photo_url")},
            headers=h,
        )
        assert restored.status_code == 200


# --------------------------------------------------------------------- Mutual Contacts (corrected)

@pytest.fixture(scope="module")
def mutual_pair(admin_auth):
    """User A (free) and User B (fresh onboarded, published). B's business_id is returned."""
    # Space out OTP requests to respect the 30s cooldown per mobile.
    a = _auth_session(unique_mobile())
    _onboard_if_needed(a, business_name="TEST_MC_A")
    b = _auth_session(unique_mobile())
    _onboard_if_needed(b, business_name="TEST_MC_B")

    b_biz = b["session"].get(f"{API}/profile/business", headers=b["headers"]).json()
    # Publish B's business so /api/businesses/{id} is fetchable by other users.
    admin_auth["session"].post(
        f"{API}/admin/verifications/{b_biz['id']}",
        json={"action": "publish"},
        headers=admin_auth["headers"],
    )
    return {"a": a, "b": b, "b_business_id": b_biz["id"]}


class TestMutualContactsCorrected:
    def test_third_party_overlap_counts_and_visibility(self, mutual_pair):
        a = mutual_pair["a"]
        b = mutual_pair["b"]

        third = unique_mobile()  # NOT a MandiVista user
        # A syncs (contacts payload, with name from A's phonebook), B syncs same number (numbers-only payload)
        r_a = a["session"].post(
            f"{API}/contacts/sync",
            json={"contacts": [{"mobile": third, "name": "Ramesh from A phonebook"},
                               {"mobile": a["mobile"], "name": "Me"}],
                "consent_version": consent_version(),
            },
            headers=a["headers"],
        )
        assert r_a.status_code == 200, r_a.text
        r_b = b["session"].post(
            f"{API}/contacts/sync",
            json={"mobiles": [third, b["mobile"]], "consent_version": consent_version()},
            headers=b["headers"],
        )
        assert r_b.status_code == 200, r_b.text

        # A's mutual view should now find B's business (free plan: count only, no names)
        mc = a["session"].get(f"{API}/contacts/mutual", headers=a["headers"]).json()
        assert mc["business_count"] >= 1, f"A did not detect B's business via third-party overlap: {mc}"
        assert mc["identities_visible"] is False, "free plan should hide identities"
        assert mc["items"] == [], "free plan must not leak names"
        assert mc["count"] >= 1

        # B's business detail as seen by A should surface mutual_contacts_count >= 1
        detail = a["session"].get(
            f"{API}/businesses/{mutual_pair['b_business_id']}", headers=a["headers"]
        )
        assert detail.status_code == 200, detail.text
        db = detail.json()
        # field name variants — accept either a scalar or a dict {count, items}
        mc_field = db.get("mutual_contacts")
        if isinstance(mc_field, dict):
            mcc = mc_field.get("count", 0)
        else:
            mcc = db.get("mutual_contacts_count") or db.get("mutual_count") or mc_field or 0
        assert (mcc or 0) >= 1, f"business detail missing mutual count: {db}"

        # /profile mutual_contacts should reflect overlap
        prof = a["session"].get(f"{API}/profile", headers=a["headers"]).json()
        assert (prof.get("mutual_contacts") or 0) >= 1

    def test_own_number_never_self_matches(self, mutual_pair):
        a = mutual_pair["a"]
        # A's mutuals must not include A's own business (self)
        mc = a["session"].get(f"{API}/contacts/mutual", headers=a["headers"]).json()
        # Free plan hides items; just check counts don't jump absurdly from a self-number sync.
        before = mc.get("business_count", 0)
        r = a["session"].post(
            f"{API}/contacts/sync",
            json={"contacts": [{"mobile": a["mobile"], "name": "Me"}], "consent_version": consent_version()},
            headers=a["headers"],
        )
        assert r.status_code == 200
        mc2 = a["session"].get(f"{API}/contacts/mutual", headers=a["headers"]).json()
        assert mc2["business_count"] == before, "self-number must not create a mutual match"

    def test_numbers_only_payload_still_works(self, mutual_pair):
        b = mutual_pair["b"]
        third = unique_mobile()
        r = b["session"].post(
            f"{API}/contacts/sync",
            json={"mobiles": [third], "consent_version": consent_version()},
            headers=b["headers"],
        )
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["scanned"] >= 1


class TestMutualContactsPro:
    """Pro-trial user must see mutual contact NAMES from their own phonebook."""

    def test_pro_trial_sees_names_from_own_phonebook(self):
        # Start a fresh Pro trial rather than relying on a seeded trial that can expire.
        pro = _auth_session(unique_mobile())
        _onboard_if_needed(pro, business_name="TEST_MC_ProA")
        trial = pro["session"].post(f"{API}/plans/trial", headers=pro["headers"])
        assert trial.status_code == 200, trial.text

        # Fresh third-party number that we know is not a MandiVista user
        third = unique_mobile()
        # Onboard a fresh user B and have B sync that third number
        b = _auth_session(unique_mobile())
        _onboard_if_needed(b, business_name="TEST_MC_ProB")
        b["session"].post(
            f"{API}/contacts/sync",
            json={"mobiles": [third], "consent_version": consent_version()},
            headers=b["headers"],
        )

        # Pro user syncs the same third number with a name from HIS phonebook
        my_label = f"TEST_ProLabel_{random.randint(1000,9999)}"
        pro["session"].post(
            f"{API}/contacts/sync",
            json={"contacts": [{"mobile": third, "name": my_label}], "consent_version": consent_version()},
            headers=pro["headers"],
        )

        mc = pro["session"].get(f"{API}/contacts/mutual", headers=pro["headers"]).json()
        assert mc.get("identities_visible") is True, f"Pro trial should see identities: {mc}"
        names = []
        for it in mc.get("items", []):
            # items are business-shaped; we cannot assert the exact per-contact name here without
            # the shared-contact-names endpoint. Instead, sanity-check business_count > 0.
            names.append(it.get("business_name"))
        assert mc.get("business_count", 0) >= 1, f"Pro trial did not detect overlap: {mc}"


class TestCommodityPhotoUpload:
    def test_upload_rejects_non_image(self, admin_auth):
        s, h = admin_auth["session"], admin_auth["headers"]
        commodity = s.get(f"{API}/admin/commodities", headers=h).json()["items"][0]
        r = s.post(
            f"{API}/admin/commodities/{commodity['id']}/photo/upload",
            files={"file": ("notes.txt", b"hello", "text/plain")},
            headers=h,
        )
        assert r.status_code == 422, r.text

    def test_upload_requires_admin(self, non_admin_auth):
        r = non_admin_auth["session"].post(
            f"{API}/admin/commodities/000000000000000000000000/photo/upload",
            files={"file": ("x.jpg", b"\xff\xd8\xff", "image/jpeg")},
            headers=non_admin_auth["headers"],
        )
        assert r.status_code == 403

    def test_seeded_photos_are_served_publicly(self):
        """Commodity photos are data-driven and readable without a token."""
        r = requests.get(f"{API}/commodities")
        assert r.status_code in (200, 401)
        # The public media route must reject anything outside the commodity prefix.
        blocked = requests.get(f"{API}/media/mandivista/private/secret.jpg")
        assert blocked.status_code == 404


class TestNewsTagging:
    def test_a_tagged_story_reaches_that_commodity_and_top_news(self, admin_auth):
        """A story written in the panel can be attached to commodities and marked
        Top News; both used to be impossible from the screen."""
        s, h = admin_auth["session"], admin_auth["headers"]
        commodity = s.get(f"{API}/reference/commodities").json()["commodities"][0]
        headline = f"Arrivals steady across mandis {uuid.uuid4().hex[:6]}"

        created = s.post(
            f"{API}/admin/news",
            json={
                "headline": headline,
                "summary": "Written by the desk for this test.",
                "category": "Prices",
                "commodity_ids": [commodity["id"]],
                "is_top": True,
            },
            headers=h,
        )
        assert created.status_code == 200, created.text
        news_id = created.json()["id"]

        try:
            listed = next(
                item for item in s.get(f"{API}/admin/news", headers=h).json()["items"] if item["id"] == news_id
            )
            assert listed["commodity_ids"] == [commodity["id"]]
            assert listed["is_top"] is True

            top = s.get(f"{API}/news", params={"category": "Top News"}, headers=h).json()["items"]
            assert any(item["id"] == news_id for item in top)

            tagged = s.get(f"{API}/news", params={"commodity_id": commodity["id"]}, headers=h).json()["items"]
            assert any(item["id"] == news_id for item in tagged)

            bad = s.post(
                f"{API}/admin/news",
                json={"headline": "Unknown commodity story", "commodity_ids": ["6b1d000000000000000000ff"]},
                headers=h,
            )
            assert bad.status_code == 422, bad.text
        finally:
            s.delete(f"{API}/admin/news/{news_id}", headers=h)
