"""WhatsApp chat → structured prices → automatic review → forecast.

Pure functions first (easy to test), database helpers after.

Honesty rules: a number is only published when the text carried it; nothing is guessed.
Anything the engine is unsure about goes to the human queue as `flagged` instead of being
published or silently dropped.
"""

from __future__ import annotations

import re
import statistics
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Any, Optional

from app.data.commodity_catalog import CATALOG

GRADE_WORDS = [
    "Double Parrot", "Single Parrot", "Scooter", "Eagle", "Badami", "Bold", "FAQ", "Super",
    "Export Quality", "Malt", "Feed", "Desi", "Kabuli", "Teja", "Byadgi", "Sortex", "Machine Clean",
    "Medium", "Gold", "Bapu", "Special", "Mill Quality", "Lemon", "Bold Seed", "Poor",
]

# Trading centres and their states — extended automatically from what the groups mention.
KNOWN_MARKETS = {
    "Kota": "Rajasthan", "Baran": "Rajasthan", "Ramganj": "Rajasthan", "Jaipur": "Rajasthan", "Jodhpur": "Rajasthan",
    "Bikaner": "Rajasthan", "Sri Ganganagar": "Rajasthan", "Bhawani Mandi": "Rajasthan", "Nagaur": "Rajasthan",
    "Merta": "Rajasthan", "Alwar": "Rajasthan", "Bundi": "Rajasthan", "Chhabra": "Rajasthan",
    "Unjha": "Gujarat", "Rajkot": "Gujarat", "Gondal": "Gujarat", "Jamnagar": "Gujarat", "Ahmedabad": "Gujarat",
    "Patan": "Gujarat", "Deesa": "Gujarat", "Mahuva": "Gujarat", "Bhavnagar": "Gujarat", "Junagadh": "Gujarat",
    "Neemuch": "Madhya Pradesh", "Mandsaur": "Madhya Pradesh", "Indore": "Madhya Pradesh", "Ratlam": "Madhya Pradesh",
    "Ujjain": "Madhya Pradesh", "Guna": "Madhya Pradesh", "Dewas": "Madhya Pradesh", "Bhopal": "Madhya Pradesh",
    "Sehore": "Madhya Pradesh", "Vidisha": "Madhya Pradesh", "Sagar": "Madhya Pradesh", "Ashoknagar": "Madhya Pradesh",
    "Nizamabad": "Telangana", "Warangal": "Telangana", "Adilabad": "Telangana", "Guntur": "Andhra Pradesh",
    "Kurnool": "Andhra Pradesh", "Latur": "Maharashtra", "Jalna": "Maharashtra", "Akola": "Maharashtra",
    "Nagpur": "Maharashtra", "Sangli": "Maharashtra", "Delhi": "Delhi", "Karnal": "Haryana", "Hisar": "Haryana",
    "Sirsa": "Haryana", "Davangere": "Karnataka", "Hubli": "Karnataka", "Gadag": "Karnataka",
    "Kanpur": "Uttar Pradesh", "Agra": "Uttar Pradesh", "Lucknow": "Uttar Pradesh", "Mathura": "Uttar Pradesh",
    "Cochin": "Kerala", "Kochi": "Kerala", "Erode": "Tamil Nadu", "Salem": "Tamil Nadu",
}

# Devanagari spellings → canonical market name
MARKET_ALIASES = {
    "कोटा": "Kota", "बारां": "Baran", "रामगंज": "Ramganj", "जयपुर": "Jaipur", "जोधपुर": "Jodhpur",
    "ऊंझा": "Unjha", "ऊँझा": "Unjha", "उंझा": "Unjha", "राजकोट": "Rajkot", "गोंडल": "Gondal",
    "जामनगर": "Jamnagar", "नीमच": "Neemuch", "मंदसौर": "Mandsaur", "इंदौर": "Indore", "रतलाम": "Ratlam",
    "उज्जैन": "Ujjain", "गुना": "Guna", "भोपाल": "Bhopal", "निजामाबाद": "Nizamabad", "गुंटूर": "Guntur",
    "लातूर": "Latur", "दिल्ली": "Delhi", "करनाल": "Karnal", "हिसार": "Hisar", "सिरसा": "Sirsa",
    "भवानी मंडी": "Bhawani Mandi", "MEDTA": "Merta", "Medta": "Merta", "NOKHA": "Nokha", "बीकानेर": "Bikaner", "श्रीगंगानगर": "Sri Ganganagar", "नागौर": "Nagaur",
    "मेड़ता": "Merta", "अलवर": "Alwar", "बूंदी": "Bundi", "कानपुर": "Kanpur", "आगरा": "Agra",
}

_DEV = str.maketrans("०१२३४५६७८९", "0123456789")


# Quoted per kg in the trade even when the message does not say so.
PER_KG_SLUGS = {"black-pepper", "dry-ginger", "turmeric"}

# ----------------------------------------------------------------------- chat export
@dataclass
class ChatMessage:
    ts: datetime
    sender: str
    text: str


_HEAD_PATTERNS = [
    # [12/03/2025, 14:05:33] Name: text   (iOS)
    re.compile(r"^\[(\d{1,2})/(\d{1,2})/(\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*([APap]\.?[Mm]\.?)?\]\s*(.*)$"),
    # 12/03/2025, 14:05 - Name: text   (Android)
    re.compile(r"^(\d{1,2})/(\d{1,2})/(\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*([APap]\.?[Mm]\.?)?\s+-\s+(.*)$"),
]


def _mk_ts(d, mth, y, hh, mm, ampm) -> Optional[datetime]:
    try:
        y = int(y)
        y += 2000 if y < 100 else 0
        h = int(hh)
        if ampm:
            pm = ampm.lower().startswith("p")
            h = (h % 12) + (12 if pm else 0)
        return datetime(y, int(mth), int(d), h, int(mm))  # day first — Indian exports
    except ValueError:
        return None


