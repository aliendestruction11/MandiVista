"""Importing a directory export of businesses.

Written against the real shape of the Khoj exports the owner has — Excel's XML under
a .xls name, the business under "Company", its trades under "Type", several phone
numbers in one cell, and the state left blank on a few hundred rows — but with made-up
names and numbers: the real file holds other people's contact details.
"""

import asyncio

from mongomock_motor import AsyncMongoMockClient

import conftest  # noqa: F401  (fills in the environment the app modules need at import)
from app.api import admin
from app.api.admin import (
    _city_state_map,
    _clean_row,
    _contacts_from_cell,
    _norm_mobile,
    _rows_from_upload,
    _validate_row,
)


def run(coro):
    return asyncio.new_event_loop().run_until_complete(coro)


HEADERS = ["Company", "Type", "Description", "Address", "City", "State", "Pincode",
           "Contacts (phone & name)", "Email", "Registered commodities", "Duplicate entries merged"]


def _spreadsheetml(rows: list[list[str]], sheet: str = "Companies") -> bytes:
    """An Excel 2003 XML workbook, the format these exports actually come in."""
    def cell(v):
        safe = str(v).replace("&", "&amp;").replace("<", "&lt;")
        return f'<Cell><Data ss:Type="String">{safe}</Data></Cell>'
    body = "".join("<Row>" + "".join(cell(v) for v in r) + "</Row>" for r in [HEADERS] + rows)
    return (
        '<?xml version="1.0"?>\n'
        '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" '
        'xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">'
        f'<Worksheet ss:Name="{sheet}"><Table>{body}</Table></Worksheet></Workbook>'
    ).encode()


def _row(company, type_="Trader", city="Indore", state="Madhya Pradesh", pin="452001",
         contacts="+91 98100 00001", email="", commodities="wheat, chana", description="A firm"):
    return [company, type_, description, f"{city} road", city, state, pin, contacts, email, commodities, "1"]


# ------------------------------------------------------------------ reading the file
def test_an_excel_xml_export_under_a_dot_xls_name_is_read():
    # openpyxl cannot open this format, which is why every row of the owner's
    # 13,000-row export used to be refused with "could not read the file".
    content = _spreadsheetml([_row("Alpha Traders"), _row("Beta Agro")])
    rows = _rows_from_upload("khoj_all_companies_1.xls", content)
    assert [r["Company"] for r in rows] == ["Alpha Traders", "Beta Agro"]


def test_the_directorys_own_headings_are_understood():
    clean = _clean_row(dict(zip(HEADERS, _row("Alpha Traders", "Trader, Processor"))))
    assert clean["business_name"] == "Alpha Traders"
    assert clean["business_types"] == "Trader, Processor"
    assert clean["commodities"] == "wheat, chana"
    assert clean["email"] == ""


def test_a_zero_width_mark_in_front_of_a_name_is_dropped():
    parsed, errors = _validate_row(_clean_row(dict(zip(HEADERS, _row("‌ Gamma Trading")))))
    assert errors == []
    assert parsed["business_name"] == "Gamma Trading"


def test_a_warehouse_export_says_what_kind_of_store_it_is():
    clean = _clean_row({"Company": "Cold Store One", "City": "Bhopal", "State": "Madhya Pradesh",
                        "Warehouse type": "Cold storage", "Contacts (phone & name)": "+91 98100 00002"})
    parsed, errors = _validate_row(clean)
    assert errors == []
    assert parsed["business_types"] == ["warehouse"]


# ------------------------------------------------------------------ the contacts cell
def test_two_numbers_in_one_cell_are_not_spliced_into_a_third():
    # The old code kept the last ten digits of the whole cell, which here produced
    # 8765432109 — a number belonging to nobody in the file.
    cell = "+91 99815 00001; +91 94251 00002"
    assert _norm_mobile(cell) == "9981500001"
    numbers, _name = _contacts_from_cell(cell)
    assert numbers == ["919981500001", "919425100002"]

    parsed, _ = _validate_row(_clean_row(dict(zip(HEADERS, _row("Delta Dal", contacts=cell)))))
    assert parsed["mobile"] == "9981500001"
    assert parsed["extra_numbers"] == ["9425100002"]


