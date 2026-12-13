"""Admin panel API — WhatsApp ingestion review, verification queue, subscriptions, logs.

Pipeline: collect (raw message) → parse → review → approve → publish.
Nothing reaches the trader-facing market until an admin approves it (PRD §63-§67, §81).
"""

import re
from datetime import datetime, timedelta, timezone
from typing import Literal, Optional
from uuid import uuid4

from bson import ObjectId
from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile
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
        "arrivals": None, "arrivals_unit": None, "matched_fields": [], "unmatched": [],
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
        result["arrivals_unit"] = "bags"  # the three words this looks for all name a sack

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
    pending = await db.market_observations.count_documents({"validation_status": {"$in": ["pending", "flagged"]}})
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
    query: dict = {"validation_status": {"$in": ["pending", "flagged"]}}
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
        .limit(page_size)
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
                "arrivals_unit": doc.get("arrivals_unit"),
                "unit": "Quintal",
                "confidence": doc.get("confidence"),
                "confidence_band": doc.get("confidence_band"),
                "raw_text": (raw or {}).get("raw_text") or doc.get("source_text"),
                "unmatched": doc.get("unmatched", []),
                "review_status": doc.get("validation_status"),
                "review_reason": doc.get("review_reason"),
                "reference_price": doc.get("reference_price"),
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
        if parsed_data.get("arrivals_unit"):
            observation["arrivals_unit"] = parsed_data["arrivals_unit"]
        observation["confidence"] = parsed_data["confidence"]
        observation["confidence_band"] = parsed_data["confidence_band"]
        observation["unmatched"] = parsed_data["unmatched"]
        await db.market_observations.insert_one(observation)
        await db.raw_market_inputs.update_one(
            {"_id": raw["_id"]}, {"$set": {"extraction_status": "extracted", "updated_at": started}}
        )
        parsed += 1

    from app.api.admin_ingest import auto_review_pending

    auto = await auto_review_pending(admin)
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
    return {"success": True, "parsed": parsed, "failed": failed, "auto": auto}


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
            # Rejecting also pulls an already-published price back out ("stop this one").
            {"_id": to_object_id(record_id), "validation_status": {"$in": ["pending", "flagged"] + (
                ["auto_validated", "admin_approved"] if payload.action != "approve" else [])}},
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


@router.get("/requests")
async def trade_requests(status: str = Query(default="open"), admin: User = Depends(require_admin)):
    db = get_db()
    query = {} if status == "all" else {"status": status}
    docs = await db.help_requests.find(query).sort("created_at", -1).to_list(200)
    items = []
    for doc in docs:
        owner = await db.users.find_one({"_id": to_object_id(doc["user_id"])}) if doc.get("user_id") else None
        items.append(
            {
                "id": str(doc["_id"]),
                "text": doc.get("raw_text"),
                "status": doc.get("status"),
                "details": doc.get("structured") or {},
                "user_name": (owner or {}).get("name"),
                "created_at": doc.get("created_at"),
            }
        )
    return {"items": items}


class RequestStatusIn(BaseModel):
    status: Literal["open", "in_progress", "closed"]


@router.patch("/requests/{request_id}")
async def update_trade_request(request_id: str, payload: RequestStatusIn, admin: User = Depends(require_admin)):
    db = get_db()
    res = await db.help_requests.update_one({"_id": to_object_id(request_id)}, {"$set": {"status": payload.status}})
    if not res.matched_count:
        raise HTTPException(status_code=404, detail="Request not found")
    await _audit(db, admin.id, "request_status", "help_request", request_id, {"status": payload.status})
    return {"success": True}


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
                # Blank for a business abroad, where the country locates it instead.
                "country": doc.get("country") or "India",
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
    for plan in ("free", "pro"):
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
    ready = bool(config["verify_token"] and config["app_secret"])
    missing = [label for label, key in (("verify token", "verify_token"), ("app secret", "app_secret")) if not config[key]]
    return {
        "configured": ready,
        "credentials_from": config["source"] if config["verify_token"] else None,
        "verify_endpoint": "/api/admin/webhook/whatsapp",
        "receive_endpoint": "/api/admin/webhook/whatsapp",
        "webhook_messages_received": received,
        "missing": missing,
        "note": (
            "Ready. Meta-signed messages from your groups go through the same parser and review queue."
            if ready
            else "Not receiving yet — add the "
            + " and ".join(missing)
            + " in Admin → Integrations → WhatsApp / Meta. Until then, use Chat import or paste messages "
            "on the ingestion screen."
        ),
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
async def receive_webhook(request: Request):
    """Store inbound WhatsApp messages, then parse them through the same pipeline.

    Every delivery must carry Meta's X-Hub-Signature-256 over the raw body,
    signed with the app secret. Without a secret configured the endpoint
    refuses everything — otherwise anyone could post prices into the queue."""
    import hashlib
    import hmac
    import json as _json

    config = await _whatsapp_config()
    secret = config.get("app_secret") or ""
    if not secret:
        raise HTTPException(
            status_code=503,
            detail="WhatsApp app secret not set — add it in Admin → Integrations",
        )
    body = await request.body()
    expected = "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    given = request.headers.get("x-hub-signature-256", "")
    if not hmac.compare_digest(expected, given):
        raise HTTPException(status_code=403, detail="Bad signature")
    try:
        payload = _json.loads(body or b"{}")
    except ValueError:
        raise HTTPException(status_code=400, detail="Body is not JSON")
    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Body is not a JSON object")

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

    plans = {plan: await db.subscriptions.count_documents({"plan": plan}) for plan in ("free", "pro")}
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
                "arrivals_unit": doc.get("arrivals_unit"),
                "validation_status": doc.get("validation_status"),
            }
        )
    return {"items": items, "since": (datetime.now(timezone.utc) - timedelta(days=30)).date().isoformat()}



