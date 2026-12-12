"""Owner-control admin endpoints: users, news, announcements, variety photos, overview.

Everything here is audited. Plan grants and blocks are reversible.
"""

from datetime import datetime, timedelta, timezone
from typing import Literal, Optional
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from app.api.admin import _audit, require_admin, require_super_admin
from app.api.deps import to_object_id
from app.core.db import get_db
from app.data.commodity_guide import VARIETIES
from app.models.entities import CommodityGrade, MarketNews, Notification, User
from app.services.storage import StorageError, put_object

router = APIRouter(prefix="/admin", tags=["admin-control"])


def _mask(mobile: str | None) -> str | None:
    return f"{mobile[:2]}••••••{mobile[-2:]}" if mobile and len(mobile) >= 6 else mobile


# ------------------------------------------------------------------ overview
@router.get("/overview")
async def overview(admin: User = Depends(require_admin)):
    db = get_db()
    now = datetime.now(timezone.utc)
    week = now - timedelta(days=7)
    return {
        "users": {
            "total": await db.users.count_documents({"role": "user"}),
            "new_7d": await db.users.count_documents({"role": "user", "created_at": {"$gte": week}}),
            "blocked": await db.users.count_documents({"account_status": "blocked"}),
        },
        "plans": {
            "pro": await db.subscriptions.count_documents({"plan": "pro"}),
            "free": await db.subscriptions.count_documents({"plan": "free"}),
        },
        "queues": {
            "verifications": await db.business_profiles.count_documents({"verification_status": "pending"}),
            "requests": await db.help_requests.count_documents({"status": "open"}),
            "pending_prices": await db.market_observations.count_documents({"validation_status": {"$in": ["pending", "flagged"]}}),
        },
        "content": {
            "businesses": await db.business_profiles.count_documents({}),
            "news": await db.market_news.count_documents({}),
            "commodities": await db.commodities.count_documents({}),
            "commodities_without_photo": await db.commodities.count_documents(
                {"$or": [{"photo_url": None}, {"photo_url": {"$exists": False}}]}
            ),
        },
    }


# --------------------------------------------------------------------- users
@router.get("/users")
async def list_users(
    q: Optional[str] = None,
    status: Optional[str] = None,
    limit: int = Query(default=50, le=200),
    admin: User = Depends(require_admin),
):
    db = get_db()
    query: dict = {}
    if status in {"active", "blocked", "deactivated"}:
        query["account_status"] = status
    if q:
        import re

        pattern = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [{"name": pattern}, {"mobile": pattern}]
    docs = await db.users.find(query).sort("created_at", -1).to_list(limit)
    items = []
    for doc in docs:
        uid = str(doc["_id"])
        sub = await db.subscriptions.find_one({"user_id": uid})
        items.append(
            {
                "id": uid,
                "name": doc.get("name"),
                "mobile": doc.get("mobile") if admin.role == "super_admin" else _mask(doc.get("mobile")),
                "role": doc.get("role", "user"),
                "account_status": doc.get("account_status", "active"),
                "plan": (sub or {}).get("plan", "free"),
                "plan_expiry": (sub or {}).get("expiry_date"),
                "created_at": doc.get("created_at"),
                "last_login_at": doc.get("last_login_at"),
            }
        )
    return {"items": items, "total": await db.users.count_documents(query)}


class UserStatusIn(BaseModel):
    account_status: Literal["active", "blocked"]


@router.patch("/users/{user_id}/status")
async def set_user_status(user_id: str, payload: UserStatusIn, admin: User = Depends(require_super_admin)):
    db = get_db()
    target = await db.users.find_one({"_id": to_object_id(user_id)})
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if str(target["_id"]) == admin.id:
        raise HTTPException(status_code=422, detail="You cannot block your own account")
    await db.users.update_one(
        {"_id": target["_id"]},
        {"$set": {"account_status": payload.account_status, "updated_at": datetime.now(timezone.utc)}},
    )
    await _audit(db, admin.id, f"user_{payload.account_status}", "user", user_id, None)
    return {"success": True}


class PlanGrantIn(BaseModel):
    plan: Literal["free", "pro"]
    days: int = Field(default=30, ge=1, le=800)


