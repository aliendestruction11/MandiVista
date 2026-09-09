"""Admin panel API — WhatsApp ingestion review, verification queue, subscriptions, logs.

Pipeline: collect (raw message) → parse → review → approve → publish.
Nothing reaches the trader-facing market until an admin approves it (PRD §63-§67, §81).
"""

import re
from datetime import datetime, timedelta, timezone
from typing import Literal, Optional
from uuid import uuid4

from bson import ObjectId
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from app.api.deps import get_current_user, to_object_id
from app.core.db import get_db
from app.services.integrations import get_active_config
from app.services.storage import StorageError, commodity_photo_path, put_object
from app.models.entities import (
    AdminAuditLog,
    MarketObservation,
    MarketSource,
    RawMarketInput,
    User,
)

router = APIRouter(prefix="/admin", tags=["admin"])

ADMIN_ROLES = {"market_admin", "verification_admin", "super_admin"}


async def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role not in ADMIN_ROLES:
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


def _today() -> str:
    return datetime.now(timezone.utc).date().isoformat()


async def _audit(db, admin_id: str, action: str, record_type: str, record_id: str | None, new_value: dict | None = None):
    await db.admin_audit_logs.insert_one(
        AdminAuditLog(
            admin_user_id=admin_id,
            action=action,
            record_type=record_type,
            record_id=record_id,
            new_value=new_value,
        ).to_mongo()
    )


# --------------------------------------------------------------------------- parsing

# Trade and Hindi names traders actually type in mandi groups.
ALIASES: dict[str, list[str]] = {
    "coriander-seed": ["dhaniya", "dhania", "coriander"],
    "jeera": ["jeera", "cumin", "zeera"],
    "fennel": ["saunf", "variyali", "fennel", "sonf"],
    "turmeric": ["haldi", "turmeric"],
    "red-chilli": ["mirchi", "chilli", "chili"],
    "wheat": ["gehu", "gehun", "wheat"],
    "maize": ["makka", "maize", "corn"],
    "paddy": ["dhan", "paddy", "rice"],
    "barley": ["jau", "barley"],
    "chana": ["chana", "gram"],
    "tur-arhar": ["tur", "arhar", "toor"],
    "moong": ["moong", "mung"],
    "urad": ["urad", "udad"],
    "soybean": ["soyabean", "soybean", "soya"],
    "mustard": ["sarson", "mustard", "rai"],
    "groundnut": ["groundnut", "mungfali", "moongfali", "peanut"],
    "cotton": ["cotton", "rui"],
    "kapas-narma": ["kapas", "narma"],
}

GRADE_WORDS = [
    "Double Parrot", "Single Parrot", "Scooter", "Eagle", "Badami", "Bold", "FAQ",
    "Export Quality", "Malt", "Feed", "Desi", "Kabuli", "Teja", "Byadgi",
]


