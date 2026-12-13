"""Batch 4 backend tests — Market News (list/detail/bookmark) + Commodities + Encyclopedia."""
import os
import pytest
import requests

from conftest import login, unique_mobile, API


# ---------- shared login (module scope to avoid OTP spam) ----------

@pytest.fixture(scope="module")
def auth():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    tokens, _mobile = login(s)
    token = tokens["access_token"]
    # complete onboarding so the user is a real user (idempotent)
    s.post(
        f"{API}/onboarding",
        json={
            "name": "Batch4 Tester",
            "business_name": "TEST_Batch4",
            "business_types": ["trader"],
            "state": "Rajasthan",
            "city": "Kota",
            "commodity_ids": [],
            "contacts_permission_granted": False,
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    return {"token": token, "session": s, "headers": {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}}


# =============== NEWS LIST ===============

class TestNewsList:
    def test_401_without_token(self, client):
        r = client.get(f"{API}/news")
        assert r.status_code == 401

    def test_default_list(self, auth):
        r = auth["session"].get(f"{API}/news", headers=auth["headers"])
        assert r.status_code == 200
        body = r.json()
        assert "items" in body and "categories" in body
        # The 12 demo stories are still there, now alongside the desk's real ones.
        assert len(body["items"]) >= 12
        # Demo copy is flagged as a sample; the desk's real stories are not (product rule).
        assert sum(1 for it in body["items"] if it["is_sample"]) == 12
        assert any(it["is_sample"] is False for it in body["items"])
        labels = [c["label"] for c in body["categories"]]
        assert labels[0] == "All News"
        for expected in ["Top News", "Spices", "Pulses", "Oilseeds", "Grains"]:
            assert expected in labels, f"missing category {expected} in {labels}"

    def test_filter_spices(self, auth):
        r = auth["session"].get(f"{API}/news", params={"category": "Spices"}, headers=auth["headers"])
        assert r.status_code == 200
        items = r.json()["items"]
        assert len(items) > 0
        assert all(it["category"] == "Spices" for it in items)

    def test_filter_top_news(self, auth):
        r = auth["session"].get(f"{API}/news", params={"category": "Top News"}, headers=auth["headers"])
        assert r.status_code == 200
        items = r.json()["items"]
        assert len(items) > 0
        assert all(it["is_top"] is True for it in items)

    def test_search_coriander(self, auth):
        r = auth["session"].get(f"{API}/news", params={"q": "coriander"}, headers=auth["headers"])
        assert r.status_code == 200
        items = r.json()["items"]
        # coriander is a headline commodity in the seed set — expect at least one hit
        assert len(items) >= 1

    def test_search_chana(self, auth):
        r = auth["session"].get(f"{API}/news", params={"q": "chana"}, headers=auth["headers"])
        assert r.status_code == 200
        assert len(r.json()["items"]) >= 1

    def test_search_nonsense_returns_zero(self, auth):
        r = auth["session"].get(f"{API}/news", params={"q": "zzqxnope123"}, headers=auth["headers"])
        assert r.status_code == 200
        assert r.json()["items"] == []


# =============== NEWS DETAIL ===============

class TestNewsDetail:
    def test_detail_shape(self, auth):
        listing = auth["session"].get(f"{API}/news", headers=auth["headers"]).json()
        news_id = listing["items"][0]["id"]
        r = auth["session"].get(f"{API}/news/{news_id}", headers=auth["headers"])
        assert r.status_code == 200
        d = r.json()
        assert d["is_sample"] is True
        assert isinstance(d.get("paragraphs"), list) and len(d["paragraphs"]) >= 1
        assert isinstance(d.get("takeaways"), list)
        assert isinstance(d.get("related_commodities"), list)
        assert isinstance(d.get("related_news"), list)
        # related commodity snapshot has price + change
        for rc in d["related_commodities"]:
            assert "price" in rc
            assert "change_pct" in rc or "change" in rc

    def test_detail_404(self, auth):
        r = auth["session"].get(f"{API}/news/507f1f77bcf86cd799439011", headers=auth["headers"])
        assert r.status_code == 404


# =============== NEWS BOOKMARK ROUND-TRIP ===============

class TestNewsBookmark:
    def test_bookmark_roundtrip(self, auth):
        listing = auth["session"].get(f"{API}/news", headers=auth["headers"]).json()
        news_id = listing["items"][0]["id"]

        # POST bookmark
        r = auth["session"].post(f"{API}/news/{news_id}/bookmark", headers=auth["headers"])
        assert r.status_code == 200
        assert r.json()["bookmarked"] is True

        # idempotent second POST
        r2 = auth["session"].post(f"{API}/news/{news_id}/bookmark", headers=auth["headers"])
        assert r2.status_code == 200

        # /saved contains it
        saved = auth["session"].get(f"{API}/news/saved", headers=auth["headers"]).json()
        saved_ids = [i["id"] for i in saved["items"]]
        assert news_id in saved_ids

        # bookmarked flag in list and detail is True
        listing2 = auth["session"].get(f"{API}/news", headers=auth["headers"]).json()
        row = next(i for i in listing2["items"] if i["id"] == news_id)
        assert row["bookmarked"] is True
        detail = auth["session"].get(f"{API}/news/{news_id}", headers=auth["headers"]).json()
        assert detail["bookmarked"] is True

        # DELETE and re-check
        d = auth["session"].delete(f"{API}/news/{news_id}/bookmark", headers=auth["headers"])
        assert d.status_code == 200
        listing3 = auth["session"].get(f"{API}/news", headers=auth["headers"]).json()
        row2 = next(i for i in listing3["items"] if i["id"] == news_id)
        assert row2["bookmarked"] is False

    def test_bookmark_bogus_404(self, auth):
        r = auth["session"].post(f"{API}/news/507f1f77bcf86cd799439011/bookmark", headers=auth["headers"])
        assert r.status_code == 404


# =============== COMMODITIES LIST ===============

class TestCommoditiesList:
    def test_401_without_token(self, client):
        r = client.get(f"{API}/commodities")
        assert r.status_code == 401

    def test_default_list(self, auth):
        r = auth["session"].get(f"{API}/commodities", headers=auth["headers"])
        assert r.status_code == 200
        body = r.json()
        # The catalogue grows as an admin publishes more commodities, so the counts
        # are checked for consistency rather than against the size of the first seed.
        assert body["total"] == len(body["items"]) >= 18
        assert "watchlist" in body
        # in_watchlist flags present
        assert all("in_watchlist" in i for i in body["items"])

        cats = {c["key"]: c["count"] for c in body["categories"]}
        by_category: dict[str, int] = {}
        for item in body["items"]:
            by_category[item["category"]] = by_category.get(item["category"], 0) + 1
        for key, count in by_category.items():
            assert cats.get(key) == count, (key, cats.get(key), count)
        assert sum(by_category.values()) == body["total"]
        for key in ("spices", "grains", "pulses", "oilseeds", "cotton"):
            assert cats.get(key, 0) >= 1, (key, cats)
        # cotton must be labelled as "Others" per spec
        label_by_key = {c["key"]: c["label"] for c in body["categories"]}
        assert label_by_key.get("cotton") == "Others"

    def test_filter_spices(self, auth):
        r = auth["session"].get(f"{API}/commodities", params={"category": "spices"}, headers=auth["headers"])
        assert r.status_code == 200
        items = r.json()["items"]
        assert all(i["category"] == "spices" for i in items)
        slugs = {i["slug"] for i in items}
        assert {"jeera", "coriander-seed", "turmeric"}.issubset(slugs), slugs

    def test_search_jeera(self, auth):
        r = auth["session"].get(f"{API}/commodities", params={"q": "jeera"}, headers=auth["headers"])
        assert r.status_code == 200
        items = r.json()["items"]
        assert len(items) >= 1

    def test_search_hindi_dhaniya(self, auth):
        # धनिया (dhaniya) — hindi search via name_hi
        r = auth["session"].get(f"{API}/commodities", params={"q": "धनिया"}, headers=auth["headers"])
        assert r.status_code == 200
        # not asserting length (depends on name_hi seeded); the endpoint must not crash
        assert isinstance(r.json()["items"], list)


# =============== ENCYCLOPEDIA ===============

class TestEncyclopedia:
    def _find(self, auth, slug):
        r = auth["session"].get(f"{API}/commodities", headers=auth["headers"])
        for i in r.json()["items"]:
            if i["slug"] == slug:
                return i["id"]
        pytest.fail(f"slug {slug} not found in /commodities")

    def test_coriander_seed_shape(self, auth):
        cid = self._find(auth, "coriander-seed")
        r = auth["session"].get(f"{API}/commodities/{cid}/encyclopedia", headers=auth["headers"])
        assert r.status_code == 200
        e = r.json()
        assert e["botanical_name"] == "Coriandrum sativum"
        assert e["family"] == "Apiaceae"
        qf = e["quick_facts"]
        for key in ("harvest_season", "growing_states", "hsn_heading", "shelf_life"):
            assert key in qf and qf[key], f"quick_facts.{key} missing"
        assert isinstance(e["cultivation"], dict) and e["cultivation"]
        assert isinstance(e["uses"], list) and len(e["uses"]) >= 1
        assert e["has_encyclopedia"] is True

        # 5 grades and quality_parameters values ALL null (never fabricated)
        assert len(e["grades"]) == 5
        for g in e["grades"]:
            assert isinstance(g["characteristics"], list)
            qp = g.get("quality_parameters") or {}
            # spec: values must all be null
            for k, v in qp.items():
                assert v is None, f"grade {g['grade_name']} param {k} must be null, got {v!r}"

        # trade_export & nutrition unavailable (no fabrication)
        assert e["trade_export"]["available"] is False
        assert e["nutrition"]["available"] is False
        assert e["trade_export"].get("reason")
        assert e["nutrition"].get("reason")

    def test_wheat_no_grades_but_has_encyclopedia(self, auth):
        cid = self._find(auth, "wheat")
        r = auth["session"].get(f"{API}/commodities/{cid}/encyclopedia", headers=auth["headers"])
        assert r.status_code == 200
        e = r.json()
        assert e["has_encyclopedia"] is True
        assert e["grades"] == []
        assert e["trade_export"]["available"] is False
        assert e["nutrition"]["available"] is False

    def test_encyclopedia_404(self, auth):
        r = auth["session"].get(
            f"{API}/commodities/507f1f77bcf86cd799439099/encyclopedia",
            headers=auth["headers"],
        )
        assert r.status_code == 404
