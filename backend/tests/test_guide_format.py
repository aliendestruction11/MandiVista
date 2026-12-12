"""The guide's free text is parsed, never invented — these pin the shapes the screen draws."""

from app.services.guide_format import parse_specs, parse_uses, parse_varieties


def test_cultivar_line_becomes_a_chip_group_with_its_label():
    item = {"varieties": ["GC-1, GC-2, GC-3, GC-4 (wilt-resistant, most popular), GC-5 – Gujarat Cumin series"]}
    grades, groups = parse_varieties(item)
    assert grades == []
    assert groups == [
        {
            "label": "Gujarat Cumin series",
            "codes": ["GC-1", "GC-2", "GC-3", "GC-4", "GC-5"],
            "notes": ["GC-4: wilt-resistant, most popular"],
        }
    ]


def test_leading_label_and_trailing_bracket_both_name_the_group():
    lead, _ = parse_varieties({"varieties": ["Hybrids: HHB-67 Improved, HHB-226, RHB-121"]})[1], None
    assert lead[0]["label"] == "Hybrids"
    assert lead[0]["codes"] == ["HHB-67 Improved", "HHB-226", "RHB-121"]
    trail = parse_varieties({"varieties": ["AA-1, AA-2, AA-19, AA-93 (NRCSS Ajmer)"]})[1]
    assert trail[0]["label"] == "NRCSS Ajmer"
    assert trail[0]["codes"][-1] == "AA-93"


def test_trade_grade_keeps_its_name_qualifier_and_description():
    grades, groups = parse_varieties({"varieties": ["Teja (S17) – very hot (~75,000 SHU), deep red"]})
    assert groups == []
    assert grades == [
        {"name": "Teja", "qualifier": "S17", "description": "very hot (~75,000 SHU), deep red", "use": None}
    ]


def test_prose_with_commas_is_not_mistaken_for_a_list():
    grades, groups = parse_varieties({"varieties": ["341 – hot, good colour"]})
    assert groups == []
    assert grades[0]["name"] == "341"
    assert grades[0]["description"] == "hot, good colour"


def test_graded_ranges_become_a_table_and_the_unit_reaches_every_cell():
    item = {
        "grades_and_specs": [
            "eNAM / DMI tradable ranges (Range-1 / 2 / 3): colour Green / Light brown / Brown; "
            "moisture max 8 / 9 / 11%; total ash ≤7%"
        ]
    }
    block = parse_specs(item)[0]
    assert block["kind"] == "table"
    assert block["title"] == "eNAM / DMI tradable ranges"
    assert block["columns"] == ["Range 1", "Range 2", "Range 3"]
    assert block["rows"][0] == {"label": "Colour", "qualifier": None, "values": ["Green", "Light brown", "Brown"]}
    assert block["rows"][1] == {"label": "Moisture", "qualifier": "max", "values": ["8%", "9%", "11%"]}
    assert block["notes"] == ["total ash ≤7%"]  # no three-way split, so it stays a footnote


def test_other_specs_become_a_labelled_list():
    block = parse_specs({"grades_and_specs": ["Export: machine-cleaned / sortex; check MRLs for EU"]})[0]
    assert block == {
        "kind": "list",
        "label": "Export",
        "items": ["machine-cleaned / sortex", "check MRLs for EU"],
    }


def test_uses_split_into_title_and_detail_without_leaving_a_fragment():
    rows = parse_uses({"uses": ["Mustard oil (kachi ghani) – main cooking oil of north India",
                                "Cumin oleoresin & essential oil (cuminaldehyde) for flavour, pharma"]})
    assert rows[0] == {"title": "Mustard oil (kachi ghani)", "detail": "main cooking oil of north India"}
    # Too long to be a heading, so it is left whole rather than cut in two.
    assert rows[1]["title"] is None and rows[1]["detail"].startswith("Cumin oleoresin")


def test_every_catalog_commodity_has_about_copy():
    """A commodity with no About card looks unfinished, so the catalogue must be covered."""
    import re

    from app.data.commodity_about import ABOUT

    catalog = set(
        re.findall(
            r'\(\s*"([a-z0-9-]+)",\s*"[^"]+",\s*"[^"]*",\s*"[a-z]+"',
            open("app/data/commodity_catalog.py".replace("app/", "app/data/").replace("data/data", "data"), encoding="utf-8").read(),
        )
    )
    seeded = set(re.findall(r'^    "([a-z0-9-]+)": \{', open("app/seed_encyclopedia.py", encoding="utf-8").read(), flags=re.M))
    assert catalog - seeded - set(ABOUT) == set()


def test_the_oilmeals_the_upload_skipped_have_guide_entries():
    from app.data.commodity_guide import GUIDE

    for slug in ("castor-doc", "groundnut-doc", "mustard-doc"):
        entry = GUIDE[slug]
        assert entry["uses"] and entry["storage_handling"] and entry["grades_and_specs"]
        assert entry["top_states"] == []  # production shares would need a licensed source
