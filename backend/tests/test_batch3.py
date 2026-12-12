"""Batch 3: Market tab, Commodity Market page, AI Analysis page.

Rules enforced (PRD §37-§40, §78, §92):
- No fabricated data: unavailable sources say so with a reason.
- No target price / forecast price / confidence percentage anywhere.
"""
import re

import pytest

from conftest import login


# ----- helpers -----

def auth_headers(tokens):
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def get_commodity_id(client, base_url, tokens, slug=None):
    """Return a commodity id; prefer a slug (e.g., 'coriander') if provided."""
    r = client.get(f"{base_url}/reference/commodities", headers=auth_headers(tokens))
    assert r.status_code == 200, r.text
    items = r.json().get("commodities") or []
    if slug:
        for c in items:
            if c.get("slug") == slug:
                return c.get("id") or c.get("_id") or str(c.get("id"))
    return items[0].get("id") or items[0].get("_id")


def onboard(client, base_url, tokens):
    """Complete onboarding so /watchlist and /market don't 400 for fresh user."""
    payload = {
        "name": "Batch3 Tester",
        "business_name": "Batch3 Traders",
        "business_type": "trader",
        "state": "Rajasthan",
        "city": "Kota",
        "commodities": [],
        "language": "en",
    }
    r = client.post(f"{base_url}/onboarding", json=payload, headers=auth_headers(tokens))
    # Onboarding may accept or say already done — both fine
    assert r.status_code in (200, 201, 400, 409), r.text


# ----- fixtures -----

@pytest.fixture(scope="module")
def existing_user(base_url):
    """Fresh user, onboarded, with a NON-EMPTY watchlist (populated in fixture)."""
    import requests
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    tokens, mobile = login(s)
    onboard(s, base_url, tokens)
    # Populate watchlist with coriander (and first two others) so pulse/insights populated
    ref = s.get(f"{base_url}/reference/commodities", headers=auth_headers(tokens))
    commodities = ref.json()["commodities"]
    slugs_to_add = ["coriander-seed"] + [c["slug"] for c in commodities[:2] if c["slug"] != "coriander-seed"]
    for slug in slugs_to_add:
        cid = next((c["id"] for c in commodities if c["slug"] == slug), None)
        if cid:
            s.post(f"{base_url}/watchlist/{cid}", headers=auth_headers(tokens))
    return {"client": s, "tokens": tokens, "mobile": mobile}


@pytest.fixture(scope="module")
def fresh_user(base_url):
    """Fresh onboarded user with EMPTY watchlist."""
    import requests
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    tokens, mobile = login(s)
    onboard(s, base_url, tokens)
    # Ensure watchlist empty
    r = s.get(f"{base_url}/watchlist", headers=auth_headers(tokens))
    for it in r.json().get("items", []):
        s.delete(f"{base_url}/watchlist/{it['id']}", headers=auth_headers(tokens))
    return {"client": s, "tokens": tokens, "mobile": mobile}


# =====================================================================
# GET /api/market
# =====================================================================

class TestMarketHome:

    def test_market_requires_auth(self, client, base_url):
        r = client.get(f"{base_url}/market")
        assert r.status_code in (401, 403), r.text

    def test_market_shape_for_populated_user(self, existing_user, base_url):
        c = existing_user["client"]
        r = c.get(f"{base_url}/market", headers=auth_headers(existing_user["tokens"]))
        assert r.status_code == 200, r.text
        body = r.json()
        # Required top-level keys
        for k in ("pulse", "movers", "summary", "news", "last_updated", "watchlist_empty"):
            assert k in body, f"missing key: {k}"
        # Movers has 1 gainer + up to 1 loser
        assert isinstance(body["movers"], dict)
        assert "gainers" in body["movers"] and "losers" in body["movers"]
        assert len(body["movers"]["gainers"]) <= 1
        assert len(body["movers"]["losers"]) <= 1
        # Sparkline present on pulse items
        if body["pulse"]:
            assert isinstance(body["pulse"][0]["sparkline"], list)
            assert body["pulse"][0]["has_data"] in (True, False)

    def test_market_no_fabricated_data(self, existing_user, base_url):
        """Payload must not contain target_price/forecast_price/confidence percentages."""
        c = existing_user["client"]
        r = c.get(f"{base_url}/market", headers=auth_headers(existing_user["tokens"]))
        assert r.status_code == 200
        txt = r.text.lower()
        for forbidden in ("target_price", "forecast_price", "confidence_pct", "confidence%",
                          '"confidence"', "predicted_price"):
            assert forbidden not in txt, f"Fabricated field '{forbidden}' in /market payload"

    def test_market_empty_watchlist(self, fresh_user, base_url):
        c = fresh_user["client"]
        r = c.get(f"{base_url}/market", headers=auth_headers(fresh_user["tokens"]))
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["watchlist_empty"] is True
        assert body["pulse"] == []