def test_the_name_beside_the_number_becomes_the_contact():
    parsed, _ = _validate_row(_clean_row(dict(zip(
        HEADERS, _row("Epsilon Spices", contacts="+91 98100 00003 (Mr. Ramesh Patel)")))))
    assert parsed["contact_name"] == "Ramesh Patel"
    assert parsed["mobile"] == "9810000003"


def test_a_number_that_is_not_an_indian_mobile_is_kept_as_written():
    # +971 and +255 numbers were being cut down to their last ten digits, which made
    # them look like Indian mobiles that belong to other people.
    parsed, errors = _validate_row(_clean_row(dict(zip(
        HEADERS, _row("Zeta Trading LLC", city="Dubai", state="",
                      contacts="+971555500001 (Maneesh)", commodities="foreign united arab emirates, sesame")))))
    assert errors == []
    assert parsed["mobile"] is None
    assert parsed["other_number"] == "971555500001"
    assert parsed["country"] == "United Arab Emirates"


# ------------------------------------------------------------------ the missing state
def test_a_blank_state_is_filled_from_the_same_town_in_the_same_file():
    rows = [dict(zip(HEADERS, _row(f"Firm {i}", city="Neemuch", state="Madhya Pradesh"))) for i in range(5)]
    rows.append(dict(zip(HEADERS, _row("Blank State Firm", city="Neemuch", state=""))))
    cleaned = [_clean_row(r) for r in rows]

    parsed, errors = _validate_row(cleaned[-1], _city_state_map(cleaned))
    assert errors == []
    assert parsed["state"] == "Madhya Pradesh"
    assert parsed["state_filled_from"]          # the screen says the state was worked out


def test_a_town_that_spans_two_states_is_not_guessed_at():
    rows = [dict(zip(HEADERS, _row("A", city="Tiruppur", state="Tamil Nadu"))),
            dict(zip(HEADERS, _row("B", city="Tiruppur", state="Kerala"))),
            dict(zip(HEADERS, _row("C", city="Tiruppur", state="")))]
    cleaned = [_clean_row(r) for r in rows]

    parsed, errors = _validate_row(cleaned[-1], _city_state_map(cleaned))
    assert parsed["state"] == ""
    assert any("State is required" in e for e in errors)


def test_a_state_spelt_another_way_is_still_that_state():
    parsed, errors = _validate_row(_clean_row(dict(zip(
        HEADERS, _row("Eta Traders", city="Srinagar", state="Jammu And Kashmir")))))
    assert errors == []
    assert parsed["state"] == "Jammu & Kashmir"


def test_the_directorys_own_tags_are_not_offered_as_commodities():
    parsed, _ = _validate_row(_clean_row(dict(zip(
        HEADERS, _row("Theta Exports", commodities="foreign togo, foreign and iec, sesame, soybean")))))
    assert parsed["commodities"] == "sesame, soybean"


# ------------------------------------------------------------------ end to end
def _preview(db, monkeypatch, content, filename="khoj_all_companies_1.xls"):
    monkeypatch.setattr(admin, "get_db", lambda: db)

    class _Upload:
        def __init__(self, name, data):
            self.filename, self._data = name, data

        async def read(self):
            return self._data

    admin_user = __import__("app.models.entities", fromlist=["User"]).User(
        id="a1", mobile="9999000001", role="super_admin"
    )
    return run(admin.import_preview(file=_Upload(filename, content), admin=admin_user))


def test_the_preview_counts_what_it_accepted_and_why_it_refused_the_rest(monkeypatch):
    db = AsyncMongoMockClient()["import_preview"]
    content = _spreadsheetml([
        _row("Iota Traders"),
        _row("Kappa Agro", city="Neemuch", state=""),            # filled from the file? no other Neemuch row
        _row("Lambda Dal", type_="Wizard"),                      # a trade nobody knows: refused (a blank one is a trader)
        _row("Iota Traders"),                                    # the same firm twice: duplicate
    ])
    body = _preview(db, monkeypatch, content)

    assert body["summary"]["total"] == 4
    assert body["summary"]["ok"] == 1
    assert body["summary"]["duplicates"] == 1
    assert body["summary"]["invalid"] == 2
    refused = [r for r in body["rows"] if r["status"] == "error"]
    assert any("business type" in e.lower() for r in refused for e in r["errors"])


