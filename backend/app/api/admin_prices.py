"""Correcting and entering prices by hand.

The parser is good but not perfect, and some prices only ever arrive by phone. An
admin can therefore fix any price the pipeline produced, or type one in directly.

An admin's figure is the last word for the price it replaces:
  * any other row for the same commodity, mandi, day AND grade is marked
    `superseded`, so it leaves every trader-facing view but stays in the database
    for audit, and
  * a later import of the same chat export skips that one, so a wrong number
    cannot come back tomorrow.

Grade matters. A mandi quotes Eagle, Badami and Scooter dhaniya on the same day, and
the screens take the median across them. Correcting the Eagle price must therefore
leave the other grades alone, which is why the match includes the grade.
"""

from datetime import date, datetime, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from app.api.admin import _audit, require_admin
from app.api.deps import to_object_id
from app.core.db import get_db
from app.models.entities import MarketObservation, MarketSource, User

router = APIRouter(prefix="/admin", tags=["admin-prices"])

DESK_SOURCE_NAME = "MandiVista desk (entered by admin)"
PUBLISHED = ["auto_validated", "admin_approved"]
ARRIVAL_UNITS = ("bags", "quintal", "ton")

EDITABLE = PUBLISHED + ["pending", "flagged", "rejected"]


class PriceIn(BaseModel):
    commodity_id: str
    market_name: str = Field(min_length=2, max_length=80)
    state: Optional[str] = Field(default=None, max_length=60)
    observed_on: str = Field(min_length=10, max_length=10)
    modal_price: float = Field(gt=0, le=10_000_000)
    min_price: Optional[float] = Field(default=None, gt=0, le=10_000_000)
    max_price: Optional[float] = Field(default=None, gt=0, le=10_000_000)
    arrivals: Optional[float] = Field(default=None, ge=0, le=10_000_000)
    arrivals_unit: Optional[Literal["bags", "quintal", "ton"]] = None
    grade: Optional[str] = Field(default=None, max_length=60)
    note: Optional[str] = Field(default=None, max_length=200)


class PricePatch(BaseModel):
    market_name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    state: Optional[str] = Field(default=None, max_length=60)
    observed_on: Optional[str] = Field(default=None, min_length=10, max_length=10)
    modal_price: Optional[float] = Field(default=None, gt=0, le=10_000_000)
    min_price: Optional[float] = Field(default=None, gt=0, le=10_000_000)
    max_price: Optional[float] = Field(default=None, gt=0, le=10_000_000)
    arrivals: Optional[float] = Field(default=None, ge=0, le=10_000_000)
    arrivals_unit: Optional[Literal["bags", "quintal", "ton"]] = None
    grade: Optional[str] = Field(default=None, max_length=60)
    note: Optional[str] = Field(default=None, max_length=200)


def _check_day(value: str) -> str:
    try:
        day = date.fromisoformat(value)
    except ValueError:
        raise HTTPException(status_code=422, detail="Date must be written as YYYY-MM-DD")
    if day > datetime.now(timezone.utc).date():
        raise HTTPException(status_code=422, detail="That date is in the future")
    return day.isoformat()


def _check_band(low, modal, high) -> None:
    if low is not None and modal is not None and low > modal:
        raise HTTPException(status_code=422, detail="Lowest price cannot be above the modal price")
    if high is not None and modal is not None and high < modal:
        raise HTTPException(status_code=422, detail="Highest price cannot be below the modal price")
    if low is not None and high is not None and low > high:
        raise HTTPException(status_code=422, detail="Lowest price cannot be above the highest price")


def _market(name: str) -> str:
    name = " ".join((name or "").split())
    if not name or name.lower() == "unknown":
        raise HTTPException(status_code=422, detail="Name the mandi this price is from")
    return name


async def _desk_source_id(db) -> str:
    """A real source of its own, so a hand-entered price is never mistaken for a
    chat price and is never swept up by 'Remove demo data'."""
    existing = await db.market_sources.find_one({"name": DESK_SOURCE_NAME})
    if existing:
        return str(existing["_id"])
    doc = MarketSource(name=DESK_SOURCE_NAME, source_type="reporter", is_active=True).to_mongo()
    return str((await db.market_sources.insert_one(doc)).inserted_id)