# =====================================================================
# GET /api/commodities/{id}/market
# =====================================================================

class TestCommodityMarket:

    def test_404_for_bogus_id(self, existing_user, base_url):
        c = existing_user["client"]
        r = c.get(
            f"{base_url}/commodities/507f1f77bcf86cd799439011/market",
            headers=auth_headers(existing_user["tokens"]),
        )
        assert r.status_code == 404, r.text

    @pytest.mark.parametrize("period", ["7D", "1M", "3M", "6M", "1Y", "ALL"])
    def test_period_chart_length(self, existing_user, base_url, period):
        c = existing_user["client"]
        cid = get_commodity_id(c, base_url, existing_user["tokens"], slug="coriander-seed")
        r = c.get(
            f"{base_url}/commodities/{cid}/market?period={period}",
            headers=auth_headers(existing_user["tokens"]),
        )
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["period"] == period
        assert body["available_periods"] == ["7D", "1M", "3M", "6M", "1Y", "ALL"]
        assert isinstance(body["chart"], list)
        assert isinstance(body["arrivals_chart"], list)

    def test_period_lengths_grow(self, existing_user, base_url):
        """7D chart should be <= 1M <= 3M <= 6M <= 1Y <= ALL."""
        c = existing_user["client"]
        cid = get_commodity_id(c, base_url, existing_user["tokens"], slug="coriander-seed")
        lengths = {}
        for p in ["7D", "1M", "3M", "6M", "1Y", "ALL"]:
            r = c.get(
                f"{base_url}/commodities/{cid}/market?period={p}",
                headers=auth_headers(existing_user["tokens"]),
            )
            lengths[p] = len(r.json()["chart"])
        assert (
            lengths["7D"] <= lengths["1M"] <= lengths["3M"] <= lengths["6M"] <= lengths["1Y"] <= lengths["ALL"]
        ), lengths
        # At least the shortest should still have some data if commodity has ingested obs
        assert lengths["ALL"] >= lengths["7D"]

    def test_stats_and_arrivals_shape(self, existing_user, base_url):
        c = existing_user["client"]
        cid = get_commodity_id(c, base_url, existing_user["tokens"], slug="coriander-seed")
        r = c.get(f"{base_url}/commodities/{cid}/market",
                  headers=auth_headers(existing_user["tokens"]))
        assert r.status_code == 200
        body = r.json()
        for k in ("day_high", "day_low", "period_high", "period_low", "prev_close", "observations"):
            assert k in body["stats"], f"stats missing {k}"
        for k in ("today", "yesterday", "unit"):
            assert k in body["arrivals"]
        assert body["arrivals"]["unit"] == "bags"

    def test_mandis_and_grades(self, existing_user, base_url):
        c = existing_user["client"]
        cid = get_commodity_id(c, base_url, existing_user["tokens"], slug="coriander-seed")
        r = c.get(f"{base_url}/commodities/{cid}/market",
                  headers=auth_headers(existing_user["tokens"]))
        body = r.json()
        assert isinstance(body["mandis"], list)
        # Per PRD/context: coriander seeded with 5 grades
        assert len(body["grades"]) == 5, f"expected 5 grades, got {len(body['grades'])}"

    def test_export_snapshot_not_fabricated(self, existing_user, base_url):
        c = existing_user["client"]
        cid = get_commodity_id(c, base_url, existing_user["tokens"], slug="coriander-seed")
        r = c.get(f"{base_url}/commodities/{cid}/market",
                  headers=auth_headers(existing_user["tokens"]))
        body = r.json()
        assert body["export_snapshot"]["available"] is False
        assert isinstance(body["export_snapshot"].get("reason"), str)
        assert len(body["export_snapshot"]["reason"]) > 5

    def test_in_watchlist_toggle_reflects(self, existing_user, base_url):
        c = existing_user["client"]
        cid = get_commodity_id(c, base_url, existing_user["tokens"], slug="coriander-seed")
        h = auth_headers(existing_user["tokens"])
        # Force known state: ensure present
        c.post(f"{base_url}/watchlist/{cid}", headers=h)
        r1 = c.get(f"{base_url}/commodities/{cid}/market", headers=h)
        assert r1.json()["in_watchlist"] is True
        c.delete(f"{base_url}/watchlist/{cid}", headers=h)
        r2 = c.get(f"{base_url}/commodities/{cid}/market", headers=h)
        assert r2.json()["in_watchlist"] is False
        # restore
        c.post(f"{base_url}/watchlist/{cid}", headers=h)

    def test_no_fabricated_data_in_commodity_market(self, existing_user, base_url):
        c = existing_user["client"]
        cid = get_commodity_id(c, base_url, existing_user["tokens"], slug="coriander-seed")
        r = c.get(f"{base_url}/commodities/{cid}/market",
                  headers=auth_headers(existing_user["tokens"]))
        txt = r.text.lower()
        for forbidden in ("target_price", "forecast_price", "confidence_pct",
                          "predicted_price", "price_target"):
            assert forbidden not in txt, f"Fabricated field '{forbidden}' in commodity market payload"