# ------------------------------------------------------ businesses / traders (PRD §17-§21)
# Super-admin directory management: add a business by hand or bulk-import a spreadsheet.
# Admin-created records are Pending/Unclaimed and only reach Connect via the existing
# verification/publish queue. A real owner can later claim the record by onboarding with
# the same mobile number.
import csv as _csv
import io as _io
import unicodedata

from app.services.pipeline import find_commodity

from fastapi import Response

from app.api.reference import (
    BUSINESS_TYPES as _REF_TYPES,
    STATE_ALIASES as _REF_STATE_ALIASES,
    STATES as _REF_STATES,
)
from app.models.entities import (
    AdminBusinessIn,
    BulkImportCommitIn,
    BusinessContact,
    BusinessProfile,
    VerificationRecord,
)

_TYPE_KEYS = {t["key"] for t in _REF_TYPES}
_TYPE_LABEL_TO_KEY = {t["label"].lower(): t["key"] for t in _REF_TYPES}
_STATE_LOOKUP = {s.lower(): s for s in _REF_STATES} | _REF_STATE_ALIASES

_IMPORT_COLUMNS = [
    ("business_name", "Business Name", True),
    ("contact_name", "Contact/Owner Name", False),
    ("mobile", "Mobile", False),
    ("state", "State", True),
    ("city", "City", True),
    ("business_types", "Business Type(s)", True),
    ("commodities", "Commodities Dealt", False),
    ("gst_number", "GSTIN", False),
    ("source_reference", "Source/Reference", False),
    ("status", "Status", False),
]

#: Headings other directories export, mapped onto our own. Khoj's exports name the
#: business "Company", its trades "Type" and its numbers "Contacts (phone & name)",
#: so without these every row of a 13,000-row export is refused for having no name.
_IMPORT_ALIASES = {
    "business_name": ("company", "company name", "firm", "firm name", "name", "trader"),
    "contact_name": ("contact person", "contact", "owner", "proprietor", "person"),
    "mobile": ("contacts (phone & name)", "contacts", "phone", "phone number", "mobile number",
               "contact number", "whatsapp"),
    "state": ("state/ut", "state / ut"),
    "city": ("town", "city/town", "district", "place"),
    "business_types": ("type", "types", "business type", "category", "warehouse type"),
    "commodities": ("registered commodities", "commodities", "commodity", "deals in", "products"),
    "gst_number": ("gst", "gstin number", "gst no", "gst number"),
    "source_reference": ("source", "reference", "description"),
    "country": ("country",),
    "address": ("address",),
    "email": ("email", "e-mail", "email id"),
    "pincode": ("pincode", "pin code", "pin", "postal code"),
}

#: A warehouse export names the kind of store rather than a trade.
_WAREHOUSE_TYPES = ("warehouse (non-cold)", "cold storage", "cold storage + warehouse",
                    "warehouse", "godown", "cold store")


async def require_super_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "super_admin":
        raise HTTPException(status_code=403, detail="Super admin access required")
    return user


def _biz_initials(name: str) -> str:
    parts = [p for p in (name or "").strip().split() if p]
    if not parts:
        return "MV"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[1][0]).upper()


