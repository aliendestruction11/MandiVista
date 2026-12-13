"""Bulk WhatsApp history import, automatic price review, and per-commodity insights."""

import hashlib
import io
import re
import zipfile
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile

from app.api.admin import _audit, require_admin, require_super_admin
from app.api.deps import to_object_id
from app.core.db import get_db
from app.services.demo_data import (
    clear_demo_data,
    demo_data_counts,
    demo_observation_query,
    demo_source_ids,
)
from app.data.commodity_catalog import BENCHMARKS, CATALOG
from app.models.entities import Commodity, MarketObservation, MarketSource, RawMarketInput
from app.services.pipeline import (
    KNOWN_MARKETS,
    find_commodity,
    PriceRecord,
    compare_markets,
    forecast_series,
    collapse_khoj,
    parse_chat_export,
    parse_khoj_message,
    khoj_variants,
    parse_ncdex_message,
    parse_message_text,
    review_batch,
)

router = APIRouter(prefix="/admin", tags=["admin-ingest"])

PUBLISHED = ["auto_validated", "admin_approved"]
CATALOG_BY_SLUG = {c[0]: c for c in CATALOG}


async def ensure_commodities(db, slugs: set[str]) -> dict[str, str]:
    """slug -> id, creating catalog commodities that the database does not have yet."""
    ids: dict[str, str] = {}
    for slug in slugs:
        doc = await db.commodities.find_one({"slug": slug})
        if not doc:
            _s, name, name_hi, category, _a = CATALOG_BY_SLUG[slug]
            data = Commodity(slug=slug, name=name, name_hi=name_hi, category=category).to_mongo()
            result = await db.commodities.insert_one(data)
            ids[slug] = str(result.inserted_id)
        else:
            ids[slug] = str(doc["_id"])
    await apply_benchmarks(db, slugs)
    return ids


async def apply_benchmarks(db, slugs: set[str] | None = None) -> int:
    """Pin each commodity's reference mandi, so its chart and daily change follow one market."""
    updated = 0
    for slug, (market, state) in BENCHMARKS.items():
        if slugs is not None and slug not in slugs:
            continue
        doc = await db.commodities.find_one({"slug": slug})
        if not doc:
            continue
        enc = dict(doc.get("encyclopedia") or {})
        if enc.get("reference_market") == market and enc.get("reference_state") == state:
            continue
        enc["reference_market"], enc["reference_state"] = market, state
        await db.commodities.update_one({"_id": doc["_id"]}, {"$set": {"encyclopedia": enc}})
        updated += 1
    return updated


def _decode(data: bytes) -> str:
    for enc in ("utf-8-sig", "utf-16", "cp1252"):
        try:
            return data.decode(enc)
        except (UnicodeDecodeError, UnicodeError):
            continue
    return data.decode("utf-8", errors="replace")


# A chat export's text is a few MB even for years of messages; anything far
# larger is a malformed or hostile zip, refused before it is unpacked.
MAX_CHAT_TEXT_BYTES = 200 * 1024 * 1024


def _files_from_upload(name: str, data: bytes) -> list[tuple[str, str]]:
    if name.lower().endswith(".zip"):
        out = []
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            texts = [i for i in z.infolist() if i.filename.lower().endswith(".txt") and not i.is_dir()]
            if sum(i.file_size for i in texts) > MAX_CHAT_TEXT_BYTES:
                raise ValueError("chat text in this zip is too large")
            for info in texts:
                out.append((info.filename, _decode(z.read(info))))
        return out
    return [(name, _decode(data))]


MAX_PDF_BYTES = 15 * 1024 * 1024
_ATTACHED_PDF = re.compile(r"<attached:\s*([^>]+?\.pdf)>", re.I)


