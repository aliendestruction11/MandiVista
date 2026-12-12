"""A deployed database starts with real data only; invented data can be removed."""

import asyncio

from mongomock_motor import AsyncMongoMockClient

import conftest  # noqa: F401  (fills in the environment the app modules need at import)
from app import seed, seed_admin
from app.core.config import settings
from app.services import demo_data


def run(coro):
    return asyncio.new_event_loop().run_until_complete(coro)


def _fresh(monkeypatch, name):
    database = AsyncMongoMockClient()[name]
    monkeypatch.setattr(seed, "get_db", lambda: database)
    monkeypatch.setattr(seed_admin, "get_db", lambda: database)
    return database


def test_default_boot_seeds_no_prices_groups_or_messages(monkeypatch):
    monkeypatch.setattr(settings, "SEED_DEMO_DATA", False)
    database = _fresh(monkeypatch, "real_boot")

    run(seed.run_seed())
    run(seed_admin.run_admin_seed())

    assert run(database.commodities.count_documents({})) > 0  # reference data is real
    assert run(database.market_observations.count_documents({})) == 0
    assert run(database.raw_market_inputs.count_documents({})) == 0
    assert run(database.market_sources.count_documents({})) == 0


def test_demo_seed_is_marked_and_fully_removable(monkeypatch):
    monkeypatch.setattr(settings, "SEED_DEMO_DATA", True)
    database = _fresh(monkeypatch, "demo_boot")
    run(seed.run_seed())
    run(seed_admin.run_admin_seed())

    # One real price from a real chat import must survive the clean-up.
    run(database.market_sources.insert_one({"name": "CMB - SPICES", "source_type": "whatsapp_report"}))
    real_source = run(database.market_sources.find_one({"name": "CMB - SPICES"}))
    run(database.market_observations.insert_one(
        {"commodity_id": "x", "source_id": str(real_source["_id"]), "modal_price": 7100, "observed_on": "2026-12-01"}
    ))

    before = run(demo_data.demo_data_counts(database))
    assert before["prices"] > 0 and before["sample_messages"] > 0 and before["sources"] > 0
    assert all(
        o.get("is_demo") for o in run(database.market_observations.find({"source_id": {"$ne": str(real_source["_id"])}}).to_list(None))
    )

    run(demo_data.clear_demo_data(database))

    assert run(demo_data.demo_data_counts(database)) == {"prices": 0, "sample_messages": 0, "sources": 0}
    assert run(database.market_observations.count_documents({})) == 1
    assert run(database.market_sources.count_documents({})) == 1


def test_legacy_agmarknet_labelled_seed_is_removed(monkeypatch):
    """Databases seeded before the flag filed synthetic prices under AGMARKNET and
    created sources nothing ever fed. Unused legacy sources go; used ones stay."""
    database = AsyncMongoMockClient()["legacy"]
    run(database.market_sources.insert_many([
        {"name": "AGMARKNET", "source_type": "government_api"},
        {"name": "IMD Weather", "source_type": "weather_api"},
        {"name": "Agriworld", "source_type": "whatsapp_report"},
    ]))
    agmark = run(database.market_sources.find_one({"name": "AGMARKNET"}))
    agri = run(database.market_sources.find_one({"name": "Agriworld"}))
    run(database.market_observations.insert_many([
        {"commodity_id": "c", "source_id": str(agmark["_id"]), "modal_price": 1},
        {"commodity_id": "c", "source_id": str(agri["_id"]), "modal_price": 2},
    ]))

    removed = run(demo_data.clear_demo_data(database))

    assert removed["prices"] == 1
    names = {s["name"] for s in run(database.market_sources.find({}).to_list(None))}
    assert names == {"Agriworld"}  # it has a real price, so it is kept
