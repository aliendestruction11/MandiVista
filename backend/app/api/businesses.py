"""Business Profile + Contact Business + Saved Traders (PRD §21, §23-§25)."""

from datetime import datetime, timezone
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.api.deps import get_current_user, to_object_id
from app.core.db import get_db
from app.models.entities import AnalyticsEvent, ContactEvent, SavedTrader, User
from app.services.directory import (
    TYPE_LABELS,
    card,
    commodity_names,
    mask_gst,
    mask_mobile,
    mutual_count,
    relevance_score,
)
from app.services.mutual import initials_of, my_contact_map, mutual_names, mutual_with_user
from app.services.entitlements import (
    FEATURES,
    effective_plan,
    get_or_create_subscription,
    remaining_daily_contacts,
)

router = APIRouter(tags=["businesses"])


@router.get("/businesses/{business_id}")
async def business_profile(business_id: str, user: User = Depends(get_current_user)):
    db = get_db()
    doc = await db.business_profiles.find_one({"_id": to_object_id(business_id)})
    if not doc or not doc.get("is_published"):
        raise HTTPException(status_code=404, detail="Business not found")

    sub = await get_or_create_subscription(db, user.id)
    plan = effective_plan(sub)
    identities_visible = FEATURES[plan]["mutual_contact_identities"]
    # Pro sees the full contact details; Free sees them masked and is offered the
    # upgrade. The daily contact quota still applies to the tap-to-call action.
    full_contacts = plan != "free"

    mutual_total = await mutual_count(db, user.id, business_id)
    mutual_items: list[dict[str, Any]] = []
    if mutual_total:
        # Everyone sees initials (they hint, not identify); full names are a Pro feature.
        for item in await mutual_names(db, user.id, business_id):
            mutual_items.append(
                {"initials": initials_of(item["name"]),
                 **({"name": item["name"], "source": item["source"]} if identities_visible else {})}
            )

    contacts = await db.business_contacts.find(
        {"business_id": business_id, "status": "active"}
    ).to_list(20)

    # Mutual contacts per contact person: a person who is a MandiVista user is compared by
    # their own phonebook; the first listed contact falls back to the business owner's.
    my_map = await my_contact_map(db, user.id)
    contact_mutuals: list[dict[str, Any]] = []
    for index, c in enumerate(contacts):
        person = await db.users.find_one({"mobile": c.get("mobile")}) if c.get("mobile") else None
        if person is not None:
            overlap = await mutual_with_user(db, user.id, str(person["_id"]), my_map)
        elif index == 0:
            overlap = await mutual_names(db, user.id, business_id) if mutual_total else []
        else:
            overlap = []
        contact_mutuals.append(
            {
                "count": len(overlap),
                "identities_visible": identities_visible,
                "items": overlap if identities_visible else [],
            }
        )

    saved = await db.saved_traders.find_one({"user_id": user.id, "business_id": business_id})
    remaining = await remaining_daily_contacts(db, user.id, sub)
    already_contacted_today = await db.contact_events.find_one(
        {
            "user_id": user.id,
            "business_id": business_id,
            "contact_date": datetime.now(timezone.utc).date().isoformat(),
        }
    )

    # Related businesses: relevance-driven, may include promoted visibility but never irrelevant.
    own_commodity_ids = {
        link["commodity_id"]
        for link in await db.business_commodities.find({"business_id": business_id}).to_list(50)
    }
    related_docs = await db.business_profiles.find(
        {"is_published": True, "_id": {"$ne": to_object_id(business_id)}}
    ).to_list(300)
    scored = []
    for candidate in related_docs:
        if candidate.get("owner_user_id") == user.id:
            continue
        cand_commodities = {
            link["commodity_id"]
            for link in await db.business_commodities.find(
                {"business_id": str(candidate["_id"])}
            ).to_list(50)
        }
        score = relevance_score(candidate, own_commodity_ids, cand_commodities, doc.get("state"))
        if score > 0:
            scored.append((score, candidate))
    scored.sort(key=lambda pair: -pair[0])

    await db.analytics_events.insert_one(
        AnalyticsEvent(
            user_id=user.id, event="profile_view", props={"business_id": business_id}
        ).to_mongo()
    )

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
        "address": doc.get("address"),
        "business_since": doc.get("business_since"),
        "overview": doc.get("overview"),
        "primary_contact_name": doc.get("primary_contact_name"),
        "initials": doc.get("initials"),
        "logo_url": doc.get("logo_url"),
        "website": doc.get("website"),
        "verification_status": doc.get("verification_status"),
        "is_verified": doc.get("verification_status") == "verified",
        "trusted_by_mandivista": doc.get("trusted_by_mandivista", False),
        "featured": doc.get("featured", False),
        "gst_masked": mask_gst(doc.get("gst_number")),
        "gst_number": doc.get("gst_number") if full_contacts else None,
        "contacts_visible": full_contacts,
        "gst_verified": bool(doc.get("gst_number")) and doc.get("verification_status") == "verified",
        "iec_number": doc.get("iec_number"),
        "commodities": await commodity_names(db, business_id),
        # Without the entitlement the real number and email are not sent at all —
        # not even as null keys, so there is no field for a later change to fill in.
        "contacts": [
            {
                "label": c.get("contact_name") or TYPE_LABELS.get(types[0] if types else "", ""),
                "type": c.get("contact_type"),
                "masked_mobile": mask_mobile(c.get("mobile")),
                "whatsapp_enabled": c.get("whatsapp_enabled", True),
                **({"mobile": c.get("mobile"), "email": c.get("email")} if full_contacts else {}),
            }
            for c in contacts
        ],
        "contact_mutuals": contact_mutuals,
        "mutual_contacts": {
            "count": mutual_total,
            "identities_visible": identities_visible,
            "items": mutual_items,
        },
        "related": [await card(db, candidate, user.id) for score, candidate in scored[:6]],
        "saved": bool(saved),
        "contact_access": {
            "plan": plan,
            "remaining_today": remaining,
            "unlimited": remaining is None,
            "counted_today": bool(already_contacted_today),
        },
    }