def _as_indian_mobile(digits: str) -> str | None:
    """A run of digits as a ten-digit Indian mobile, or None if it is not one."""
    if digits.startswith("0") and len(digits) == 11:
        digits = digits[1:]
    if digits.startswith("91") and len(digits) == 12:
        digits = digits[2:]
    return digits if len(digits) == 10 and digits[0] in "6789" else None


def _norm_mobile(raw: str | None) -> str | None:
    """One Indian ten-digit mobile, or None.

    A cell can hold several numbers and a name. Keeping only the last ten digits of
    the whole cell spliced two numbers into a third that belongs to nobody, and cut
    a +971 or +255 number down to a fake Indian one, so the cell is split first and
    anything that is not an Indian mobile is left alone.
    """
    if not raw:
        return None
    for digits in _contacts_from_cell(str(raw))[0]:
        mobile = _as_indian_mobile(digits)
        if mobile:
            return mobile
    return None


def _foreign_number(raw: str | None) -> str | None:
    """The number as written, for a business this app cannot store as an Indian mobile."""
    numbers = _contacts_from_cell(str(raw or ""))[0]
    return numbers[0] if numbers else None


def _split_multi(raw: str | None) -> list[str]:
    if not raw:
        return []
    parts = re.split(r"[,|;/]+", str(raw))
    return [p.strip() for p in parts if p.strip()]


#: Zero-width marks and the like, which these exports carry in front of a name
#: ("\u200c Vyankatesh Trading Company") and which would sort and de-duplicate wrongly.
_INVISIBLE = re.compile(r"[\u200b-\u200f\u202a-\u202e\u2060\ufeff\xad]")


def _tidy(value: object) -> str:
    """Trim a cell: drop invisible marks, collapse newlines and runs of spaces."""
    text = _INVISIBLE.sub("", "" if value is None else str(value))
    return re.sub(r"\s+", " ", text).strip()


def _fold(value: str) -> str:
    """A name or town reduced to letters and digits, for matching and de-duplicating.

    Emoji in a city ("Tanzania🇹🇿") and accents ("Lome" / "Lomé") would otherwise read
    as two different places and let the same business in twice.
    """
    folded = unicodedata.normalize("NFKD", _tidy(value).casefold())
    latin = re.sub(r"[^a-z0-9 ]", "", folded).strip()
    if latin:
        return latin
    # A name written in Devanagari has no Latin letters at all. Returning "" would make
    # every Hindi-named firm in one town share a key and look like the same business, so
    # the name is kept as it is, with marks and punctuation removed.
    return re.sub(r"[\s\u0964\u0965.,'\"()\[\]/-]+", " ", folded).strip()


def _clean_row(raw: dict) -> dict:
    """Map an arbitrary header row to our canonical keys, trimming values."""
    lowered = {_tidy(k).lower(): _tidy(v) for k, v in raw.items()}
    out: dict = {}
    for key, label, _req in _IMPORT_COLUMNS:
        value = lowered.get(key) or lowered.get(label.lower()) or ""
        if not value:
            value = next((lowered[a] for a in _IMPORT_ALIASES.get(key, ()) if lowered.get(a)), "")
        out[key] = value
    for extra in ("country", "address", "email", "pincode"):
        out[extra] = next((lowered[a] for a in _IMPORT_ALIASES[extra] if lowered.get(a)), "")
    # A warehouse export says what kind of store it is instead of what the firm trades.
    if _tidy(out["business_types"]).lower() in _WAREHOUSE_TYPES:
        out["business_types"] = "Warehouse"
    return out


#: "+91 99815 07687; +91 94251 45876 (Ramesh)" — several numbers in one cell, sometimes
#: with the person's name in brackets. Joining the digits made one invented number.
def _contacts_from_cell(cell: str) -> tuple[list[str], str | None]:
    """Every number in a contacts cell, plus the first name written beside one."""
    numbers: list[str] = []
    name: str | None = None
    for part in re.split(r"[;,/|\n]+", cell or ""):
        part = part.strip()
        if not part:
            continue
        if name is None:
            inside = re.search(r"\(([^)]{2,60})\)", part)
            if inside and not re.fullmatch(r"[\d\s+-]+", inside.group(1)):
                name = re.sub(r"^(mr|mrs|ms|shri|smt|dr)\.?\s+", "", inside.group(1).strip(), flags=re.I)
        digits = re.sub(r"\D", "", re.sub(r"\([^)]*\)", " ", part))
        if digits:
            numbers.append(digits)
    return numbers, name or None