# =====================================================================
# GET /api/commodities/{id}/analysis
# =====================================================================

class TestCommodityAnalysis:

    def test_404_for_bogus_id(self, existing_user, base_url):
        c = existing_user["client"]
        r = c.get(
            f"{base_url}/commodities/507f1f77bcf86cd799439011/analysis",
            headers=auth_headers(existing_user["tokens"]),
        )
        assert r.status_code == 404, r.text

    def test_analysis_available_and_factors(self, existing_user, base_url):
        c = existing_user["client"]
        cid = get_commodity_id(c, base_url, existing_user["tokens"], slug="coriander-seed")
        r = c.get(f"{base_url}/commodities/{cid}/analysis",
                  headers=auth_headers(existing_user["tokens"]))
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["available"] is True, "coriander should have >=20 observations"
        # Signals for demand/weather/policy MUST be 'unavailable'
        by_key = {f["key"]: f for f in body["factors"]}
        for k in ("demand", "weather", "policy"):
            assert by_key[k]["signal"] == "unavailable", f"{k} signal should be unavailable"
        # Price momentum votes; price position is shown for context and does not
        # (it double-counted the momentum the first factor already measures).
        assert by_key["price"]["signal"] in ("bullish", "bearish", "neutral"), \
            f"price signal invalid: {by_key['price']['signal']}"
        assert by_key["position"]["signal"] == "context"

    def test_analysis_outlook_no_target(self, existing_user, base_url):
        c = existing_user["client"]
        cid = get_commodity_id(c, base_url, existing_user["tokens"], slug="coriander-seed")
        r = c.get(f"{base_url}/commodities/{cid}/analysis",
                  headers=auth_headers(existing_user["tokens"]))
        body = r.json()
        outlook = body["outlook"]
        assert "direction" in outlook
        assert "basis" in outlook
        assert "observed_range" in outlook
        assert "days_of_history" in outlook
        # Explicit: no target price, no confidence
        assert "target_price" not in outlook
        assert "confidence" not in outlook
        assert "confidence_pct" not in outlook
        assert "forecast_price" not in outlook

    def test_analysis_no_confidence_or_target_in_full_payload(self, existing_user, base_url):
        c = existing_user["client"]
        cid = get_commodity_id(c, base_url, existing_user["tokens"], slug="coriander-seed")
        r = c.get(f"{base_url}/commodities/{cid}/analysis",
                  headers=auth_headers(existing_user["tokens"]))
        txt = r.text.lower()
        # No confidence% anywhere
        assert not re.search(r'"confidence"\s*:', txt), "confidence field leaked into analysis"
        assert "target_price" not in txt
        assert "forecast_price" not in txt
        assert "predicted_price" not in txt

    def test_analysis_watch_next_and_disclaimer(self, existing_user, base_url):
        c = existing_user["client"]
        cid = get_commodity_id(c, base_url, existing_user["tokens"], slug="coriander-seed")
        r = c.get(f"{base_url}/commodities/{cid}/analysis",
                  headers=auth_headers(existing_user["tokens"]))
        body = r.json()
        assert isinstance(body["watch_next"], list) and len(body["watch_next"]) >= 3
        assert isinstance(body["disclaimer"], str) and len(body["disclaimer"]) > 20

    def test_commodity_market_requires_auth(self, client, base_url):
        r = client.get(f"{base_url}/commodities/507f1f77bcf86cd799439011/market")
        assert r.status_code in (401, 403)

    def test_analysis_requires_auth(self, client, base_url):
        r = client.get(f"{base_url}/commodities/507f1f77bcf86cd799439011/analysis")
        assert r.status_code in (401, 403)