def _pdf_reports(name: str, data: bytes) -> dict[str, str]:
    """Text of every PDF inside an 'Export chat → Include media' zip, by file name.

    Weekly market reports arrive as PDFs and carry the reasons behind a move, which a
    price line never does. A scanned or image-only PDF has no text layer and yields
    nothing: reading pictures needs an OCR or vision service this app does not run.
    """
    if not name.lower().endswith(".zip"):
        return {}
    out: dict[str, str] = {}
    try:
        from pypdf import PdfReader

        with zipfile.ZipFile(io.BytesIO(data)) as z:
            for info in z.infolist():
                if not info.filename.lower().endswith(".pdf") or info.is_dir() or info.file_size > MAX_PDF_BYTES:
                    continue
                try:
                    reader = PdfReader(io.BytesIO(z.read(info)))
                    text = "\n".join((p.extract_text() or "") for p in reader.pages[:30])
                except Exception:  # a damaged PDF must not stop the price import
                    continue
                text = re.sub(r"[ \t]+", " ", text).strip()
                if text:
                    out[info.filename.rsplit("/", 1)[-1]] = text[:20000]
    except Exception:
        return out
    return out


_ATTACHED_PHOTO = re.compile(r"<attached:\s*([^>]+?\.(?:jpe?g|png))>", re.I)
PHOTO_KEEP_DAYS = 90
MAX_PHOTO_BYTES = 8 * 1024 * 1024


def _zip_index(name: str, data: bytes):
    """(open zip, base name -> member) so photos are read one at a time, not all at once."""
    if not name.lower().endswith(".zip"):
        return None, {}
    try:
        z = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        return None, {}
    return z, {i.filename.rsplit("/", 1)[-1]: i for i in z.infolist() if not i.is_dir()}


def _small_jpeg(raw: bytes) -> bytes | None:
    """A photo shrunk to something a phone-sized screen can show (about 100 KB)."""
    try:
        from PIL import Image

        img = Image.open(io.BytesIO(raw))
        img.thumbnail((1100, 3000))
        out = io.BytesIO()
        img.convert("RGB").save(out, "JPEG", quality=62, optimize=True)
        return out.getvalue()
    except Exception:
        return None


def _group_name(filename: str, fallback: str = "") -> str:
    base = filename.rsplit("/", 1)[-1].rsplit(".", 1)[0]
    if base.startswith("_chat") and fallback:
        base = fallback.rsplit("/", 1)[-1].rsplit(".", 1)[0]
    for prefix in ("WhatsApp Chat with ", "WhatsApp Chat - ", "WhatsApp_Chat_-_"):
        if base.startswith(prefix):
            base = base[len(prefix):]
    return base.strip() or "WhatsApp group"


async def _history(db, slug_to_id: dict[str, str]) -> dict[str, list[tuple[str, float]]]:
    hist: dict[str, list[tuple[str, float]]] = {}
    sample_ids = await demo_source_ids(db)
    for slug, cid in slug_to_id.items():
        rows = await db.market_observations.find(
            {"commodity_id": cid, "validation_status": {"$in": PUBLISHED},
             "source_id": {"$nin": sample_ids}, "is_demo": {"$ne": True}},
            {"observed_on": 1, "modal_price": 1},
        ).to_list(5000)
        hist[slug] = [(r["observed_on"], r["modal_price"]) for r in rows if r.get("modal_price")]
    return hist


