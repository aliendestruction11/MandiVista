"""Pure-function tests for the WhatsApp price pipeline (no database needed)."""
from datetime import date

from app.services.pipeline import (
    PriceRecord, forecast_series, parse_chat_export, parse_message_text, review_batch, review_record,
)

CHAT = """12/03/2025, 09:14 - Messages and calls are end-to-end encrypted.
12/03/2025, 09:20 - Ramesh: Kota Mandi
Dhaniya Double Parrot 7250-7300 aavak 4200 bags
Eagle 6900-7050
[13/03/2025, 9:05:11 AM] Amit: जीरा ऊँझा 22800
13/03/2025, 11:00 - Amit: <Media omitted>
"""


def test_chat_export_both_formats_and_multiline():
    msgs = parse_chat_export(CHAT)
    assert len(msgs) == 2  # banner and media dropped
    assert "Eagle" in msgs[0].text and msgs[1].ts.day == 13


def test_header_context_and_arrivals():
    recs = parse_message_text(parse_chat_export(CHAT)[0].text, date(2025, 3, 12))
    assert [r.grade for r in recs] == ["Double Parrot", "Eagle"]
    assert recs[0].market == "Kota" and recs[0].arrivals == 4200 and recs[1].commodity_slug == "coriander-seed"


def test_hindi_market_and_unit_conversion():
    r = parse_message_text("जीरा ऊँझा 22800", date(2025, 3, 13))[0]
    assert r.commodity_slug == "jeera" and r.market == "Unjha" and r.modal_price == 22800
    r = parse_message_text("Unjha jeera bold 4500 per 20 kg", date(2025, 3, 13))[0]
    assert r.modal_price == 22500


def test_no_price_means_no_record():
    assert parse_message_text("Good morning everyone", date(2025, 3, 13)) == []


def _rec(price, market="Kota"):
    return PriceRecord("jeera", market, None, None, None, None, price, None, None, "2025-03-12", "", [])


def test_review_rules():
    assert review_record(_rec(22000), 22500).status == "auto_validated"
    assert review_record(_rec(28000), 22500).status == "flagged"
    assert review_record(_rec(220000), 22500).status == "rejected"
    assert review_record(_rec(22000, market=None), 22500).status == "flagged"
    assert review_record(_rec(22000), None).status == "flagged"


def test_batch_review_catches_typo():
    recs = [_rec(22000 + i * 10) for i in range(10)] + [_rec(220000)]
    verdicts = [v.status for _r, v in review_batch(recs)]
    assert verdicts[-1] == "rejected" and verdicts[:-1].count("auto_validated") == 10


def test_forecast_needs_data():
    assert forecast_series([("2025-03-01", 100.0)])["direction"] == "unavailable"
    rising = [(f"2025-03-{d:02d}", 7000 + d * 40) for d in range(1, 21)]
    assert forecast_series(rising)["direction"] == "bullish"


def test_khoj_rate_update():
    from datetime import date
    from app.services.pipeline import parse_khoj_message
    text = """📊 *तेल Market Rate Update*

━━━━━━━━━━━━━━━━━━
*Soyabean oil / सोयाबीन तेल*
━━━━━━━━━━━━━━━━━━
📍 *Kolkata*
• Soyabean Oil Refined10 Kg Loose Rate, Delivery 10 Days: *1370 ~ 1380*

📍 *Rs./kg*
• Soyabean Oil, Cbot Usa, Dec 2026: *124*

━━━━━━━━━━━━━━━━━━
*Wheat / गेहूँ*
━━━━━━━━━━━━━━━━━━
📍 *Indore*
• Gehu, Mandi Rate: *2595 ~ 2635*
"""
    recs = parse_khoj_message(text, date(2026, 12, 3))
    assert [(r.commodity_slug, r.market) for r in recs] == [("soybean-oil", "Kolkata"), ("wheat", "Indore")]
    assert recs[0].modal_price == 13750 and recs[1].modal_price == 2615


def test_sea_export_rows():
    from app.services.sea import parse_sea_text
    text = """COMPARATIVE RATE AS REGISTERED AS ON
 4th Dec 2026, A WEEK BEFORE
(B)  EXPORT (FAS) (US$ / MT)
1.  Soyabean Ext(Bulk)Yellow (Ex-Kandla)48/2.5      700   0.00    700   5.74   662   76.77   396
3.  Groundnut Ext.(Bulk) (Ex-Mundra) 45/2.5      NQ   --   NQ   --   NQ   --   NQ
(C)  EXPORT (FOR) Ports (Rs./MT)
4.  Castormeal(Bulk) (Ex-Kandla)      10,450   -0.95   10,550   -5.43   11,050   23.71   8,447
V.  INTERNATIONAL OILS(US$/M.T)
1.  RBD Palmolein FOB Malaysia/Indonesia      1,025   -2.84   1,055   -7.24   1,105   -0.49   1,030
"""
    rows = parse_sea_text(text)
    assert [(r["commodity_slug"], r["basis"], r["price"]) for r in rows] == [
        ("soya-doc", "FAS", 700.0), ("groundnut-doc", "FAS", None), ("castor-doc", "FOR", 10450.0)]
    assert rows[0]["as_of"] == "2026-12-04" and rows[0]["change_year_pct"] == 76.77


def test_ncdex_close():
    from datetime import date
    from app.services.pipeline import parse_ncdex_message
    text = """*NCDEX CLOSE*

🌐 *DHANIA (CORIANDER SEEDS)*

🔸DEC : *14794(-616)*
📈HIGH : *15770*

🔸APR (2027): *13350(-106)*

🌐 *JEERA (CUMIN)*

🔸MAR : *NOT OPEN*
"""
    rows = parse_ncdex_message(text, date(2026, 12, 7))
    assert [(r["commodity_slug"], r["contract"], r["close"], r["change"]) for r in rows] == [
        ("coriander-seed", "DEC 2026", 14794.0, -616.0),
        ("coriander-seed", "APR 2027", 13350.0, -106.0)]


def test_khoj_variant_labels():
    from app.services.pipeline import khoj_variant
    assert khoj_variant("• Mung Talai Red: *10350*") == "Moong Talai Red"
    assert khoj_variant("• Wheat, Rajasthan-line: *2900 ~ 2910*") == "Wheat Rajasthan Line"
    assert khoj_variant("• Soybean, Plus Gst, Kirti Group: *7830*") is None
    assert khoj_variant("• Gram Flour Besan Balay Balay: *3300*") is None


def test_clean_market_names():
    from app.services.pipeline import clean_market
    assert clean_market("Ganj Basoda", "chana") == "Ganjbasoda"
    assert clean_market("Madhya Pradesh", "chana") is None
    assert clean_market("Sep 2026", "chana") is None
    assert clean_market("Neemuch Line Plant", "soybean") is None
    assert clean_market("Sneha Foods", "chana") is None
    assert clean_market("Sneha Foods", "soybean-oil") == "Sneha Foods"
    assert clean_market("Kandla Port", "palm-oil") == "Kandla"
