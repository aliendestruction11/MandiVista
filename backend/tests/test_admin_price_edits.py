"""Correcting a price, and typing one in, from the admin panel.

All in-process against an in-memory database: no server, no network.
"""

import asyncio
import io
from datetime import date, datetime, timedelta, timezone

import pytest
from fastapi import HTTPException, UploadFile
from mongomock_motor import AsyncMongoMockClient

import conftest  # noqa: F401  (fills in the environment the app modules need at import)
from app.api import admin_ingest, admin_prices
from app.api.admin_prices import PriceIn, PricePatch
from app.models.entities import User
from app.services import market as market_service

ADMIN = User(id="admin1", mobile="9977700000", name="Owner", role="super_admin")


def run(coro):
    return asyncio.new_event_loop().run_until_complete(coro)


def _upload(text: str, name: str = "WhatsApp Chat - Kota Mandi.txt") -> UploadFile:
    return UploadFile(filename=name, file=io.BytesIO(text.encode()))


def _import(text: str):
    """Call the import the way HTTP would: every form field spelled out, because a
    Form() default is a truthy object when the function is called directly."""
    return admin_ingest.chat_import(
        files=[_upload(text)], group_name=None, default_market=None,
        dry_run=False, replace_sample=False, full=True, admin=ADMIN,
    )


@pytest.fixture
def db(monkeypatch):
    database = AsyncMongoMockClient()["prices"]
    for module in (admin_prices, admin_ingest):
        monkeypatch.setattr(module, "get_db", lambda: database)
    monkeypatch.setattr(admin_prices, "_audit", _noop_audit)
    monkeypatch.setattr(admin_ingest, "_audit", _noop_audit)
    return database


async def _noop_audit(*_args, **_kwargs):
    return None


def _commodity(db, slug="coriander-seed", name="Dhaniya"):
    return str(run(db.commodities.insert_one(
        {"slug": slug, "name": name, "category": "spices", "publication_status": "published",
         "encyclopedia": {"reference_market": "Kota", "reference_state": "Rajasthan"}}
    )).inserted_id)


def _price(db, cid, day, modal, market="Kota", status="auto_validated", grade=None, **extra):
    return str(run(db.market_observations.insert_one(
        {"commodity_id": cid, "market_name": market, "state": "Rajasthan", "observed_on": day,
         "price": modal, "modal_price": modal, "min_price": modal - 50, "max_price": modal + 50,
         "arrivals": 4000, "grade": grade, "validation_status": status,
         "source_text": "Kota Mandi Dhaniya 7510 Rs/Quintal", **extra}
    )).inserted_id)


def test_correcting_a_price_publishes_the_new_figure_and_keeps_the_original(db):
    cid = _commodity(db)
    pid = _price(db, cid, "2026-12-05", 7510.0)

    body = run(admin_prices.edit_price(pid, PricePatch(modal_price=7150, note="misread 7510"), ADMIN))

    assert body["price"]["modal_price"] == 7150
    assert body["price"]["validation_status"] == "admin_approved"
    assert body["price"]["edited_by_admin"] is True
    assert body["price"]["original"]["modal_price"] == 7510.0
    assert body["price"]["source_text"].startswith("Kota Mandi")  # what the chat said is kept
    row = run(db.market_observations.find_one({"_id": admin_prices.to_object_id(pid)}))
    assert row["price"] == 7150 and row["direction"] is None