def parse_chat_export(text: str) -> list[ChatMessage]:
    """Split a WhatsApp `.txt` export into messages (multi-line messages are rejoined)."""
    text = text.replace(" ", " ").replace("‎", "").replace("﻿", "")
    messages: list[ChatMessage] = []
    for line in text.splitlines():
        m = None
        for pattern in _HEAD_PATTERNS:
            m = pattern.match(line)
            if m:
                break
        if m:
            ts = _mk_ts(*m.group(1, 2, 3, 4, 5, 6))
            rest = m.group(7)
            if ts is None:
                continue
            if ": " in rest:
                sender, body = rest.split(": ", 1)
            else:
                sender, body = "", rest  # system notice (joined, encryption banner…)
            messages.append(ChatMessage(ts, sender.strip(), body))
        elif messages:
            messages[-1].text += "\n" + line
    skip = ("<media omitted>", "this message was deleted", "messages and calls are end-to-end")
    return [
        mm for mm in messages
        if mm.sender and mm.text.strip() and not any(s in mm.text.lower() for s in skip)
    ]


# ------------------------------------------------------------------------- line parsing
@dataclass
class PriceRecord:
    commodity_slug: str
    market: Optional[str]
    state: Optional[str]
    grade: Optional[str]
    min_price: Optional[float]
    max_price: Optional[float]
    modal_price: float
    arrivals: Optional[float]
    arrivals_unit: Optional[str]
    observed_on: str
    source_text: str
    notes: list[str] = field(default_factory=list)


def _build_alias_regex() -> tuple[re.Pattern, dict[str, str]]:
    table: dict[str, str] = {}
    for slug, _name, _hi, _cat, aliases in CATALOG:
        for alias in aliases:
            table.setdefault(alias.lower(), slug)
    keys = sorted(table, key=len, reverse=True)  # longest alias wins ("kali mirch" before "mirch")
    return re.compile(r"(?<!\w)(?:" + "|".join(re.escape(k) for k in keys) + r")(?!\w)", re.I), table


_ALIAS_RE, _ALIAS_TABLE = _build_alias_regex()
_NUM = r"\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d{3,6}(?:\.\d+)?"
_NUM_KG = r"\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d{2,6}(?:\.\d+)?"


def _num(s: str) -> float:
    return float(s.replace(",", ""))


def find_commodity(line: str) -> Optional[str]:
    m = _ALIAS_RE.search(line)
    return _ALIAS_TABLE.get(m.group(0).lower()) if m else None


_MARKET_CACHE: dict[int, tuple[re.Pattern, dict[str, str]]] = {}


def _market_regex(extra: dict[str, Optional[str]] | None):
    key = id(extra) if extra else 0
    if key not in _MARKET_CACHE:
        names = {n.strip(): n.strip() for n in {**KNOWN_MARKETS, **(extra or {})}}
        keys = sorted(names, key=len, reverse=True)
        _MARKET_CACHE[key] = (re.compile(r"(?<!\w)(?:" + "|".join(re.escape(k) for k in keys) + r")(?!\w)", re.I),
                              {k.lower(): k for k in keys})
    return _MARKET_CACHE[key]


def find_market(line: str, extra: dict[str, Optional[str]] | None = None) -> tuple[Optional[str], Optional[str]]:
    table = {**KNOWN_MARKETS, **(extra or {})}
    for alias, canon in MARKET_ALIASES.items():
        if alias in line:
            return canon, table.get(canon)
    rx, canon_map = _market_regex(extra)
    m = rx.search(line)
    if not m:
        return None, None
    name = canon_map[m.group(0).lower()]
    return name, table.get(name)


def _unit_factor(line: str) -> tuple[float, Optional[str]]:
    low = line.lower()
    m = re.search(r"(?:per|/)\s*(\d{1,3})\s*kg", low)
    if m and int(m.group(1)) > 0:
        n = int(m.group(1))
        return 100 / n, f"quoted per {n} kg, converted to quintal"
    if re.search(r"(?:per|/)\s*kg\b|rs\.?\s*/\s*kg|₹\s*/\s*kg", low):
        return 100.0, "quoted per kg, converted to quintal"
    if re.search(r"\b(?:maund|mann|man)\b|मण", low):
        return 100 / 20, "quoted per maund (20 kg), converted to quintal"
    return 1.0, None


_SKIP = re.compile(r"fob|export|\$|singapore|ncdex|mcx|futures|\busd\b|cif\b|market (?:up|down)|साप्ताहिक|weekly report|\\bqty\\b|quantity|\\bsold\\b|\\barrived\\b|\\btotal\\b|\\bhigh\\b|\\blow\\b|\\bopen\\b|\\bclose\\b|volume|मात्रा|औसत|average price", re.I)
_MOVE = re.compile(r"तेज|मंद|स्थिर|बढ़|बढ|घट|\bup\b|\bdown\b|firm|steady|ग्राहकी|बाजार|बाज़ार", re.I)
#: "रुपए", "रूपए", "रुपये", "रूपये" are all written in these groups.
_RUPEE_WORD = re.compile(r"र[ुू]पए|र[ुू]पये|र[ुू]पय|rupee|rs\.? ", re.I)
#: The day's move, written as a clause of its own. Traders append it to a real rate
#: ("1121 स्टीम चावल ग्रेड A भाव ₹ 8450/8500 मंदी ₹ 0") and they also post it alone
#: ("बाज़ार 100-125 रूपए मंदा है", "तूर : ₹100 की तेजी के बाद..."). Both figures are
#: changes, so the clause is cut out and whatever rate is left is read as usual. A line
#: that was nothing but the move then has no number left and is skipped — which keeps a
#: ₹112 reading out of a dhaniya series that runs near ₹7,000, and that series is what
#: the outlook's momentum factor votes on.
_UP_DOWN = r"मंद[ाीे]|तेज[ीः़]?|गिरावट|उछाल|सुधार|कमजोरी|मजबूती"
_CHANGE_CLAUSE = re.compile(
    rf"(?:{_UP_DOWN})\s*(?:के|की|का)?\s*₹?\s*[\d,.]+(?:\s*[-–~/]\s*[\d,.]+)?"      # "मंदी ₹ 0"
    # A bare number followed by the word would swallow the rate itself: in
    # "भाव ₹ 8450/8500 मंदी ₹ 0" the rate is what precedes the move. So this half needs
    # the rupee word or the genitive that a change clause always carries.
    rf"|₹?\s*[\d,.]+(?:\s*[-–~/]\s*[\d,.]+)?\s*(?:र[ुू]प\S*\s*(?:की|का|के)?|की|का|के)\s*(?:{_UP_DOWN})",
    re.I)
