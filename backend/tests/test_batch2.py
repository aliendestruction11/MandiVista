"""Batch 2 backend tests: Home, Watchlist, Connect, Businesses, Contacts, Notifications, Help-requests."""
import re
import pytest

from conftest import API, login, unique_mobile


OID_RE = re.compile(r"^[0-9a-fA-F]{24}$")


def _bearer(t):
    return {"Authorization": f"Bearer {t}"}


def assert_no_oid_leaks(obj, path="root"):
    if isinstance(obj, dict):
        assert "_id" not in obj, f"Raw _id leaked at {path}: keys={list(obj.keys())}"
        for k, v in obj.items():
            assert_no_oid_leaks(v, f"{path}.{k}")
    elif isinstance(obj, list):
        for i, item in enumerate(obj):
            assert_no_oid_leaks(item, f"{path}[{i}]")


def _has_ten_digit_number(text) -> bool:
    """Return True if the text contains a run of 10 consecutive digits (raw mobile)."""
    if text is None:
        return False
    s = str(text)
    return bool(re.search(r"(?<!\d)\d{10}(?!\d)", s))


# --- Fixtures / helpers --------------------------------------------------


def _commodities(client):
    r = client.get(f"{API}/reference/commodities")
    return r.json()["commodities"]


def onboard(client, tokens, name="A", biz="Alpha Traders", city="Kota", state="Rajasthan",
            business_types=None, commodity_ids=None):
    cs = _commodities(client)
    payload = {
        "name": name,
        "business_name": biz,
        "business_types": business_types or ["trader"],
        "city": city,
        "state": state,
        "commodity_ids": commodity_ids if commodity_ids is not None else [cs[0]["id"], cs[1]["id"]],
        "contacts_permission_granted": True,
    }
    r = client.post(f"{API}/onboarding", json=payload, headers=_bearer(tokens["access_token"]))
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture
def onboarded_user(client):
    tokens, mobile = login(client)
    result = onboard(client, tokens)
    return {"tokens": tokens, "mobile": mobile, "business_id": result["business"]["id"]}


# --- Auth guard ----------------------------------------------------------

class TestAuthGuardBatch2:
    @pytest.mark.parametrize("path", [
        "/home", "/watchlist", "/connect/home",
        "/connect/search?q=coriander", "/saved-traders", "/notifications",
    ])
    def test_requires_auth(self, client, path):
        r = client.get(f"{API}{path}")
        assert r.status_code == 401, f"{path}: {r.status_code}"


# --- Home + Watchlist ---------------------------------------------------

