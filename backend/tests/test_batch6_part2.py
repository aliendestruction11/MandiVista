"""Batch 6 part 2 — Pricing, WhatsApp webhook, Sources, Weekly report, Commodity Photos.

Focus:
  - GET /api/plans locked pricing (Free 0, Pro 59/599)
  - Webhook verify 503, receive 200 (empty messages skipped)
  - Webhook -> ingestion pending -> review/approve pipeline parity
  - /api/admin/sources list/create/toggle + 409 duplicate + 403 non-admin
  - /api/admin/webhook/status shape
  - /api/admin/reports/weekly + weeks_back range + 403 non-admin + 422 for weeks_back=99
  - /api/admin/commodities photo (URL validation + upload validation + non-admin 403)
  - Public /api/media/mandivista/commodities/* served without auth, outside prefix 404s.
"""
import io
import os
import random
import uuid

import pytest
import requests

from conftest import API, login, post_signed_webhook, unique_mobile
from test_admin import admin_auth, non_admin_auth  # reuse module-scoped fixtures


# ---------------------------------------------------------------- PRICING


class TestPricing:
    def test_plans_locked_prices(self, client):
        # /api/plans may or may not require auth; try both
        r = client.get(f"{API}/plans")
        if r.status_code == 401:
            tokens, _mob = login(client)
            r = client.get(
                f"{API}/plans",
                headers={"Authorization": f"Bearer {tokens['access_token']}"},
            )
        assert r.status_code == 200, r.text
        body = r.json()
        plans = body["plans"] if isinstance(body, dict) and "plans" in body else body
        by_key = {p.get("key") or p.get("id"): p for p in plans}
        # Two tiers only: the Elite tier was dropped before launch.
        assert set(by_key) == {"free", "pro"}, list(by_key)

        pro = by_key["pro"]
        assert pro.get("monthly") == 59, pro
        assert pro.get("yearly") == 599, pro

        free = by_key["free"]
        assert free.get("monthly") == 0 and free.get("yearly") == 0, free
        # The wording of the free tier's bullets is a product choice; only the
        # price and the fact that it advertises something are contractual here.
        assert free.get("features"), free

        # Guard against reappearance of old prices anywhere in payload
        raw = str(body)
        for banned in ("299", "499", "999", "2999", "6999"):
            import re
            assert not re.search(rf"(?<!\d){banned}(?!\d)", raw), f"banned price {banned} found in /plans"


# ---------------------------------------------------------------- WEBHOOK


class TestWebhookVerifyAndReceive:
    def test_verify_returns_503_without_token(self, client):
        r = client.get(
            f"{API}/admin/webhook/whatsapp",
            params={"hub.mode": "subscribe", "hub.verify_token": "x", "hub.challenge": "1"},
        )
        assert r.status_code == 503, r.text
        assert r.status_code != 500

    def test_status_shape(self, admin_auth):
        r = admin_auth["session"].get(
            f"{API}/admin/webhook/status", headers=admin_auth["headers"]
        )
        assert r.status_code == 200, r.text
        b = r.json()
        assert b["configured"] is False
        assert b["receive_endpoint"].endswith("/admin/webhook/whatsapp")
        assert "webhook_messages_received" in b
        assert isinstance(b["webhook_messages_received"], int)

    def test_receive_meta_payload_skips_empty_and_pipes_to_pending(self, admin_auth, client):
        marker = f"WHATSAPP_{uuid.uuid4().hex[:8]}"
        payload = {
            "entry": [
                {
                    "changes": [
                        {
                            "value": {
                                "metadata": {"display_phone_number": "919000000000"},
                                "messages": [
                                    {
                                        "id": f"wamid.{marker}A",
                                        "text": {
                                            # Wide min-max: flagged for review whatever
                                            # history exists, so it reaches the queue below.
                                            "body": f"Kota Mandi Dhaniya Eagle 4300-7300 Rs/Quintal 900 bags {marker}"
                                        },
                                    },
                                    {"id": f"wamid.{marker}B", "text": {"body": ""}},
                                ],
                            }
                        }
                    ]
                }
            ]
        }
        # Webhook does not require admin auth (Meta calls it) but it does
        # require Meta's signature over the body.
        r = post_signed_webhook(client, payload)
        assert r.status_code == 200, r.text
        assert r.json()["received"] == 1

        # Now run ingestion and check the message is present in pending
        admin_auth["session"].post(
            f"{API}/admin/ingestion/run", headers=admin_auth["headers"]
        )
        pending = admin_auth["session"].get(
            f"{API}/admin/ingestion/pending",
            params={"page_size": 100},
            headers=admin_auth["headers"],
        ).json()
        match = next(
            (it for it in pending["items"] if marker in (it.get("raw_text") or "")), None
        )
        assert match, f"Webhook message did not surface in pending: {marker}"

        # Approve it (same review path as pasted)
        r2 = admin_auth["session"].post(
            f"{API}/admin/ingestion/review",
            json={"ids": [match["id"]], "action": "approve"},
            headers=admin_auth["headers"],
        )
        assert r2.status_code == 200
        assert r2.json()["status"] == "admin_approved"


