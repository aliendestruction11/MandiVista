"""Solvent Extractors' Association of India (SEA) weekly comparative rate sheet — export prices only.

SEA publishes a Friday PDF. We use only its EXPORT sections (FAS in US$/MT and FOR ports in Rs/MT) to show
export prices on the commodity overview; domestic prices come from the mandi feeds.
"""
from __future__ import annotations

import io
import re
from datetime import date, datetime
from typing import Optional

import httpx

BASE = "https://seaofindia.com"
LIST_URL = f"{BASE}/category/statistical-update/daily-rate/"

# SEA product -> our commodity (the oilmeal is a by-product of this commodity).
PRODUCTS = [
    (re.compile(r"soya?bean\s*ext", re.I), "soya-doc", "Soya DOC"),
    (re.compile(r"rapeseed\s*ext", re.I), "mustard-doc", "Mustard DOC"),
    (re.compile(r"groundnut\s*ext", re.I), "groundnut-doc", "Groundnut DOC"),
    (re.compile(r"castor\s*meal", re.I), "castor-doc", "Castor DOC"),
]
_ROW = re.compile(r"^\s*\d+\.\s+(?P<label>.+?)\s{2,}(?P<vals>(?:(?:NQ|-?[\d,]+(?:\.\d+)?|--)\s+){3,}.*)$")
_NUM = r"-?[\d,]+(?:\.\d+)?|NQ|--"
_ASOF = re.compile(r"AS ON\s+(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{4})", re.I)


def _f(s: str) -> Optional[float]:
    s = s.strip()
    if s in ("NQ", "--", ""):
        return None
    return float(s.replace(",", ""))


def parse_sea_text(text: str) -> list[dict]:
    m = _ASOF.search(text.replace("\n", " "))
    as_of = None
    if m:
        as_of = datetime.strptime(f"{m.group(1)} {m.group(2).title()} {m.group(3)}", "%d %b %Y").date().isoformat()
    out, basis, unit = [], None, None
    for line in text.splitlines():
        head = line.strip().upper()
        if "EXPORT (FAS)" in head:
            basis, unit = "FAS", "US$ / MT"
            continue
        if "EXPORT (FOR)" in head:
            basis, unit = "FOR", "₹ / MT"
            continue
        if basis and (re.match(r"^(V|VI|VII)\.", head) or "INTERNATIONAL OILS" in head):
            basis = None
        if not basis:
            continue
        row = _ROW.match(line)
        if not row:
            continue
        vals = re.findall(_NUM, row.group("vals"))
        if len(vals) < 7:
            continue
        label = re.sub(r"\s+", " ", row.group("label")).strip()
        for pat, slug, product in PRODUCTS:
            if pat.search(label):
                port = re.search(r"\(Ex-([A-Za-z]+)\)", label)
                out.append({
                    "commodity_slug": slug, "product": product, "label": label, "basis": basis, "unit": unit,
                    "port": port.group(1) if port else None, "price": _f(vals[0]),
                    "change_week_pct": _f(vals[1]), "change_month_pct": _f(vals[3]), "change_year_pct": _f(vals[5]),
                    "as_of": as_of,
                })
                break
    return out


def pdf_text(data: bytes) -> str:
    from pypdf import PdfReader

    return "\n".join(p.extract_text(extraction_mode="layout") or "" for p in PdfReader(io.BytesIO(data)).pages)


async def fetch_latest() -> tuple[str, list[dict]]:
    """Find the newest weekly comparative-rate PDF on seaofindia.com and parse its export prices."""
    async with httpx.AsyncClient(timeout=40, follow_redirects=True, headers={"User-Agent": "MandiVista/1.0"}) as c:
        page = (await c.get(LIST_URL)).text
        link = re.search(r'href="(https://seaofindia\.com/[^"]*weekly-comparative-rate[^"]*)"', page)
        if not link:
            raise RuntimeError("SEA weekly comparative rate page not found")
        post = (await c.get(link.group(1))).text
        pdf = re.search(r'href="(https://seaofindia\.com/wp-content/uploads/[^"]+\.pdf)"', post)
        if not pdf:
            raise RuntimeError("SEA rate sheet PDF not found")
        data = (await c.get(pdf.group(1))).content
    return pdf.group(1), parse_sea_text(pdf_text(data))


async def export_prices_for(db, slug: Optional[str]) -> list[dict]:
    """Latest SEA export quotes for a commodity's by-product (empty when SEA gives no quote)."""
    if not slug:
        return []
    rows = await db.export_prices.find({"commodity_slug": slug, "price": {"$ne": None}}).sort("as_of", -1).to_list(50)
    if not rows:
        return []
    latest = rows[0]["as_of"]
    keep = [r for r in rows if r["as_of"] == latest]
    keep.sort(key=lambda r: r["basis"])
    return [{k: r.get(k) for k in ("product", "basis", "unit", "port", "price", "change_week_pct",
                                   "change_month_pct", "change_year_pct", "as_of")} | {"source": "SEA India"} for r in keep]


async def refresh(db) -> dict:
    url, rows = await fetch_latest()
    saved = 0
    for r in rows:
        await db.export_prices.update_one(
            {"commodity_slug": r["commodity_slug"], "basis": r["basis"], "as_of": r["as_of"]},
            {"$set": {**r, "source_url": url, "fetched_at": datetime.utcnow()}}, upsert=True)
        saved += 1
    return {"source": url, "as_of": rows[0]["as_of"] if rows else None, "rows": saved,
            "quoted": sum(1 for r in rows if r["price"] is not None)}


async def futures_for(db, slug: Optional[str]) -> list[dict]:
    """The two nearest NCDEX contracts for a commodity, from the latest session we have."""
    if not slug:
        return []
    rows = await db.futures_quotes.find({"commodity_slug": slug}).sort("observed_on", -1).to_list(400)
    if not rows:
        return []
    latest = rows[0]["observed_on"]
    keep = sorted([r for r in rows if r["observed_on"] == latest], key=lambda r: r.get("sort_key") or "")
    return [{"contract": r["contract"], "close": r["close"], "change": r.get("change"),
             "observed_on": r["observed_on"], "source": "NCDEX"} for r in keep[:2]]