def test_a_correction_survives_re_importing_the_same_chat_export(db):
    """The user re-exports the whole chat every day, so every import sees every old
    message again. A corrected day must not get the wrong figure back beside it."""
    cid = _commodity(db)
    day = date.today() - timedelta(days=3)
    export = (
        f"{day.strftime('%d/%m/%Y')}, 9:15 am - Broker: Kota Mandi Dhaniya Eagle 7510-7560 Rs/Quintal 4200 bags\n"
    )

    first = run(_import(export))
    assert first["observations"] >= 1
    row = run(db.market_observations.find_one({"commodity_id": cid, "observed_on": day.isoformat()}))
    assert row is not None, "the export should have produced a price"

    run(admin_prices.edit_price(str(row["_id"]), PricePatch(modal_price=7150), ADMIN))

    second = run(_import(export))

    assert second["admin_corrected_kept"] >= 1
    live = run(db.market_observations.find(
        {"commodity_id": cid, "observed_on": day.isoformat(),
         "validation_status": {"$in": admin_prices.PUBLISHED}}
    ).to_list(None))
    assert [r["modal_price"] for r in live] == [7150]


def test_typing_in_a_price_publishes_it_and_pushes_other_rows_aside(db):
    cid = _commodity(db)
    day = (date.today() - timedelta(days=1)).isoformat()
    chat_id = _price(db, cid, day, 7510.0, market="Kota")
    # A different mandi on the same day is untouched.
    other = _price(db, cid, day, 6900.0, market="Ramganj")

    body = run(admin_prices.add_price(PriceIn(
        commodity_id=cid, market_name="  Kota ", observed_on=day,
        modal_price=7150, min_price=7100, max_price=7200, arrivals=4200, note="from the broker by phone",
    ), ADMIN))

    assert body["corrected_existing"] is True  # same mandi and day: a correction, not a second row
    assert body["price"]["modal_price"] == 7150
    assert run(db.market_observations.find_one({"_id": admin_prices.to_object_id(chat_id)}))["modal_price"] == 7150
    assert run(db.market_observations.find_one({"_id": admin_prices.to_object_id(other)}))["validation_status"] == "auto_validated"

    # A mandi with nothing yet: a brand-new published row under the desk source.
    fresh = run(admin_prices.add_price(PriceIn(
        commodity_id=cid, market_name="Baran", observed_on=day, modal_price=7050,
    ), ADMIN))
    assert fresh["corrected_existing"] is False
    assert fresh["price"]["validation_status"] == "admin_approved"
    desk = run(db.market_sources.find_one({"name": admin_prices.DESK_SOURCE_NAME}))
    assert desk and not desk.get("is_sample")


def test_an_entered_price_is_not_swept_up_by_remove_demo_data(db):
    from app.services import demo_data

    monkeypatched = demo_data
    cid = _commodity(db)
    run(admin_prices.add_price(PriceIn(
        commodity_id=cid, market_name="Kota", observed_on=date.today().isoformat(), modal_price=7150,
    ), ADMIN))

    run(monkeypatched.clear_demo_data(db))

    assert run(db.market_observations.count_documents({"validation_status": "admin_approved"})) == 1
    assert run(db.market_sources.find_one({"name": admin_prices.DESK_SOURCE_NAME})) is not None


def test_superseded_rows_leave_the_charts_and_the_mandi_table(db):
    cid = _commodity(db)
    day = (date.today() - timedelta(days=1)).isoformat()
    _price(db, cid, day, 7510.0)
    _price(db, cid, day, 7600.0)  # a second, also wrong, row for the same mandi and day

    run(admin_prices.add_price(PriceIn(
        commodity_id=cid, market_name="Kota", observed_on=day, modal_price=7150,
    ), ADMIN))

    rows = run(market_service.observations(db, cid, days=30))
    assert [r["modal_price"] for r in rows] == [7150], "only the corrected figure is published"


