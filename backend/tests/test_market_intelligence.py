"""The Intelligence tab is arithmetic over stored readings, so the arithmetic must hold.

Each test here pins one defect found on the real WhatsApp imports:
  * arrivals were stored as a bare number though traders quote sacks, quintals and
    tonnes, and every figure was then labelled "bags";
  * the arrivals comparison took "the last 5 readings" from a list with the empty days
    removed, so on a commodity quoted twice a month it compared one season with another;
  * "price position" voted on the outlook, double-counting the momentum the first factor
    already measures and leaving almost everything bullish.
"""

import asyncio
from datetime import date, timedelta

from mongomock_motor import AsyncMongoMockClient

import conftest  # noqa: F401  (fills in the environment the app modules need at import)
from app.api import market
from app.models.entities import User
from app.services.market import arrivals_change, dominant_arrivals_unit
from app.services.pipeline import parse_message_text


def run(coro):
    return asyncio.new_event_loop().run_until_complete(coro)


# --------------------------------------------------------------- the parser keeps the measure
def test_the_parser_records_which_measure_the_arrival_was_quoted_in():
    on = date(2026, 12, 7)
    sacks = parse_message_text("DHANIYA RAJKOT\nEagle : ₹7,200\nARRIVAL: 450 BAGS", on)
    quintals = parse_message_text("DHANIYA RAJKOT\nEagle : ₹7,200\nARRIVAL: 450 QUINTAL", on)
    hindi = parse_message_text("धनिया नीमच\nभाव : ₹7,200\nआवक : 800 बोरी", on)

    assert [(r.arrivals, r.arrivals_unit) for r in sacks] == [(450.0, "bags")]
    assert [(r.arrivals, r.arrivals_unit) for r in quintals] == [(450.0, "quintal")]
    assert [(r.arrivals, r.arrivals_unit) for r in hindi] == [(800.0, "bags")]


def test_lorry_counts_are_not_a_quantity():
    records = parse_message_text("JEERA UNJHA\nRate : ₹21,000\nArrival: 8-10 vehicles", date(2026, 12, 7))
    assert records and records[0].arrivals is None and records[0].arrivals_unit is None


def test_the_dominant_measure_is_the_one_quoted_most_often():
    rows = [{"arrivals": 1, "arrivals_unit": "bags"}, {"arrivals": 2, "arrivals_unit": "bags"},
            {"arrivals": 3, "arrivals_unit": "quintal"}, {"arrivals": None, "arrivals_unit": "ton"}]
    assert dominant_arrivals_unit(rows) == "bags"
    assert dominant_arrivals_unit([{"arrivals": 1, "arrivals_unit": None}]) is None


# --------------------------------------------------------------- the arrivals comparison
def _series(entries):
    """entries: (days_ago, arrivals, unit) -> a day-ordered series like series_for returns."""
    today = date(2026, 12, 7)
    return [
        {"observed_on": (today - timedelta(days=ago)).isoformat(), "modal_price": 7000.0,
         "arrivals": value, "arrivals_unit": unit}
        for ago, value, unit in sorted(entries, key=lambda e: -e[0])
    ]


def test_sacks_and_quintals_are_never_compared_with_each_other():
    # The same mandi quoted 450 sacks all month and then 450 quintals: no 0% "steady",
    # and no 10,000% jump either — the odd measure out is simply left aside.
    series = _series([(ago, 450.0, "bags") for ago in range(8, 30)]
                     + [(ago, 460.0, "bags") for ago in range(0, 7)]
                     + [(1, 450.0, "quintal")])
    out = arrivals_change(series)
    assert out["available"] is True
    assert out["unit"] == "bags"
    assert out["recent_average"] == 460 and out["baseline_average"] == 450


def test_arrivals_quoted_twice_a_month_are_not_passed_off_as_this_weeks_supply():
    # Twenty-five readings, but spread over two years: the old code averaged readings
    # 1-5 against readings 1-20 and called it a weekly change.
    series = _series([(ago, 500.0 + ago, "bags") for ago in range(0, 750, 30)])
    out = arrivals_change(series)
    assert out["available"] is False
    assert "too rarely" in out["reason"]