async def parse_message(db, text: str) -> dict:
    """Parse mandi shorthand into a structured record with an honest confidence score.

    Confidence is the share of the four key fields (commodity, market, price, grade)
    the parser actually recognised — never a made-up percentage.
    """
    result: dict = {
        "commodity_id": None, "commodity_name": None, "market_name": None, "state": None,
        "grade": None, "min_price": None, "max_price": None, "modal_price": None,
        "arrivals": None, "matched_fields": [], "unmatched": [],
    }
    lowered = text.lower()

    async for commodity in db.commodities.find({}):
        aliases = [commodity["name"], commodity.get("name_hi") or "", commodity["slug"].replace("-", " ")]
        aliases += ALIASES.get(commodity["slug"], [])
        for alias in aliases:
            if alias and alias.lower() in lowered:
                result["commodity_id"] = str(commodity["_id"])
                result["commodity_name"] = commodity["name"]
                break
        if result["commodity_id"]:
            break

    known_markets = list(await db.market_observations.distinct("market_name"))
    # Markets a group is known to cover count as known names even before their first observation.
    async for source in db.market_sources.find({}):
        known_markets.extend(source.get("market_coverage") or [])
    for market in known_markets:
        if market and market.lower() in lowered:
            result["market_name"] = market
            sample = await db.market_observations.find_one({"market_name": market})
            result["state"] = (sample or {}).get("state")
            break
    if not result["market_name"]:
        head = re.match(r"^\s*([A-Z][a-zA-Z]+)\s+mandi", text, re.I)
        if head:
            result["market_name"] = head.group(1).title()

    for grade in GRADE_WORDS:
        if grade.lower() in lowered:
            result["grade"] = grade
            break

    band = re.search(r"(\d{3,6})\s*[-–to]{1,3}\s*(\d{3,6})", text)
    if band:
        low, high = sorted((float(band.group(1)), float(band.group(2))))
        result["min_price"], result["max_price"] = low, high
        result["modal_price"] = round((low + high) / 2, 2)
    else:
        single = re.search(r"(?:rs\.?|₹)\s*(\d{3,6})|(\d{3,6})\s*(?:rs|/\s*q)", lowered)
        if single:
            value = float(single.group(1) or single.group(2))
            result["modal_price"] = value

    arrivals = re.search(r"(\d{2,6})\s*(?:bags|bori|kaat)", lowered)
    if arrivals:
        result["arrivals"] = float(arrivals.group(1))

    for field in ("commodity_id", "market_name", "modal_price", "grade"):
        (result["matched_fields"] if result[field] else result["unmatched"]).append(field)
    matched = len(result["matched_fields"])
    result["confidence"] = round(matched / 4 * 100)
    result["confidence_band"] = "high" if matched == 4 else "medium" if matched == 3 else "low"
    result["parseable"] = bool(result["commodity_id"] and result["modal_price"])
    return result


# --------------------------------------------------------------------------- dashboard


@router.get("/me")
async def admin_me(admin: User = Depends(require_admin)):
    return {"id": admin.id, "name": admin.name, "role": admin.role}


@router.get("/dashboard")
async def dashboard(admin: User = Depends(require_admin)):
    db = get_db()
    today = _today()
    day_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)

    received = await db.raw_market_inputs.count_documents({"received_at": {"$gte": day_start}})
    parsed = await db.raw_market_inputs.count_documents(
        {"received_at": {"$gte": day_start}, "extraction_status": "extracted"}
    )
    failed = await db.raw_market_inputs.count_documents(
        {"received_at": {"$gte": day_start}, "extraction_status": "failed"}
    )
    pending = await db.market_observations.count_documents({"validation_status": "pending"})
    approved_today = await db.market_observations.count_documents(
        {"validation_status": "admin_approved", "observed_on": today}
    )
    rejected_today = await db.market_observations.count_documents(
        {"validation_status": "rejected", "observed_on": today}
    )

    groups = []
    async for source in db.market_sources.find({"source_type": "whatsapp_report"}):
        source_id = str(source["_id"])
        total = await db.raw_market_inputs.count_documents({"source_id": source_id})
        today_count = await db.raw_market_inputs.count_documents(
            {"source_id": source_id, "received_at": {"$gte": day_start}}
        )
        ok = await db.raw_market_inputs.count_documents(
            {"source_id": source_id, "extraction_status": "extracted"}
        )
        last = await db.raw_market_inputs.find({"source_id": source_id}).sort("received_at", -1).to_list(1)
        groups.append(
            {
                "id": source_id,
                "name": source["name"],
                "status": "connected" if source.get("is_active") else "paused",
                "messages_today": today_count,
                "messages_total": total,
                "last_message_at": last[0]["received_at"] if last else None,
                "quality_score": round(ok / total * 100) if total else None,
            }
        )

    last_run = await db.pipeline_runs.find({}).sort("started_at", -1).to_list(1)
    activity = await db.admin_audit_logs.find({}).sort("created_at", -1).to_list(8)

    return {
        "stats": {
            "messages_today": received,
            "parsed_today": parsed,
            "failed_today": failed,
            "success_rate": round(parsed / received * 100, 1) if received else None,
            "pending_review": pending,
            "approved_today": approved_today,
            "rejected_today": rejected_today,
        },
        "groups": groups,
        "pipeline": {
            "received": received,
            "parsed": parsed,
            "pending": pending,
            "approved": approved_today,
            "published": approved_today,
            "last_run": None
            if not last_run
            else {
                "started_at": last_run[0]["started_at"],
                "duration_seconds": last_run[0].get("duration_seconds"),
                "status": last_run[0].get("status"),
                "parsed": last_run[0].get("parsed"),
            },
            # Scheduling requires a worker process; the panel runs the pipeline on demand.
            "scheduled": False,
            "schedule_note": "No scheduler connected — use Run Now, or a cron worker after deployment.",
        },
        "activity": [
            {
                "id": str(log["_id"]),
                "action": log["action"],
                "record_type": log.get("record_type"),
                "created_at": log.get("created_at"),
                "detail": log.get("new_value"),
            }
            for log in activity
        ],
        "queues": {
            "verifications": await db.business_profiles.count_documents({"verification_status": "pending"}),
            "help_requests": await db.help_requests.count_documents({"status": "open"}),
        },
    }


