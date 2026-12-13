"""The desk's own market call for a commodity, and the reports behind it.

The automatic outlook reads prices and arrivals only. When the desk learns something
it cannot see (a policy move, a weekly report, a phone call from a trader), an admin
sets bullish, neutral or bearish here. The call is shown to traders as the desk's own,
and lapses by itself after a few days so a stale view never outlives the news that
justified it; the automatic reading then returns.
"""

from datetime import datetime, timedelta, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from app.api.admin import _audit, require_admin
from app.api.deps import to_object_id
from app.core.db import get_db
from app.models.entities import User

router = APIRouter(prefix="/admin", tags=["admin-outlook"])


class OutlookIn(BaseModel):
    direction: Literal["bullish", "neutral", "bearish"]
    note: Optional[str] = Field(default=None, max_length=300)
    days: int = Field(default=7, ge=1, le=30)


def _out(doc: dict) -> dict:
    return {
        "commodity_id": doc["commodity_id"],
        "direction": doc["direction"],
        "note": doc.get("note"),
        "set_at": doc.get("set_at"),
        "expires_at": doc.get("expires_at"),
        "set_by": doc.get("set_by_name"),
    }


@router.get("/outlook")
async def list_outlooks(admin: User = Depends(require_admin)):
    """Every commodity with the desk's call, if one is in force."""
    db = get_db()
    now = datetime.now(timezone.utc)
    calls = {}
    for d in await db.outlook_overrides.find({}).to_list(500):
        exp = d.get("expires_at")
        if exp and exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        d["active"] = not exp or exp >= now
        calls[d["commodity_id"]] = d
    items = []
    for c in await db.commodities.find({}, {"name": 1, "slug": 1}).sort("name", 1).to_list(500):
        cid = str(c["_id"])
        call = calls.get(cid)
        items.append({
            "id": cid, "name": c["name"], "slug": c.get("slug"),
            "call": {**_out(call), "active": call["active"]} if call else None,
        })
    return {"items": items}


@router.put("/outlook/{commodity_id}")
async def set_outlook(commodity_id: str, payload: OutlookIn, admin: User = Depends(require_admin)):
    db = get_db()
    commodity = await db.commodities.find_one({"_id": to_object_id(commodity_id)}, {"name": 1})
    if not commodity:
        raise HTTPException(status_code=404, detail="Commodity not found")
    now = datetime.now(timezone.utc)
    doc = {
        "commodity_id": commodity_id, "direction": payload.direction,
        "note": (payload.note or "").strip() or None,
        "set_at": now, "expires_at": now + timedelta(days=payload.days),
        "set_by": admin.id, "set_by_name": getattr(admin, "name", None),
    }
    await db.outlook_overrides.update_one({"commodity_id": commodity_id}, {"$set": doc}, upsert=True)
    await _audit(db, admin.id, "outlook_set", "commodity", commodity_id,
                 {"direction": payload.direction, "note": doc["note"], "days": payload.days})
    return {"success": True, **_out(doc)}


@router.delete("/outlook/{commodity_id}")
async def clear_outlook(commodity_id: str, admin: User = Depends(require_admin)):
    db = get_db()
    await db.outlook_overrides.delete_one({"commodity_id": commodity_id})
    await _audit(db, admin.id, "outlook_cleared", "commodity", commodity_id, None)
    return {"success": True}


@router.get("/reports")
async def list_reports(
    commodity_id: Optional[str] = None,
    limit: int = Query(default=10, le=50),
    admin: User = Depends(require_admin),
):
    """Reports (PDFs) read out of imported chats, newest first, optionally for one commodity."""
    db = get_db()
    query: dict = {}
    if commodity_id:
        commodity = await db.commodities.find_one({"_id": to_object_id(commodity_id)}, {"slug": 1})
        if not commodity:
            raise HTTPException(status_code=404, detail="Commodity not found")
        query["commodity_slug"] = commodity.get("slug")
    docs = await db.chat_reports.find(query, {"image": 0}).sort("posted_at", -1).to_list(limit)
    if commodity_id and len(docs) < limit:
        # General reports (a daily trend picture, a sowing table) name no one commodity.
        general = await db.chat_reports.find(
            {"commodity_slug": None}, {"image": 0}
        ).sort("posted_at", -1).to_list(limit - len(docs))
        docs += general
    return {"items": [
        {"id": str(d["_id"]), "kind": d.get("kind", "pdf"), "group": d.get("group"),
         "file": d.get("file"), "posted_at": d.get("posted_at"),
         "commodity_slug": d.get("commodity_slug"), "text": d.get("text")}
        for d in docs
    ]}


@router.get("/reports/{report_id}/image")
async def report_image(report_id: str, admin: User = Depends(require_admin)):
    """The kept photo of a report, as a data URI (an admin screen cannot send a header with an <img>)."""
    import base64

    db = get_db()
    doc = await db.chat_reports.find_one({"_id": to_object_id(report_id), "kind": "photo"}, {"image": 1})
    if not doc or not doc.get("image"):
        raise HTTPException(status_code=404, detail="No photo for this report")
    return {"image": "data:image/jpeg;base64," + base64.b64encode(bytes(doc["image"])).decode()}