def test_a_commodity_with_no_arrivals_at_all_says_so():
    out = arrivals_change(_series([(ago, None, None) for ago in range(0, 30)]))
    assert out["available"] is False and "No arrivals" in out["reason"]


def test_a_real_weekly_fall_in_arrivals_is_reported_as_one():
    series = _series([(ago, 1000.0, "bags") for ago in range(8, 30)]
                     + [(ago, 600.0, "bags") for ago in range(0, 7)])
    out = arrivals_change(series)
    assert out["available"] is True
    assert out["change_pct"] == -40.0
    assert out["as_of"] == "2026-12-07"


# --------------------------------------------------------------- the outlook vote
def _commodity_with_history(db, prices, arrivals=None):
    cid = str(run(db.commodities.insert_one(
        {"slug": "dhaniya", "name": "Dhaniya", "category": "spices", "publication_status": "published",
         "encyclopedia": {"reference_market": "Rajkot", "reference_state": "Gujarat"}}
    )).inserted_id)
    today = date(2026, 12, 7)
    for offset, price in enumerate(reversed(prices)):
        day = (today - timedelta(days=offset)).isoformat()
        doc = {"commodity_id": cid, "market_name": "Rajkot", "state": "Gujarat", "observed_on": day,
               "price": price, "modal_price": price, "min_price": price - 50, "max_price": price + 50,
               "validation_status": "auto_validated"}
        if arrivals is not None:
            doc["arrivals"], doc["arrivals_unit"] = arrivals(offset), "bags"
        run(db.market_observations.insert_one(doc))
    return cid


def _analysis(db, monkeypatch, cid):
    monkeypatch.setattr(market, "get_db", lambda: db)
    import app.services.market as market_service
    if hasattr(market_service, "get_db"):
        monkeypatch.setattr(market_service, "get_db", lambda: db)
    user = User(id="u1", mobile="9999999999", role="user")
    return run(market.commodity_analysis(cid, user=user))


def test_price_position_is_context_and_does_not_decide_the_outlook(monkeypatch):
    db = AsyncMongoMockClient()["intel_position"]
    # A year of climbing prices that has gone flat for the last month: today sits high in
    # the observed range, but nothing is moving. That used to read "bullish".
    prices = [5000.0 + i * 10 for i in range(60)] + [5600.0] * 30
    out = _analysis(db, monkeypatch, _commodity_with_history(db, prices))

    position = next(f for f in out["factors"] if f["key"] == "position")
    assert position["signal"] == "context"
    assert out["outlook"]["direction"] == "neutral"
    assert "does not vote" in out["outlook"]["basis"]


def test_the_outlook_names_the_factors_that_voted_and_the_day_it_was_read(monkeypatch):
    db = AsyncMongoMockClient()["intel_basis"]
    prices = [5000.0] * 60 + [5000.0 + i * 20 for i in range(30)]
    out = _analysis(db, monkeypatch, _commodity_with_history(db, prices))

    assert out["outlook"]["direction"] == "bullish"
    assert "Price momentum" in out["outlook"]["basis"]
    assert out["outlook"]["as_of"] == "2026-12-07"


def test_the_arrivals_factor_reports_its_measure_and_both_windows(monkeypatch):
    db = AsyncMongoMockClient()["intel_arrivals"]
    cid = _commodity_with_history(
        db, [7000.0] * 90, arrivals=lambda offset: 600.0 if offset < 7 else 1000.0
    )
    out = _analysis(db, monkeypatch, cid)

    supply = next(f for f in out["factors"] if f["key"] == "arrivals")
    assert supply["signal"] == "bullish"           # less coming in supports the price
    assert supply["evidence"]["unit"] == "bags"
    assert "sacks a day" in supply["detail"]
    assert supply["evidence"]["recent_average"] == 600


def test_a_commodity_whose_arrivals_nobody_posts_shows_the_factor_as_unavailable(monkeypatch):
    db = AsyncMongoMockClient()["intel_noarrivals"]
    out = _analysis(db, monkeypatch, _commodity_with_history(db, [7000.0] * 90))
    supply = next(f for f in out["factors"] if f["key"] == "arrivals")
    assert supply["signal"] == "unavailable"