# --------------------------------------------------------------------------- ingestion


class ManualMessageIn(BaseModel):
    source_id: Optional[str] = None
    text: str = Field(min_length=4, max_length=2000)


class ReviewIn(BaseModel):
    ids: list[str]
    action: Literal["approve", "reject"]
    note: Optional[str] = Field(default=None, max_length=200)


@router.get("/ingestion/pending")
async def pending_review(
    commodity_id: Optional[str] = None,
    market_name: Optional[str] = None,
    source_id: Optional[str] = None,
    confidence: Optional[str] = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, le=100),
    admin: User = Depends(require_admin),
):
    db = get_db()
    query: dict = {"validation_status": "pending"}
    if commodity_id:
        query["commodity_id"] = commodity_id
    if market_name:
        query["market_name"] = market_name
    if source_id:
        query["source_id"] = source_id
    if confidence:
        query["confidence_band"] = confidence

    total = await db.market_observations.count_documents(query)
    docs = (
        await db.market_observations.find(query)
        .sort("created_at", -1)
        .skip((page - 1) * page_size)
        .to_list(page_size)
    )

    items = []
    for doc in docs:
        commodity = await db.commodities.find_one({"_id": to_object_id(doc["commodity_id"])}) if doc.get("commodity_id") else None
        source = await db.market_sources.find_one({"_id": to_object_id(doc["source_id"])}) if doc.get("source_id") else None
        raw = await db.raw_market_inputs.find_one({"_id": to_object_id(doc["raw_input_id"])}) if doc.get("raw_input_id") else None
        items.append(
            {
                "id": str(doc["_id"]),
                "created_at": doc.get("created_at"),
                "observed_on": doc.get("observed_on"),
                "source_name": (source or {}).get("name"),
                "source_id": doc.get("source_id"),
                "commodity_id": doc.get("commodity_id"),
                "commodity_name": (commodity or {}).get("name"),
                "market_name": doc.get("market_name"),
                "state": doc.get("state"),
                "grade": doc.get("grade"),
                "modal_price": doc.get("modal_price"),
                "min_price": doc.get("min_price"),
                "max_price": doc.get("max_price"),
                "arrivals": doc.get("arrivals"),
                "unit": "Quintal",
                "confidence": doc.get("confidence"),
                "confidence_band": doc.get("confidence_band"),
                "raw_text": (raw or {}).get("raw_text"),
                "unmatched": doc.get("unmatched", []),
            }
        )

    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": max(1, -(-total // page_size)),
        "filters": {
            "commodities": [
                {"id": str(c["_id"]), "name": c["name"]}
                async for c in db.commodities.find({}).sort("name", 1)
            ],
            "markets": sorted([m for m in await db.market_observations.distinct("market_name") if m]),
            "sources": [
                {"id": str(s["_id"]), "name": s["name"]}
                async for s in db.market_sources.find({"source_type": "whatsapp_report"})
            ],
        },
    }


@router.post("/ingestion/messages")
async def add_message(payload: ManualMessageIn, admin: User = Depends(require_admin)):
    """Paste a mandi message in until the Meta WhatsApp webhook is approved."""
    db = get_db()
    now = datetime.now(timezone.utc)
    doc = RawMarketInput(
        source_id=payload.source_id,
        channel="whatsapp",
        content_type="text",
        raw_text=payload.text.strip(),
        received_at=now,
    ).to_mongo()
    result = await db.raw_market_inputs.insert_one(doc)
    await _audit(db, admin.id, "message_received", "raw_market_input", str(result.inserted_id))
    return {"success": True, "id": str(result.inserted_id)}