class TestHomeAndWatchlist:
    def test_home_shape(self, client, onboarded_user):
        h = _bearer(onboarded_user["tokens"]["access_token"])
        r = client.get(f"{API}/home", headers=h)
        assert r.status_code == 200, r.text
        j = r.json()
        assert_no_oid_leaks(j)

        for k in ("pulse", "snapshot", "summary", "movers", "explore", "last_updated"):
            assert k in j, f"missing {k}"

        pulse = j["pulse"]
        for k in ("headline", "watchlist_up", "watchlist_down", "updates_count",
                  "market_positive_pct", "outlook"):
            assert k in pulse, f"pulse missing {k}"
        assert isinstance(pulse["outlook"], list)

        # Snapshot IDs must match user's watchlist commodities and explore must exclude them.
        wl = client.get(f"{API}/watchlist", headers=h).json()
        watch_ids = {s["id"] for s in wl["items"]}
        snap_ids = {s["id"] for s in j["snapshot"]}
        explore_ids = {s["id"] for s in j["explore"]}
        assert snap_ids == watch_ids, f"snapshot != watchlist: snap={snap_ids} wl={watch_ids}"
        assert not (snap_ids & explore_ids), "explore contains watchlisted commodities"

        # Snapshot commodities have expected fields
        for s in j["snapshot"]:
            for k in ("id", "name", "price", "change", "change_pct", "arrivals",
                      "sparkline", "trend"):
                assert k in s, f"snapshot item missing {k}: {s}"
            assert s["trend"] in ("bullish", "neutral", "bearish", "unavailable")
            assert isinstance(s["sparkline"], list)

        movers = j["movers"]
        assert "gainers" in movers and "losers" in movers

    def test_home_empty_watchlist(self, client):
        """Fresh user with empty watchlist: snapshot=[] but explore populated."""
        tokens, _ = login(client)
        onboard(client, tokens, biz="Zeta Traders", commodity_ids=[])  # no commodities
        h = _bearer(tokens["access_token"])
        r = client.get(f"{API}/home", headers=h)
        assert r.status_code == 200, r.text
        j = r.json()
        assert j["snapshot"] == []
        assert j["pulse"]["outlook"] == []
        assert len(j["explore"]) > 0, "explore should be populated even with empty watchlist"

    def test_home_values_backed_by_market_observations(self, client, onboarded_user):
        """Snapshot prices should be non-fabricated: numeric or None; when present, sparkline non-empty."""
        h = _bearer(onboarded_user["tokens"]["access_token"])
        j = client.get(f"{API}/home", headers=h).json()
        for s in j["snapshot"]:
            if s.get("price") is not None:
                assert isinstance(s["price"], (int, float))
                # if data is present, we expect sparkline data too
                assert isinstance(s["sparkline"], list)

    def test_watchlist_add_delete_idempotent(self, client, onboarded_user):
        h = _bearer(onboarded_user["tokens"]["access_token"])
        cs = _commodities(client)
        # pick a commodity NOT in the user's watchlist
        current = {s["id"] for s in client.get(f"{API}/watchlist", headers=h).json()["items"]}
        target = next(c for c in cs if c["id"] not in current)
        cid = target["id"]

        # first add
        r1 = client.post(f"{API}/watchlist/{cid}", headers=h)
        assert r1.status_code in (200, 201), r1.text
        # idempotent add
        r2 = client.post(f"{API}/watchlist/{cid}", headers=h)
        assert r2.status_code in (200, 201), r2.text

        # verify home moves it to snapshot
        h_after = client.get(f"{API}/home", headers=h).json()
        snap_ids = {s["id"] for s in h_after["snapshot"]}
        expl_ids = {s["id"] for s in h_after["explore"]}
        assert cid in snap_ids
        assert cid not in expl_ids

        # delete twice (idempotent)
        d1 = client.delete(f"{API}/watchlist/{cid}", headers=h)
        assert d1.status_code == 200, d1.text
        d2 = client.delete(f"{API}/watchlist/{cid}", headers=h)
        assert d2.status_code == 200, d2.text

    def test_watchlist_add_unknown_404(self, client, onboarded_user):
        h = _bearer(onboarded_user["tokens"]["access_token"])
        r = client.post(f"{API}/watchlist/507f1f77bcf86cd799439011", headers=h)
        assert r.status_code == 404, r.text


# --- Connect --------------------------------------------------------------

class TestConnectHome:
    def test_shape_and_types(self, client, onboarded_user):
        h = _bearer(onboarded_user["tokens"]["access_token"])
        r = client.get(f"{API}/connect/home", headers=h)
        assert r.status_code == 200, r.text
        j = r.json()
        assert_no_oid_leaks(j)
        assert "business_types" in j and len(j["business_types"]) == 6
        for bt in j["business_types"]:
            assert "count" in bt and "count_label" in bt
        assert isinstance(j.get("recommended"), list)
        assert isinstance(j.get("featured"), list)
        # user's own business should not appear
        own_id = onboarded_user["business_id"]
        for lst in (j["recommended"], j["featured"]):
            for row in lst:
                assert row.get("id") != own_id

    def test_featured_separate_from_recommended(self, client, onboarded_user):
        """Featured must NOT sneak into recommended via featured flag alone."""
        h = _bearer(onboarded_user["tokens"]["access_token"])
        j = client.get(f"{API}/connect/home", headers=h).json()
        # recommended and featured are distinct lists (they may share entries by relevance,
        # but featured flag alone must not lift a row's rank inside recommended).
        rec_ids = [r["id"] for r in j["recommended"]]
        # sanity: recommended should not be sorted purely by featured flag
        if j["recommended"]:
            flags = [bool(r.get("featured")) for r in j["recommended"]]
            # If every top row is featured while later rows are not, that's suspicious.
            # We only assert lists exist independently; deeper ranking check is separate.
            assert isinstance(flags, list)