@router.post("/chat-import")
async def chat_import(
    files: list[UploadFile] = File(...),
    group_name: Optional[str] = Form(default=None),
    default_market: Optional[str] = Form(default=None),
    dry_run: bool = Form(default=False),
    replace_sample: bool = Form(default=True),
    full: bool = Form(default=False),
    admin=Depends(require_super_admin),
):
    """Import WhatsApp 'Export chat' files (.txt or .zip) as dated price history.

    Every price line is parsed, auto-reviewed against nearby prices, and stored with the
    date it was posted. Sample/seed prices for commodities that now have real data are removed.
    """
    db = get_db()
    summary = {"files": 0, "messages": 0, "messages_with_prices": 0, "observations": 0, "duplicates": 0, "admin_corrected_kept": 0,
               "auto_validated": 0, "flagged": 0, "rejected": 0, "commodities": {}, "markets": {},
               "first_date": None, "last_date": None, "groups": []}
    batch: list[tuple[PriceRecord, dict]] = []  # (record, provenance)
    futures: dict[tuple, dict] = {}
    khoj_all: list = []
    touched: list = []  # (source _id, newest message time) updated after a real import
    raws: dict[str, dict] = {}

    for upload in files:
        data = await upload.read()
        try:
            texts = _files_from_upload(upload.filename or "chat.txt", data)
        except zipfile.BadZipFile:
            raise HTTPException(status_code=422, detail=f"{upload.filename} is not a valid zip")
        except ValueError as error:
            raise HTTPException(status_code=413, detail=f"{upload.filename}: {error}")
        pdfs = _pdf_reports(upload.filename or "", data)
        zf, members = _zip_index(upload.filename or "", data)
        for fname, text in texts:
            summary["files"] += 1
            gname = (group_name if group_name and len(files) == 1 and len(texts) == 1 else None) or _group_name(fname, upload.filename or "")
            source = await db.market_sources.find_one({"name": gname})
            if not source and not dry_run:
                src = MarketSource(name=gname, source_type="whatsapp_report").to_mongo()
                src["_id"] = (await db.market_sources.insert_one(src)).inserted_id
                source = src
            source_id = str(source["_id"]) if source else None
            messages = parse_chat_export(text)
            if not messages:
                raise HTTPException(status_code=422, detail=f"No WhatsApp messages found in {fname}. Use 'Export chat → Without media'.")
            newest = max(m.ts for m in messages)
            seen_up_to = source.get("last_message_at") if source else None
            if seen_up_to and not full:
                # An export always carries the whole chat. Only look at what arrived since the last
                # import (two days of overlap for safety; duplicates are skipped anyway), so a
                # twice-a-day upload takes seconds, not minutes.
                before = len(messages)
                messages = [m for m in messages if m.ts >= seen_up_to - timedelta(days=2)]
                summary["skipped_old"] = summary.get("skipped_old", 0) + before - len(messages)
            if source and not dry_run:
                touched.append((source["_id"], newest))
            summary["groups"].append({"name": gname, "messages": len(messages)})
            if pdfs and not dry_run:
                for m in messages:
                    for attached in _ATTACHED_PDF.findall(m.text):
                        body = pdfs.get(attached.strip())
                        if not body:
                            continue
                        key = hashlib.sha1(f"{gname}|{attached}|{body[:200]}".encode()).hexdigest()
                        # By file name only: every report carries a footer naming wheat, pulses and
                        # spices, so the body would tag them all wrongly. "Coriender" is the
                        # group's own spelling.
                        named = find_commodity(re.sub(r"(?i)coriender", "coriander", attached))
                        await db.chat_reports.update_one(
                            {"key": key},
                            {"$setOnInsert": {
                                "key": key, "group": gname, "file": attached.strip(),
                                "posted_at": m.ts, "commodity_slug": named, "text": body,
                                "created_at": datetime.now(timezone.utc),
                            }},
                            upsert=True,
                        )
                        summary["reports"] = summary.get("reports", 0) + 1
            if zf and members and not dry_run:
                # Photos are kept for the recent weeks only: a trend picture from last
                # April does not help the call on today's price, and they add up.
                recent = newest - timedelta(days=PHOTO_KEEP_DAYS)
                for m in messages:
                    if m.ts < recent:
                        continue
                    for attached in _ATTACHED_PHOTO.findall(m.text):
                        info = members.get(attached.strip())
                        if not info or info.file_size > MAX_PHOTO_BYTES:
                            continue
                        raw = zf.read(info)
                        key = hashlib.sha1(f"{gname}|{attached}|{len(raw)}".encode()).hexdigest()
                        if await db.chat_reports.find_one({"key": key}, {"_id": 1}):
                            continue
                        small = _small_jpeg(raw)
                        if not small:
                            continue
                        caption = _ATTACHED_PHOTO.sub("", m.text).strip()[:300]
                        await db.chat_reports.insert_one({
                            "key": key, "kind": "photo", "group": gname, "file": attached.strip(),
                            "posted_at": m.ts, "caption": caption,
                            "commodity_slug": find_commodity(re.sub(r"(?i)coriender", "coriander", caption)),
                            "image": small, "text": caption, "created_at": datetime.now(timezone.utc),
                        })
                        summary["photos"] = summary.get("photos", 0) + 1
                await db.chat_reports.delete_many({"kind": "photo", "posted_at": {"$lt": recent}})
            for m in messages:
                summary["messages"] += 1
                for fq in parse_ncdex_message(m.text, m.ts.date()):
                    futures[(fq["commodity_slug"], fq["contract"], fq["observed_on"])] = fq
                if "Market Rate Update" in m.text:
                    parsed = parse_khoj_message(m.text, m.ts.date())
                    khoj_all.extend(parsed)
                    recs = collapse_khoj(parsed)
                else:
                    recs = parse_message_text(m.text, m.ts.date(), default_market)
                if not recs:
                    continue
                summary["messages_with_prices"] += 1
                digest = hashlib.sha1(f"{gname}|{m.ts.isoformat()}|{m.text}".encode()).hexdigest()
                raws[digest] = {"source_id": source_id, "ts": m.ts, "text": m.text, "sender": m.sender}
                for r in recs:
                    batch.append((r, {"digest": digest, "source_id": source_id, "group": gname}))

    if khoj_all and not dry_run:
        have_v = {(d["commodity_slug"], d["market_name"], d["observed_on"], d["variant"]) for d in
                  await db.price_variants.find({}, {"commodity_slug": 1, "market_name": 1, "observed_on": 1, "variant": 1}).to_list(900000)}
        fresh_v = [v for v in khoj_variants(khoj_all) if (v["commodity_slug"], v["market_name"], v["observed_on"], v["variant"]) not in have_v]
        for i in range(0, len(fresh_v), 2000):
            await db.price_variants.insert_many(fresh_v[i:i + 2000])
        summary["variants"] = len(fresh_v)

    if futures and not dry_run:
        have = {(d["commodity_slug"], d["contract"], d["observed_on"]) for d in
                await db.futures_quotes.find({}, {"commodity_slug": 1, "contract": 1, "observed_on": 1}).to_list(300000)}
        fresh = [v for k, v in futures.items() if k not in have]
        for i in range(0, len(fresh), 2000):
            await db.futures_quotes.insert_many(fresh[i:i + 2000])
        summary["futures"] = len(fresh)

    slugs = {r.commodity_slug for r, _ in batch}
    ids = await ensure_commodities(db, slugs) if not dry_run else {
        s: (await db.commodities.find_one({"slug": s}) or {}).get("_id", s) for s in slugs}
    ids = {k: str(v) for k, v in ids.items()}
    history = await _history(db, ids) if not dry_run else {}
    reviewed = review_batch([r for r, _ in batch], history)
    # The imported groups are trusted sources: a price that is merely unusual is published (and tagged
    # low-confidence) instead of queued for a human. Far-off prices stay out as "rejected", and so does
    # a price with no mandi name, which would otherwise be shown as "Unknown".
    for idx, (r, verdict) in enumerate(reviewed):
        if verdict.status == "flagged":
            if not r.market:
                reviewed[idx] = (r, type(verdict)("rejected", "Mandi not named in the message", verdict.reference))
            else:
                r.notes.append("low_confidence")
                reviewed[idx] = (r, type(verdict)("auto_validated", f"Trusted group, published: {verdict.reason}", verdict.reference))

    seen: set[tuple] = set()
    docs = []
    for (rec, prov), (_r, verdict) in zip(batch, reviewed):
        key = (rec.commodity_slug, rec.market, rec.grade, rec.observed_on, rec.modal_price)
        if key in seen:
            summary["duplicates"] += 1
            continue
        seen.add(key)
        summary[verdict.status] += 1
        summary["commodities"][rec.commodity_slug] = summary["commodities"].get(rec.commodity_slug, 0) + 1
        summary["markets"][rec.market or "—"] = summary["markets"].get(rec.market or "—", 0) + 1
        summary["observations"] += 1
        summary["first_date"] = min(filter(None, [summary["first_date"], rec.observed_on]))
        summary["last_date"] = max(filter(None, [summary["last_date"], rec.observed_on]))
        if dry_run:
            continue
        obs = MarketObservation(
            commodity_id=ids[rec.commodity_slug],
            market_name=rec.market or "Unknown",
            state=rec.state,
            grade=rec.grade,
            observed_on=rec.observed_on,
            price=rec.modal_price,
            min_price=rec.min_price,
            max_price=rec.max_price,
            modal_price=rec.modal_price,
            arrivals=rec.arrivals,
            source_id=prov["source_id"],
            validation_status=verdict.status,
        ).to_mongo()
        if rec.arrivals_unit:
            obs["arrivals_unit"] = rec.arrivals_unit
        obs.update({"auto_reviewed": True, "review_reason": verdict.reason, "reference_price": verdict.reference,
                    "source_text": rec.source_text[:300], "import_digest": prov["digest"], "notes": rec.notes})
        docs.append(obs)

    if not dry_run:
        known = {r["import_digest"] async for r in db.raw_market_inputs.find({"import_digest": {"$exists": True}}, {"import_digest": 1})}
        raw_docs = []
        for digest, raw in raws.items():
            if digest in known:
                continue
            doc = RawMarketInput(source_id=raw["source_id"], channel="upload", raw_text=raw["text"],
                                 received_at=raw["ts"], extraction_status="extracted").to_mongo()
            doc["import_digest"] = digest
            doc["sender"] = raw["sender"]
            raw_docs.append(doc)
        for i in range(0, len(raw_docs), 2000):
            await db.raw_market_inputs.insert_many(raw_docs[i:i + 2000])
        # Days an admin has corrected or entered by hand are theirs: a later import of
        # the same export must not bring the original wrong figure back beside the fix.
        locked = {
            (o["commodity_id"], o["market_name"], o["observed_on"], o.get("grade"))
            async for o in db.market_observations.find(
                {"commodity_id": {"$in": list(ids.values())}, "admin_override": True},
                {"commodity_id": 1, "market_name": 1, "observed_on": 1, "grade": 1},
            )
        }
        existing = {
            (o["commodity_id"], o["market_name"], o.get("grade"), o["observed_on"], o["modal_price"])
            async for o in db.market_observations.find(
                {"commodity_id": {"$in": list(ids.values())}, "import_digest": {"$exists": True}},
                {"commodity_id": 1, "market_name": 1, "grade": 1, "observed_on": 1, "modal_price": 1})
        }
        fresh = []
        for d in docs:  # skip anything an earlier import already stored
            if (d["commodity_id"], d["market_name"], d["grade"], d["observed_on"], d["modal_price"]) in existing:
                summary["duplicates"] += 1
                continue
            if (d["commodity_id"], d["market_name"], d["observed_on"], d.get("grade")) in locked:
                summary["admin_corrected_kept"] = summary.get("admin_corrected_kept", 0) + 1
                continue
            fresh.append(d)
        for i in range(0, len(fresh), 2000):
            await db.market_observations.insert_many(fresh[i:i + 2000])
        if replace_sample and ids:
            res = await db.market_observations.delete_many(
                {**await demo_observation_query(db), "commodity_id": {"$in": list(ids.values())}}
            )
            summary["sample_rows_removed"] = res.deleted_count
        now = datetime.now(timezone.utc)
        for sid, newest in touched:
            await db.market_sources.update_one(
                {"_id": sid}, {"$set": {"last_import_at": now}, "$max": {"last_message_at": newest}})
        await _audit(db, admin.id, "chat_import", "pipeline", None,
                     {k: summary[k] for k in ("files", "messages", "observations", "auto_validated", "flagged", "rejected")})
    summary["dry_run"] = dry_run
    summary["unknown_market_rows"] = summary["markets"].get("—", 0)
    return summary