@router.post("/ingestion/run")
async def run_pipeline(admin: User = Depends(require_admin)):
    """Parse every un-extracted raw message into a pending observation."""
    db = get_db()
    started = datetime.now(timezone.utc)
    parsed = failed = 0

    for raw in await db.raw_market_inputs.find({"extraction_status": "pending"}).to_list(500):
        parsed_data = await parse_message(db, raw.get("raw_text") or "")
        if not parsed_data["parseable"]:
            await db.raw_market_inputs.update_one(
                {"_id": raw["_id"]}, {"$set": {"extraction_status": "failed", "updated_at": started}}
            )
            failed += 1
            continue

        observation = MarketObservation(
            commodity_id=parsed_data["commodity_id"],
            market_name=parsed_data["market_name"] or "Unknown",
            state=parsed_data["state"],
            grade=parsed_data["grade"],
            observed_on=started.date().isoformat(),
            price=parsed_data["modal_price"],
            min_price=parsed_data["min_price"],
            max_price=parsed_data["max_price"],
            modal_price=parsed_data["modal_price"],
            arrivals=parsed_data["arrivals"],
            source_id=raw.get("source_id"),
            raw_input_id=str(raw["_id"]),
            validation_status="pending",
        ).to_mongo()
        observation["confidence"] = parsed_data["confidence"]
        observation["confidence_band"] = parsed_data["confidence_band"]
        observation["unmatched"] = parsed_data["unmatched"]
        await db.market_observations.insert_one(observation)
        await db.raw_market_inputs.update_one(
            {"_id": raw["_id"]}, {"$set": {"extraction_status": "extracted", "updated_at": started}}
        )
        parsed += 1

    finished = datetime.now(timezone.utc)
    await db.pipeline_runs.insert_one(
        {
            "started_at": started,
            "finished_at": finished,
            "duration_seconds": round((finished - started).total_seconds(), 1),
            "parsed": parsed,
            "failed": failed,
            "status": "completed",
            "triggered_by": admin.id,
        }
    )
    await _audit(db, admin.id, "pipeline_run", "pipeline", None, {"parsed": parsed, "failed": failed})
    return {"success": True, "parsed": parsed, "failed": failed}


@router.post("/ingestion/review")
async def review(payload: ReviewIn, admin: User = Depends(require_admin)):
    db = get_db()
    now = datetime.now(timezone.utc)
    status = "admin_approved" if payload.action == "approve" else "rejected"
    changed = 0
    blocked = 0
    for record_id in payload.ids[:200]:
        if payload.action == "approve":
            record = await db.market_observations.find_one({"_id": to_object_id(record_id)})
            # A record whose mandi could not be read must not be published as "Unknown".
            if record and (record.get("market_name") in (None, "", "Unknown")):
                blocked += 1
                continue
        result = await db.market_observations.update_one(
            {"_id": to_object_id(record_id), "validation_status": "pending"},
            {
                "$set": {
                    "validation_status": status,
                    "reviewed_by": admin.id,
                    "reviewer_note": payload.note,
                    "reviewed_at": now,
                    "updated_at": now,
                }
            },
        )
        changed += result.modified_count
    if changed == 0:
        raise HTTPException(
            status_code=422 if blocked else 404,
            detail="Mandi name could not be read — reject these or fix the source message"
            if blocked
            else "No pending records matched",
        )
    await _audit(db, admin.id, f"records_{payload.action}d", "market_observation", None, {"count": changed})
    return {"success": True, "updated": changed, "blocked": blocked, "status": status}


# --------------------------------------------------------------------------- other queues


class VerificationIn(BaseModel):
    action: Literal["verify", "reject", "publish"]
    note: Optional[str] = Field(default=None, max_length=200)