#: Headline verbs from market-report copy. None of them appears on a mandi rate line.
_HEADLINE = re.compile(
    r"\bsell[\s-]?off\b|\brecovery\b|\brally\b|\bslump\b|\bplunge\b|\bsurge\b"
    r"|\bhalts?\b|\bweakens?\b|\bstrengthens?\b|\beases?\b|\bbreakdown\b",
    re.I)


#: Sentence punctuation. A rate line is a label and a number; prose has clauses.
_SENTENCE = re.compile(r"[।?!;]|,\s")
_WORD = re.compile(r"[A-Za-z\u0900-\u097F\u0A80-\u0AFF]{2,}")


def _is_prose(txt: str) -> bool:
    if len(txt.split()) <= 12 or not _SENTENCE.search(txt):
        return False
    after_last_number = re.split(r"\d(?!\d)", txt)[-1]
    return len(_WORD.findall(after_last_number)) > 2


_MONTH_LINE = re.compile(r"^\W*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s*[:\-–]", re.I)
_ARRIVAL = re.compile(r"(?:arrival|aavak|avak|आवक)\s*[:\-]?\s*(" + _NUM_KG + r")(?:\s*[-–]\s*(" + _NUM_KG + r"))?\s*(bags?|quintals?|qtl|kattas?|katta|bori|क्विंटल|बोरी|कट्टा|tons?|tonnes?|vehicles?)?", re.I)

#: Traders report arrivals in whichever measure their mandi uses. A sack ("bag", बोरी,
#: कट्टा) is not a quintal and neither is a ton, so the measure is stored beside the
#: number and figures are only ever compared with others in the same measure.
_ARRIVAL_UNITS = {
    "bag": "bags", "bags": "bags", "bori": "bags", "बोरी": "bags", "कट्टा": "bags",
    "katta": "bags", "kattas": "bags",
    "quintal": "quintal", "quintals": "quintal", "qtl": "quintal", "क्विंटल": "quintal",
    "ton": "ton", "tons": "ton", "tonne": "ton", "tonnes": "ton",
}
_MKT_HEADER = re.compile(r"^[^A-Za-z]*([A-Za-z][A-Za-z]*(?: [A-Za-z]+){0,2}?)\s*(?:MARKET|MANDI|APMC|YARD)\b(?!s)", re.I)
_MKT_STOP = {"apmc", "builty", "bilti", "closing", "yard", "mandi", "average", "market", "spot", "loose", "new", "old"}


def _label(line: str) -> Optional[str]:
    """Text before the price on a rate line ('🔹 *Average Best Maal* : *11200-12200*')."""
    head = re.split(r"[:：=]|(?<=\D)\s(?=\d)|₹|rs\b", line, maxsplit=1, flags=re.I)[0]
    head = re.sub(r"[^\w\u0900-\u097F\s()./&+-]", " ", head).strip(" -_.")
    head = re.sub(r"\s+", " ", head)
    return head[:40] if 2 <= len(head) else None


_NOT_A_MARKET = {"business", "commodity", "commodities", "balaji", "traders", "trader", "exports", "export", "impex",
                  "enterprises", "agro", "global", "natural", "spices", "pvt", "ltd", "oceanic", "shree", "mehta",
                  "india", "indian", "major", "daily", "price", "update", "today", "local", "free", "trial", "dal",
                  "tur", "pulses", "grains", "oilseeds", "whatsapp", "join", "group", "channel", "information"}


def _clean_market(raw: str) -> Optional[str]:
    words = [w for w in re.findall(r"[A-Za-z]+", raw) if w.lower() not in _MKT_STOP]
    if not words or any(w.lower() in _NOT_A_MARKET for w in words) or len(words[0]) < 3:
        return None
    return " ".join(words[:2]).title()


def is_commentary(line: str) -> bool:
    """Is this line talk about the market rather than a line of it?

    `parse_message_text` needs to know the difference between "no price on this line" and
    "this line is not a rate line at all". Both give no record, but a line with no price
    is read as a header and sets the commodity and mandi that the lines under it inherit —
    and a news sentence names a mandi while naming no commodity, so being read as a header
    cleared the commodity for the rest of the article and lost the real quotes further
    down. Commentary is skipped outright instead, leaving the context as it was.
    """
    txt = line.strip().translate(_DEV)
    if _HEADLINE.search(txt.lower()):
        return True
    if _CHANGE_CLAUSE.search(txt) and not re.search(r"\d", _CHANGE_CLAUSE.sub(" ", txt)):
        return True
    return _is_prose(txt)