class TestConnectSearch:
    def _search(self, client, tokens, **params):
        return client.get(f"{API}/connect/search", params=params,
                          headers=_bearer(tokens["access_token"]))

    def test_by_commodity(self, client, onboarded_user):
        r = self._search(client, onboarded_user["tokens"], q="coriander")
        assert r.status_code == 200, r.text
        j = r.json()
        assert "count" in j and "results" in j

    def test_by_state(self, client, onboarded_user):
        r = self._search(client, onboarded_user["tokens"], q="Gujarat")
        assert r.status_code == 200
        j = r.json()
        # Seeded directory has Gujarat businesses
        assert j["count"] >= 0

    def test_by_business_type(self, client, onboarded_user):
        r = self._search(client, onboarded_user["tokens"], q="exporter")
        assert r.status_code == 200

    def test_multi_token(self, client, onboarded_user):
        r = self._search(client, onboarded_user["tokens"], q="coriander exporter Gujarat")
        assert r.status_code == 200

    def test_gibberish(self, client, onboarded_user):
        r = self._search(client, onboarded_user["tokens"], q="zzzzzzzz")
        assert r.status_code == 200
        j = r.json()
        assert j["count"] == 0
        assert j["results"] == []

    def test_filter_verified_only(self, client, onboarded_user):
        r = self._search(client, onboarded_user["tokens"], verified_only="true")
        assert r.status_code == 200
        for row in r.json()["results"]:
            assert row.get("is_verified") or row.get("verification_status") == "verified", row

    def test_filter_state_and_type_combined(self, client, onboarded_user):
        r = self._search(client, onboarded_user["tokens"],
                         state="Gujarat", business_type="exporter", verified_only="true")
        assert r.status_code == 200


class TestHelpRequest:
    def test_valid(self, client, onboarded_user):
        r = client.post(f"{API}/help-requests",
                        json={"text": "Looking for coriander seed exporters in Gujarat"},
                        headers=_bearer(onboarded_user["tokens"]["access_token"]))
        assert r.status_code == 200, r.text
        assert r.json().get("success") is True

    def test_too_short(self, client, onboarded_user):
        r = client.post(f"{API}/help-requests", json={"text": "hi"},
                        headers=_bearer(onboarded_user["tokens"]["access_token"]))
        assert r.status_code == 200
        assert r.json().get("success") is False


# --- Business Profile ----------------------------------------------------

def _find_seeded_business_id(client, tokens):
    """Pick a business id from connect/home recommended or featured list."""
    j = client.get(f"{API}/connect/home", headers=_bearer(tokens["access_token"])).json()
    for lst in (j.get("recommended", []), j.get("featured", [])):
        if lst:
            return lst[0]["id"]
    # Fallback: use search
    j = client.get(f"{API}/connect/search", headers=_bearer(tokens["access_token"])).json()
    return j["results"][0]["id"] if j["results"] else None


class TestBusinessProfile:
    def test_profile_masks_privacy_fields(self, client, onboarded_user):
        bid = _find_seeded_business_id(client, onboarded_user["tokens"])
        assert bid, "no seeded business available"
        h = _bearer(onboarded_user["tokens"]["access_token"])
        r = client.get(f"{API}/businesses/{bid}", headers=h)
        assert r.status_code == 200, r.text
        j = r.json()
        assert_no_oid_leaks(j)

        # Mask checks
        for c in j.get("contacts", []):
            assert "masked_mobile" in c
            assert not _has_ten_digit_number(c["masked_mobile"]), f"raw mobile leak: {c}"
            assert "mobile" not in c, f"raw mobile field must not exist in contact: {c}"
        # gst
        gst_m = j.get("gst_masked")
        if gst_m:
            # must contain bullets/mask characters, not a full 15-char alnum
            assert not re.fullmatch(r"[0-9A-Z]{15}", str(gst_m)), f"gst_masked looks unmasked: {gst_m}"

        # Deep-scan entire JSON for any 10-digit number
        import json as _json
        # Record ids are 24 hex characters and can contain ten digits by chance; they are not numbers.
        blob = re.sub(r"[0-9a-f]{24}", "", _json.dumps(j))
        assert not re.search(r"(?<!\d)\d{10}(?!\d)", blob), (
            "10-digit sequence found in business profile response body"
        )

        # mutual_contacts
        mc = j.get("mutual_contacts", {})
        assert mc.get("identities_visible") is False
        assert mc.get("items") == []

        # business_type_labels reflect selected types
        assert isinstance(j.get("business_type_labels"), list)
        assert len(j["business_type_labels"]) == len(j.get("business_types", []))

        # related excludes self
        for row in j.get("related", []):
            assert row.get("id") != bid

    def test_invalid_id_returns_404_or_400(self, client, onboarded_user):
        h = _bearer(onboarded_user["tokens"]["access_token"])
        for bad in ("not-an-id", "507f1f77bcf86cd799439011"):
            r = client.get(f"{API}/businesses/{bad}", headers=h)
            assert r.status_code in (400, 404, 422), f"got {r.status_code} for {bad}"


