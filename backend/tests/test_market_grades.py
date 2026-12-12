"""A mandi with grade-level quotes (as Khoj posts them) must not break the market screen."""

import asyncio
from datetime import date, timedelta

from mongomock_motor import AsyncMongoMockClient

import conftest  # noqa: F401  (fills in the environment the app modules need at import)
from app.api import market
from app.models.entities import User


def run(coro):
    return asyncio.new_event_loop().run_until_complete(coro)


def test_market_with_grade_quotes_returns_day_high_and_grades(monkeypatch):
    db = AsyncMongoMockClient()["grades"]
    monkeypatch.setattr(market, "get_db", lambda: db)
    import app.services.market as market_service
    if hasattr(market_service, "get_db"):
        monkeypatch.setattr(market_service, "get_db", lambda: db)

    cid = str(run(db.commodities.insert_one(
        {"slug": "chana", "name": "Chana", "category": "pulses", "publication_status": "published",
         "encyclopedia": {"reference_market": "Indore", "reference_state": "Madhya Pradesh"}}
    )).inserted_id)
    today = date.today()
    for offset, price in ((1, 5800.0), (0, 5900.0)):
        day = (today - timedelta(days=offset)).isoformat()
        run(db.market_observations.insert_one(
            {"commodity_id": cid, "market_name": "Indore", "state": "Madhya Pradesh", "observed_on": day,
             "price": price, "modal_price": price, "min_price": price - 50, "max_price": price + 50,
             "validation_status": "auto_validated"}
        ))
        for variant, bump in (("Desi", 0), ("Kantewala", 120)):
            run(db.price_variants.insert_one(
                {"commodity_slug": "chana", "market_name": "Indore", "observed_on": day, "variant": variant,
                 "modal_price": price + bump, "min_price": price + bump - 20, "max_price": price + bump + 20}
            ))

    body = run(market.commodity_market(cid, period="1M", user=User(id="u1", mobile="9800000000")))

    assert body["stats"]["day_high"] == 5950.0
    indore = next(m for m in body["mandis"] if m["market_name"] == "Indore")
    assert [g["grade"] for g in indore["grades"]] == ["Kantewala", "Desi"]
