"""Owner-editable plan pricing, offers and coupon codes. Audited; writes need a super admin."""

from datetime import datetime, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.api.admin import _audit, require_admin, require_super_admin
from app.api.deps import to_object_id
from app.core.db import get_db
from app.models.entities import User
from app.services.pricing import CYCLES, get_pricing, offer_is_live, quote

router = APIRouter(prefix="/admin", tags=["admin-pricing"])


class PricingIn(BaseModel):
    monthly: int = Field(ge=1, le=100000)
    yearly: int = Field(ge=1, le=1000000)
    trial_days: int = Field(ge=0, le=90)


class OfferIn(BaseModel):
    title: str = Field(min_length=2, max_length=80)
    code: Optional[str] = Field(default=None, max_length=24, pattern=r"^[A-Za-z0-9_-]*$")
    kind: Literal["percent", "flat"]
    value: int = Field(ge=1)
    applies_to: Literal["monthly", "yearly", "both"] = "both"
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None
    max_uses: Optional[int] = Field(default=None, ge=1)
    active: bool = True


def _check_offer(o: OfferIn) -> None:
    if o.kind == "percent" and o.value > 90:
        raise HTTPException(status_code=422, detail="A percentage offer can be at most 90%")
    if o.starts_at and o.ends_at and o.ends_at <= o.starts_at:
        raise HTTPException(status_code=422, detail="The end date must be after the start date")


def _row(o: dict) -> dict:
    live = any(offer_is_live(o, c) for c in CYCLES)
    return {
        "id": str(o["_id"]), "title": o.get("title"), "code": o.get("code") or None, "kind": o["kind"],
        "value": o["value"], "applies_to": o.get("applies_to", "both"), "starts_at": o.get("starts_at"),
        "ends_at": o.get("ends_at"), "max_uses": o.get("max_uses"), "used": o.get("used", 0),
        "active": o.get("active", True), "live": live,
    }


@router.get("/pricing")
async def read_pricing(admin: User = Depends(require_admin)):
    db = get_db()
    offers = await db.offers.find({}).sort("created_at", -1).to_list(200)
    return {
        "pricing": await get_pricing(db),
        "offers": [_row(o) for o in offers],
        "preview": {c: await quote(db, c) for c in CYCLES},
    }


@router.put("/pricing")
async def save_pricing(payload: PricingIn, admin: User = Depends(require_super_admin)):
    db = get_db()
    before = await get_pricing(db)
    await db.pricing_config.update_one(
        {"_id": "pricing"},
        {"$set": {**payload.model_dump(), "updated_at": datetime.now(timezone.utc), "updated_by": admin.id}},
        upsert=True,
    )
    await _audit(db, admin.id, "pricing_changed", "pricing", "pricing",
                 {"from": {k: before[k] for k in ("monthly", "yearly", "trial_days")}, "to": payload.model_dump()})
    return await read_pricing(admin)


@router.post("/offers")
async def create_offer(payload: OfferIn, admin: User = Depends(require_super_admin)):
    _check_offer(payload)
    db = get_db()
    code = (payload.code or "").strip().upper() or None
    if code and await db.offers.find_one({"code": code}):
        raise HTTPException(status_code=409, detail="That coupon code already exists")
    doc = {**payload.model_dump(), "code": code, "used": 0, "created_at": datetime.now(timezone.utc)}
    res = await db.offers.insert_one(doc)
    await _audit(db, admin.id, "offer_created", "offer", str(res.inserted_id), {"title": payload.title, "code": code})
    return await read_pricing(admin)


@router.put("/offers/{offer_id}")
async def update_offer(offer_id: str, payload: OfferIn, admin: User = Depends(require_super_admin)):
    _check_offer(payload)
    db = get_db()
    code = (payload.code or "").strip().upper() or None
    clash = await db.offers.find_one({"code": code, "_id": {"$ne": to_object_id(offer_id)}}) if code else None
    if clash:
        raise HTTPException(status_code=409, detail="That coupon code already exists")
    res = await db.offers.update_one({"_id": to_object_id(offer_id)}, {"$set": {**payload.model_dump(), "code": code}})
    if not res.matched_count:
        raise HTTPException(status_code=404, detail="Offer not found")
    await _audit(db, admin.id, "offer_updated", "offer", offer_id, {"title": payload.title})
    return await read_pricing(admin)


@router.delete("/offers/{offer_id}")
async def delete_offer(offer_id: str, admin: User = Depends(require_super_admin)):
    db = get_db()
    await db.offers.delete_one({"_id": to_object_id(offer_id)})
    await _audit(db, admin.id, "offer_deleted", "offer", offer_id, None)
    return await read_pricing(admin)