class ContactIn(BaseModel):
    channel: Literal["call", "whatsapp"]
    commodity: str | None = None


@router.post("/businesses/{business_id}/contact")
async def contact_business(
    business_id: str, payload: ContactIn, user: User = Depends(get_current_user)
):
    """One business counts as one contact for the day even if both channels are used."""
    db = get_db()
    doc = await db.business_profiles.find_one({"_id": to_object_id(business_id)})
    if not doc or not doc.get("is_published"):
        raise HTTPException(status_code=404, detail="Business not found")

    sub = await get_or_create_subscription(db, user.id)
    plan = effective_plan(sub)
    limit = FEATURES[plan]["daily_business_contacts"]
    today = datetime.now(timezone.utc).date().isoformat()

    existing = await db.contact_events.find_one(
        {"user_id": user.id, "business_id": business_id, "contact_date": today}
    )

    if limit is not None and not existing:
        used = await db.contact_events.count_documents({"user_id": user.id, "contact_date": today})
        if used >= limit:
            raise HTTPException(
                status_code=402,
                detail=(
                    "Contacting businesses is a Pro feature. Upgrade to Pro to call or message them."
                    if limit == 0
                    else f"You have used all {limit} free business contacts for today. "
                    "Upgrade to Pro for unlimited contacts."
                ),
            )

    if existing:
        await db.contact_events.update_one(
            {"_id": existing["_id"]}, {"$addToSet": {"channels": payload.channel}}
        )
    else:
        await db.contact_events.insert_one(
            ContactEvent(
                user_id=user.id,
                business_id=business_id,
                contact_date=today,
                channels=[payload.channel],
            ).to_mongo()
        )

    contact = await db.business_contacts.find_one(
        {"business_id": business_id, "contact_type": "primary", "status": "active"}
    ) or await db.business_contacts.find_one({"business_id": business_id, "status": "active"})
    mobile = (contact or {}).get("mobile") or doc.get("primary_contact_mobile") or ""
    digits = "".join(ch for ch in mobile if ch.isdigit())[-10:]

    commodity_label = payload.commodity or "commodity"
    message = (
        f"Hello, I found your business on MandiVista. "
        f"I would like to discuss {commodity_label} business with you."
    )

    await db.analytics_events.insert_one(
        AnalyticsEvent(
            user_id=user.id,
            event=f"contact_{payload.channel}",
            props={"business_id": business_id},
        ).to_mongo()
    )

    remaining = await remaining_daily_contacts(db, user.id, sub)
    return {
        "success": True,
        "channel": payload.channel,
        # Deep links only — the number is never rendered as plain text in the UI.
        "link": f"tel:+91{digits}"
        if payload.channel == "call"
        else f"whatsapp://send?phone=91{digits}&text={message}",
        "web_link": f"https://wa.me/91{digits}?text={message}"
        if payload.channel == "whatsapp"
        else None,
        "prefilled_message": message if payload.channel == "whatsapp" else None,
        "remaining_today": remaining,
        "unlimited": remaining is None,
    }


@router.post("/businesses/{business_id}/save")
async def toggle_saved(business_id: str, user: User = Depends(get_current_user)):
    db = get_db()
    existing = await db.saved_traders.find_one({"user_id": user.id, "business_id": business_id})
    if existing:
        await db.saved_traders.delete_one({"_id": existing["_id"]})
        return {"saved": False}
    await db.saved_traders.insert_one(
        SavedTrader(user_id=user.id, business_id=business_id).to_mongo()
    )
    await db.analytics_events.insert_one(
        AnalyticsEvent(
            user_id=user.id, event="saved_trader", props={"business_id": business_id}
        ).to_mongo()
    )
    return {"saved": True}


@router.get("/saved-traders")
async def saved_traders(user: User = Depends(get_current_user)):
    db = get_db()
    saved = await db.saved_traders.find({"user_id": user.id}).sort("created_at", -1).to_list(200)
    items = []
    for entry in saved:
        doc = await db.business_profiles.find_one({"_id": to_object_id(entry["business_id"])})
        if doc:
            items.append(await card(db, doc, user.id))
    return {"items": items}