@router.get("/import/status")
async def import_status(admin=Depends(require_admin)):
    """When each group was last imported, so the owner knows which ones are due."""
    db = get_db()
    now = datetime.now(timezone.utc)
    rows = []
    async for src in db.market_sources.find({"source_type": "whatsapp_report"}):
        last = src.get("last_import_at")
        if last and last.tzinfo is None:
            last = last.replace(tzinfo=timezone.utc)
        hours = round((now - last).total_seconds() / 3600, 1) if last else None
        rows.append({"id": str(src["_id"]), "name": src["name"], "last_import_at": last,
                     "last_message_at": src.get("last_message_at"), "hours_ago": hours,
                     "due": hours is None or hours >= 8})
    rows.sort(key=lambda r: (not r["due"], r["name"]))
    return {"groups": rows}


@router.post("/review/auto")
async def auto_review_pending(admin=Depends(require_admin)):
    """Run the automatic reviewer over everything still waiting in the queue."""
    db = get_db()
    pending = await db.market_observations.find({"validation_status": "pending"}).to_list(5000)
    if not pending:
        return {"success": True, "auto_validated": 0, "flagged": 0, "rejected": 0}
    id_to_slug = {}
    async for c in db.commodities.find({}):
        id_to_slug[str(c["_id"])] = c["slug"]
    records = []
    for o in pending:
        slug = id_to_slug.get(str(o["commodity_id"]))
        records.append(PriceRecord(slug or "", o.get("market_name") if o.get("market_name") != "Unknown" else None,
                                   o.get("state"), o.get("grade"), o.get("min_price"), o.get("max_price"),
                                   o.get("modal_price") or 0, o.get("arrivals"), o.get("arrivals_unit"),
                                   o["observed_on"], "", []))
    wanted = {r.commodity_slug for r in records}
    history = await _history(db, {s: cid for cid, s in id_to_slug.items() if s in wanted})
    verdicts = review_batch(records, history)
    counts = {"auto_validated": 0, "flagged": 0, "rejected": 0}
    for o, (_r, v) in zip(pending, verdicts):
        counts[v.status] += 1
        await db.market_observations.update_one(
            {"_id": o["_id"]},
            {"$set": {"validation_status": v.status, "auto_reviewed": True, "review_reason": v.reason,
                      "reference_price": v.reference, "updated_at": datetime.now(timezone.utc)}},
        )
    await _audit(db, admin.id, "auto_review", "pipeline", None, counts)
    return {"success": True, **counts}