# ---------------------------------------------------------------- SOURCES


class TestAdminSources:
    def test_list_and_create_and_toggle_and_dupe(self, admin_auth):
        s, h = admin_auth["session"], admin_auth["headers"]
        name = f"TEST_SRC_{uuid.uuid4().hex[:6]}"

        listing = s.get(f"{API}/admin/sources", headers=h)
        assert listing.status_code == 200, listing.text
        assert isinstance(listing.json()["items"], list)
        for item in listing.json()["items"]:
            assert "message_count" in item or "messages" in item or "count" in item, item

        created = s.post(f"{API}/admin/sources", json={"name": name}, headers=h)
        assert created.status_code == 200, created.text
        sid = created.json()["id"]

        dupe = s.post(f"{API}/admin/sources", json={"name": name}, headers=h)
        assert dupe.status_code == 409, dupe.text

        paused = s.patch(f"{API}/admin/sources/{sid}?active=false", headers=h)
        assert paused.status_code == 200
        assert paused.json()["is_active"] is False

        resumed = s.patch(f"{API}/admin/sources/{sid}?active=true", headers=h)
        assert resumed.status_code == 200
        assert resumed.json()["is_active"] is True

    def test_non_admin_forbidden(self, non_admin_auth):
        s, h = non_admin_auth["session"], non_admin_auth["headers"]
        assert s.get(f"{API}/admin/sources", headers=h).status_code == 403
        assert s.post(f"{API}/admin/sources", json={"name": "x"}, headers=h).status_code == 403
        # Fake ObjectId to avoid 404 short-circuiting past 403
        assert (
            s.patch(f"{API}/admin/sources/507f1f77bcf86cd799439011?active=false", headers=h).status_code
            == 403
        )


# ---------------------------------------------------------------- WEEKLY REPORT


class TestWeeklyReport:
    def test_current_week_shape(self, admin_auth):
        r = admin_auth["session"].get(
            f"{API}/admin/reports/weekly", headers=admin_auth["headers"]
        )
        assert r.status_code == 200, r.text
        b = r.json()
        assert "from" in b["period"] and "to" in b["period"]
        for key in (
            "messages", "parsed", "approved", "rejected",
            "verified_businesses", "new_users", "new_alerts",
        ):
            assert key in b["this_week"], f"missing this_week.{key}"
            assert key in b["last_week"], f"missing last_week.{key}"
        assert "change_pct" in b
        assert isinstance(b["groups"], list)
        for g in b["groups"]:
            # usable_pct must be present per PRD
            assert "usable_pct" in g, g
        assert set(["free", "pro", "trials"]).issubset(b["plans"].keys())
        assert b.get("revenue_note")

    @pytest.mark.parametrize("weeks", [1, 2, 3])
    def test_weeks_back_valid(self, admin_auth, weeks):
        r = admin_auth["session"].get(
            f"{API}/admin/reports/weekly",
            params={"weeks_back": weeks},
            headers=admin_auth["headers"],
        )
        assert r.status_code == 200, r.text

    def test_weeks_back_out_of_range(self, admin_auth):
        r = admin_auth["session"].get(
            f"{API}/admin/reports/weekly",
            params={"weeks_back": 99},
            headers=admin_auth["headers"],
        )
        assert r.status_code == 422, r.text

    def test_non_admin_forbidden(self, non_admin_auth):
        r = non_admin_auth["session"].get(
            f"{API}/admin/reports/weekly", headers=non_admin_auth["headers"]
        )
        assert r.status_code == 403


# ---------------------------------------------------------------- COMMODITY PHOTOS


# A minimal valid JPEG (SOI + APP0 JFIF + minimal DHT/DQT-less stub + EOI would be invalid;
# use a tiny 1x1 encoded JPEG). We embed a base64-decoded 1x1 white JPEG.
import base64

TINY_JPEG = base64.b64decode(
    "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0a"
    "HBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIy"
    "MjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIA"
    "AhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQA"
    "AAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3"
    "ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWm"
    "p6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEA"
    "AwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSEx"
    "BhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElK"
    "U1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3"
    "uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iii"
    "gD//2Q=="
)


