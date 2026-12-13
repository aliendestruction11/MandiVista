"""The desk's outlook call, the seeded news, PDF reports and the foreign-firm default."""

import asyncio
import io
import zipfile
from datetime import datetime, timedelta, timezone

from mongomock_motor import AsyncMongoMockClient

import conftest  # noqa: F401
from app.api import admin_ingest, admin_outlook, market
from app.api import admin as admin_api
from app.models.entities import User


def run(coro):
    return asyncio.new_event_loop().run_until_complete(coro)


def _admin():
    u = User(mobile="9000000001", role="super_admin", name="Desk")
    u.id = "admin-1"
    return u


# ------------------------------------------------------------------ outlook override
def test_a_desk_call_replaces_the_automatic_direction_and_lapses(monkeypatch):
    db = AsyncMongoMockClient()["t"]
    for mod in (market, admin_outlook, admin_api):
        monkeypatch.setattr(mod, "get_db", lambda: db)

    async def go():
        cid = str((await db.commodities.insert_one({"name": "Jeera", "slug": "jeera"})).inserted_id)

        async def fake_auto(commodity_id, user):
            return {"available": False, "outlook": {"direction": "unavailable"}}

        monkeypatch.setattr(market, "_automatic_analysis", fake_auto)
        none = await market.commodity_analysis(cid, _admin())
        assert none["outlook"]["direction"] == "unavailable" and "manual" not in none["outlook"]

        await admin_outlook.set_outlook(
            cid, admin_outlook.OutlookIn(direction="bearish", note="Weekly report: demand slowing", days=7), _admin()
        )
        called = await market.commodity_analysis(cid, _admin())
        assert called["outlook"]["direction"] == "bearish" and called["outlook"]["manual"] is True
        assert "demand slowing" in called["outlook"]["basis"] and called["available"] is True

        await db.outlook_overrides.update_one({}, {"$set": {"expires_at": datetime.now(timezone.utc) - timedelta(days=1)}})
        lapsed = await market.commodity_analysis(cid, _admin())
        assert lapsed["outlook"]["direction"] == "unavailable"

        await admin_outlook.set_outlook(cid, admin_outlook.OutlookIn(direction="bullish"), _admin())
        await admin_outlook.clear_outlook(cid, _admin())
        assert await db.outlook_overrides.count_documents({}) == 0

    run(go())


# ---------------------------------------------------------------------------- news seed
def test_seeded_news_is_idempotent_tagged_and_holds_back_unconfirmed(monkeypatch):
    import app.seed_news as seed_news

    db = AsyncMongoMockClient()["t"]
    monkeypatch.setattr(seed_news, "get_db", lambda: db)

    async def go():
        first = await seed_news.seed_real_news()
        assert first["added"] > 60 and "N044" in first["held"] and first["unmatched"] == []
        assert (await seed_news.seed_real_news())["added"] == 0
        story = await db.market_news.find_one({"external_id": "N057"})
        assert story["commodity_ids"] and story["category"] == "Spices" and not story["is_sample"]
        assert await db.market_news.find_one({"external_id": "N044"}) is None

    run(go())


# -------------------------------------------------------------------------- PDF reports
def test_text_pdfs_in_a_chat_zip_are_read_and_a_damaged_one_is_skipped():
    from pypdf import PdfWriter

    w = PdfWriter()
    w.add_blank_page(200, 200)
    buf = io.BytesIO()
    w.write(buf)
    zbuf = io.BytesIO()
    with zipfile.ZipFile(zbuf, "w") as z:
        z.writestr("chat/0001-JEERA WEEKLY REPORT.pdf", b"not a pdf")
        z.writestr("chat/0002-blank.pdf", buf.getvalue())
        z.writestr("chat/_chat.txt", "x")
    assert admin_ingest._pdf_reports("a.zip", zbuf.getvalue()) == {}
    assert admin_ingest._pdf_reports("a.txt", b"x") == {}


# -------------------------------------------------------------------- foreign firm types
def test_a_firm_abroad_with_no_trade_tag_is_listed_as_importer_and_exporter():
    base = {"Company": "Togo Agro SA", "Contacts (phone & name)": "+228 90 11 22 33", "City": "Lome",
            "Country": "Togo"}
    blank, _ = admin_api._validate_row(admin_api._clean_row({**base, "Type": ""}))
    assert blank["business_types"] == ["importer", "exporter"]
    trader, _ = admin_api._validate_row(admin_api._clean_row({**base, "Type": "Trader"}))
    assert trader["business_types"] == ["trader", "importer", "exporter"]
    kept, _ = admin_api._validate_row(admin_api._clean_row({**base, "Type": "Importer"}))
    assert kept["business_types"] == ["importer"]
    india, errs = admin_api._validate_row(admin_api._clean_row(
        {"Company": "Rajkot Traders", "Contacts (phone & name)": "9811122233", "City": "Rajkot",
         "State": "Gujarat", "Type": "Trader"}))
    assert india["business_types"] == ["trader"] and not errs
