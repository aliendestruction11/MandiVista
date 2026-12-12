"""Business directory shaping + ranking (PRD §17-§21).

Ranking order is always: verified/reliable, then relevance. Paid placement can
never lift an irrelevant business above a relevant one — Featured results are a
separate, relevance-filtered list rendered below Recommended.
"""

from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.deps import to_object_id

TYPE_LABELS = {
    "trader": "Trader",
    "exporter": "Exporter",
    "importer": "Importer",
    "broker": "Broker",
    "processor": "Processor",
    "warehouse": "Warehouse",
}


def mask_mobile(mobile: str | None) -> str:
    """Numbers are never exposed as plain text through the profile UI (PRD §77)."""
    if not mobile:
        return ""
    digits = "".join(ch for ch in mobile if ch.isdigit())[-10:]
    if len(digits) < 4:
        return "•••• ••••"
    return f"+91 •••• •••{digits[-3:]}"


def mask_gst(gst: str | None) -> str | None:
    if not gst:
        return None
    return f"{gst[:4]}•••••••{gst[-3:]}" if len(gst) > 8 else "•••••"


async def commodity_names(db: AsyncIOMotorDatabase, business_id: str) -> list[dict[str, Any]]:
    links = await db.business_commodities.find({"business_id": business_id}).to_list(50)
    ids = [to_object_id(link["commodity_id"]) for link in links]
    if not ids:
        return []
    out = []
    async for doc in db.commodities.find({"_id": {"$in": ids}}):
        out.append(
            {
                "id": str(doc["_id"]),
                "slug": doc["slug"],
                "name": doc["name"],
                "name_hi": doc.get("name_hi"),
                "photo_url": doc.get("photo_url"),
            }
        )
    return out


async def mutual_count(db: AsyncIOMotorDatabase, user_id: str, business_id: str) -> int:
    from app.services.mutual import mutual_for_business

    overlap = await mutual_for_business(db, user_id, business_id)
    return overlap["count"]


async def card(
    db: AsyncIOMotorDatabase, doc: dict, user_id: str, with_mutual: bool = True
) -> dict[str, Any]:
    business_id = str(doc["_id"])
    types = doc.get("business_types", [])
    return {
        "id": business_id,
        "business_name": doc["business_name"],
        "business_types": types,
        "business_type_labels": [TYPE_LABELS.get(t, t) for t in types],
        "city": doc.get("city"),
        "state": doc.get("state"),
        # Blank for a business abroad; the screens fall back to the country.
        "country": doc.get("country") or "India",
        "initials": doc.get("initials"),
        "logo_url": doc.get("logo_url"),
        "verification_status": doc.get("verification_status"),
        "is_verified": doc.get("verification_status") == "verified",
        "trusted_by_mandivista": doc.get("trusted_by_mandivista", False),
        "featured": doc.get("featured", False),
        "commodities": await commodity_names(db, business_id),
        "mutual_contacts": await mutual_count(db, user_id, business_id) if with_mutual else 0,
        "mutual_initials": await _mutual_initials(db, user_id, business_id) if with_mutual else [],
    }


def relevance_score(
    doc: dict, user_commodity_ids: set[str], doc_commodity_ids: set[str], user_state: str | None
) -> float:
    score = 0.0
    overlap = len(user_commodity_ids & doc_commodity_ids)
    score += overlap * 6
    if user_state and doc.get("state") == user_state:
        score += 3
    if doc.get("verification_status") == "verified":
        score += 5
    if doc.get("trusted_by_mandivista"):
        score += 2
    return score


async def _mutual_initials(db, user_id: str, business_id: str) -> list[str]:
    from app.services.mutual import initials_of, mutual_names
    return [initials_of(i["name"]) for i in (await mutual_names(db, user_id, business_id, limit=3))]