def _validate_row(clean: dict, city_states: dict[str, str] | None = None) -> tuple[dict, list[str]]:
    """One import row checked and normalised. `city_states` fills a blank state.

    Directory exports leave the state out for a few hundred rows in thirteen thousand.
    Rather than refuse them, the state is taken from the same town's other rows in the
    same file, which is evidence from the file itself rather than a guess.
    """
    errors: list[str] = []

    business_name = _tidy(clean.get("business_name"))
    if not business_name:
        errors.append("Business Name is required")

    country = _tidy(clean.get("country")) or _country_from_tags(clean.get("commodities")) or "India"
    indian = country.lower() in ("india", "bharat", "in")

    state_raw = _tidy(clean.get("state"))
    state = _STATE_LOOKUP.get(state_raw.lower())
    state_filled_from = None
    if not state_raw and indian and city_states:
        guess = city_states.get(_fold(clean.get("city", "")))
        if guess:
            state, state_filled_from = guess, "the same town's other rows in this file"
    if not indian:
        state = state or state_raw or ""      # a business abroad has no Indian state
    elif not state_raw and not state:
        errors.append("State is required — this row left it blank and no other row names this town")
    elif state_raw and not state:
        errors.append(f"Unknown state '{state_raw}'")

    city = _tidy(clean.get("city"))
    if not city:
        errors.append("City is required")

    type_tokens = _split_multi(clean.get("business_types"))
    type_keys: list[str] = []
    for tok in type_tokens:
        key = _tidy(tok).lower()
        if key in _TYPE_KEYS:
            type_keys.append(key)
        elif key in _TYPE_LABEL_TO_KEY:
            type_keys.append(_TYPE_LABEL_TO_KEY[key])
        elif key in _WAREHOUSE_TYPES:
            type_keys.append("warehouse")
        else:
            errors.append(f"Unknown business type '{tok}'")
    # A firm abroad reaches an Indian trader as a buyer or a seller across the border, so
    # one with neither tag (or no type at all) is listed as importer and exporter.
    if not indian and not {"importer", "exporter"} & set(type_keys) and not any(
        "business type" in e.lower() for e in errors
    ):
        type_keys += ["importer", "exporter"]
    # A directory row that gives no type at all is taken to be a trader, the commonest
    # kind. A type that IS written but not recognised is still refused above.
    if not type_tokens and not type_keys:
        type_keys = ["trader"]
    if not type_keys and not any("business type" in e.lower() for e in errors):
        errors.append("At least one valid Business Type is required")

    raw_contacts = _tidy(clean.get("mobile"))
    mobile = _norm_mobile(raw_contacts)
    other_number = None
    if raw_contacts and not mobile:
        # A number this app cannot dial as an Indian mobile is kept as written rather
        # than trimmed into a ten-digit number that belongs to somebody else.
        other_number = _foreign_number(raw_contacts)
        if not other_number:
            errors.append("Mobile is not a valid number")
    numbers, cell_name = _contacts_from_cell(raw_contacts)

    parsed = {
        "business_name": business_name,
        "contact_name": _tidy(clean.get("contact_name")) or cell_name,
        "mobile": mobile,
        "other_number": other_number,
        "extra_numbers": [
            n for n in dict.fromkeys(_as_indian_mobile(n) or n for n in numbers)
            if n != mobile and n != other_number
        ][:5],
        "state": state or "",
        "state_filled_from": state_filled_from,
        "country": country,
        "city": city,
        "address": _tidy(clean.get("address")) or None,
        "email": _tidy(clean.get("email")) or None,
        "business_types": list(dict.fromkeys(type_keys)),
        "commodities": _trade_tags(clean.get("commodities")),
        "gst_number": _tidy(clean.get("gst_number")) or None,
        "source_reference": _tidy(clean.get("source_reference")) or None,
    }
    return parsed, errors


#: Khoj tags a business abroad in its commodities column ("foreign togo, foreign and
#: iec, sesame") and leaves the State and Country cells empty in its all-companies
#: export. The tag is the file's own word on where the firm is, so it is read rather
#: than the row being refused for a missing Indian state.
_FOREIGN_TAG = re.compile(r"\bforeign\s+(?!and\b)([a-z][a-z ]{2,40}?)\s*(?:,|$)", re.I)
#: Khoj's own bookkeeping tags, which are not commodities and would otherwise be
#: reported to the admin as commodity names this app does not know.
_NOT_A_COMMODITY = re.compile(r"^(foreign\b.*|.*\band iec$|nonsearchable.*|iec)$", re.I)


def _country_from_tags(commodities: str | None) -> str | None:
    found = _FOREIGN_TAG.search(commodities or "")
    return found.group(1).strip().title() if found else None


