"""Varieties are editable from the admin panel, and the edit reaches the trader's Guide.

Before this the admin screen could only attach a photograph: the names, descriptions
and uses came from a table compiled into the app and could not be changed at all.
"""

import asyncio

from mongomock_motor import AsyncMongoMockClient

import conftest  # noqa: F401  (fills in the environment the app modules need at import)
from app.api import admin_control, commodities as commodities_api
from app.data.commodity_guide import VARIETIES
from app.models.entities import User


def run(coro):
    return asyncio.new_event_loop().run_until_complete(coro)


ADMIN = User(id="a1", mobile="9999000001", role="super_admin")
TRADER = User(id="u1", mobile="9811100011", role="user")


def _setup(monkeypatch, name="varieties"):
    db = AsyncMongoMockClient()[name]
    monkeypatch.setattr(admin_control, "get_db", lambda: db)
    monkeypatch.setattr(commodities_api, "get_db", lambda: db)
    import app.services.market as market_service
    if hasattr(market_service, "get_db"):
        monkeypatch.setattr(market_service, "get_db", lambda: db)
    cid = str(run(db.commodities.insert_one(
        {"slug": "jeera", "name": "Jeera", "category": "spices", "publication_status": "published",
         "encyclopedia": {"reference_market": "Unjha"}}
    )).inserted_id)
    return db, cid


def _guide_names(db, cid):
    body = run(commodities_api.commodity_encyclopedia(cid, user=TRADER))
    return [v["name"] for v in body["varieties"]]


def test_the_written_varieties_become_editable_rows_the_first_time_they_are_listed(monkeypatch):
    db, cid = _setup(monkeypatch)
    items = run(admin_control.admin_varieties(admin=ADMIN))["items"]
    jeera = [i for i in items if i["commodity_id"] == cid]

    assert [i["name"] for i in jeera] == [n for n, _d, _u in VARIETIES["jeera"]]
    assert all(i["id"] for i in jeera)                 # each one can now be addressed
    assert jeera[0]["description"]                     # the written text came across


def test_renaming_a_variety_changes_what_the_trader_sees(monkeypatch):
    db, cid = _setup(monkeypatch)
    items = run(admin_control.admin_varieties(admin=ADMIN))["items"]
    target = items[0]

    run(admin_control.edit_variety(
        target["id"],
        admin_control.VarietyPatch(name="Europe quality (sortex)", description="Double sortex-cleaned."),
        admin=ADMIN,
    ))

    names = _guide_names(db, cid)
    assert "Europe quality (sortex)" in names
    assert target["name"] not in names
    # The other three written varieties must still be there: the trader's Guide shows the
    # stored set instead of the written one, so a half-copied set would lose them.
    assert len(names) == len(VARIETIES["jeera"])
    body = run(commodities_api.commodity_encyclopedia(cid, user=TRADER))
    edited = next(v for v in body["varieties"] if v["name"] == "Europe quality (sortex)")
    assert edited["description"] == "Double sortex-cleaned."


def test_a_rename_takes_the_photograph_with_it(monkeypatch):
    db, cid = _setup(monkeypatch)
    items = run(admin_control.admin_varieties(admin=ADMIN))["items"]
    target = items[0]
    run(db.variety_photos.insert_one(
        {"key": f"jeera::{target['name'].strip().lower()}", "photo_url": "mandivista/varieties/jeera/a.jpg"}
    ))

    out = run(admin_control.edit_variety(
        target["id"], admin_control.VarietyPatch(name="Europe grade"), admin=ADMIN
    ))

    assert out["photo_url"] == "mandivista/varieties/jeera/a.jpg"
    assert run(db.variety_photos.find_one({"key": "jeera::europe grade"}))
    assert run(db.variety_photos.find_one({"key": f"jeera::{target['name'].strip().lower()}"})) is None


def test_a_new_variety_shows_up_for_traders_and_a_duplicate_name_is_refused(monkeypatch):
    import pytest
    from fastapi import HTTPException

    db, cid = _setup(monkeypatch)
    run(admin_control.add_variety(
        admin_control.VarietyIn(commodity_id=cid, name="Rajasthan sortex",
                                description="Sortex-cleaned Rajasthan lot.", commercial_use="Exporters"),
        admin=ADMIN,
    ))
    assert "Rajasthan sortex" in _guide_names(db, cid)

    with pytest.raises(HTTPException) as refused:
        run(admin_control.add_variety(
            admin_control.VarietyIn(commodity_id=cid, name="rajasthan SORTEX"), admin=ADMIN
        ))
    assert refused.value.status_code == 409


def test_removing_a_variety_removes_it_from_the_guide_and_drops_its_photo(monkeypatch):
    db, cid = _setup(monkeypatch)
    items = run(admin_control.admin_varieties(admin=ADMIN))["items"]
    target = items[0]
    run(db.variety_photos.insert_one(
        {"key": f"jeera::{target['name'].strip().lower()}", "photo_url": "mandivista/varieties/jeera/a.jpg"}
    ))

    run(admin_control.remove_variety(target["id"], admin=ADMIN))

    assert target["name"] not in _guide_names(db, cid)
    assert run(db.variety_photos.find_one({"key": f"jeera::{target['name'].strip().lower()}"})) is None


def test_an_edit_is_written_to_the_audit_log(monkeypatch):
    db, cid = _setup(monkeypatch)
    target = run(admin_control.admin_varieties(admin=ADMIN))["items"][0]
    run(admin_control.edit_variety(target["id"], admin_control.VarietyPatch(colour="Pale green"), admin=ADMIN))
    entries = run(db.admin_audit_logs.find({"action": "variety_edited"}).to_list(5))
    assert entries and entries[0]["record_id"] == target["id"]
    assert entries[0]["new_value"]["colour"] == "Pale green"