def parse_line(line: str, on: date, ctx_commodity: Optional[str] = None, ctx_market: Optional[str] = None,
               extra_markets: dict[str, Optional[str]] | None = None, kg_hint: bool = False,
               ctx_arrivals: Optional[tuple[float, str]] = None) -> Optional[PriceRecord]:
    """One price line → record, or None when the line carries no price."""
    raw = line.strip()
    if not raw or _SKIP.search(raw) or _MONTH_LINE.match(raw):
        return None
    txt = raw.translate(_DEV)
    low = txt.lower()
    # The day's move is posted in the same list as the day's rates, and its figure is a
    # change, not a quote: "बाज़ार 100-125 रूपए मंदा है", "Market Down ₹1.25-2.50/kg",
    # "तूर : ₹100 की तेजी के बाद...". Read as prices these put ₹112 dhaniya into a series
    # that runs near ₹7,000 — and that series is what the outlook's momentum factor votes
    # on. Skipping the line also lets the block's arrivals attach to the first real rate.
    if _MOVE.search(low) and _RUPEE_WORD.search(low) and not re.search(r"₹\s*\d", low):
        return None  # "बाजार 50-100 रुपए तेज है" is commentary, not a rate
    if _HEADLINE.search(low):
        return None  # "JEERA MARKET HALTS AFTER SHARP SELL-OFF" is a headline, not a rate
    if _CHANGE_CLAUSE.search(txt):
        txt = _CHANGE_CLAUSE.sub(" ", txt)
        if not re.search(r"\d", txt):
            return None  # the line was only the move: "₹200–300 की मंदी रही"
        low = txt.lower()
    if _is_prose(txt):
        return None  # a sentence about the market, not a line of it
    slug = find_commodity(txt) or ctx_commodity
    if not slug:
        return None

    kg = kg_hint or bool(re.search(r"/\s*kg|per kg|₹\s*/\s*kg", low))
    arrivals = arrivals_unit = None
    am = _ARRIVAL.search(low)
    scrub = low
    if am:
        # "vehicles" counts lorries, which is not a measure of quantity, so it is dropped.
        unit = _ARRIVAL_UNITS.get((am.group(3) or "").lower())
        if unit:
            arrivals = _num(am.group(2) or am.group(1)) if not am.group(2) else (_num(am.group(1)) + _num(am.group(2))) / 2
            arrivals_unit = unit
        scrub = scrub.replace(am.group(0), " ")
    scrub = re.sub(r"\(\s*[+-]?\d+(?:\.\d+)?\s*\)", " ", scrub)               # change in brackets "(+6)"
    scrub = re.sub(r"\b\d{1,2}[:.]\d{2}\s*(?:am|pm)?\b", " ", scrub)            # clock times
    scrub = re.sub(r"\b\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}\b", " ", scrub)         # dates
    scrub = re.sub(r"\b\d{10,}\b", " ", scrub)                                   # phone numbers
    scrub = re.sub(r"\b\d+\s*(?:/|-)\s*\d+\s*kg grade", " ", scrub)
    num = _NUM_KG if kg else _NUM

    band = re.search(rf"({num})\s*(?:-|–|—|to|se|से)\s*({num})", scrub)
    lo = hi = modal = None
    if band:
        a, b = _num(band.group(1)), _num(band.group(2))
        lo, hi = sorted((a, b))
        modal = round((lo + hi) / 2, 2)
    else:
        sm = re.search(rf"(?:rs\.?|₹|rate|bhav|भाव|@)\s*[:\-]?\s*({num})|({num})\s*(?:/-|rs\b|/\s*q|/qtl|rupee)", scrub)
        if sm:
            modal = _num(sm.group(1) or sm.group(2))
        else:
            nums = re.findall(rf"(?<![\w.]){num}(?![\w.])", scrub)
            nums = [_num(n) for n in nums if not (1990 <= _num(n) <= 2100)]
            if len(nums) == 1:
                modal = nums[0]
    if modal is None:
        return None
    if re.search(r"(?:-|–|to|से)\s*\d[\d,.]*\s*(?:बोरा|बोरी|कट्टा|bags?|bori)\b", low) and not re.search(r"₹|\brs\b|भाव|rate", low):
        return None  # "आज 350-400 बोरा जीरा आया" counts bags, it is not a price
    if am and band is None and not re.search(r"₹|\brs\b", low):
        return None  # an arrivals line, not a rate

    factor, note = _unit_factor(txt)
    if kg and factor == 1.0:
        factor, note = 100.0, "quoted per kg, converted to quintal"
    if factor == 1.0 and slug in PER_KG_SLUGS and modal < 8000:
        factor, note = 100.0, "high-value spice quoted per kg, converted to quintal"
    notes = [note] if note else []
    if factor != 1.0:
        lo = lo * factor if lo else None
        hi = hi * factor if hi else None
        modal = round(modal * factor, 2)

    market, state = find_market(txt, extra_markets)
    if not market and ctx_market:
        market, state = ctx_market, (extra_markets or {}).get(ctx_market) or KNOWN_MARKETS.get(ctx_market)
    grade = next((g for g in GRADE_WORDS if re.search(rf"(?<!\w){re.escape(g)}(?!\w)", txt, re.I)), None)
    if not grade:
        lab = _label(txt)
        if lab and not find_commodity(lab) and not (find_market(lab)[0]):
            grade = lab
    return PriceRecord(slug, market, state, grade, lo, hi, modal, arrivals, arrivals_unit, on.isoformat(), raw, notes)