def _trade_tags(commodities: str | None) -> str | None:
    """The commodities column with the directory's own tags taken out."""
    kept = [t for t in _split_multi(commodities) if not _NOT_A_COMMODITY.match(t.strip())]
    return ", ".join(kept) or None


def _city_state_map(rows: list[dict]) -> dict[str, str]:
    """town -> state, learned from the rows of this file that do name a state.

    Only where the town's rows agree: a name two states share (Tiruppur in both Tamil
    Nadu and Kerala) is left out rather than guessed at.
    """
    tally: dict[str, dict[str, int]] = {}
    for clean in rows:
        state = _STATE_LOOKUP.get(_tidy(clean.get("state")).lower())
        town = _fold(clean.get("city", ""))
        if state and town:
            counts = tally.setdefault(town, {})
            counts[state] = counts.get(state, 0) + 1
    out = {}
    for town, states in tally.items():
        total = sum(states.values())
        best, count = max(states.items(), key=lambda kv: kv[1])
        if count / total >= 0.9:
            out[town] = best
    return out


def _match_key(business_name: str, city: str) -> str:
    """The name and town a listing is recognised by, with spelling noise removed.

    Stored on the profile so an import can ask "is this already listed?" through an
    index. The same question used to be a case-insensitive regular expression over
    every listing, once per row, which on a 13,000-row file meant scanning the
    collection 13,000 times.
    """
    return f"{_fold(business_name)}|{_fold(city)}"


async def _duplicate_reason(db, parsed: dict) -> str | None:
    if parsed.get("mobile"):
        if await db.business_profiles.find_one({"primary_contact_mobile": parsed["mobile"]}):
            return "A business with this mobile already exists"
    key = _match_key(parsed["business_name"], parsed.get("city", ""))
    if await db.business_profiles.find_one({"match_key": key}):
        return "A business with the same name and city already exists"
    # Listings created before the key existed are still matched the slow way.
    existing = await db.business_profiles.find_one(
        {
            "match_key": {"$exists": False},
            "business_name": {"$regex": f"^{re.escape(parsed['business_name'])}$", "$options": "i"},
            "city": {"$regex": f"^{re.escape(parsed['city'])}$", "$options": "i"},
        }
    )
    if existing:
        return "A business with the same name and city already exists"
    return None


#: Trade words a directory glues onto a commodity name ("toordaal", "pigeonpeaswhole").
_COMMODITY_FORMS = ("daal", "dal", "whole", "split", "mogar", "seeds", "seed",
                    "kernels", "oilcake", "cake", "husk")

#: English trade names for commodities the catalogue holds under their mandi names.
#: Each one is rewritten to a word the commodity alias table already knows, never to a
#: slug: slugs change, and a mapping straight to one silently matches nothing when it
#: does. Kept out of the chat parser's own table, which reads price messages, because
#: "green" or "lentils" on a rate line is too loose to key a price off.
_COMMODITY_TRADE_NAMES = {
    "chickpeas": "chana", "desi chickpeas": "chana", "desichickpeas": "chana",
    "desichana": "chana", "kabuli chickpeas": "kabuli chana",
    "pigeon peas": "arhar", "pigeonpeas": "arhar", "pigeon pea": "arhar",
    "red lentils": "masoor", "lentils": "masoor",
    "black lentils": "urad", "green gram": "moong", "black gram": "urad",
    "brown eyed beans": "cowpea", "browneyedbeans": "cowpea",
    "black eyed beans": "cowpea", "blackeyedbeans": "cowpea", "cowpeas": "cowpea",
    "green peas": "green peas", "greenpeas": "green peas",
    "yellow peas": "yellow peas", "yellowpeas": "yellow peas",
    "chickpea": "chana",
}


def _commodity_slug_for(token: str) -> str | None:
    """A directory's word for a commodity as one of our slugs, or None.

    A directory names its products more finely than this app does — "toorwhole" and
    "toorsplit" are both toor here — and spells them run together. Matching only an
    exact name or slug recognised about a fifth of what these exports list.
    """
    text = _tidy(token).lower()
    if not text:
        return None
    found = find_commodity(_COMMODITY_TRADE_NAMES.get(text, text))
    if found:
        return found
    for form in _COMMODITY_FORMS:
        if text.endswith(form) and len(text) > len(form) + 2:
            stem = text[: -len(form)].strip()
            found = find_commodity(_COMMODITY_TRADE_NAMES.get(stem, stem))
            if found:
                return found
    spaced = re.sub(r"(?<=[a-z])(?=(?:" + "|".join(_COMMODITY_FORMS) + r")$)", " ", text)
    return find_commodity(spaced)


