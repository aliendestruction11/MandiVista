"""Mutual Contacts — phone-number matching ONLY (PRD §22).

No business-name matching. No connection requests. Free users see the count,
Pro/Elite see identities — enforced here on the server.
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends

from app.api.auth import normalise_mobile
from app.api.deps import get_current_user, to_object_id
from app.core.db import get_db
from app.core.security import sha256
from app.models.entities import ContactsSyncIn, MutualContactMatch, User
from app.services.entitlements import (
    FEATURES,
    effective_plan,
    get_or_create_subscription,
)

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.post("/sync")
async def sync_contacts(payload: ContactsSyncIn, user: User = Depends(get_current_user)):
    db = get_db()
    now = datetime.now(timezone.utc)

    normalised: set[str] = set()
    for raw in payload.mobiles[:5000]:
        try:
            normalised.add(normalise_mobile(raw))
        except Exception:
            continue

    own_business = await db.business_profiles.find_one({"owner_user_id": user.id})
    own_id = str(own_business["_id"]) if own_business else None

    matched_business_ids: set[str] = set()
    if normalised:
        mobiles = list(normalised)
        async for doc in db.business_profiles.find(
            {"primary_contact_mobile": {"$in": mobiles}, "verification_status": {"$ne": "rejected"}}
        ):
            matched_business_ids.add(str(doc["_id"]))
        async for doc in db.business_contacts.find({"mobile": {"$in": mobiles}, "status": "active"}):
            matched_business_ids.add(doc["business_id"])

    matched_business_ids.discard(own_id)

    await db.mutual_contact_matches.update_many({"user_id": user.id}, {"$set": {"status": "stale"}})
    for business_id in matched_business_ids:
        business = await db.business_profiles.find_one({"_id": to_object_id(business_id)})
        if not business:
            continue
        await db.mutual_contact_matches.update_one(
            {"user_id": user.id, "matched_business_id": business_id},
            {
                "$set": {
                    "status": "active",
                    "matched_mobile_hash": sha256(business.get("primary_contact_mobile", "")),
                    "updated_at": now,
                },
                "$setOnInsert": {
                    "user_id": user.id,
                    "matched_business_id": business_id,
                    "created_at": now,
                },
            },
            upsert=True,
        )

    await db.users.update_one(
        {"_id": to_object_id(user.id)},
        {"$set": {"contacts_permission_granted": True, "updated_at": now}},
    )
    await db.analytics_events.insert_one(
        {
            "user_id": user.id,
            "event": "mutual_contacts_synced",
            "props": {"scanned": len(normalised), "matched": len(matched_business_ids)},
            "created_at": now,
            "updated_at": now,
        }
    )
    return {"scanned": len(normalised), "matched": len(matched_business_ids)}


@router.get("/mutual")
async def mutual_contacts(user: User = Depends(get_current_user)):
    db = get_db()
    sub = await get_or_create_subscription(db, user.id)
    plan = effective_plan(sub)
    can_see_identities = FEATURES[plan]["mutual_contact_identities"]

    matches = await db.mutual_contact_matches.find(
        {"user_id": user.id, "status": "active"}
    ).to_list(500)
    result = {"count": len(matches), "identities_visible": can_see_identities, "items": []}
    if not can_see_identities:
        return result

    for match in matches:
        business = await db.business_profiles.find_one(
            {"_id": to_object_id(match["matched_business_id"])}
        )
        if not business:
            continue
        result["items"].append(
            {
                "id": str(business["_id"]),
                "business_name": business["business_name"],
                "business_types": business.get("business_types", []),
                "city": business.get("city"),
                "state": business.get("state"),
                "initials": business.get("initials"),
                "verification_status": business.get("verification_status"),
            }
        )
    return result
