"""Connect — business discovery (PRD §14-§20)."""

import re
from typing import Any, Literal, Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.api.deps import get_current_user, to_object_id
from app.api.reference import BUSINESS_TYPES
from app.core.db import get_db
from app.models.entities import AnalyticsEvent, HelpRequest, User
from app.services.directory import card, relevance_score

router = APIRouter(tags=["connect"])

RECOMMENDED_LIMIT = 6
FEATURED_LIMIT = 6


def _compact(count: int) -> str:
    if count >= 1000:
        return f"{count / 1000:.1f}K+".replace(".0K", "K")
    return str(count)


async def _user_context(db, user: User) -> tuple[set[str], str | None]:
    own = await db.business_profiles.find_one({"owner_user_id": user.id})
    state = own.get("state") if own else None
    watch = await db.watchlist.find({"user_id": user.id}).to_list(500)
    commodity_ids = {w["commodity_id"] for w in watch}
    if own:
        links = await db.business_commodities.find({"business_id": str(own["_id"])}).to_list(50)
        commodity_ids |= {link["commodity_id"] for link in links}
    return commodity_ids, state


async def _commodity_ids_for(db, business_id: str) -> set[str]:
    links = await db.business_commodities.find({"business_id": business_id}).to_list(50)
    return {link["commodity_id"] for link in links}


@router.get("/connect/home")
async def connect_home(user: User = Depends(get_current_user)):
    db = get_db()
    own = await db.business_profiles.find_one({"owner_user_id": user.id})
    own_id = str(own["_id"]) if own else None
    user_commodities, user_state = await _user_context(db, user)

    types = []
    for bt in BUSINESS_TYPES:
        count = await db.business_profiles.count_documents(
            {"business_types": bt["key"], "is_published": True}
        )
        types.append({**bt, "count": count, "count_label": _compact(count)})

    published = await db.business_profiles.find(
        {"is_published": True, "_id": {"$ne": to_object_id(own_id)} if own_id else {"$exists": True}}
    ).to_list(400)

    scored = []
    for doc in published:
        doc_commodities = await _commodity_ids_for(db, str(doc["_id"]))
        scored.append(
            (relevance_score(doc, user_commodities, doc_commodities, user_state), doc)
        )

    # Recommended: organic relevance only. Featured flag is deliberately ignored here.
    scored.sort(key=lambda pair: -pair[0])
    recommended = [doc for score, doc in scored][:RECOMMENDED_LIMIT]

    # Featured: premium visibility, but only among businesses that are actually relevant.
    featured_pool = [doc for score, doc in scored if doc.get("featured") and score > 0]
    if not featured_pool:
        featured_pool = [doc for score, doc in scored if doc.get("featured")]
    featured = featured_pool[:FEATURED_LIMIT]

    return {
        "business_types": types,
        "recommended": [await card(db, doc, user.id) for doc in recommended],
        "featured": [await card(db, doc, user.id) for doc in featured],
    }