def parse_message_text(text: str, on: date, default_market: Optional[str] = None,
                       extra_markets: dict[str, Optional[str]] | None = None) -> list[PriceRecord]:
    """A message may be one line or a full rate list; headers carry market/commodity forward."""
    records: list[PriceRecord] = []
    ctx_market = default_market
    ctx_commodity: Optional[str] = None
    ctx_arrivals: Optional[tuple[float, str]] = None
    block_has_record = False
    kg_hint = bool(re.search(r"all prices in\s*₹\s*/\s*kg", text, re.I))
    for line in text.splitlines():
        stripped = line.strip(" *_~•-–—\t")
        if not stripped or set(stripped) <= set("=━─-_ "):
            continue
        rec = parse_line(stripped, on, ctx_commodity, ctx_market, extra_markets, kg_hint, ctx_arrivals)
        if rec:
            if rec.arrivals is None and ctx_arrivals:
                # count the block's arrivals once, keeping the measure it was reported in
                (rec.arrivals, rec.arrivals_unit), ctx_arrivals = ctx_arrivals, None
            records.append(rec)
            block_has_record = True
            ctx_commodity = rec.commodity_slug
            if rec.market:
                ctx_market = rec.market
            continue
        am = _ARRIVAL.search(stripped.translate(_DEV).lower())
        if am:
            unit = _ARRIVAL_UNITS.get((am.group(3) or "").lower())
            val = _num(am.group(1)) if not am.group(2) else (_num(am.group(1)) + _num(am.group(2))) / 2
            val = val if unit else None
            if val and block_has_record and records and records[-1].arrivals is None:
                # "rate" line first, arrival after it
                records[-1].arrivals, records[-1].arrivals_unit = val, unit
            else:
                ctx_arrivals = (val, unit) if val else None
            continue
        if is_commentary(stripped):
            # Talk about the market, so no record. It may still be the only line that
            # names the commodity the rates below belong to ("धनिया : बाजार पर बड़ा
            # दबाव..." above a list of dhaniya grades), so it may set that — but it must
            # never clear it, and it never sets the mandi, because an article names
            # several and the rates below belong to only one.
            if named := find_commodity(stripped):
                ctx_commodity = named
            continue
        # header line: market and/or commodity, no price
        block_has_record = False
        mh = _MKT_HEADER.search(stripped)
        market, _ = find_market(stripped, extra_markets)
        if market:
            ctx_market, ctx_arrivals = market, None
        elif mh and (cm := _clean_market(mh.group(1))):
            ctx_market, ctx_arrivals = cm, None
        slug = find_commodity(stripped)
        if slug or market or mh:
            ctx_commodity = slug  # a market-only header resets the commodity
    return records


# ----------------------------------------------------------------------- auto review
def _median(values: list[float]) -> Optional[float]:
    return statistics.median(values) if values else None


@dataclass
class Verdict:
    status: str  # auto_validated | flagged | rejected
    reason: str
    reference: Optional[float] = None


def review_record(rec: PriceRecord, reference: Optional[float]) -> Verdict:
    """Decide what happens to one parsed price. `reference` = median of nearby real prices."""
    if rec.modal_price <= 0:
        return Verdict("rejected", "Price is zero or negative")
    # Khoj rows merge several grades, so a wide range is a grade spread, not a typo; the
    # modal-vs-neighbours check below still guards them.
    if "khoj" not in rec.notes and rec.min_price and rec.max_price and rec.max_price > rec.min_price * 1.6:
        return Verdict("flagged", "Price range is unusually wide (max over 160% of min)", reference)
    if not rec.market:
        return Verdict("flagged", "Market not named in the message", reference)
    if reference is None:
        return Verdict("flagged", "No earlier prices to compare against yet", None)
    ratio = rec.modal_price / reference
    if 0.85 <= ratio <= 1.18:
        return Verdict("auto_validated", f"Within normal range of nearby prices ({ratio:.2f}×)", reference)
    if 0.6 <= ratio <= 1.6:
        return Verdict("flagged", f"Differs {abs(ratio - 1) * 100:.0f}% from nearby prices — check", reference)
    return Verdict("rejected", f"Off by {abs(ratio - 1) * 100:.0f}% from nearby prices — likely a typo or other unit", reference)


def review_batch(records: list[PriceRecord], history: dict[str, list[tuple[str, float]]] | None = None
                 ) -> list[tuple[PriceRecord, Verdict]]:
    """Review a batch against both earlier history and the batch itself.

    For each record the reference is the median of other prices for that commodity within
    ±10 days (from history ∪ batch). Needs ≥3 neighbours, else the commodity-wide median of
    the batch if it has ≥8 prices, else the record is flagged for a human.
    """
    from bisect import bisect_left, bisect_right

    history = history or {}
    # Sorted (ordinal day, price, record index) lists per commodity and per commodity+mandi, so a
    # ±10-day window is a binary search instead of a scan over every price.
    by_slug: dict[str, list[tuple[int, float, int]]] = {}
    by_mandi: dict[tuple[str, str], list[tuple[int, float, int]]] = {}
    for i, r in enumerate(records):
        row = (date.fromisoformat(r.observed_on).toordinal(), r.modal_price, i)
        by_slug.setdefault(r.commodity_slug, []).append(row)
        if r.market:
            by_mandi.setdefault((r.commodity_slug, r.market), []).append(row)
    for rows in list(by_slug.values()) + list(by_mandi.values()):
        rows.sort()
    keys = {id(rows): [x[0] for x in rows] for rows in list(by_slug.values()) + list(by_mandi.values())}

    def window(rows: list[tuple[int, float, int]], day: int, skip: int) -> list[float]:
        ks = keys[id(rows)]
        lo, hi = bisect_left(ks, day - 10), bisect_right(ks, day + 10)
        return [p for (_d, p, j) in rows[lo:hi] if j != skip]

    out: list[tuple[PriceRecord, Verdict]] = []
    for i, r in enumerate(records):
        d = date.fromisoformat(r.observed_on)
        day = d.toordinal()
        # Mandis differ (Delhi vs Indore can be 10% apart), so a mandi is first judged against its OWN
        # recent prices; the all-market median is only the fallback for a mandi with no history.
        own = window(by_mandi[(r.commodity_slug, r.market)], day, i) if r.market else []
        ref = _median(own) if len(own) >= 3 else None
        if ref is None:
            pool = window(by_slug[r.commodity_slug], day, i)
            pool += [p for (ds, p) in history.get(r.commodity_slug, []) if abs((date.fromisoformat(ds) - d).days) <= 10]
            ref = _median(pool) if len(pool) >= 3 else None
        if ref is None:
            allp = [p for (_d, p, j) in by_slug[r.commodity_slug] if j != i]
            ref = _median(allp) if len(allp) >= 8 else None
        out.append((r, review_record(r, ref)))
    return out