async def _supersede_others(db, row: dict, keep_id) -> int:
    """Another row for the same commodity, mandi, day and grade steps aside. Other
    grades of the same commodity on that day are a different quote, and stay."""
    result = await db.market_observations.update_many(
        {
            "_id": {"$ne": keep_id},
            "commodity_id": row["commodity_id"],
            "market_name": row["market_name"],
            "observed_on": row["observed_on"],
            "grade": row.get("grade"),
            "validation_status": {"$in": EDITABLE},
        },
        {
            "$set": {
                "validation_status": "superseded",
                "superseded_at": datetime.now(timezone.utc),
                "review_reason": "an admin entered or corrected this mandi's price for this day and grade",
            }
        },
    )
    return result.modified_count


def _out(row: dict) -> dict:
    return {
        "id": str(row["_id"]),
        "commodity_id": row.get("commodity_id"),
        "market_name": row.get("market_name"),
        "state": row.get("state"),
        "observed_on": row.get("observed_on"),
        "modal_price": row.get("modal_price"),
        "min_price": row.get("min_price"),
        "max_price": row.get("max_price"),
        "arrivals": row.get("arrivals"),
        "arrivals_unit": row.get("arrivals_unit"),
        "grade": row.get("grade"),
        "validation_status": row.get("validation_status"),
        "edited_by_admin": bool(row.get("admin_override")),
        "original": row.get("original"),
        "source_text": row.get("source_text"),
        "note": row.get("reviewer_note"),
        "edited_at": row.get("edited_at"),
    }


@router.get("/prices")
async def list_prices(
    commodity_id: str = Query(...),
    market_name: Optional[str] = Query(default=None),
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
    include_superseded: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    admin: User = Depends(require_admin),
):
    """Published prices for one commodity, newest first, so a wrong one can be found."""
    db = get_db()
    statuses = PUBLISHED + (["superseded"] if include_superseded else [])
    query: dict = {"commodity_id": commodity_id, "validation_status": {"$in": statuses}}
    if market_name:
        query["market_name"] = _market(market_name)
    day_range = {}
    if date_from:
        day_range["$gte"] = _check_day(date_from)
    if date_to:
        day_range["$lte"] = _check_day(date_to)
    if day_range:
        query["observed_on"] = day_range

    total = await db.market_observations.count_documents(query)
    rows = (
        await db.market_observations.find(query)
        .sort([("observed_on", -1), ("_id", -1)])
        .skip((page - 1) * page_size)
        .limit(page_size)
        .to_list(page_size)
    )
    return {"items": [_out(r) for r in rows], "total": total, "page": page, "page_size": page_size}


@router.post("/prices")
async def add_price(payload: PriceIn, admin: User = Depends(require_admin)):
    """Type in a price. If this mandi already has one for that day, it is corrected."""
    db = get_db()
    commodity = await db.commodities.find_one({"_id": to_object_id(payload.commodity_id)})
    if not commodity:
        raise HTTPException(status_code=404, detail="Commodity not found")
    day = _check_day(payload.observed_on)
    market = _market(payload.market_name)
    _check_band(payload.min_price, payload.modal_price, payload.max_price)
    now = datetime.now(timezone.utc)

    existing = await db.market_observations.find_one(
        {
            "commodity_id": payload.commodity_id,
            "market_name": market,
            "observed_on": day,
            "grade": payload.grade,
            "validation_status": {"$in": EDITABLE},
        }
    )
    if existing:
        patch = PricePatch(
            state=payload.state, modal_price=payload.modal_price, min_price=payload.min_price,
            max_price=payload.max_price, arrivals=payload.arrivals, arrivals_unit=payload.arrivals_unit,
            grade=payload.grade, note=payload.note,
        )
        body = await edit_price(str(existing["_id"]), patch, admin)
        body["corrected_existing"] = True
        return body

    doc = MarketObservation(
        commodity_id=payload.commodity_id,
        market_name=market,
        state=payload.state or (commodity.get("encyclopedia") or {}).get("reference_state"),
        observed_on=day,
        price=payload.modal_price,
        modal_price=payload.modal_price,
        min_price=payload.min_price,
        max_price=payload.max_price,
        arrivals=payload.arrivals,
        grade=payload.grade,
        source_id=await _desk_source_id(db),
        validation_status="admin_approved",
    ).to_mongo()
    if payload.arrivals is not None:
        # A figure with no measure cannot be compared with anything, so one is always kept.
        doc["arrivals_unit"] = payload.arrivals_unit or "bags"
    doc.update({
        "admin_override": True,
        "entered_by_admin": True,
        "edited_by": admin.id,
        "edited_at": now,
        "reviewed_by": admin.id,
        "reviewed_at": now,
        "reviewer_note": payload.note,
        "source_text": f"Entered in the admin panel by {admin.name or admin.mobile}",
    })
    result = await db.market_observations.insert_one(doc)
    superseded = await _supersede_others(db, doc, result.inserted_id)
    await _audit(db, admin.id, "price_entered", "market_observation", str(result.inserted_id),
                 {"commodity_id": payload.commodity_id, "market_name": market, "observed_on": day,
                  "modal_price": payload.modal_price, "superseded": superseded})
    fresh = await db.market_observations.find_one({"_id": result.inserted_id})
    return {"success": True, "price": _out(fresh), "superseded": superseded, "corrected_existing": False}


