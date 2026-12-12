"""Contact sync and Mutual Contacts (PRD §22, corrected).

Mutual contacts come from the OVERLAP of two users' permitted phone contact books — the shared
person does not need to be on MandiVista. Only hashes are compared, and the name shown always
comes from the viewer's own phonebook.
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.api.auth import normalise_mobile
from app.api.deps import get_current_user, to_object_id
from app.api.legal import has_consent, record_consent
from app.core.db import get_db
from app.core.security import sha256
from app.models.entities import User
from app.services.entitlements import FEATURES, effective_plan, get_or_create_subscription
from app.services.mutual import businesses_with_mutuals, my_contact_map

router = APIRouter(prefix="/contacts", tags=["contacts"])


class ContactIn(BaseModel):
    mobile: str
    name: str | None = Field(default=None, max_length=80)


class SyncIn(BaseModel):
    # `contacts` carries names; `mobiles` stays supported for number-only clients.
    contacts: list[ContactIn] = Field(default_factory=list)
    mobiles: list[str] = Field(default_factory=list)
    #: The version of the consent notice the user agreed to, sent by the screen that showed it.
    consent_version: str | None = None


@router.post("/sync")
async def sync_contacts(payload: SyncIn, user: User = Depends(get_current_user)):
    db = get_db()
    now = datetime.now(timezone.utc)

    # DPDP: a phone book is only ever read against a consent we can show the user later.
    if payload.consent_version:
        await record_consent(db, user.id, "contact_sync", True, payload.consent_version)
    elif not await has_consent(db, user.id, "contact_sync"):
        raise HTTPException(status_code=403, detail="Contact matching consent not given")

    entries: dict[str, str | None] = {}
    raw_entries = [(c.mobile, c.name) for c in payload.contacts] + [(m, None) for m in payload.mobiles]
    for raw, name in raw_entries[:5000]:
        try:
            mobile = normalise_mobile(raw)
        except Exception:
            continue
        digest = sha256(mobile)
        if name or digest not in entries:
            entries[digest] = name

    for digest, name in entries.items():
        await db.user_contacts.update_one(
            {"user_id": user.id, "mobile_hash": digest},
            {
                "$set": {"name": name, "updated_at": now},
                "$setOnInsert": {"user_id": user.id, "mobile_hash": digest, "created_at": now},
            },
            upsert=True,
        )

    await db.users.update_one(
        {"_id": to_object_id(user.id)},
        {"$set": {"contacts_permission_granted": True, "updated_at": now}},
    )

    matches = await businesses_with_mutuals(db, user.id)
    await db.analytics_events.insert_one(
        {
            "user_id": user.id,
            "event": "mutual_contacts_synced",
            "props": {"scanned": len(entries), "matched": len(matches)},
            "created_at": now,
            "updated_at": now,
        }
    )
    return {"scanned": len(entries), "matched": len(matches), "stored": len(entries)}


@router.get("/mutual")
async def mutual_contacts(user: User = Depends(get_current_user)):
    """Every business the viewer shares at least one phone contact with."""
    db = get_db()
    sub = await get_or_create_subscription(db, user.id)
    plan = effective_plan(sub)
    identities_visible = FEATURES[plan]["mutual_contact_identities"]

    counts = await businesses_with_mutuals(db, user.id)
    my_map = await my_contact_map(db, user.id)

    result = {
        "count": sum(counts.values()),
        "business_count": len(counts),
        "identities_visible": identities_visible,
        "contacts_synced": len(my_map),
        "items": [],
    }
    if not identities_visible or not counts:
        return result

    for business_id, shared in counts.items():
        business = await db.business_profiles.find_one({"_id": to_object_id(business_id)})
        if not business:
            continue
        result["items"].append(
            {
                "id": business_id,
                "business_name": business.get("business_name"),
                "business_types": business.get("business_types", []),
                "city": business.get("city"),
                "state": business.get("state"),
                "initials": business.get("initials"),
                "verification_status": business.get("verification_status"),
                "shared_contacts": shared,
            }
        )
    result["items"].sort(key=lambda item: -item["shared_contacts"])
    return result