@pytest.mark.parametrize(
    "patch, message",
    [
        (PricePatch(min_price=7300, modal_price=7150), "Lowest price cannot be above the modal"),
        (PricePatch(max_price=7000, modal_price=7150), "Highest price cannot be below the modal"),
        (PricePatch(observed_on=(date.today() + timedelta(days=2)).isoformat()), "future"),
        (PricePatch(market_name="Unknown"), "Name the mandi"),
        (PricePatch(observed_on="05-12-2026"), "YYYY-MM-DD"),
        (PricePatch(), "Nothing to change"),
    ],
)
def test_a_nonsense_correction_is_refused(db, patch, message):
    cid = _commodity(db)
    pid = _price(db, cid, "2026-12-05", 7510.0)

    with pytest.raises(HTTPException) as error:
        run(admin_prices.edit_price(pid, patch, ADMIN))

    assert message.lower() in str(error.value.detail).lower()
    unchanged = run(db.market_observations.find_one({"_id": admin_prices.to_object_id(pid)}))
    assert unchanged["modal_price"] == 7510.0 and unchanged["validation_status"] == "auto_validated"


def test_listing_prices_finds_the_wrong_one(db):
    cid = _commodity(db)
    today = date.today()
    for offset in range(5):
        _price(db, cid, (today - timedelta(days=offset)).isoformat(), 7000.0 + offset, market="Kota")
    _price(db, cid, today.isoformat(), 6900.0, market="Ramganj")

    page = run(admin_prices.list_prices(
        commodity_id=cid, market_name="Kota", date_from=None, date_to=None,
        include_superseded=False, page=1, page_size=3, admin=ADMIN,
    ))

    assert page["total"] == 5
    assert len(page["items"]) == 3
    assert page["items"][0]["observed_on"] == today.isoformat()  # newest first
    assert {i["market_name"] for i in page["items"]} == {"Kota"}


def test_a_stale_band_is_dropped_rather_than_blocking_the_correction(db):
    """7510-7560 misread; the admin types only the real modal price. The old floor
    would contradict it, so it is cleared instead of refusing the correction."""
    cid = _commodity(db)
    pid = _price(db, cid, "2026-12-05", 7510.0)  # band 7460-7560

    body = run(admin_prices.edit_price(pid, PricePatch(modal_price=7150), ADMIN))

    assert body["price"]["modal_price"] == 7150
    assert body["price"]["min_price"] is None
    assert body["price"]["max_price"] == 7560.0  # still above the new figure, so kept


def test_correcting_one_grade_leaves_the_other_grades_of_that_day_alone(db):
    """A real case from the Agriworld export: Neemuch quoted three dhaniya grades on
    one day. Correcting Eagle must not take Badami and Scooter down with it."""
    cid = _commodity(db)
    day = (date.today() - timedelta(days=2)).isoformat()
    eagle = _price(db, cid, day, 15550.0, market="Neemuch", grade="Eagle")
    badami = _price(db, cid, day, 14900.0, market="Neemuch", grade="Badami")
    scooter = _price(db, cid, day, 15100.0, market="Neemuch", grade="Scooter")

    body = run(admin_prices.edit_price(eagle, PricePatch(modal_price=13995), ADMIN))

    assert body["superseded"] == 0
    live = {
        (r["grade"], r["modal_price"])
        for r in run(db.market_observations.find(
            {"validation_status": {"$in": admin_prices.PUBLISHED}}).to_list(None))
    }
    assert live == {("Eagle", 13995), ("Badami", 14900.0), ("Scooter", 15100.0)}
    assert {badami, scooter} <= {str(r["_id"]) for r in run(db.market_observations.find({}).to_list(None))}


def test_a_duplicate_of_the_same_grade_still_steps_aside(db):
    cid = _commodity(db)
    day = (date.today() - timedelta(days=2)).isoformat()
    first = _price(db, cid, day, 15550.0, market="Neemuch", grade="Eagle")
    _price(db, cid, day, 15600.0, market="Neemuch", grade="Eagle")  # same grade, two readings

    body = run(admin_prices.edit_price(first, PricePatch(modal_price=13995), ADMIN))

    assert body["superseded"] == 1
    live = [r["modal_price"] for r in run(db.market_observations.find(
        {"validation_status": {"$in": admin_prices.PUBLISHED}}).to_list(None))]
    assert live == [13995]