def test_the_same_firm_written_two_ways_is_caught_as_one(monkeypatch):
    db = AsyncMongoMockClient()["import_dupes"]
    # "Lome " and "Lomé" are the same town, and the export holds the firm under both.
    content = _spreadsheetml([
        _row("Mu Trading", city="Lome ", state="", commodities="foreign togo, sesame"),
        _row("Mu Trading", city="Lomé", state="", commodities="foreign togo, sesame"),
    ])
    body = _preview(db, monkeypatch, content)
    assert body["summary"]["ok"] == 1 and body["summary"]["duplicates"] == 1


def test_a_commit_stores_the_country_the_address_and_the_other_numbers(monkeypatch):
    from app.models.entities import AdminBusinessIn, BulkImportCommitIn, User

    db = AsyncMongoMockClient()["import_commit"]
    monkeypatch.setattr(admin, "get_db", lambda: db)
    admin_user = User(id="a1", mobile="9999000001", role="super_admin")

    run(admin.import_commit(
        BulkImportCommitIn(rows=[AdminBusinessIn(
            business_name="Nu Exports", city="Dubai", state="", country="United Arab Emirates",
            address="Al Ras, Deira", email="nu@example.com", mobile=None,
            other_number="971555500002", extra_numbers=["971555500003"],
            business_types=["exporter"], commodities="sesame",
        )]),
        admin=admin_user,
    ))

    saved = run(db.business_profiles.find_one({"business_name": "Nu Exports"}))
    assert saved["country"] == "United Arab Emirates"
    assert saved["state"] == ""
    assert saved["address"] == "Al Ras, Deira"
    assert saved["email"] == "nu@example.com"
    assert saved["contact_number_as_written"] == "971555500002"
    contacts = run(db.business_contacts.find({"business_id": str(saved["_id"])}).to_list(10))
    assert [c["mobile"] for c in contacts] == ["971555500003"]


# ------------------------------------------------------------------ commodity matching
def test_every_trade_name_in_the_map_resolves_to_a_real_commodity():
    # The map used to point straight at slugs, several of which do not exist
    # ("toor", "haldi"), so those names silently matched nothing. Each one is now a
    # word the alias table knows, and this test fails the moment one stops resolving.
    from app.api.admin import _COMMODITY_TRADE_NAMES
    from app.data.commodity_catalog import CATALOG
    from app.services.pipeline import find_commodity

    slugs = {slug for slug, _n, _hi, _cat, _aliases in CATALOG}
    broken = {name: word for name, word in _COMMODITY_TRADE_NAMES.items()
              if find_commodity(word) not in slugs}
    assert broken == {}


def test_a_directorys_run_together_product_names_reach_our_commodities():
    from app.api.admin import _commodity_slug_for

    # Matching an exact name or slug recognised about a fifth of what these exports
    # list. A directory names its products more finely than this app does and spells
    # them run together.
    assert _commodity_slug_for("chanadaal") == "chana"
    assert _commodity_slug_for("psylliumhusk") == "isabgol"
    assert _commodity_slug_for("mungdaal") == "moong"
    assert _commodity_slug_for("desi chickpeas") == "chana"
    assert _commodity_slug_for("greenpeas") == "green-peas"
    assert _commodity_slug_for("browneyedbeans") == "cowpea"
    assert _commodity_slug_for("toordaal") == _commodity_slug_for("pigeonpeaswhole")
    assert _commodity_slug_for("nonsearchablerice") is None   # a tag, not a commodity


def test_commodity_links_are_made_once_each(monkeypatch):
    db = AsyncMongoMockClient()["import_commodities"]
    run(db.commodities.insert_one({"slug": "chana", "name": "Chana", "name_hi": "चना"}))
    run(db.commodities.insert_one({"slug": "isabgol", "name": "Isabgol"}))

    matched, unmatched = run(admin._resolve_commodities(
        db, "chanadaal, chana, desi chickpeas, psylliumhusk, nonsearchablerice"
    ))
    assert len(matched) == 2                 # chana named three ways, isabgol once
    assert unmatched == ["nonsearchablerice"]