@router.patch("/prices/{price_id}")
async def edit_price(price_id: str, payload: PricePatch, admin: User = Depends(require_admin)):
    """Correct a price the parser read wrongly. The corrected figure is published."""
    db = get_db()
    row = await db.market_observations.find_one({"_id": to_object_id(price_id)})
    if not row:
        raise HTTPException(status_code=404, detail="Price not found")

    changes = payload.model_dump(exclude_unset=True, exclude_none=True)
    explicit = set(changes)
    note = changes.pop("note", None)
    if not changes and note is None:
        raise HTTPException(status_code=422, detail="Nothing to change")
    if "observed_on" in changes:
        changes["observed_on"] = _check_day(changes["observed_on"])
    if "market_name" in changes:
        changes["market_name"] = _market(changes["market_name"])
    merged = {**row, **changes}
    # Explicitly contradictory figures are refused. A stale bound left over from the
    # wrong reading (correct 7510 -> 7150 and the old 7460 floor no longer fits) is
    # dropped instead, because that bound came from the same misread message.
    _check_band(
        changes.get("min_price"), merged.get("modal_price"), changes.get("max_price")
    )
    for bound, breaks in (
        ("min_price", lambda v, m: v > m),
        ("max_price", lambda v, m: v < m),
    ):
        value, modal = merged.get(bound), merged.get("modal_price")
        if bound not in explicit and value is not None and modal is not None and breaks(value, modal):
            changes[bound] = None
            merged[bound] = None
    _check_band(merged.get("min_price"), merged.get("modal_price"), merged.get("max_price"))

    now = datetime.now(timezone.utc)
    updates = {
        **changes,
        "price": merged.get("modal_price"),
        "validation_status": "admin_approved",
        "admin_override": True,
        "edited_by": admin.id,
        "edited_at": now,
        "reviewed_by": admin.id,
        "reviewed_at": now,
        "reviewer_note": note,
        "updated_at": now,
        # The stored arrow described the old figure; the screens recompute it.
        "direction": None,
    }
    if not row.get("original"):
        # Keep what the chat actually said, once, so a correction can be checked.
        updates["original"] = {
            key: row.get(key)
            for key in ("market_name", "state", "observed_on", "modal_price", "min_price",
                        "max_price", "arrivals", "arrivals_unit", "grade", "validation_status")
        }
    await db.market_observations.update_one({"_id": row["_id"]}, {"$set": updates})
    superseded = await _supersede_others(db, merged, row["_id"])
    await _audit(db, admin.id, "price_edited", "market_observation", price_id,
                 {"changes": changes, "superseded": superseded})
    fresh = await db.market_observations.find_one({"_id": row["_id"]})
    return {"success": True, "price": _out(fresh), "superseded": superseded}