# ---------------------------------------------------------------------------- forecast
def daily_average(points: list[tuple[str, float]]) -> list[tuple[date, float]]:
    bucket: dict[str, list[float]] = {}
    for d, p in points:
        bucket.setdefault(d, []).append(p)
    return sorted((date.fromisoformat(d), sum(v) / len(v)) for d, v in bucket.items())


def forecast_series(points: list[tuple[str, float]], horizon_days: int = 7) -> dict[str, Any]:
    """Transparent trend forecast: least-squares slope over the last 21 days of daily averages.

    Not a black box and not a promise — it only extrapolates what the prices did. Returns
    `unavailable` until there are at least 10 trading days in the last 30.
    """
    series = daily_average(points)
    if not series:
        return {"direction": "unavailable", "reason": "No prices yet"}
    end = series[-1][0]
    recent = [(d, p) for d, p in series if (end - d).days <= 30]
    if len(recent) < 10:
        return {"direction": "unavailable", "reason": f"Only {len(recent)} price days in the last 30 — need 10"}
    window = [(d, p) for d, p in recent if (end - d).days <= 21] or recent
    xs = [(d - window[0][0]).days for d, _ in window]
    ys = [p for _, p in window]
    n = len(xs)
    mx, my = sum(xs) / n, sum(ys) / n
    sxx = sum((x - mx) ** 2 for x in xs) or 1
    slope = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sxx
    intercept = my - slope * mx
    resid = [y - (intercept + slope * x) for x, y in zip(xs, ys)]
    sd = statistics.pstdev(resid) if n > 2 else 0
    ss_tot = sum((y - my) ** 2 for y in ys) or 1
    r2 = max(0.0, 1 - sum(e * e for e in resid) / ss_tot)
    last_x = (end - window[0][0]).days
    projected = intercept + slope * (last_x + horizon_days)
    last = series[-1][1]
    weekly_pct = slope * 7 / my * 100 if my else 0
    direction = "bullish" if weekly_pct > 1.0 else "bearish" if weekly_pct < -1.0 else "neutral"
    confidence = "high" if n >= 15 and r2 >= 0.6 else "medium" if n >= 10 and r2 >= 0.3 else "low"
    return {
        "direction": direction,
        "weekly_change_pct": round(weekly_pct, 2),
        "last_price": round(last, 2),
        "projected_price": round(projected, 2),
        "range_low": round(projected - 1.5 * sd, 2),
        "range_high": round(projected + 1.5 * sd, 2),
        "horizon_days": horizon_days,
        "confidence": confidence,
        "based_on_days": n,
        "method": "Linear trend over the last 21 days of daily average prices",
    }


def compare_markets(rows: list[dict[str, Any]]) -> dict[str, Any]:
    """Latest price per market for one commodity, with spread against the cheapest/dearest."""
    latest: dict[str, dict[str, Any]] = {}
    for r in sorted(rows, key=lambda x: x["observed_on"]):
        latest[r["market_name"]] = r
    items = sorted(latest.values(), key=lambda x: x["modal_price"], reverse=True)
    if not items:
        return {"markets": [], "spread": None}
    top, bottom = items[0]["modal_price"], items[-1]["modal_price"]
    return {
        "markets": [
            {"market": r["market_name"], "state": r.get("state"), "price": r["modal_price"], "on": r["observed_on"],
             "vs_lowest_pct": round((r["modal_price"] - bottom) / bottom * 100, 1) if bottom else None}
            for r in items
        ],
        "spread": round(top - bottom, 2),
        "spread_pct": round((top - bottom) / bottom * 100, 1) if bottom else None,
    }


# ----------------------------------------------------------------------- Khoj "Market Rate Update" posts
_KHOJ_PRICE = re.compile(r"\*\s*(\d[\d,]*(?:\.\d+)?)\s*(?:~\s*(\d[\d,]*(?:\.\d+)?))?\s*\*")
_KHOJ_SKIP = re.compile(r"cbot|support|resistance|nymex|bursa|dalian|future|\bfob\b|\bcif\b|\bc&f\b", re.I)
_KHOJ_NOT_MARKET = re.compile(r"^(rs\.?|us\b|usd|cents|inr|₹|\$|cny|myr|ncdex|mandi rate)|/", re.I)


_STATES = {"madhya pradesh", "rajasthan", "maharashtra", "gujarat", "karnataka", "punjab", "haryana", "uttar pradesh",
           "andhra pradesh", "telangana", "tamil nadu", "bihar", "west bengal", "odisha", "chhattisgarh", "kerala",
           "assam", "jharkhand", "india", "uttarakhand", "himachal pradesh", "delhi ncr"}
# Not a place: dates, payment terms, rate/plant labels, ports.
_NOT_A_PLACE = re.compile(
    r"\d|\(|\)|&|\b(fob|cif|port|rate|rates|plant|line|days?|payment|delivery|quality|prices?|mill|cd|"
    r"jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|january|february|march|april|june|july|august|"
    r"september|october|november|december)\b", re.I)
