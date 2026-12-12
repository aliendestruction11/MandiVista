"""The owner (super admin) number comes from ADMIN_MOBILE, and the placeholder is retired."""

import asyncio

from mongomock_motor import AsyncMongoMockClient

import conftest  # noqa: F401  (fills in the environment the app modules need at import)
from app import seed_admin
from app.core import db as dbmod


def run(coro):
    return asyncio.new_event_loop().run_until_complete(coro)


def test_placeholder_is_demoted_when_a_real_owner_number_is_set(monkeypatch):
    database = AsyncMongoMockClient()["owner_test"]
    monkeypatch.setattr(seed_admin, "get_db", lambda: database)
    monkeypatch.setattr(seed_admin, "ADMIN_MOBILE", "9977700000")
    run(database.users.insert_one({"mobile": seed_admin.PLACEHOLDER_ADMIN_MOBILE, "role": "super_admin"}))

    run(seed_admin.run_admin_seed())

    owner = run(database.users.find_one({"mobile": "9977700000"}))
    placeholder = run(database.users.find_one({"mobile": seed_admin.PLACEHOLDER_ADMIN_MOBILE}))
    assert owner["role"] == "super_admin"
    assert placeholder["role"] == "user"


def test_placeholder_stays_the_admin_in_development(monkeypatch):
    database = AsyncMongoMockClient()["owner_dev_test"]
    monkeypatch.setattr(seed_admin, "get_db", lambda: database)
    monkeypatch.setattr(seed_admin, "ADMIN_MOBILE", seed_admin.PLACEHOLDER_ADMIN_MOBILE)

    run(seed_admin.run_admin_seed())

    admin = run(database.users.find_one({"mobile": seed_admin.PLACEHOLDER_ADMIN_MOBILE}))
    assert admin["role"] == "super_admin"