@router.get("/verifications")
async def verifications(
    status: str = Query(default="pending"),
    admin: User = Depends(require_admin),
):
    db = get_db()
    query = {} if status == "all" else {"verification_status": status}
    docs = await db.business_profiles.find(query).sort("created_at", -1).to_list(100)
    items = []
    for doc in docs:
        gst = doc.get("gst_number")
        items.append(
            {
                "id": str(doc["_id"]),
                "business_name": doc.get("business_name"),
                "city": doc.get("city"),
                "state": doc.get("state"),
                "business_types": doc.get("business_types", []),
                "verification_status": doc.get("verification_status"),
                "is_published": doc.get("is_published", False),
                "has_gst": bool(gst),
                # Even admins see the GSTIN partially masked in the queue list (PRD §77).
                "gst_masked": None if not gst else f"{gst[:2]}••••••{gst[-4:]}",
                "created_at": doc.get("created_at"),
            }
        )
    return {
        "items": items,
        "counts": {
            "pending": await db.business_profiles.count_documents({"verification_status": "pending"}),
            "verified": await db.business_profiles.count_documents({"verification_status": "verified"}),
            "rejected": await db.business_profiles.count_documents({"verification_status": "rejected"}),
        },
    }


@router.post("/verifications/{business_id}")
async def act_on_verification(
    business_id: str, payload: VerificationIn, admin: User = Depends(require_admin)
):
    db = get_db()
    business = await db.business_profiles.find_one({"_id": to_object_id(business_id)})
    if not business:
        raise HTTPException(status_code=404, detail="Business not found")

    now = datetime.now(timezone.utc)
    updates: dict = {"updated_at": now}
    if payload.action == "verify":
        if not business.get("gst_number"):
            raise HTTPException(status_code=422, detail="A GSTIN is required before verifying")
        updates.update({"verification_status": "verified", "is_published": True})
    elif payload.action == "reject":
        updates.update({"verification_status": "rejected", "is_published": False})
    else:
        updates["is_published"] = True

    await db.business_profiles.update_one({"_id": business["_id"]}, {"$set": updates})
    await db.verification_records.insert_one(
        {
            "business_id": business_id,
            "gst_number": business.get("gst_number"),
            "status": updates.get("verification_status", business.get("verification_status")),
            "reviewer_user_id": admin.id,
            "reviewer_note": payload.note,
            "reviewed_at": now,
            "created_at": now,
            "updated_at": now,
        }
    )
    await _audit(db, admin.id, f"business_{payload.action}", "business_profile", business_id, updates)
    return {"success": True, **{k: v for k, v in updates.items() if k != "updated_at"}}


@router.get("/subscriptions")
async def subscriptions(admin: User = Depends(require_admin)):
    db = get_db()
    docs = await db.subscriptions.find({}).sort("updated_at", -1).to_list(200)
    items = []
    for doc in docs:
        user = await db.users.find_one({"_id": to_object_id(doc["user_id"])})
        items.append(
            {
                "id": str(doc["_id"]),
                "user_name": (user or {}).get("name"),
                "mobile_masked": None
                if not user
                else f"{user['mobile'][:2]}••••••{user['mobile'][-2:]}",
                "plan": doc.get("plan"),
                "trial_status": doc.get("trial_status"),
                "expiry_date": doc.get("expiry_date"),
                "auto_renew": doc.get("auto_renew"),
            }
        )
    counts: dict[str, int] = {}
    for plan in ("free", "pro", "elite"):
        counts[plan] = await db.subscriptions.count_documents({"plan": plan})
    counts["trials"] = await db.subscriptions.count_documents({"trial_status": "active"})
    return {
        "items": items,
        "counts": counts,
        "revenue_note": "Revenue reporting starts once a payment gateway is connected.",
    }


@router.get("/logs")
async def logs(limit: int = Query(default=50, le=200), admin: User = Depends(require_admin)):
    db = get_db()
    docs = await db.admin_audit_logs.find({}).sort("created_at", -1).to_list(limit)
    items = []
    for log in docs:
        actor_id = log.get("admin_user_id")
        actor = None
        if ObjectId.is_valid(actor_id or ""):
            actor = await db.users.find_one({"_id": ObjectId(actor_id)})
        items.append(
            {
                "id": str(log["_id"]),
                "action": log["action"],
                "record_type": log.get("record_type"),
                "record_id": log.get("record_id"),
                "detail": log.get("new_value"),
                "actor": (actor or {}).get("name") or "System",
                "created_at": log.get("created_at"),
            }
        )
    return {"items": items}