# A business, not a mandi. Only meaningful as a "market" for oils and oilmeals, which are quoted by plant.
_COMPANY = re.compile(
    r"\b(pvt|ltd|limited|private|foods?|feeds?|agro|agri|trading|traders?|corporation|corp|company|proteins?|group|"
    r"industr(y|ies)|starch|refinery|oils?|chemicals?|enterprises?|canvassing|agent|solution|exports?|mills?|tech|"
    r"sugar|solvex|extractions?|biotech|ethanol|canvass\w*|commodity|fpo|cfr|loading|claim|moister|edible|ambuja)\b", re.I)


_MARKET_ALIASES = {"ganj basoda": "Ganjbasoda", "shri ganganagar": "Sri Ganganagar", "sri ganganagar": "Sri Ganganagar",
                   "chh sambhajinagar": "Chhatrapati Sambhajinagar", "dohad": "Dahod", "dhulia": "Dhule",
                   "bangalore": "Bengaluru", "bareli": "Bareilly", "gujrat ambuja": "Gujrat Ambuja"}


def clean_market(name: str, slug: Optional[str]) -> Optional[str]:
    """A real mandi/city name, or None. Khoj also files states, dates, payment terms and company names
    under the same 📍 marker; those are not markets (companies are kept only for plant-quoted oils/meals)."""
    n = re.sub(r"\s+", " ", name).strip(" .,-")
    n = re.sub(r"\s+(port|mandi)$", "", n, flags=re.I) if n.lower().endswith((" port", " mandi")) and len(n.split()) == 2 else n
    if not n or n.lower() in _STATES or _NOT_A_PLACE.search(n):
        return None
    plant_quoted = bool(slug) and (slug.endswith("-oil") or slug.endswith("-doc") or slug == "coconut-oil")
    if _COMPANY.search(n) and not plant_quoted:
        return None
    if len(n.split()) > 3 or len(n) > 30:
        return None
    return _MARKET_ALIASES.get(n.lower(), n)


def parse_khoj_message(text: str, on: date) -> list[PriceRecord]:
    """Parse one Khoj 'Market Rate Update' post.

    Layout: a divider-wrapped commodity heading (`*Wheat / गेहूँ*`), then `📍 *Mandi*` blocks, then
    bullet lines `• Grade, Terms: *min ~ max*`. Heading decides the commodity (grade text is noise);
    📍 lines that are really units (`Rs./q`, `US cents/pound`) and futures lines are skipped.
    """
    out: list[PriceRecord] = []
    lines = [l.strip() for l in text.split("\n")]
    slug: Optional[str] = None
    market: Optional[str] = None
    for i, l in enumerate(lines):
        if not l:
            continue
        if l.startswith("*") and l.endswith("*") and "Market Rate Update" not in l and i and lines[i - 1].startswith("━"):
            slug, market = find_commodity(l), None
            continue
        if l.startswith("📍"):
            name = l.strip("📍* ").strip()
            market = None if _KHOJ_NOT_MARKET.search(name) else clean_market(name, slug)
            continue
        if not l.startswith("•") or not slug or not market or _KHOJ_SKIP.search(l):
            continue
        m = _KHOJ_PRICE.search(l)
        if not m:
            continue
        lo = _num(m.group(1)); hi = _num(m.group(2)) if m.group(2) else None
        modal = round((lo + hi) / 2, 2) if hi else lo
        factor = 1.0
        if slug.endswith("-oil") or slug == "coconut-oil":
            # Oils are quoted per pack: 10 kg loose, 15 kg/ltr tin, per kg... normalise to Rs/quintal.
            pk = re.search(r"(\d+(?:\.\d+)?)\s*(?:kg|ltr|litre|l)\b", l, re.I)
            qty = float(pk.group(1)) if pk else (1.0 if modal < 400 else 10.0)
            factor = 100.0 / qty if qty else 1.0
        elif re.search(r"\b10\s*kg\b", l, re.I) and modal < 3000:
            factor = 10.0
        elif re.search(r"\b1\s*kg\b|per kg|/kg", l, re.I) and modal < 1500:
            factor = 100.0   # a quintal price is never this low; "rebate per kg" lines are not per-kg quotes
        grade = l.lstrip("• ").split(":*")[0].split(",")[0].strip()[:60] or None
        packed = bool(re.search(r"\btin\b|\bltr\b|litre|pouch|retail", l, re.I))
        out.append(PriceRecord(slug, market, None, grade, lo * factor, (hi or lo) * factor, round(modal * factor, 2),
                               None, None, on.isoformat(), l[:300], notes=["khoj"] + (["packed"] if packed else [])))
    return out


_VARIANT_CUT = re.compile(
    r"\s*[,:(]?\s*\b(mandi rate|bilty rate|motor rate|payment|delivery|del\b|condition|conditions|plus gst|\+gst|gst\b|"
    r"moisture|w to w|war to war|w2w|wxw|trade|rebate|net weight|advance|cd\b|sand|quality|period|seed rate)\b.*$", re.I)
_VARIANT_BAD = re.compile(r"\b(group|days?|kirti|kisanmitra|kisan mitra|adm|arihant|dhanraj|include|10-2)\b|flour|besan|ncdex|futures|\d\s*%|\d{2,}\s*kg|\bpp bag\b|\bdal\b.*\bmill\b", re.I)