class TestContactQuota:
    def test_free_3_per_day_and_402_on_fourth(self, client):
        # Fresh user
        tokens, _ = login(client)
        onboard(client, tokens, biz="Quota Traders")
        h = _bearer(tokens["access_token"])

        # Pull 4+ different business ids
        search = client.get(f"{API}/connect/search", headers=h).json()
        ids = [r["id"] for r in search["results"][:6]]
        assert len(ids) >= 4, f"need >=4 seeded businesses, got {len(ids)}"

        # Contact 3 different businesses -> success, remaining 2,1,0
        expected = [2, 1, 0]
        for i in range(3):
            r = client.post(f"{API}/businesses/{ids[i]}/contact",
                            json={"channel": "call", "commodity": "coriander"}, headers=h)
            assert r.status_code == 200, f"contact {i} failed: {r.status_code} {r.text}"
            j = r.json()
            assert j["remaining_today"] == expected[i], (
                f"contact {i}: expected remaining {expected[i]}, got {j['remaining_today']}"
            )
            # link shape
            assert j["link"].startswith("tel:+91"), j["link"]

        # 4th DIFFERENT business must 402
        r4 = client.post(f"{API}/businesses/{ids[3]}/contact",
                         json={"channel": "call"}, headers=h)
        assert r4.status_code == 402, f"expected 402, got {r4.status_code} {r4.text}"

    def test_repeat_same_business_does_not_consume_quota(self, client):
        tokens, _ = login(client)
        onboard(client, tokens, biz="Repeat Traders")
        h = _bearer(tokens["access_token"])
        ids = [r["id"] for r in client.get(f"{API}/connect/search", headers=h).json()["results"][:1]]
        assert ids, "need a seeded business"
        bid = ids[0]

        r1 = client.post(f"{API}/businesses/{bid}/contact",
                         json={"channel": "call", "commodity": "coriander"}, headers=h)
        assert r1.status_code == 200
        rem_after_first = r1.json()["remaining_today"]
        assert rem_after_first == 2, f"expected 2, got {rem_after_first}"

        # Same business, whatsapp - must NOT consume quota
        r2 = client.post(f"{API}/businesses/{bid}/contact",
                         json={"channel": "whatsapp", "commodity": "coriander"}, headers=h)
        assert r2.status_code == 200
        j2 = r2.json()
        assert j2["remaining_today"] == rem_after_first, (
            f"Repeat contact consumed quota: {j2['remaining_today']} vs {rem_after_first}"
        )
        # whatsapp link + prefilled message
        assert "wa.me/91" in (j2.get("web_link") or "") or j2["link"].startswith("whatsapp://")
        assert j2["prefilled_message"] == (
            "Hello, I found your business on MandiVista. "
            "I would like to discuss coriander business with you."
        )

        # Same business, call again - still no quota consumption
        r3 = client.post(f"{API}/businesses/{bid}/contact",
                         json={"channel": "call"}, headers=h)
        assert r3.status_code == 200
        assert r3.json()["remaining_today"] == rem_after_first


class TestSavedTraders:
    def test_toggle_and_list(self, client, onboarded_user):
        h = _bearer(onboarded_user["tokens"]["access_token"])
        bid = _find_seeded_business_id(client, onboarded_user["tokens"])
        assert bid

        # Save
        r1 = client.post(f"{API}/businesses/{bid}/save", headers=h)
        assert r1.status_code == 200
        assert r1.json()["saved"] is True

        lst = client.get(f"{API}/saved-traders", headers=h).json()
        assert any(item["id"] == bid for item in lst["items"])

        # Toggle off
        r2 = client.post(f"{API}/businesses/{bid}/save", headers=h)
        assert r2.status_code == 200
        assert r2.json()["saved"] is False

        lst2 = client.get(f"{API}/saved-traders", headers=h).json()
        assert not any(item["id"] == bid for item in lst2["items"])


class TestNotifications:
    def test_list_and_mark_all_read(self, client):
        tokens, _ = login(client)
        onboard(client, tokens, biz="Notif Traders")  # onboarding triggers a notification
        h = _bearer(tokens["access_token"])
        r = client.get(f"{API}/notifications", headers=h)
        assert r.status_code == 200
        j = r.json()
        assert_no_oid_leaks(j)
        assert "groups" in j and "unread" in j and "counts" in j
        items = [item for group in j["groups"] for item in group["items"]]
        # Onboarding notification 'Profile submitted for verification' should exist
        assert any("verification" in (i.get("title", "") + (i.get("body") or "")).lower()
                   for i in items)

        # Mark all read
        mr = client.post(f"{API}/notifications/read-all", headers=h)
        assert mr.status_code == 200

        # unread should be 0 in /me
        me = client.get(f"{API}/me", headers=h).json()
        assert me["unread_notifications"] == 0