async def _whatsapp_config() -> dict:
    """Credentials come from Admin → Integrations; env vars remain a fallback."""
    from app.core.config import settings

    config = await get_active_config(get_db(), "whatsapp") or {}
    return {
        "verify_token": config.get("verify_token") or settings.WHATSAPP_VERIFY_TOKEN,
        "app_secret": config.get("app_secret") or settings.WHATSAPP_APP_SECRET,
        "source": "admin panel" if config.get("verify_token") else "environment",
    }


@router.get("/webhook/status")
async def webhook_status(admin: User = Depends(require_admin)):
    db = get_db()
    config = await _whatsapp_config()
    received = await db.raw_market_inputs.count_documents({"via_webhook": True})
    return {
        "configured": bool(config["verify_token"]),
        "credentials_from": config["source"] if config["verify_token"] else None,
        "verify_endpoint": "/api/admin/webhook/whatsapp",
        "receive_endpoint": "/api/admin/webhook/whatsapp",
        "webhook_messages_received": received,
        "note": "The webhook is live. Add your verify token in Admin → Integrations → WhatsApp / Meta, "
        "point your Meta app at the endpoint, and messages start arriving. Until then, paste "
        "messages in from the ingestion screen — same parser, same review queue.",
    }


@router.get("/webhook/whatsapp")
async def verify_webhook(
    hub_mode: str = Query(default="", alias="hub.mode"),
    hub_challenge: str = Query(default="", alias="hub.challenge"),
    hub_verify_token: str = Query(default="", alias="hub.verify_token"),
):
    """Meta's subscription handshake. Works as soon as WHATSAPP_VERIFY_TOKEN is set."""
    from fastapi.responses import PlainTextResponse

    config = await _whatsapp_config()
    if not config["verify_token"]:
        raise HTTPException(
            status_code=503,
            detail="No WhatsApp verify token yet — add one in Admin → Integrations",
        )
    if hub_mode != "subscribe" or hub_verify_token != config["verify_token"]:
        raise HTTPException(status_code=403, detail="Verification failed")
    return PlainTextResponse(hub_challenge)


@router.post("/webhook/whatsapp")
async def receive_webhook(payload: dict):
    """Store inbound WhatsApp messages, then parse them through the same pipeline."""
    db = get_db()
    now = datetime.now(timezone.utc)
    stored = 0

    for entry in payload.get("entry", []) or []:
        for change in entry.get("changes", []) or []:
            value = change.get("value", {}) or {}
            group_name = (value.get("metadata") or {}).get("display_phone_number")
            source = await db.market_sources.find_one({"external_id": group_name}) if group_name else None
            for message in value.get("messages", []) or []:
                text = ((message.get("text") or {}).get("body") or "").strip()
                if not text:
                    continue
                doc = RawMarketInput(
                    source_id=str(source["_id"]) if source else None,
                    channel="whatsapp",
                    content_type="text",
                    raw_text=text,
                    received_at=now,
                ).to_mongo()
                doc["external_message_id"] = message.get("id")
                doc["via_webhook"] = True
                await db.raw_market_inputs.insert_one(doc)
                stored += 1

    if stored:
        await db.admin_audit_logs.insert_one(
            AdminAuditLog(
                admin_user_id="system",
                action="webhook_messages_received",
                record_type="raw_market_input",
                new_value={"count": stored},
            ).to_mongo()
        )
    return {"received": stored}


class SourceIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    external_id: Optional[str] = Field(default=None, max_length=80)
    commodity_coverage: list[str] = Field(default_factory=list)
    market_coverage: list[str] = Field(default_factory=list)


@router.get("/sources")
async def list_sources(admin: User = Depends(require_admin)):
    db = get_db()
    items = []
    async for source in db.market_sources.find({}).sort("name", 1):
        source_id = str(source["_id"])
        items.append(
            {
                "id": source_id,
                "name": source["name"],
                "external_id": source.get("external_id"),
                "source_type": source.get("source_type"),
                "is_active": source.get("is_active", True),
                "commodity_coverage": source.get("commodity_coverage", []),
                "market_coverage": source.get("market_coverage", []),
                "messages": await db.raw_market_inputs.count_documents({"source_id": source_id}),
            }
        )
    return {"items": items}