@router.get("/insights")
async def insights(admin=Depends(require_admin)):
    """Per commodity: latest price, 7-day move, market spread and trend forecast."""
    db = get_db()
    items = []
    async for c in db.commodities.find({}).sort("name", 1):
        cid = str(c["_id"])
        rows = await db.market_observations.find(
            {"commodity_id": cid, "validation_status": {"$in": PUBLISHED}},
            {"observed_on": 1, "modal_price": 1, "market_name": 1, "state": 1},
        ).to_list(8000)
        rows = [r for r in rows if r.get("modal_price")]
        if not rows:
            items.append({"id": cid, "name": c["name"], "slug": c["slug"], "category": c.get("category"), "points": 0})
            continue
        pts = [(r["observed_on"], r["modal_price"]) for r in rows]
        fc = forecast_series(pts)
        cmp_ = compare_markets(rows)
        days = sorted({r["observed_on"] for r in rows})
        items.append({"id": cid, "name": c["name"], "slug": c["slug"], "category": c.get("category"), "points": len(rows),
                      "days": len(days), "last_date": days[-1], "forecast": fc, "markets": cmp_["markets"][:6],
                      "spread_pct": cmp_.get("spread_pct")})
    flagged = await db.market_observations.count_documents({"validation_status": "flagged"})
    return {"items": items, "flagged": flagged}