async def _resolve_commodities(db, commodities_raw: str | None) -> tuple[list[str], list[str]]:
    """Return (matched_commodity_ids, unmatched_names).

    The catalogue is read once. This used to be a database query per token, which on a
    13,000-row import with a dozen commodities each meant 200,000 queries.
    """
    tokens = _split_multi(commodities_raw)
    if not tokens:
        return [], []
    by_slug = {
        doc["slug"]: str(doc["_id"])
        async for doc in db.commodities.find({}, {"slug": 1, "name": 1, "name_hi": 1})
    }
    by_name = {}
    async for doc in db.commodities.find({}, {"slug": 1, "name": 1, "name_hi": 1}):
        by_name[(doc.get("name") or "").lower()] = str(doc["_id"])
        if doc.get("name_hi"):
            by_name[doc["name_hi"]] = str(doc["_id"])

    matched: list[str] = []
    unmatched: list[str] = []
    for tok in tokens:
        slug = _commodity_slug_for(tok)
        found = by_slug.get(slug) if slug else None
        if not found:
            found = by_name.get(_tidy(tok).lower()) or by_name.get(_tidy(tok))
        if found:
            matched.append(found)
        else:
            unmatched.append(tok)
    return list(dict.fromkeys(matched)), unmatched


async def _insert_business(db, admin_id: str, parsed: dict) -> str:
    now = datetime.now(timezone.utc)
    profile = BusinessProfile(
        owner_user_id=None,
        source_reference=parsed.get("source_reference"),
        business_name=parsed["business_name"],
        business_types=parsed.get("business_types", []),
        city=parsed["city"],
        state=parsed.get("state") or "",
        country=parsed.get("country") or "India",
        address=parsed.get("address"),
        primary_contact_name=parsed.get("contact_name"),
        primary_contact_mobile=parsed.get("mobile") or "",
        gst_number=parsed.get("gst_number"),
        verification_status="pending",
        is_published=False,
        initials=_biz_initials(parsed["business_name"]),
    )
    doc = profile.to_mongo()
    doc["match_key"] = _match_key(parsed["business_name"], parsed.get("city", ""))
    result = await db.business_profiles.insert_one(doc)
    business_id = str(result.inserted_id)

    if parsed.get("mobile"):
        await db.business_contacts.insert_one(
            BusinessContact(
                business_id=business_id,
                contact_name=parsed.get("contact_name"),
                contact_type="primary",
                mobile=parsed["mobile"],
            ).to_mongo()
        )
    # A directory cell often holds two or three numbers for the same firm. They are kept
    # as further contacts instead of being thrown away or merged into one wrong number.
    for number in (parsed.get("extra_numbers") or []):
        await db.business_contacts.insert_one(
            BusinessContact(
                business_id=business_id, contact_type="secondary", mobile=number
            ).to_mongo()
        )
    if parsed.get("other_number") and not parsed.get("mobile"):
        await db.business_profiles.update_one(
            {"_id": result.inserted_id},
            {"$set": {"contact_number_as_written": parsed["other_number"]}},
        )
    if parsed.get("email"):
        await db.business_profiles.update_one(
            {"_id": result.inserted_id}, {"$set": {"email": parsed["email"]}}
        )
    await db.verification_records.insert_one(
        VerificationRecord(business_id=business_id, status="pending").to_mongo()
    )

    matched, _ = await _resolve_commodities(db, parsed.get("commodities"))
    for cid in matched:
        await db.business_commodities.insert_one(
            {"business_id": business_id, "commodity_id": cid, "created_at": now, "updated_at": now}
        )
    return business_id