@router.post("/sources")
async def create_source(payload: SourceIn, admin: User = Depends(require_admin)):
    db = get_db()
    if await db.market_sources.find_one({"name": payload.name}):
        raise HTTPException(status_code=409, detail="A source with that name already exists")
    doc = MarketSource(
        name=payload.name,
        source_type="whatsapp_report",
        external_id=payload.external_id,
        commodity_coverage=payload.commodity_coverage,
        market_coverage=payload.market_coverage,
        is_active=True,
    ).to_mongo()
    result = await db.market_sources.insert_one(doc)
    await _audit(db, admin.id, "source_added", "market_source", str(result.inserted_id), {"name": payload.name})
    return {"success": True, "id": str(result.inserted_id)}


@router.patch("/sources/{source_id}")
async def toggle_source(source_id: str, active: bool, admin: User = Depends(require_admin)):
    db = get_db()
    result = await db.market_sources.update_one(
        {"_id": to_object_id(source_id)},
        {"$set": {"is_active": active, "updated_at": datetime.now(timezone.utc)}},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Source not found")
    await _audit(db, admin.id, "source_paused" if not active else "source_resumed", "market_source", source_id)
    return {"success": True, "is_active": active}


@router.get("/reports/weekly")
async def weekly_report(weeks_back: int = Query(default=0, ge=0, le=12), admin: User = Depends(require_admin)):
    """Week-on-week admin report built only from recorded activity."""
    db = get_db()
    end = datetime.now(timezone.utc) - timedelta(days=7 * weeks_back)
    start = end - timedelta(days=7)
    prev_start = start - timedelta(days=7)

    async def counts(frm: datetime, to: datetime) -> dict:
        window = {"$gte": frm, "$lt": to}
        approved = await db.market_observations.count_documents(
            {"validation_status": "admin_approved", "reviewed_at": window}
        )
        rejected = await db.market_observations.count_documents(
            {"validation_status": "rejected", "reviewed_at": window}
        )
        return {
            "messages": await db.raw_market_inputs.count_documents({"received_at": window}),
            "parsed": await db.market_observations.count_documents({"created_at": window}),
            "approved": approved,
            "rejected": rejected,
            "verified_businesses": await db.verification_records.count_documents(
                {"status": "verified", "reviewed_at": window}
            ),
            "new_users": await db.users.count_documents({"created_at": window}),
            "new_alerts": await db.price_alerts.count_documents({"created_at": window}),
        }

    this_week = await counts(start, end)
    last_week = await counts(prev_start, start)

    groups = []
    async for source in db.market_sources.find({"source_type": "whatsapp_report"}):
        source_id = str(source["_id"])
        received = await db.raw_market_inputs.count_documents(
            {"source_id": source_id, "received_at": {"$gte": start, "$lt": end}}
        )
        usable = await db.raw_market_inputs.count_documents(
            {"source_id": source_id, "received_at": {"$gte": start, "$lt": end}, "extraction_status": "extracted"}
        )
        groups.append(
            {
                "name": source["name"],
                "messages": received,
                "usable": usable,
                "usable_pct": round(usable / received * 100) if received else None,
                "is_active": source.get("is_active", True),
            }
        )
    groups.sort(key=lambda g: -g["messages"])

    plans = {plan: await db.subscriptions.count_documents({"plan": plan}) for plan in ("free", "pro", "elite")}
    plans["trials"] = await db.subscriptions.count_documents({"trial_status": "active"})

    def delta(key: str) -> Optional[float]:
        before = last_week[key]
        return None if not before else round((this_week[key] - before) / before * 100, 1)

    return {
        "period": {"from": start.date().isoformat(), "to": end.date().isoformat()},
        "this_week": this_week,
        "last_week": last_week,
        "change_pct": {key: delta(key) for key in this_week},
        "groups": groups,
        "plans": plans,
        "revenue_note": "Revenue reporting starts once a payment gateway is connected.",
    }


class CommodityPhotoIn(BaseModel):
    photo_url: Optional[str] = Field(default=None, max_length=500)


@router.get("/commodities")
async def admin_commodities(admin: User = Depends(require_admin)):
    db = get_db()
    items = []
    async for commodity in db.commodities.find({}).sort("name", 1):
        items.append(
            {
                "id": str(commodity["_id"]),
                "name": commodity["name"],
                "slug": commodity["slug"],
                "category": commodity.get("category"),
                "photo_url": commodity.get("photo_url"),
                "has_photo": bool(commodity.get("photo_url")),
            }
        )
    return {
        "items": items,
        "note": "Screens read photo_url from this record — no image is hardcoded in the app, so "
        "replacing a photo here updates the whole app. Upload a photograph, or point at a hosted image.",
    }


@router.post("/commodities/{commodity_id}/photo/upload")
async def upload_commodity_photo(
    commodity_id: str,
    file: UploadFile = File(...),
    admin: User = Depends(require_admin),
):
    """Upload a real commodity photograph. Stored in object storage, served via /api/media."""
    db = get_db()
    commodity = await db.commodities.find_one({"_id": to_object_id(commodity_id)})
    if not commodity:
        raise HTTPException(status_code=404, detail="Commodity not found")

    content_type = (file.content_type or "").lower()
    if content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(status_code=422, detail="Upload a JPEG, PNG or WebP photograph")
    data = await file.read()
    if not data:
        raise HTTPException(status_code=422, detail="The file was empty")
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Photographs must be under 5 MB")

    extension = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}[content_type]
    path = commodity_photo_path(commodity_id, f"{uuid4().hex}.{extension}")
    try:
        await run_in_threadpool(put_object, path, data, content_type)
    except StorageError as error:
        raise HTTPException(status_code=502, detail=str(error))

    photo_url = f"/api/media/{path}"
    await db.commodities.update_one(
        {"_id": to_object_id(commodity_id)},
        {"$set": {"photo_url": photo_url, "updated_at": datetime.now(timezone.utc)}},
    )
    await _audit(db, admin.id, "commodity_photo_uploaded", "commodity", commodity_id, {"photo_url": photo_url})
    return {"success": True, "photo_url": photo_url}