@router.post("/users/{user_id}/plan")
async def grant_plan(user_id: str, payload: PlanGrantIn, admin: User = Depends(require_super_admin)):
    db = get_db()
    if not await db.users.find_one({"_id": to_object_id(user_id)}):
        raise HTTPException(status_code=404, detail="User not found")
    now = datetime.now(timezone.utc)
    if payload.plan == "pro":
        update = {"plan": "pro", "start_date": now, "expiry_date": now + timedelta(days=payload.days)}
    else:
        update = {"plan": "free", "expiry_date": None}
    update["updated_at"] = now
    existing = await db.subscriptions.find_one({"user_id": user_id})
    if existing:
        await db.subscriptions.update_one({"_id": existing["_id"]}, {"$set": update})
    else:
        await db.subscriptions.insert_one({"user_id": user_id, "created_at": now, **update})
    await _audit(db, admin.id, "plan_granted", "user", user_id, {"plan": payload.plan, "days": payload.days})
    return {"success": True}


# ---------------------------------------------------------------------- news
class NewsIn(BaseModel):
    headline: str = Field(min_length=4, max_length=200)
    headline_hi: Optional[str] = Field(default=None, max_length=300)
    summary: Optional[str] = Field(default=None, max_length=600)
    summary_hi: Optional[str] = Field(default=None, max_length=800)
    body: Optional[str] = Field(default=None, max_length=8000)
    category: Optional[str] = Field(default=None, max_length=40)
    source_name: Optional[str] = Field(default=None, max_length=80)
    source_url: Optional[str] = Field(default=None, max_length=400)
    commodity_ids: list[str] = Field(default_factory=list, max_length=12)
    is_top: bool = False


def _news_out(doc: dict) -> dict:
    return {
        "id": str(doc["_id"]),
        "headline": doc.get("headline"),
        "headline_hi": doc.get("headline_hi"),
        "summary": doc.get("summary"),
        "summary_hi": doc.get("summary_hi"),
        "body": doc.get("body"),
        "category": doc.get("category"),
        "source_name": doc.get("source_name"),
        "source_url": doc.get("source_url"),
        "commodity_ids": [str(c) for c in doc.get("commodity_ids", [])],
        "is_top": bool(doc.get("is_top")),
        "published_at": doc.get("published_at"),
    }


def _check_url(url: str | None) -> str | None:
    url = (url or "").strip() or None
    if url and not url.startswith(("https://", "http://")):
        raise HTTPException(status_code=422, detail="Source link must start with https://")
    return url


@router.get("/news")
async def admin_news(limit: int = Query(default=50, le=200), admin: User = Depends(require_admin)):
    db = get_db()
    docs = await db.market_news.find({}).sort("published_at", -1).to_list(limit)
    return {"items": [_news_out(d) for d in docs]}


async def _check_commodities(db, ids: list[str]) -> list[str]:
    """A story may only be tagged to commodities that exist, so a typo cannot hide it."""
    for cid in ids:
        if not await db.commodities.find_one({"_id": to_object_id(cid)}, {"_id": 1}):
            raise HTTPException(status_code=422, detail="Unknown commodity on this story")
    return ids


@router.post("/news")
async def create_news(payload: NewsIn, admin: User = Depends(require_admin)):
    db = get_db()
    data = payload.model_dump()
    data["source_url"] = _check_url(data["source_url"])
    await _check_commodities(db, data["commodity_ids"])
    is_top = data.pop("is_top")
    doc = MarketNews(**data, is_market_wide=not data["commodity_ids"]).to_mongo()
    doc["is_top"] = is_top
    result = await db.market_news.insert_one(doc)
    await _audit(db, admin.id, "news_created", "news", str(result.inserted_id), {"headline": payload.headline})
    return {"success": True, "id": str(result.inserted_id)}