@router.get("/businesses")
async def list_businesses(
    status: str = Query(default="all"),
    q: str | None = Query(default=None),
    limit: int = Query(default=100, le=300),
    admin: User = Depends(require_super_admin),
):
    db = get_db()
    query: dict = {}
    if status == "unclaimed":
        query["owner_user_id"] = None
    elif status == "claimed":
        query["owner_user_id"] = {"$ne": None}
    elif status in {"pending", "verified", "rejected"}:
        query["verification_status"] = status
    if q and q.strip():
        query["$or"] = [
            {"business_name": {"$regex": re.escape(q.strip()), "$options": "i"}},
            {"city": {"$regex": re.escape(q.strip()), "$options": "i"}},
            {"state": {"$regex": re.escape(q.strip()), "$options": "i"}},
        ]
    docs = await db.business_profiles.find(query).sort("created_at", -1).to_list(limit)
    items = []
    for doc in docs:
        items.append(
            {
                "id": str(doc["_id"]),
                "business_name": doc.get("business_name"),
                "contact_name": doc.get("primary_contact_name"),
                "city": doc.get("city"),
                "state": doc.get("state"),
                # Blank for a business abroad, where the country locates it instead.
                "country": doc.get("country") or "India",
                "business_types": doc.get("business_types", []),
                "verification_status": doc.get("verification_status"),
                "is_published": doc.get("is_published", False),
                "claimed": doc.get("owner_user_id") is not None,
                "source_reference": doc.get("source_reference"),
                "created_at": doc.get("created_at"),
            }
        )
    return {
        "items": items,
        "counts": {
            "total": await db.business_profiles.count_documents({}),
            "unclaimed": await db.business_profiles.count_documents({"owner_user_id": None}),
            "pending": await db.business_profiles.count_documents({"verification_status": "pending"}),
            "published": await db.business_profiles.count_documents({"is_published": True}),
        },
    }


@router.post("/businesses")
async def create_business(payload: AdminBusinessIn, admin: User = Depends(require_super_admin)):
    db = get_db()
    clean = {
        "business_name": payload.business_name or "",
        "contact_name": payload.contact_name or "",
        "mobile": payload.mobile or "",
        "state": payload.state or "",
        "city": payload.city or "",
        "business_types": ", ".join(payload.business_types or []),
        "commodities": payload.commodities or "",
        "gst_number": payload.gst_number or "",
        "source_reference": payload.source_reference or "",
    }
    parsed, errors = _validate_row(clean)
    if errors:
        raise HTTPException(status_code=422, detail="; ".join(errors))
    dup = await _duplicate_reason(db, parsed)
    if dup:
        raise HTTPException(status_code=409, detail=dup)
    business_id = await _insert_business(db, admin.id, parsed)
    await _audit(db, admin.id, "business_created", "business_profile", business_id, {"source": "manual"})
    return {"success": True, "id": business_id}


@router.get("/businesses/template")
async def import_template(admin: User = Depends(require_super_admin)):
    buffer = _io.StringIO()
    writer = _csv.writer(buffer)
    writer.writerow([label for _key, label, _req in _IMPORT_COLUMNS])
    writer.writerow([
        "Laxmi Traders", "Rakesh Sharma", "9876543210", "Rajasthan", "Kota",
        "Trader | Exporter", "Coriander, Jeera", "08ABCDE1234F1Z5", "Trade fair 2026", "Pending",
    ])
    return Response(
        content=buffer.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=mandivista_business_import_template.csv"},
    )


#: Excel's own XML format, which a lot of directories export under a .xls name.
#: openpyxl cannot read it, so a 13,000-row export failed at "could not read the file".
_SPREADSHEETML = "urn:schemas-microsoft-com:office:spreadsheet"


def _rows_from_spreadsheetml(content: bytes) -> list[dict]:
    import xml.etree.ElementTree as ET

    ns = {"ss": _SPREADSHEETML}
    root = ET.fromstring(content)
    out: list[dict] = []
    for sheet in root.findall("ss:Worksheet", ns):
        rows = sheet.findall(".//ss:Row", ns)
        if not rows:
            continue

        def cells(row) -> list[str]:
            values: list[str] = []
            for cell in row.findall("ss:Cell", ns):
                # A cell may declare which column it is, leaving earlier ones out.
                index = cell.get(f"{{{_SPREADSHEETML}}}Index")
                if index:
                    values.extend([""] * max(0, int(index) - 1 - len(values)))
                values.append(cell.findtext("ss:Data", default="", namespaces=ns) or "")
            return values

        headers = [h.strip() for h in cells(rows[0])]
        if not any(headers):
            continue
        for row in rows[1:]:
            values = cells(row)
            if not any(v.strip() for v in values):
                continue
            out.append({headers[i]: (values[i] if i < len(values) else "") for i in range(len(headers))})
    return out