@router.patch("/commodities/{commodity_id}/photo")
async def set_commodity_photo(
    commodity_id: str, payload: CommodityPhotoIn, admin: User = Depends(require_admin)
):
    db = get_db()
    url = (payload.photo_url or "").strip() or None
    if url and not (url.startswith("https://") or url.startswith("/api/media/")):
        raise HTTPException(status_code=422, detail="Photo URL must start with https://")
    result = await db.commodities.update_one(
        {"_id": to_object_id(commodity_id)},
        {"$set": {"photo_url": url, "updated_at": datetime.now(timezone.utc)}},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Commodity not found")
    await _audit(db, admin.id, "commodity_photo_set", "commodity", commodity_id, {"photo_url": url})
    return {"success": True, "photo_url": url}


@router.get("/messages/recent")
async def recent_messages(limit: int = Query(default=20, le=100), admin: User = Depends(require_admin)):
    db = get_db()
    docs = await db.raw_market_inputs.find({}).sort("received_at", -1).to_list(limit)
    out = []
    for doc in docs:
        source = await db.market_sources.find_one({"_id": to_object_id(doc["source_id"])}) if doc.get("source_id") else None
        out.append(
            {
                "id": str(doc["_id"]),
                "source_name": (source or {}).get("name"),
                "raw_text": doc.get("raw_text"),
                "status": doc.get("extraction_status"),
                "received_at": doc.get("received_at"),
            }
        )
    return {"items": out}


@router.get("/market-prices")
async def market_prices(
    status: str = Query(default="admin_approved"),
    limit: int = Query(default=50, le=200),
    admin: User = Depends(require_admin),
):
    db = get_db()
    query = {} if status == "all" else {"validation_status": status}
    docs = await db.market_observations.find(query).sort("created_at", -1).to_list(limit)
    items = []
    for doc in docs:
        commodity = await db.commodities.find_one({"_id": to_object_id(doc["commodity_id"])}) if doc.get("commodity_id") else None
        items.append(
            {
                "id": str(doc["_id"]),
                "commodity_name": (commodity or {}).get("name"),
                "market_name": doc.get("market_name"),
                "state": doc.get("state"),
                "grade": doc.get("grade"),
                "observed_on": doc.get("observed_on"),
                "modal_price": doc.get("modal_price"),
                "arrivals": doc.get("arrivals"),
                "validation_status": doc.get("validation_status"),
            }
        )
    return {"items": items, "since": (datetime.now(timezone.utc) - timedelta(days=30)).date().isoformat()}