class TestCommodityPhotoAPI:
    def test_list_all_18_with_flags(self, admin_auth):
        r = admin_auth["session"].get(
            f"{API}/admin/commodities", headers=admin_auth["headers"]
        )
        assert r.status_code == 200, r.text
        items = r.json()["items"]
        assert len(items) >= 18, f"expected >= 18 commodities, got {len(items)}"
        for it in items:
            assert "photo_url" in it
            assert "has_photo" in it

    def test_patch_photo_rejects_http_accepts_https_and_media(self, admin_auth):
        s, h = admin_auth["session"], admin_auth["headers"]
        cid = s.get(f"{API}/admin/commodities", headers=h).json()["items"][0]["id"]
        original = s.get(f"{API}/admin/commodities", headers=h).json()["items"][0].get("photo_url")

        bad = s.patch(
            f"{API}/admin/commodities/{cid}/photo",
            json={"photo_url": "http://insecure.example/x.jpg"},
            headers=h,
        )
        assert bad.status_code == 422, bad.text

        okhttps = s.patch(
            f"{API}/admin/commodities/{cid}/photo",
            json={"photo_url": "https://images.example.com/dhaniya.jpg"},
            headers=h,
        )
        assert okhttps.status_code == 200, okhttps.text

        okmedia = s.patch(
            f"{API}/admin/commodities/{cid}/photo",
            json={"photo_url": "/api/media/mandivista/commodities/x.jpg"},
            headers=h,
        )
        assert okmedia.status_code == 200, okmedia.text

        # restore
        s.patch(
            f"{API}/admin/commodities/{cid}/photo",
            json={"photo_url": original},
            headers=h,
        )

    def _upload_headers(self, admin_auth):
        # IMPORTANT: fresh dict WITHOUT Content-Type so requests can set multipart boundary
        return {"Authorization": f"Bearer {admin_auth['token']}"}

    def test_upload_rejects_text_plain(self, admin_auth):
        s, h = admin_auth["session"], admin_auth["headers"]
        cid = s.get(f"{API}/admin/commodities", headers=h).json()["items"][0]["id"]
        r = requests.post(
            f"{API}/admin/commodities/{cid}/photo/upload",
            files={"file": ("x.txt", b"hi", "text/plain")},
            headers=self._upload_headers(admin_auth),
        )
        assert r.status_code == 422, r.text
        assert "JPEG" in r.text or "image" in r.text.lower(), r.text

    def test_upload_rejects_empty_file(self, admin_auth):
        s, h = admin_auth["session"], admin_auth["headers"]
        cid = s.get(f"{API}/admin/commodities", headers=h).json()["items"][0]["id"]
        r = requests.post(
            f"{API}/admin/commodities/{cid}/photo/upload",
            files={"file": ("x.jpg", b"", "image/jpeg")},
            headers=self._upload_headers(admin_auth),
        )
        assert r.status_code == 422, r.text
        assert "empty" in r.text.lower(), r.text

    def test_upload_accepts_small_jpeg(self, admin_auth):
        s, h = admin_auth["session"], admin_auth["headers"]
        # The photo store is Emergent's object storage, which needs EMERGENT_LLM_KEY.
        # Without it the route cannot store anything, so there is nothing to assert.
        if not os.environ.get("EMERGENT_LLM_KEY"):
            pytest.skip("EMERGENT_LLM_KEY is not set — object storage is unavailable")
        cid = s.get(f"{API}/admin/commodities", headers=h).json()["items"][0]["id"]
        r = requests.post(
            f"{API}/admin/commodities/{cid}/photo/upload",
            files={"file": ("tiny.jpg", TINY_JPEG, "image/jpeg")},
            headers=self._upload_headers(admin_auth),
        )
        assert r.status_code == 200, r.text
        url = r.json().get("photo_url", "")
        assert url.startswith("/api/media/mandivista/commodities/"), f"bad url: {url}"

    def test_non_admin_forbidden_on_all(self, non_admin_auth):
        s, h = non_admin_auth["session"], non_admin_auth["headers"]
        assert s.get(f"{API}/admin/commodities", headers=h).status_code == 403
        assert (
            s.patch(
                f"{API}/admin/commodities/507f1f77bcf86cd799439011/photo",
                json={"photo_url": "https://x/y.jpg"},
                headers=h,
            ).status_code
            == 403
        )
        upload_headers = {"Authorization": f"Bearer {non_admin_auth['token']}"}
        assert (
            requests.post(
                f"{API}/admin/commodities/507f1f77bcf86cd799439011/photo/upload",
                files={"file": ("x.jpg", TINY_JPEG, "image/jpeg")},
                headers=upload_headers,
            ).status_code
            == 403
        )


# ---------------------------------------------------------------- PUBLIC MEDIA


class TestPublicMedia:
    def test_media_route_serves_commodity_photos_no_auth(self):
        # Get a real commodity photo url first
        r = requests.get(f"{API}/commodities")
        # /api/commodities may require auth on some builds; try login fallback
        if r.status_code == 401:
            s = requests.Session()
            tokens, _mob = login(s)
            r = requests.get(
                f"{API}/commodities",
                headers={"Authorization": f"Bearer {tokens['access_token']}"},
            )
        assert r.status_code == 200, r.text
        items = r.json().get("items", [])
        photo_urls = [x["photo_url"] for x in items if (x.get("photo_url") or "").startswith("/api/media/")]
        if not photo_urls:
            pytest.skip("no /api/media/ photos seeded on this instance")

        # No auth header at all
        BASE = API[:-4]  # strip /api
        for url in photo_urls[:3]:
            full = f"{BASE}{url}"
            resp = requests.get(full)
            assert resp.status_code == 200, f"{full} -> {resp.status_code}"
            ct = resp.headers.get("content-type", "")
            assert ct.startswith("image/"), f"{full} content-type={ct}"

    def test_outside_commodities_prefix_returns_404(self):
        r = requests.get(f"{API}/media/mandivista/private/x.jpg")
        assert r.status_code == 404
        r2 = requests.get(f"{API}/media/other/prefix/x.jpg")
        assert r2.status_code == 404