def khoj_variant(text: str) -> Optional[str]:
    """Short grade/line label from a Khoj bullet ('Mung Talai Red', 'Chana Rajasthan Line'), or None if it is
    really a buyer/terms line. Buyer names and payment terms are cut off; what is left must be short."""
    t = text.lstrip("• ").split(":*")[0]
    t = re.sub(r"\*", "", t)
    t = re.sub(r"\s*:.*$", "", t)                       # a price that leaked into the label
    t = re.sub(r"[^\w\s/()&.,-]", " ", t, flags=re.UNICODE)  # emoji, +, stars
    t = _VARIANT_CUT.sub("", t).strip(" ,:-")
    t = re.sub(r"\s*,\s*", " ", t)
    t = re.sub(r"\s+", " ", t)
    if not t or t.split()[-1].lower() in {"seed", "bean", "soyabean"} or len(t) > 38 or len(t.split()) < 2 or _VARIANT_BAD.search(t):
        return None
    t = t.title().replace("-", " ")
    for a, b in ((r"\bGehu\b", "Wheat"), (r"\bMadhya Pradesh\b|\bMp\b|\bM\.P\b", "MP"), (r"\bUttar Pradesh\b|\bUp\b", "UP"),
                 (r"\bRaj\b", "Rajasthan"), (r"\bNaya\b", "New"), (r"\bJaipur\b", ""), (r"\bMung\b", "Moong"),
                 (r"\bToor\b", "Tur"), (r"\bSarso\b", "Mustard"), (r"\bSoya\b", "Soy"), (r"\bQm\b", "QM")):
        t = re.sub(a, b, t)
    return re.sub(r"\s+", " ", t).strip()


# Soybean/oilseed lines are quoted per buyer (plant), not per grade.
VARIANT_SKIP = {"soybean", "mustard", "groundnut", "sunflower"}


def khoj_variants(records: list[PriceRecord], min_days: int = 20) -> list[dict]:
    """Grade-level quotes: one row per commodity/mandi/day/variant, keeping only variants Khoj quotes
    regularly (min_days distinct days), so one-off lines and buyer names never reach the app."""
    cell: dict[tuple, list[PriceRecord]] = {}
    for r in records:
        if "khoj" not in r.notes or "packed" in r.notes or r.commodity_slug in VARIANT_SKIP:
            continue
        label = khoj_variant(r.source_text)
        if label:
            cell.setdefault((r.commodity_slug, r.market, r.observed_on, label), []).append(r)
    days: dict[tuple, set] = {}
    for (slug, mk, d, label) in cell:
        days.setdefault((slug, mk, label), set()).add(d)
    out = []
    for (slug, mk, d, label), rs in cell.items():
        if len(days[(slug, mk, label)]) < min_days:
            continue
        out.append({"commodity_slug": slug, "market_name": mk, "observed_on": d, "variant": label,
                    "modal_price": _median([x.modal_price for x in rs]),
                    "min_price": min(x.min_price or x.modal_price for x in rs),
                    "max_price": max(x.max_price or x.modal_price for x in rs)})
    return out


def collapse_khoj(records: list[PriceRecord]) -> list[PriceRecord]:
    """One row per commodity/mandi/day: Khoj lists many grades and bidders for the same mandi."""
    groups: dict[tuple, list[PriceRecord]] = {}
    for r in records:
        if "khoj" in r.notes and "packed" not in r.notes:
            groups.setdefault((r.commodity_slug, r.market, r.observed_on), []).append(r)
    out = []
    for rows in groups.values():
        mods = sorted(x.modal_price for x in rows)
        med = _median(mods)
        # Khoj lists many grades per mandi (e.g. Unjha saunf from ordinary to premium Gulfood).
        # Keep the grades near the typical one so the day's range isn't stretched by outliers.
        core = [x for x in rows if 0.6 * med <= x.modal_price <= 1.6 * med] or rows
        base = rows[0]
        rows = core
        out.append(PriceRecord(base.commodity_slug, base.market, base.state, None,
                               min(x.min_price or x.modal_price for x in rows), max(x.max_price or x.modal_price for x in rows),
                               _median(mods), None, None, base.observed_on, base.source_text, notes=["khoj"]))
    out.extend(r for r in records if "khoj" not in r.notes)
    return out


# ----------------------------------------------------------------------- NCDEX futures
_NCDEX_HEAD = re.compile(r"NCDEX", re.I)
_NCDEX_COMMODITY = re.compile(r"^[🌐*\s]*\*?([A-Za-z][A-Za-z ()/&.]{2,40})\*?\s*$")
_NCDEX_CONTRACT = re.compile(
    r"^[🔸*\s]*\*?\s*(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\s*(?:\((\d{4})\))?\s*\*?\s*:?\s*"
    r"\*?\s*(?:(NOT\s*OPEN)|([\d,]+(?:\.\d+)?)\s*\(?([+-][\d,.]+)?\)?)", re.I)
_MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]


def parse_ncdex_message(text: str, on: date) -> list[dict]:
    """Closing futures quotes from an 'NCDEX CLOSE' block: commodity heading, then month lines."""
    if not _NCDEX_HEAD.search(text):
        return []
    out: list[dict] = []
    slug: Optional[str] = None
    for line in text.split("\n"):
        line = line.strip()
        if not line or _NCDEX_HEAD.search(line):
            continue
        if line.startswith("🌐") or (line.startswith("*") and line.endswith("*") and not line.startswith("🔸")):
            found = find_commodity(line)
            head = _NCDEX_COMMODITY.match(line)
            slug = found if (found and head) else None
            continue
        if not slug:
            continue
        m = _NCDEX_CONTRACT.match(line)
        if not m or m.group(3):  # "NOT OPEN"
            continue
        month, year, _na, price, change = m.group(1).upper(), m.group(2), m.group(3), m.group(4), m.group(5)
        value = _num(price)
        if slug in PER_KG_SLUGS and value < 8000:
            value *= 100
        y = int(year) if year else (on.year + (1 if _MONTHS.index(month) < on.month - 1 else 0))
        out.append({
            "commodity_slug": slug, "contract": f"{month} {y}", "sort_key": f"{y}-{_MONTHS.index(month) + 1:02d}",
            "close": round(value, 2), "change": _num(change) if change else None, "observed_on": on.isoformat(),
        })
    return out
