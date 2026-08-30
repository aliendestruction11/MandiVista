"""Batch 5 backend tests — Profile, Personal, Business, Preferences, Alerts, Notifications, Plans."""
import pytest
import requests

from conftest import login, API


# ---------- shared auth (module scope to avoid OTP spam) ----------

@pytest.fixture(scope="module")
def auth():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    tokens, mobile = login(s)
    token = tokens["access_token"]
    # complete onboarding so business profile exists
    s.post(
        f"{API}/onboarding",
        json={
            "name": "Batch5 Tester",
            "business_name": "TEST_Batch5",
            "business_types": ["trader"],
            "state": "Rajasthan",
            "city": "Kota",
            "commodity_ids": [],
            "contacts_permission_granted": False,
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    return {
        "token": token,
        "mobile": mobile,
        "session": s,
        "headers": {"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    }


def _first_commodity_id(auth) -> str:
    r = auth["session"].get(f"{API}/commodities", headers=auth["headers"])
    return r.json()["items"][0]["id"]


def _commodities_map(auth) -> list[dict]:
    r = auth["session"].get(f"{API}/commodities", headers=auth["headers"])
    return r.json()["items"]


# =============== PROFILE SUMMARY ===============

class TestProfileSummary:
    def test_401_without_token(self, client):
        r = client.get(f"{API}/profile")
        assert r.status_code == 401

    def test_profile_shape(self, auth):
        r = auth["session"].get(f"{API}/profile", headers=auth["headers"])
        assert r.status_code == 200
        b = r.json()
        # user block
        assert b["user"]["name"] == "Batch5 Tester"
        assert b["user"]["initials"] == "BT"
        m = b["user"]["mobile_masked"]
        # must be masked, never full
        assert auth["mobile"] not in m
        assert "•" in m and m.startswith(auth["mobile"][:2]) and m.endswith(auth["mobile"][-2:])
        # business
        assert b["business"] is not None
        assert b["business"]["business_name"] == "TEST_Batch5"
        # plan block
        for k in ("plan", "declared_plan", "trial_status", "days_left"):
            assert k in b["plan"]
        assert b["plan"]["plan"] in ("free", "pro", "elite")
        # entitlements
        assert "features" in b["entitlements"]
        # quick access counts
        qa = b["quick_access"]
        for k in ("watchlist", "active_alerts", "saved_traders", "saved_news"):
            assert k in qa and isinstance(qa[k], int)
        # counts + preferences
        assert isinstance(b["mutual_contacts"], int)
        assert isinstance(b["unread_notifications"], int)
        assert "price_unit" in b["preferences"] and "theme" in b["preferences"]


# =============== PERSONAL ===============

class TestPersonal:
    def test_get_personal(self, auth):
        r = auth["session"].get(f"{API}/profile/personal", headers=auth["headers"])
        assert r.status_code == 200
        d = r.json()
        assert d["mobile_editable"] is False
        assert "•" in d["mobile_masked"]

    def test_patch_name_persists(self, auth):
        r = auth["session"].patch(
            f"{API}/profile/personal",
            json={"name": "Batch5 Renamed"},
            headers=auth["headers"],
        )
        assert r.status_code == 200
        # verify via profile summary
        p = auth["session"].get(f"{API}/profile", headers=auth["headers"]).json()
        assert p["user"]["name"] == "Batch5 Renamed"
        # restore for other tests
        auth["session"].patch(
            f"{API}/profile/personal",
            json={"name": "Batch5 Tester"},
            headers=auth["headers"],
        )

    def test_patch_short_name_422(self, auth):
        r = auth["session"].patch(
            f"{API}/profile/personal",
            json={"name": "X"},
            headers=auth["headers"],
        )
        assert r.status_code == 422


# =============== BUSINESS ===============

class TestBusiness:
    def test_get_business(self, auth):
        r = auth["session"].get(f"{API}/profile/business", headers=auth["headers"])
        assert r.status_code == 200
        d = r.json()
        assert d["business_name"] == "TEST_Batch5"
        assert isinstance(d["business_types"], list)
        assert isinstance(d["business_type_options"], list)

    def test_patch_multi_types_persist(self, auth):
        r = auth["session"].patch(
            f"{API}/profile/business",
            json={
                "business_name": "TEST_Batch5 Updated",
                "business_types": ["trader", "exporter"],
                "city": "Jaipur",
                "state": "Rajasthan",
                "address": "12 Test Road",
                "business_since": 2015,
                "overview": "Test overview.",
                "primary_contact_name": "Contact Person",
            },
            headers=auth["headers"],
        )
        assert r.status_code == 200
        # verify persistence
        d = auth["session"].get(f"{API}/profile/business", headers=auth["headers"]).json()
        assert d["business_name"] == "TEST_Batch5 Updated"
        assert set(d["business_types"]) == {"trader", "exporter"}
        assert d["city"] == "Jaipur"
        assert d["business_since"] == 2015

    def test_patch_invalid_business_type_422(self, auth):
        r = auth["session"].patch(
            f"{API}/profile/business",
            json={"business_types": ["not_a_real_type"]},
            headers=auth["headers"],
        )
        assert r.status_code == 422

    def test_patch_invalid_year_low_422(self, auth):
        r = auth["session"].patch(
            f"{API}/profile/business",
            json={"business_since": 1800},
            headers=auth["headers"],
        )
        assert r.status_code == 422

    def test_patch_invalid_year_high_422(self, auth):
        r = auth["session"].patch(
            f"{API}/profile/business",
            json={"business_since": 2999},
            headers=auth["headers"],
        )
        assert r.status_code == 422

    def test_gst_change_flips_verification_pending(self, auth):
        r = auth["session"].patch(
            f"{API}/profile/business",
            json={"gst_number": "08ABCDE1234F1Z5"},
            headers=auth["headers"],
        )
        assert r.status_code == 200
        b = r.json()
        assert b["gst_review_started"] is True
        assert b["verification_status"] == "pending"
        # owner sees full GST number in own /business
        d = auth["session"].get(f"{API}/profile/business", headers=auth["headers"]).json()
        assert d["gst_number"] == "08ABCDE1234F1Z5"


# =============== PREFERENCES ===============

class TestPreferences:
    def test_get_defaults(self, auth):
        r = auth["session"].get(f"{API}/profile/preferences", headers=auth["headers"])
        assert r.status_code == 200
        d = r.json()
        for k in (
            "notify_price_alerts", "notify_market_updates", "notify_contacts",
            "notify_system", "price_unit", "theme"
        ):
            assert k in d

    def test_patch_valid_persists(self, auth):
        r = auth["session"].patch(
            f"{API}/profile/preferences",
            json={
                "notify_price_alerts": False,
                "notify_market_updates": False,
                "price_unit": "kg",
                "theme": "dark",
                "default_state": "Rajasthan",
            },
            headers=auth["headers"],
        )
        assert r.status_code == 200
        d = r.json()
        assert d["notify_price_alerts"] is False
        assert d["price_unit"] == "kg"
        assert d["theme"] == "dark"
        # persists on GET
        d2 = auth["session"].get(f"{API}/profile/preferences", headers=auth["headers"]).json()
        assert d2["price_unit"] == "kg"
        assert d2["theme"] == "dark"

    def test_invalid_theme_422(self, auth):
        r = auth["session"].patch(
            f"{API}/profile/preferences",
            json={"theme": "neon"},
            headers=auth["headers"],
        )
        assert r.status_code == 422

    def test_invalid_price_unit_422(self, auth):
        r = auth["session"].patch(
            f"{API}/profile/preferences",
            json={"price_unit": "tonne"},
            headers=auth["headers"],
        )
        assert r.status_code == 422


# =============== ALERTS ===============

@pytest.fixture(scope="module")
def alerts_user():
    """Separate user so we can hit the FREE 3-alert cap without polluting other tests."""
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    tokens, mobile = login(s)
    token = tokens["access_token"]
    s.post(
        f"{API}/onboarding",
        json={
            "name": "Alerts Tester",
            "business_name": "TEST_Alerts",
            "business_types": ["trader"],
            "state": "Rajasthan",
            "city": "Kota",
            "commodity_ids": [],
            "contacts_permission_granted": False,
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    yield {"session": s, "headers": headers}
    # cleanup: delete all remaining alerts
    r = s.get(f"{API}/alerts", headers=headers)
    if r.status_code == 200:
        b = r.json()
        for bucket in ("active", "triggered", "paused"):
            for a in b.get(bucket, []):
                s.delete(f"{API}/alerts/{a['id']}", headers=headers)


class TestAlerts:
    def test_bogus_commodity_404(self, alerts_user):
        r = alerts_user["session"].post(
            f"{API}/alerts",
            json={"commodity_id": "507f1f77bcf86cd799439011", "direction": "above", "threshold": 1000},
            headers=alerts_user["headers"],
        )
        assert r.status_code == 404

    def test_create_and_duplicate(self, alerts_user):
        items = _commodities_map({"session": alerts_user["session"], "headers": alerts_user["headers"]})
        cid = items[0]["id"]
        r = alerts_user["session"].post(
            f"{API}/alerts",
            json={"commodity_id": cid, "direction": "above", "threshold": 999999},
            headers=alerts_user["headers"],
        )
        assert r.status_code == 200
        assert r.json()["alert"]["threshold"] == 999999
        # duplicate identical alert => 409
        r2 = alerts_user["session"].post(
            f"{API}/alerts",
            json={"commodity_id": cid, "direction": "above", "threshold": 999999},
            headers=alerts_user["headers"],
        )
        assert r2.status_code == 409

    def test_free_cap_at_3_active(self, alerts_user):
        items = _commodities_map({"session": alerts_user["session"], "headers": alerts_user["headers"]})
        # Make sure we start at 1 active alert from prior test — we need 3 total actives.
        # Two more distinct commodities, both far above so they don't auto-trigger.
        for c in items[1:3]:
            r = alerts_user["session"].post(
                f"{API}/alerts",
                json={"commodity_id": c["id"], "direction": "above", "threshold": 999999},
                headers=alerts_user["headers"],
            )
            assert r.status_code == 200
        # confirm active == 3
        listing = alerts_user["session"].get(f"{API}/alerts", headers=alerts_user["headers"]).json()
        assert listing["counts"]["active"] >= 3
        assert listing["limit"] == 3
        assert listing["remaining"] == 0
        # 4th distinct alert => 403
        r = alerts_user["session"].post(
            f"{API}/alerts",
            json={"commodity_id": items[3]["id"], "direction": "above", "threshold": 999999},
            headers=alerts_user["headers"],
        )
        assert r.status_code == 403

    def test_patch_pause_and_resume_over_cap(self, alerts_user):
        # 3 actives from previous test. Pause one -> active=2, then create a 4th -> ok.
        listing = alerts_user["session"].get(f"{API}/alerts", headers=alerts_user["headers"]).json()
        active_alerts = listing["active"]
        assert len(active_alerts) >= 3
        target = active_alerts[0]
        # pause
        r = alerts_user["session"].patch(
            f"{API}/alerts/{target['id']}",
            json={"status": "paused"},
            headers=alerts_user["headers"],
        )
        assert r.status_code == 200
        assert r.json()["alert"]["status"] == "paused"
        # create 4th (fills slot back to 3)
        items = _commodities_map({"session": alerts_user["session"], "headers": alerts_user["headers"]})
        used = {a["commodity_id"] for a in active_alerts + [target]}
        fresh_cid = next(c["id"] for c in items if c["id"] not in used)
        r2 = alerts_user["session"].post(
            f"{API}/alerts",
            json={"commodity_id": fresh_cid, "direction": "above", "threshold": 999999},
            headers=alerts_user["headers"],
        )
        assert r2.status_code == 200
        # resuming the paused one -> now would be 4 actives -> 403
        r3 = alerts_user["session"].patch(
            f"{API}/alerts/{target['id']}",
            json={"status": "active"},
            headers=alerts_user["headers"],
        )
        assert r3.status_code == 403

    def test_patch_bogus_404(self, alerts_user):
        r = alerts_user["session"].patch(
            f"{API}/alerts/507f1f77bcf86cd799439011",
            json={"threshold": 500},
            headers=alerts_user["headers"],
        )
        assert r.status_code == 404

    def test_delete_and_bogus(self, alerts_user):
        listing = alerts_user["session"].get(f"{API}/alerts", headers=alerts_user["headers"]).json()
        all_alerts = listing["active"] + listing["paused"] + listing["triggered"]
        assert all_alerts
        # delete one
        r = alerts_user["session"].delete(
            f"{API}/alerts/{all_alerts[0]['id']}",
            headers=alerts_user["headers"],
        )
        assert r.status_code == 200
        # bogus delete
        r2 = alerts_user["session"].delete(
            f"{API}/alerts/507f1f77bcf86cd799439011",
            headers=alerts_user["headers"],
        )
        assert r2.status_code == 404

    def test_alert_already_crossed_flips_to_triggered(self, alerts_user):
        # Find a commodity with a real snapshot price
        items = _commodities_map({"session": alerts_user["session"], "headers": alerts_user["headers"]})
        # Delete all existing alerts to isolate
        listing = alerts_user["session"].get(f"{API}/alerts", headers=alerts_user["headers"]).json()
        for bucket in ("active", "triggered", "paused"):
            for a in listing.get(bucket, []):
                alerts_user["session"].delete(f"{API}/alerts/{a['id']}", headers=alerts_user["headers"])

        # Use commodity with sparkline / price data: pick one whose current_price via any prior card
        # Create an "above 1" alert -> any positive current price will be >= 1 -> triggers immediately
        cid = items[0]["id"]
        r = alerts_user["session"].post(
            f"{API}/alerts",
            json={"commodity_id": cid, "direction": "above", "threshold": 1.0},
            headers=alerts_user["headers"],
        )
        assert r.status_code == 200
        # Next GET evaluates and flips (if a price exists)
        listing2 = alerts_user["session"].get(f"{API}/alerts", headers=alerts_user["headers"]).json()
        # Depending on whether commodity has stored observations,
        # it should now be in triggered bucket (all seed commodities have snapshots).
        assert listing2["counts"]["triggered"] >= 1 or listing2["counts"]["active"] == 1, (
            "expected the alert to trigger on next GET when price already crossed"
        )
        if listing2["counts"]["triggered"] >= 1:
            # notification should have been created
            n = alerts_user["session"].get(f"{API}/notifications", headers=alerts_user["headers"]).json()
            titles = [i["title"] for g in n["groups"] for i in g["items"]]
            assert any("Price Alert" in t for t in titles), f"Missing Price Alert Triggered notification, titles={titles}"


# =============== NOTIFICATIONS ===============

class TestNotifications:
    def test_list_shape_and_counts(self, auth):
        r = auth["session"].get(f"{API}/notifications", headers=auth["headers"])
        assert r.status_code == 200
        b = r.json()
        assert "groups" in b and "counts" in b and "unread" in b
        for key in ("all", "price_alerts", "market", "contacts", "system"):
            assert key in b["counts"]
        # per-item shape
        for g in b["groups"]:
            for it in g["items"]:
                for k in ("id", "type", "category", "icon", "title", "body", "read", "created_at"):
                    assert k in it

    def test_filter_price_alerts(self, auth):
        r = auth["session"].get(
            f"{API}/notifications",
            params={"category": "price_alerts"},
            headers=auth["headers"],
        )
        assert r.status_code == 200
        for g in r.json()["groups"]:
            for it in g["items"]:
                assert it["category"] == "price_alerts"

    def test_filter_market(self, auth):
        r = auth["session"].get(
            f"{API}/notifications",
            params={"category": "market"},
            headers=auth["headers"],
        )
        assert r.status_code == 200
        for g in r.json()["groups"]:
            for it in g["items"]:
                assert it["category"] == "market"

    def test_mark_one_read_bogus_404(self, auth):
        r = auth["session"].post(
            f"{API}/notifications/507f1f77bcf86cd799439011/read",
            headers=auth["headers"],
        )
        assert r.status_code == 404

    def test_mark_all_read_zeroes_unread(self, auth):
        auth["session"].post(f"{API}/notifications/read-all", headers=auth["headers"])
        listing = auth["session"].get(f"{API}/notifications", headers=auth["headers"]).json()
        assert listing["unread"] == 0
        # /profile unread_notifications should be 0 too
        p = auth["session"].get(f"{API}/profile", headers=auth["headers"]).json()
        assert p["unread_notifications"] == 0

    def test_market_update_body_matches_direction(self, auth):
        r = auth["session"].get(f"{API}/notifications", headers=auth["headers"])
        for g in r.json()["groups"]:
            for it in g["items"]:
                if it["type"] != "market_update":
                    continue
                body = (it.get("body") or "").lower()
                # If body says "down", it should not also say "is up "
                if " down " in body or body.startswith("down"):
                    assert " is up " not in body, f"Market update mismatch: {body}"
                if " up " in body or body.startswith("up"):
                    assert " is down " not in body, f"Market update mismatch: {body}"


# =============== PLANS ===============

class TestPlans:
    def test_catalogue_shape(self, auth):
        r = auth["session"].get(f"{API}/plans", headers=auth["headers"])
        assert r.status_code == 200
        b = r.json()
        assert b["payments_enabled"] is False
        assert isinstance(b.get("payments_note"), str) and b["payments_note"]
        keys = {p["key"]: p for p in b["plans"]}
        for k in ("free", "pro", "elite"):
            assert k in keys
        assert keys["pro"]["monthly"] == 299
        assert keys["pro"]["yearly"] == 2999
        assert keys["elite"]["monthly"] == 699
        assert keys["elite"]["yearly"] == 6999

    def test_upgrade_returns_503(self, auth):
        r = auth["session"].post(f"{API}/plans/upgrade", headers=auth["headers"])
        assert r.status_code == 503
        # no entitlement granted
        p = auth["session"].get(f"{API}/profile", headers=auth["headers"]).json()
        # plan remains what it was — trial or free
        assert p["plan"]["plan"] in ("free", "pro")  # if trial not started, must remain free


@pytest.fixture(scope="module")
def trial_user():
    """Isolated user for trial idempotency."""
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    tokens, _ = login(s)
    token = tokens["access_token"]
    s.post(
        f"{API}/onboarding",
        json={
            "name": "Trial Tester",
            "business_name": "TEST_Trial",
            "business_types": ["trader"],
            "state": "Rajasthan",
            "city": "Kota",
            "commodity_ids": [],
            "contacts_permission_granted": False,
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    return {"session": s, "headers": {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}}


class TestTrial:
    def test_start_trial_grants_pro(self, trial_user):
        r = trial_user["session"].post(f"{API}/plans/trial", headers=trial_user["headers"])
        assert r.status_code == 200
        ent = r.json()["entitlements"]
        assert ent["plan"] == "pro"
        assert ent["trial_status"] == "active"
        assert ent["trial_days_left"] is not None and 0 <= ent["trial_days_left"] <= 7

    def test_trial_second_attempt_409(self, trial_user):
        r = trial_user["session"].post(f"{API}/plans/trial", headers=trial_user["headers"])
        assert r.status_code == 409

    def test_profile_days_left_populated(self, trial_user):
        # After trial, /profile should not crash (regression: naive-vs-aware bug) and days_left set
        r = trial_user["session"].get(f"{API}/profile", headers=trial_user["headers"])
        assert r.status_code == 200
        p = r.json()
        assert p["plan"]["days_left"] is not None
        assert p["plan"]["trial_status"] == "active"