@router.put("/news/{news_id}")
async def update_news(news_id: str, payload: NewsIn, admin: User = Depends(require_admin)):
    db = get_db()
    data = payload.model_dump()
    data["source_url"] = _check_url(data["source_url"])
    await _check_commodities(db, data["commodity_ids"])
    data["is_market_wide"] = not data["commodity_ids"]
    data["updated_at"] = datetime.now(timezone.utc)
    result = await db.market_news.update_one({"_id": to_object_id(news_id)}, {"$set": data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Story not found")
    await _audit(db, admin.id, "news_updated", "news", news_id, {"headline": payload.headline})
    return {"success": True}


@router.delete("/news/{news_id}")
async def delete_news(news_id: str, admin: User = Depends(require_admin)):
    db = get_db()
    result = await db.market_news.delete_one({"_id": to_object_id(news_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Story not found")
    await _audit(db, admin.id, "news_deleted", "news", news_id, None)
    return {"success": True}


# ------------------------------------------------------------- announcements
class AnnouncementIn(BaseModel):
    title: str = Field(min_length=3, max_length=80)
    body: Optional[str] = Field(default=None, max_length=300)
    audience: Literal["all", "pro", "free"] = "all"


async def _audience_ids(db, audience: str) -> list[str]:
    ids = [str(d["_id"]) async for d in db.users.find({"role": "user", "account_status": "active"}, {"_id": 1})]
    if audience == "all":
        return ids
    pro = {s["user_id"] async for s in db.subscriptions.find({"plan": "pro"}, {"user_id": 1})}
    return [i for i in ids if (i in pro) == (audience == "pro")]


@router.get("/announcements")
async def list_announcements(admin: User = Depends(require_admin)):
    db = get_db()
    docs = await db.announcements.find({}).sort("created_at", -1).to_list(30)
    return {
        "items": [
            {
                "id": str(d["_id"]),
                "title": d["title"],
                "body": d.get("body"),
                "audience": d.get("audience"),
                "recipients": d.get("recipients", 0),
                "created_at": d.get("created_at"),
            }
            for d in docs
        ]
    }


@router.post("/announcements")
async def send_announcement(payload: AnnouncementIn, admin: User = Depends(require_super_admin)):
    db = get_db()
    ids = await _audience_ids(db, payload.audience)
    now = datetime.now(timezone.utc)
    if ids:
        await db.notifications.insert_many(
            [
                Notification(user_id=uid, notif_type="announcement", title=payload.title, body=payload.body).to_mongo()
                for uid in ids
            ]
        )
    await db.announcements.insert_one(
        {**payload.model_dump(), "recipients": len(ids), "created_at": now, "sent_by": admin.id}
    )
    await _audit(db, admin.id, "announcement_sent", "announcement", None, {**payload.model_dump(), "recipients": len(ids)})
    return {"success": True, "recipients": len(ids)}


# ------------------------------------------------------------ variety photos
def _vkey(slug: str, name: str) -> str:
    return f"{slug}::{name.strip().lower()}"


class VarietyIn(BaseModel):
    commodity_id: str
    name: str = Field(min_length=1, max_length=80)
    description: Optional[str] = Field(default=None, max_length=600)
    commercial_use: Optional[str] = Field(default=None, max_length=300)
    colour: Optional[str] = Field(default=None, max_length=80)


class VarietyPatch(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    description: Optional[str] = Field(default=None, max_length=600)
    commercial_use: Optional[str] = Field(default=None, max_length=300)
    colour: Optional[str] = Field(default=None, max_length=80)


def _variety_out(doc: dict, slug: str, commodity: str, photos: dict) -> dict:
    return {
        "id": str(doc["_id"]),
        "commodity_id": doc["commodity_id"],
        "commodity": commodity,
        "slug": slug,
        "name": doc["grade_name"],
        "description": doc.get("description"),
        "commercial_use": doc.get("commercial_use"),
        "colour": doc.get("colour"),
        "sort_order": doc.get("sort_order", 0),
        "photo_url": photos.get(_vkey(slug, doc["grade_name"])),
    }


async def _mark_curated(db, commodity_id: str) -> None:
    """Note that an admin owns this commodity's varieties, so the seeds leave them be."""
    await db.commodities.update_one(
        {"_id": to_object_id(commodity_id)}, {"$set": {"grades_curated_by_admin": True}}
    )


async def _editable_varieties(db, commodity: dict) -> list[dict]:
    """Every variety of one commodity as an editable row.

    A commodity's varieties start life in the written guide that ships with the app.
    The first time the admin screen lists them they are copied into the database so
    they can be edited — the commodity's whole set at once, because the trader's Guide
    shows the stored grades INSTEAD of the written ones, and copying only the variety
    being edited would make the rest vanish from the app. The copied text is the same
    text, so nothing a trader sees changes until an admin edits something.
    """
    commodity_id = str(commodity["_id"])
    stored = await db.commodity_grades.find({"commodity_id": commodity_id}).to_list(200)
    if stored:
        return sorted(stored, key=lambda g: (g.get("sort_order", 0), g["grade_name"]))

    written = VARIETIES.get(commodity.get("slug", ""), [])
    if not written:
        return []
    docs = []
    for order, (name, description, use) in enumerate(written):
        doc = CommodityGrade(
            commodity_id=commodity_id,
            grade_name=name,
            description=description,
            commercial_use=use,
        ).to_mongo()
        doc["sort_order"] = order
        docs.append(doc)
    await db.commodity_grades.insert_many(docs)
    return docs


@router.get("/varieties")
async def admin_varieties(admin: User = Depends(require_admin)):
    db = get_db()
    photos = {p["key"]: p.get("photo_url") async for p in db.variety_photos.find({})}
    items = []
    async for c in db.commodities.find({}).sort("name", 1):
        slug = c.get("slug", "")
        for doc in await _editable_varieties(db, c):
            items.append(_variety_out(doc, slug, c["name"], photos))
    return {"items": items}


@router.post("/varieties", status_code=201)
async def add_variety(payload: VarietyIn, admin: User = Depends(require_admin)):
    db = get_db()
    commodity = await db.commodities.find_one({"_id": to_object_id(payload.commodity_id)})
    if not commodity:
        raise HTTPException(status_code=404, detail="Commodity not found")
    existing = await _editable_varieties(db, commodity)
    name = payload.name.strip()
    if any(g["grade_name"].strip().lower() == name.lower() for g in existing):
        raise HTTPException(status_code=409, detail=f"{commodity['name']} already has a variety called {name}")

    doc = CommodityGrade(
        commodity_id=str(commodity["_id"]),
        grade_name=name,
        description=(payload.description or "").strip() or None,
        commercial_use=(payload.commercial_use or "").strip() or None,
        colour=(payload.colour or "").strip() or None,
    ).to_mongo()
    doc["sort_order"] = max((g.get("sort_order", 0) for g in existing), default=-1) + 1
    await db.commodity_grades.insert_one(doc)
    await _mark_curated(db, str(commodity["_id"]))
    await _audit(db, admin.id, "variety_added", "variety", str(doc["_id"]), {"name": name})
    photos = {p["key"]: p.get("photo_url") async for p in db.variety_photos.find({})}
    return _variety_out(doc, commodity.get("slug", ""), commodity["name"], photos)


@router.patch("/varieties/{variety_id}")
async def edit_variety(variety_id: str, payload: VarietyPatch, admin: User = Depends(require_admin)):
    db = get_db()
    doc = await db.commodity_grades.find_one({"_id": to_object_id(variety_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Variety not found")
    commodity = await db.commodities.find_one({"_id": to_object_id(doc["commodity_id"])})
    slug = (commodity or {}).get("slug", "")

    changes: dict = {}
    given = payload.model_dump(exclude_unset=True)
    if "name" in given:
        name = (given["name"] or "").strip()
        if not name:
            raise HTTPException(status_code=422, detail="A variety needs a name")
        clash = await db.commodity_grades.find_one(
            {"commodity_id": doc["commodity_id"], "grade_name": name, "_id": {"$ne": doc["_id"]}}
        )
        if clash:
            raise HTTPException(status_code=409, detail=f"Another variety is already called {name}")
        changes["grade_name"] = name
    for field in ("description", "commercial_use", "colour"):
        if field in given:
            changes[field] = (given[field] or "").strip() or None
    if not changes:
        raise HTTPException(status_code=422, detail="Nothing to change")

    changes["updated_at"] = datetime.now(timezone.utc)
    await db.commodity_grades.update_one({"_id": doc["_id"]}, {"$set": changes})

    # The photograph is filed under the variety's name, so a rename has to take it along
    # or the picture is orphaned and the renamed variety looks like it never had one.
    if "grade_name" in changes and changes["grade_name"] != doc["grade_name"]:
        old_key, new_key = _vkey(slug, doc["grade_name"]), _vkey(slug, changes["grade_name"])
        photo = await db.variety_photos.find_one({"key": old_key})
        if photo:
            await db.variety_photos.delete_one({"key": new_key})
            await db.variety_photos.update_one({"key": old_key}, {"$set": {"key": new_key}})

    await _mark_curated(db, doc["commodity_id"])
    await _audit(db, admin.id, "variety_edited", "variety", variety_id,
                 {k: v for k, v in changes.items() if k != "updated_at"})
    fresh = await db.commodity_grades.find_one({"_id": doc["_id"]})
    photos = {p["key"]: p.get("photo_url") async for p in db.variety_photos.find({})}
    return _variety_out(fresh, slug, (commodity or {}).get("name", ""), photos)


@router.delete("/varieties/{variety_id}")
async def remove_variety(variety_id: str, admin: User = Depends(require_admin)):
    db = get_db()
    doc = await db.commodity_grades.find_one({"_id": to_object_id(variety_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Variety not found")
    commodity = await db.commodities.find_one({"_id": to_object_id(doc["commodity_id"])})
    await db.commodity_grades.delete_one({"_id": doc["_id"]})
    await db.variety_photos.delete_one({"key": _vkey((commodity or {}).get("slug", ""), doc["grade_name"])})
    await _mark_curated(db, doc["commodity_id"])
    await _audit(db, admin.id, "variety_removed", "variety", variety_id, {"name": doc["grade_name"]})
    return {"success": True}


@router.post("/varieties/photo/upload")
async def upload_variety_photo(
    slug: str = Form(...),
    name: str = Form(...),
    file: UploadFile = File(...),
    admin: User = Depends(require_admin),
):
    db = get_db()
    content_type = (file.content_type or "").lower()
    if content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(status_code=422, detail="Upload a JPEG, PNG or WebP photograph")
    data = await file.read()
    if not data:
        raise HTTPException(status_code=422, detail="The file was empty")
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Photographs must be under 5 MB")
    ext = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}[content_type]
    safe_slug = "".join(ch for ch in slug if ch.isalnum() or ch == "-")[:60] or "x"
    path = f"mandivista/varieties/{safe_slug}/{uuid4().hex}.{ext}"
    try:
        await run_in_threadpool(put_object, path, data, content_type)
    except StorageError as error:
        raise HTTPException(status_code=502, detail=str(error))
    url = f"/api/media/{path}"
    await db.variety_photos.update_one(
        {"key": _vkey(slug, name)},
        {"$set": {"key": _vkey(slug, name), "photo_url": url, "updated_at": datetime.now(timezone.utc)}},
        upsert=True,
    )
    await _audit(db, admin.id, "variety_photo_uploaded", "variety", _vkey(slug, name), {"photo_url": url})
    return {"success": True, "photo_url": url}


@router.delete("/varieties/photo")
async def remove_variety_photo(slug: str, name: str, admin: User = Depends(require_admin)):
    db = get_db()
    await db.variety_photos.delete_one({"key": _vkey(slug, name)})
    await _audit(db, admin.id, "variety_photo_removed", "variety", _vkey(slug, name), None)
    return {"success": True}


# ------------------------------------------------------------------ stop published prices
class UnpublishIn(BaseModel):
    commodity_id: Optional[str] = None
    market_name: Optional[str] = None
    source_id: Optional[str] = None
    date_from: Optional[str] = None
    date_to: Optional[str] = None
    note: Optional[str] = None


@router.post("/ingestion/unpublish")
async def unpublish(payload: UnpublishIn, admin: User = Depends(require_super_admin)):
    """Pull back published prices matching a filter (a commodity, a mandi, a source, a date range)."""
    query: dict = {"validation_status": {"$in": ["auto_validated", "admin_approved"]}}
    if payload.commodity_id:
        query["commodity_id"] = payload.commodity_id
    if payload.market_name:
        query["market_name"] = payload.market_name
    if payload.source_id:
        query["source_id"] = payload.source_id
    if payload.date_from or payload.date_to:
        query["observed_on"] = {k: v for k, v in (("$gte", payload.date_from), ("$lte", payload.date_to)) if v}
    if len(query) == 1:
        raise HTTPException(status_code=422, detail="Give at least one filter (commodity, mandi, source or dates)")
    now = datetime.now(timezone.utc)
    res = await get_db().market_observations.update_many(
        query, {"$set": {"validation_status": "rejected", "reviewed_by": admin.id, "reviewer_note": payload.note,
                         "reviewed_at": now, "updated_at": now}})
    await _audit(get_db(), admin.id, "prices_unpublished", "market_observation", None, {"count": res.modified_count, **payload.model_dump(exclude_none=True)})
    return {"success": True, "unpublished": res.modified_count}
