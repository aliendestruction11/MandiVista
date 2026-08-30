"""Profile summary, personal/business editing and preferences (PRD §54-§56, §62)."""

from datetime import datetime, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator

from app.api.deps import get_current_user, to_object_id
from app.core.db import get_db
from app.api.reference import BUSINESS_TYPES
from app.models.entities import User
from app.services.entitlements import entitlements, get_or_create_subscription
from app.services.mutual import businesses_with_mutuals

router = APIRouter(prefix="/profile", tags=["profile"])

DEFAULT_PREFERENCES = {
    "notify_price_alerts": True,
    "notify_market_updates": True,
    "notify_contacts": True,
    "notify_system": True,
    "price_unit": "quintal",
    "theme": "light",
    "default_state": None,
}


class PersonalIn(BaseModel):
    name: Optional[str] = Field(default=None, max_length=80)
    language: Optional[Literal["en", "hi"]] = None


class BusinessIn(BaseModel):
    business_name: Optional[str] = Field(default=None, max_length=120)
    business_types: Optional[list[str]] = None
    city: Optional[str] = Field(default=None, max_length=80)
    state: Optional[str] = Field(default=None, max_length=80)
    address: Optional[str] = Field(default=None, max_length=300)
    business_since: Optional[int] = None
    overview: Optional[str] = Field(default=None, max_length=600)
    primary_contact_name: Optional[str] = Field(default=None, max_length=80)
    gst_number: Optional[str] = Field(default=None, max_length=20)
    iec_number: Optional[str] = Field(default=None, max_length=20)

    @field_validator("business_types")
    @classmethod
    def check_types(cls, value):
        if value is not None:
            if not value:
                raise ValueError("Select at least one business type")
            for item in value:
                if item not in {bt["key"] for bt in BUSINESS_TYPES}:
                    raise ValueError(f"Unknown business type: {item}")
        return value

    @field_validator("business_since")
    @classmethod
    def check_year(cls, value):
        if value is not None:
            current = datetime.now(timezone.utc).year
            if value < 1900 or value > current:
                raise ValueError("Enter a valid year")
        return value


class PreferencesIn(BaseModel):
    notify_price_alerts: Optional[bool] = None
    notify_market_updates: Optional[bool] = None
    notify_contacts: Optional[bool] = None
    notify_system: Optional[bool] = None
    price_unit: Optional[Literal["quintal", "kg"]] = None
    theme: Optional[Literal["light", "dark", "system"]] = None
    default_state: Optional[str] = Field(default=None, max_length=80)


def _initials(name: Optional[str]) -> str:
    parts = [p for p in (name or "").split() if p]
    if not parts:
        return "MV"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[-1][0]).upper()


async def _preferences(db, user_id: str) -> dict:
    doc = await db.user_preferences.find_one({"user_id": user_id})
    return {**DEFAULT_PREFERENCES, **{k: v for k, v in (doc or {}).items() if k in DEFAULT_PREFERENCES}}


@router.get("")
async def profile_summary(user: User = Depends(get_current_user)):
    db = get_db()
    business = await db.business_profiles.find_one({"owner_user_id": user.id})
    sub = await get_or_create_subscription(db, user.id)
    ent = entitlements(sub)

    watchlist_count = await db.watchlist.count_documents({"user_id": user.id})
    active_alerts = await db.price_alerts.count_documents({"user_id": user.id, "status": "active"})
    saved_traders = await db.saved_traders.count_documents({"user_id": user.id})
    saved_news = await db.saved_news.count_documents({"user_id": user.id})
    mutual_counts = await businesses_with_mutuals(db, user.id)
    mutual = sum(mutual_counts.values())
    unread = await db.notifications.count_documents({"user_id": user.id, "read": False})

    days_left = None
    if ent["trial_days_left"] is not None:
        days_left = ent["trial_days_left"]
    elif ent["expiry_date"]:
        expiry = ent["expiry_date"]
        if expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=timezone.utc)
        days_left = max(0, (expiry - datetime.now(timezone.utc)).days)

    return {
        "user": {
            "id": user.id,
            "name": user.name,
            "initials": _initials(user.name),
            "mobile_masked": f"{user.mobile[:2]}••••••{user.mobile[-2:]}",
            "language": user.language,
        },
        "business": None
        if not business
        else {
            "id": str(business["_id"]),
            "business_name": business.get("business_name"),
            "business_types": business.get("business_types", []),
            "city": business.get("city"),
            "state": business.get("state"),
            "verification_status": business.get("verification_status"),
            "trusted_by_mandivista": business.get("trusted_by_mandivista", False),
            "is_published": business.get("is_published", False),
            "has_gst": bool(business.get("gst_number")),
        },
        "plan": {
            "plan": ent["plan"],
            "declared_plan": ent["declared_plan"],
            "trial_status": ent["trial_status"],
            "days_left": days_left,
            "expiry_date": ent["expiry_date"],
            "trial_expiry": ent["trial_expiry"],
        },
        "entitlements": ent,
        "quick_access": {
            "watchlist": watchlist_count,
            "active_alerts": active_alerts,
            "saved_traders": saved_traders,
            "saved_news": saved_news,
        },
        "mutual_contacts": mutual,
        "unread_notifications": unread,
        "preferences": await _preferences(db, user.id),
    }