@router.post("/benchmarks/apply")
async def benchmarks_apply(user=Depends(require_super_admin)):
    """Re-pin every commodity's reference mandi from the catalog's benchmark table."""
    db = get_db()
    updated = await apply_benchmarks(db)
    await _audit(db, user.id, "benchmarks.apply", "commodities", None, {"updated": updated})
    return {"updated": updated, "benchmarks": len(BENCHMARKS)}


@router.post("/sea/refresh")
async def sea_refresh(user=Depends(require_super_admin)):
    """Fetch SEA India's latest weekly rate sheet and store its export prices."""
    from app.services import sea

    db = get_db()
    try:
        result = await sea.refresh(db)
    except Exception as exc:  # network / layout change — tell the admin instead of failing silently
        raise HTTPException(status_code=502, detail=f"Could not read SEA rate sheet: {exc}")
    await _audit(db, user.id, "sea.refresh", "export_prices", None, result)
    return result


@router.get("/demo-data")
async def demo_data_status(user=Depends(require_super_admin)):
    """How much invented data is still in the database (synthetic prices, made-up
    groups, sample queue messages). Zero everywhere means only real data remains."""
    return await demo_data_counts(get_db())


@router.post("/demo-data/clear")
async def demo_data_clear(user=Depends(require_super_admin)):
    db = get_db()
    removed = await clear_demo_data(db)
    await _audit(db, user.id, "demo_data.clear", "pipeline", None, removed)
    return {"removed": removed, "remaining": await demo_data_counts(db)}
