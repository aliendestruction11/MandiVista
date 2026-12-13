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


def test_todays_arrivals_are_not_labelled_with_a_measure_nobody_stated(monkeypatch):
    """The newest reading often arrives without a measure. The screen used to show that
    bare figure beside yesterday's sacks and label the pair with whatever the newest row
    said — which was nothing. A figure with no stated measure is now withheld rather than
    labelled, and rather than quietly replaced by an older day's reading."""
    db = AsyncMongoMockClient()["intel_latest_unit"]
    cid = str(run(db.commodities.insert_one(
        {"slug": "jeera", "name": "Jeera", "category": "spices", "publication_status": "published",
         "encyclopedia": {"reference_market": "Unjha", "reference_state": "Gujarat"}}
    )).inserted_id)
    today = date(2026, 12, 7)
    # eight days of sacks, then a ninth posted as a bare number
    for offset in range(9):
        day = (today - timedelta(days=offset)).isoformat()
        doc = {"commodity_id": cid, "market_name": "Unjha", "state": "Gujarat", "observed_on": day,
               "price": 24000.0, "modal_price": 24000.0, "min_price": 23500.0, "max_price": 24500.0,
               "arrivals": 14000.0 if offset == 0 else 16000.0,
               "validation_status": "auto_validated"}
        if offset:
            doc["arrivals_unit"] = "bags"
        run(db.market_observations.insert_one(doc))

    monkeypatch.setattr(market, "get_db", lambda: db)
    import app.services.market as market_service
    if hasattr(market_service, "get_db"):
        monkeypatch.setattr(market_service, "get_db", lambda: db)
    user = User(id="u1", mobile="9999999999", role="user")
    out = run(market.commodity_market(cid, period="1M", user=user))

    arrivals = out["arrivals"]
    # today's reading stated no measure, so there is nothing honest to show for today
    assert arrivals["today"] is None
    assert arrivals["unit"] is None, "no figure, so no measure to label it with"
    # yesterday's was stated in sacks and is still yesterday's own figure
    assert arrivals["yesterday"] == 16000.0
    # the chart still knows which measure this mandi counts in
    assert arrivals["chart_unit"] == "bags"


# ------------------------------------------- the day's move is not the day's price
# Every line below is copied from the imported WhatsApp chats. Read as prices they put
# ₹112 and ₹250 dhaniya into a series that runs near ₹7,000, and a 2009 headline and a
# tonnage into others. The price series is what the outlook's momentum factor votes on,
# so these were not cosmetic.
def _price_of(line, commodity="coriander-seed"):
    recs = parse_message_text(line, date(2026, 3, 13), default_market="Rajkot")
    return recs[0].modal_price if recs else None


def test_the_days_movement_is_not_published_as_a_price():
    assert _price_of("👉 *बाज़ार 100-125 रूपए मंदा है*") is None
    assert _price_of("जबकि बाकी अच्छे मालों में ₹200–300 की मंदी रही।") is None
    assert _price_of("हल्की मालों में ₹300–400 की गिरावट देखी गई,") is None


def test_a_headline_about_a_price_is_not_a_price():
    assert _price_of("तूर : ₹100 की तेजी के बाद बाजार में बड़ा सवाल, क्या यह सिर्फ उछाल है") is None
    assert _price_of("चना : बाजार में बढ़ी हलचल, क्या ₹1,000 की तेजी संभव?") is None
    assert _price_of("JEERA MARKET HALTS AFTER SHARP SELL-OFF - TECHNICAL RECOVERY UNDERWAY") is None


def test_a_sentence_that_quotes_a_figure_is_not_a_rate_line():
    assert _price_of(
        "India's annual clove demand is estimated at around 24,000-25,000 MT, "
        "while domestic production stays flat."
    ) is None
    assert _price_of(
        "During 2009-10, turmeric witnessed a historic price boom, with reports of "
        "daily increases of up to 500 rupees a quintal."
    ) is None


def test_a_rate_with_the_move_appended_is_still_a_rate():
    """The clause is cut out and the rate it was appended to survives. Dropping the whole
    line instead would have thrown away a real quote to be rid of a change figure."""
    recs = parse_message_text(
        "1121 स्टीम चावल ग्रेड A+ भाव ₹ 8450/8500 मंदी ₹ 0", date(2026, 3, 13), default_market="Karnal"
    )
    assert recs, "dropping the whole line would throw away a real quote to be rid of a change figure"
    assert recs[0].commodity_slug == "rice"
    # the ₹ 0 of "मंदी ₹ 0" is gone; the rate the clause was appended to is what is read
    assert recs[0].modal_price >= 8000.0
    assert "मंदी" not in (recs[0].grade or "")