@router.get("/personal")
async def personal_info(user: User = Depends(get_current_user)):
    return {
        "name": user.name,
        "mobile_masked": f"{user.mobile[:2]}••••••{user.mobile[-2:]}",
        "language": user.language,
        "contacts_permission_granted": user.contacts_permission_granted,
        # The mobile number is the account identity and cannot be edited in-app (PRD §7).
        "mobile_editable": False,
    }


@router.patch("/personal")
async def update_personal(payload: PersonalIn, user: User = Depends(get_current_user)):
    db = get_db()
    updates: dict = {"updated_at": datetime.now(timezone.utc)}
    if payload.name is not None:
        name = payload.name.strip()
        if len(name) < 2:
            raise HTTPException(status_code=422, detail="Enter your full name")
        updates["name"] = name
    if payload.language is not None:
        updates["language"] = payload.language
    await db.users.update_one({"_id": to_object_id(user.id)}, {"$set": updates})
    return {"success": True}


@router.get("/business")
async def business_info(user: User = Depends(get_current_user)):
    db = get_db()
    business = await db.business_profiles.find_one({"owner_user_id": user.id})
    if not business:
        raise HTTPException(status_code=404, detail="Business profile not found")
    links = await db.business_commodities.find({"business_id": str(business["_id"])}).to_list(200)
    commodity_ids = [link["commodity_id"] for link in links]
    commodities = []
    if commodity_ids:
        async for c in db.commodities.find({"_id": {"$in": [to_object_id(i) for i in commodity_ids]}}):
            commodities.append({"id": str(c["_id"]), "name": c["name"], "slug": c["slug"]})
    gst = business.get("gst_number")
    return {
        "id": str(business["_id"]),
        "business_name": business.get("business_name"),
        "business_types": business.get("business_types", []),
        "city": business.get("city"),
        "state": business.get("state"),
        "address": business.get("address"),
        "business_since": business.get("business_since"),
        "overview": business.get("overview"),
        "primary_contact_name": business.get("primary_contact_name"),
        # Owners see their own GST in full; every other viewer sees it masked (PRD §77).
        "gst_number": gst,
        "iec_number": business.get("iec_number"),
        "verification_status": business.get("verification_status"),
        "is_published": business.get("is_published", False),
        "commodities": commodities,
        "business_type_options": BUSINESS_TYPES,
    }


@router.patch("/business")
async def update_business(payload: BusinessIn, user: User = Depends(get_current_user)):
    db = get_db()
    business = await db.business_profiles.find_one({"owner_user_id": user.id})
    if not business:
        raise HTTPException(status_code=404, detail="Business profile not found")

    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    if not updates:
        return {"success": True, "verification_status": business.get("verification_status")}

    gst_changed = "gst_number" in updates and updates["gst_number"] != business.get("gst_number")
    if gst_changed:
        # A fresh GSTIN re-enters the queue; Verified is never self-declared (PRD §16).
        updates["verification_status"] = "pending"
    updates["updated_at"] = datetime.now(timezone.utc)
    await db.business_profiles.update_one({"_id": business["_id"]}, {"$set": updates})

    fresh = await db.business_profiles.find_one({"_id": business["_id"]})
    return {
        "success": True,
        "verification_status": fresh.get("verification_status"),
        "gst_review_started": gst_changed,
    }


@router.get("/preferences")
async def get_preferences(user: User = Depends(get_current_user)):
    db = get_db()
    return await _preferences(db, user.id)


@router.patch("/preferences")
async def update_preferences(payload: PreferencesIn, user: User = Depends(get_current_user)):
    db = get_db()
    updates = payload.model_dump(exclude_unset=True)
    if updates:
        await db.user_preferences.update_one(
            {"user_id": user.id},
            {"$set": {**updates, "updated_at": datetime.now(timezone.utc)}},
            upsert=True,
        )
    return await _preferences(db, user.id)