@router.get("/connect/search")
async def connect_search(
    user: User = Depends(get_current_user),
    q: str = Query(default=""),
    state: str | None = Query(default=None),
    business_type: str | None = Query(default=None),
    commodity: str | None = Query(default=None),
    verified_only: bool = Query(default=False),
    limit: int = Query(default=30, le=60),
):
    db = get_db()
    own = await db.business_profiles.find_one({"owner_user_id": user.id})
    own_id = str(own["_id"]) if own else None
    user_commodities, user_state = await _user_context(db, user)

    query: dict[str, Any] = {"is_published": True}
    if state:
        query["state"] = state
    if business_type:
        query["business_types"] = business_type
    if verified_only:
        query["verification_status"] = "verified"

    term = q.strip()
    if term:
        # Natural-language-ish search: match name, city, state, business type or commodity.
        tokens = [t for t in re.split(r"\s+", term.lower()) if len(t) > 1]
        matched_commodity_ids: set[str] = set()
        async for c in db.commodities.find({}):
            haystack = f"{c['name']} {c.get('name_hi') or ''} {c['slug']}".lower()
            if any(tok in haystack for tok in tokens):
                matched_commodity_ids.add(str(c["_id"]))

        type_matches = [
            bt["key"] for bt in BUSINESS_TYPES if any(tok in bt["label"].lower() for tok in tokens)
        ]

        ors: list[dict[str, Any]] = [
            {"business_name": {"$regex": re.escape(term), "$options": "i"}},
            {"city": {"$regex": re.escape(term), "$options": "i"}},
            {"state": {"$regex": re.escape(term), "$options": "i"}},
        ]
        for tok in tokens:
            ors.append({"business_name": {"$regex": re.escape(tok), "$options": "i"}})
            ors.append({"city": {"$regex": re.escape(tok), "$options": "i"}})
            ors.append({"state": {"$regex": re.escape(tok), "$options": "i"}})
        if type_matches:
            ors.append({"business_types": {"$in": type_matches}})
        if matched_commodity_ids:
            links = await db.business_commodities.find(
                {"commodity_id": {"$in": list(matched_commodity_ids)}}
            ).to_list(2000)
            ids = [to_object_id(link["business_id"]) for link in links]
            if ids:
                ors.append({"_id": {"$in": ids}})
        query["$or"] = ors

    docs = await db.business_profiles.find(query).to_list(400)
    if commodity:
        links = await db.business_commodities.find({"commodity_id": commodity}).to_list(2000)
        allowed = {link["business_id"] for link in links}
        docs = [d for d in docs if str(d["_id"]) in allowed]
    if own_id:
        docs = [d for d in docs if str(d["_id"]) != own_id]

    scored = []
    for doc in docs:
        doc_commodities = await _commodity_ids_for(db, str(doc["_id"]))
        score = relevance_score(doc, user_commodities, doc_commodities, user_state)
        if term and term.lower() in doc["business_name"].lower():
            score += 12
        scored.append((score, doc))
    scored.sort(key=lambda pair: -pair[0])

    await db.analytics_events.insert_one(
        AnalyticsEvent(
            user_id=user.id,
            event="search",
            props={"q": term, "results": len(scored), "success": bool(scored)},
        ).to_mongo()
    )

    return {
        "count": len(scored),
        "results": [await card(db, doc, user.id) for score, doc in scored[:limit]],
    }


class HelpRequestIn(BaseModel):
    text: str


@router.post("/help-requests")
async def create_help_request(payload: HelpRequestIn, user: User = Depends(get_current_user)):
    """Private request to the MandiVista team. Never becomes a public lead (PRD §20)."""
    db = get_db()
    text = payload.text.strip()
    if len(text) < 8:
        return {"success": False, "detail": "Please describe what you are looking for"}
    await db.help_requests.insert_one(HelpRequest(user_id=user.id, raw_text=text).to_mongo())
    await db.analytics_events.insert_one(
        AnalyticsEvent(user_id=user.id, event="help_request_created", props={}).to_mongo()
    )
    return {"success": True}


class TradeRequestIn(BaseModel):
    """Structured request to the MandiVista team (brokerage / "find me a contact")."""

    kind: Literal["brokerage", "find_contact"]
    side: Literal["buy", "sell", "both"] = "both"
    commodity: str = Field(min_length=2, max_length=80)
    quantity: Optional[float] = Field(default=None, gt=0, le=10_000_000)
    unit: Literal["quintal", "ton", "bags"] = "quintal"
    location: str = Field(default="", max_length=120)
    target_price: Optional[float] = Field(default=None, gt=0, le=100_000_000)
    timeline: Literal["urgent", "this_week", "flexible"] = "flexible"
    note: str = Field(default="", max_length=500)
    contact_name: str = Field(min_length=2, max_length=80)
    contact_mobile: str = Field(pattern=r"^\d{10}$")
    best_time: Literal["anytime", "morning", "afternoon", "evening"] = "anytime"


@router.post("/requests")
async def create_trade_request(payload: TradeRequestIn, user: User = Depends(get_current_user)):
    """Private lead for the MandiVista team. It is never shown to other traders."""
    db = get_db()
    data = payload.model_dump()
    qty = f"{payload.quantity:g} {payload.unit}" if payload.quantity else "quantity not given"
    kind = "Brokerage" if payload.kind == "brokerage" else "Find a contact"
    text = f"{kind}: {payload.side} {payload.commodity}, {qty}" + (
        f", {payload.location}" if payload.location else ""
    )
    await db.help_requests.insert_one(
        HelpRequest(user_id=user.id, raw_text=text, structured=data).to_mongo()
    )
    await db.analytics_events.insert_one(
        AnalyticsEvent(user_id=user.id, event="trade_request_created", props={"kind": payload.kind}).to_mongo()
    )
    return {"success": True}