def test_a_long_label_does_not_make_a_rate_line_prose():
    """Mill quotes carry the terms of the sale in the label, so length and commas cannot be
    the test for prose. These are real rates and must survive."""
    recs = parse_message_text(
        "• Wheat, Shivtara Grain, No Cd, No Hamali, Only Deduct Quality Claim And "
        "Bardana Weight: *2920*",
        date(2026, 3, 13), default_market="Vijaywada",
    )
    assert recs and recs[0].modal_price == 2920.0
    assert recs[0].commodity_slug == "wheat"


def test_the_blocks_arrivals_land_on_the_first_real_rate():
    """Verbatim from the imports. The commentary line sat between the arrival and the
    rates, so it used to absorb the block's 25,000 sacks and publish them against a ₹112
    price. With the line gone the sacks attach to the first genuine rate instead."""
    recs = parse_message_text(
        "🚧 *RAJKOT MANDI*\n"
        "🌐 *NEW DHANIA*\n"
        "👉 Arrival -  25000 Bags\n"
        "👉 *बाज़ार 100-125 रूपए मंदा है*\n"
        "🔸 Moisture: *6500-7125*\n"
        "🔸 Eagle: *7350-7600*\n",
        date(2026, 3, 13),
    )
    assert [r.modal_price for r in recs] == [6812.5, 7475.0]
    assert (recs[0].arrivals, recs[0].arrivals_unit) == (25000.0, "bags")
    assert recs[1].arrivals is None, "a block's arrivals are counted once, not per grade"


def test_skipping_commentary_does_not_lose_the_quotes_under_it():
    """A line with no price is read as a header, and what follows inherits the commodity
    and mandi it names. A news sentence names a mandi and no commodity, so reading it as a
    header cleared the commodity and silently dropped every real quote beneath it."""
    article = (
        "धनिया : बाजार पर बड़ा दबाव; वायदा में ₹700 की गिरावट के बाद हाजिर भाव इस स्तर पर?\n"
        "राजकोट मंडी में कीमतें 5,850-7,250 रुपये प्रति क्विंटल रहीं।\n"
        "🔸 Eagle: *7350-7600*\n"
    )
    recs = parse_message_text(article, date(2026, 3, 13), default_market="Rajkot")
    # The headline is gone. It still named the commodity, so both quotes under it survive
    # with that commodity — the Rajkot line and the grade line below it.
    assert [r.modal_price for r in recs] == [6550.0, 7475.0]
    assert {r.commodity_slug for r in recs} == {"coriander-seed"}
    assert all("गिरावट" not in r.source_text for r in recs)


def test_named_grades_from_a_rate_list_become_grade_prices_and_noise_does_not():
    """Dhaniya rate lists name their grades (Eagle, Scooter, Badami) but are not Khoj lists.
    Their labels also include 'HIGH', 'LOW' and 'भाव', which are not grades."""
    db = AsyncMongoMockClient()["intel_grades"]
    cid = _commodity_with_history(db, [7000.0] * 3)
    run(db.commodities.update_one({"slug": "dhaniya"}, {"$set": {"slug": "coriander-seed"}}))
    for name in ("Eagle", "Scooter", "Badami"):
        run(db.commodity_grades.insert_one({"commodity_id": cid, "grade_name": name}))
    day = date(2026, 12, 7).isoformat()
    for label, price in [("Eagle", 7400.0), ("Scooter", 8200.0), ("HIGH", 9000.0), ("भाव", 5.0)]:
        run(db.market_observations.insert_one(
            {"commodity_id": cid, "market_name": "Rajkot", "state": "Gujarat", "observed_on": day,
             "price": price, "modal_price": price, "min_price": price - 50, "max_price": price + 50,
             "grade": label, "validation_status": "auto_validated"}))
    monkey = __import__("pytest").MonkeyPatch()
    try:
        monkey.setattr(market, "get_db", lambda: db)
        import app.services.market as ms
        monkey.setattr(ms, "get_db", lambda: db, raising=False)
        out = run(market.commodity_market(cid, period="1M", user=User(id="u1", mobile="9999999999", role="user")))
    finally:
        monkey.undo()
    grades = out["mandis"][0].get("grades") or []
    assert [g["grade"] for g in grades] == ["Scooter", "Eagle"]