def _rows_from_upload(filename: str, content: bytes) -> list[dict]:
    name = (filename or "").lower()
    head = content[:4096].decode("utf-8", errors="replace")
    if head.lstrip().startswith("<?xml") and _SPREADSHEETML in head:
        return _rows_from_spreadsheetml(content)
    if name.endswith((".xlsx", ".xls")):
        import openpyxl

        wb = openpyxl.load_workbook(_io.BytesIO(content), read_only=True, data_only=True)
        ws = wb.active
        rows = list(ws.iter_rows(values_only=True))
        if not rows:
            return []
        headers = [str(h).strip() if h is not None else "" for h in rows[0]]
        out = []
        for r in rows[1:]:
            if r is None or all(c is None or str(c).strip() == "" for c in r):
                continue
            out.append({headers[i]: (r[i] if i < len(r) else "") for i in range(len(headers))})
        return out
    # default: CSV
    text = content.decode("utf-8-sig", errors="replace")
    reader = _csv.DictReader(_io.StringIO(text))
    return [dict(row) for row in reader]


@router.post("/businesses/import/preview")
async def import_preview(
    file: UploadFile = File(...), admin: User = Depends(require_super_admin)
):
    db = get_db()
    content = await file.read()
    try:
        raw_rows = await run_in_threadpool(_rows_from_upload, file.filename or "", content)
    except Exception:  # noqa: BLE001
        raise HTTPException(status_code=400, detail="Could not read the file. Upload a valid CSV or Excel export.")

    if not raw_rows:
        raise HTTPException(status_code=400, detail="The file has no data rows.")

    cleaned = [_clean_row(raw) for raw in raw_rows]
    city_states = _city_state_map(cleaned)

    results = []
    seen_in_file: set[str] = set()
    seen_mobiles: set[str] = set()
    ok = dupes = invalid = filled_states = 0
    for index, clean in enumerate(cleaned):
        parsed, errors = _validate_row(clean, city_states)
        if parsed.get("state_filled_from"):
            filled_states += 1
        status = "ok"
        if errors:
            status = "error"
            invalid += 1
        else:
            key = f"{_fold(parsed['business_name'])}|{_fold(parsed['city'])}"
            mobile = parsed.get("mobile")
            if key in seen_in_file:
                status = "duplicate"
                errors = ["Duplicate row within this file"]
                dupes += 1
            # One number cannot stand for two listings, and the import refuses the
            # second on the way in. Said here so the count the admin approves is the
            # count that is actually created.
            elif mobile and mobile in seen_mobiles:
                status = "duplicate"
                errors = ["Another row in this file gives the same mobile"]
                dupes += 1
            else:
                seen_in_file.add(key)
                if mobile:
                    seen_mobiles.add(mobile)
                dup = await _duplicate_reason(db, parsed)
                if dup:
                    status = "duplicate"
                    errors = [dup]
                    dupes += 1
                else:
                    ok += 1
        _matched, unmatched = ([], [])
        if status == "ok":
            _matched, unmatched = await _resolve_commodities(db, parsed.get("commodities"))
        results.append(
            {
                "row": index + 2,  # +2: 1-based + header row
                "status": status,
                "errors": errors,
                "data": parsed,
                "unmatched_commodities": unmatched,
            }
        )
    return {
        "summary": {
            "total": len(raw_rows), "ok": ok, "duplicates": dupes, "invalid": invalid,
            # Said out loud, because a state nobody typed into the sheet was worked out here.
            "states_filled_from_file": filled_states,
        },
        "rows": results,
    }


@router.post("/businesses/import/commit")
async def import_commit(payload: BulkImportCommitIn, admin: User = Depends(require_super_admin)):
    db = get_db()
    created = 0
    skipped = 0
    errors: list[dict] = []
    for index, row in enumerate(payload.rows):
        clean = {
            "business_name": row.business_name or "",
            "contact_name": row.contact_name or "",
            "mobile": row.mobile or "",
            "state": row.state or "",
            "city": row.city or "",
            "country": row.country or "India",
            "address": row.address or "",
            "email": row.email or "",
            "business_types": ", ".join(row.business_types or []),
            "commodities": row.commodities or "",
            "gst_number": row.gst_number or "",
            "source_reference": row.source_reference or "",
        }
        parsed, row_errors = _validate_row(clean)
        # The preview already read these out of the cell; re-parsing the single mobile
        # here would drop the others.
        parsed["other_number"] = row.other_number or parsed.get("other_number")
        parsed["extra_numbers"] = row.extra_numbers or parsed.get("extra_numbers") or []
        if row_errors:
            skipped += 1
            errors.append({"index": index, "errors": row_errors})
            continue
        if await _duplicate_reason(db, parsed):
            skipped += 1
            continue
        await _insert_business(db, admin.id, parsed)
        created += 1
    await _audit(
        db, admin.id, "business_bulk_import", "business_profile", None,
        {"created": created, "skipped": skipped},
    )
    return {"success": True, "created": created, "skipped": skipped, "errors": errors}
