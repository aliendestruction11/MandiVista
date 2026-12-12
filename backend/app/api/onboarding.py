"""Concise onboarding (PRD §7) + immediate app access with Pending Verification (PRD §8)."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException

from app.api.auth import _public_user
from app.api.admin import _match_key
from app.api.deps import get_current_user, to_object_id
from app.core.db import get_db
from app.models.entities import (
    AnalyticsEvent,
    BusinessCommodity,
    BusinessContact,
    BusinessProfile,
    LanguageIn,
    Notification,
    OnboardingIn,
    User,
    VerificationRecord,
)
from app.services.entitlements import entitlements, get_or_create_subscription

router = APIRouter(tags=["onboarding"])


def _initials(name: str) -> str:
    parts = [p for p in (name or "").strip().split() if p]
    if not parts:
        return "MV"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[1][0]).upper()


@router.post("/onboarding")
async def complete_onboarding(payload: OnboardingIn, user: User = Depends(get_current_user)):
    db = get_db()
    now = datetime.now(timezone.utc)

    if not payload.name.strip():
        raise HTTPException(status_code=400, detail="Please enter your name")
    if not payload.business_name.strip():
        raise HTTPException(status_code=400, detail="Please enter your business name")
    if not payload.business_types:
        raise HTTPException(status_code=400, detail="Select at least one business type")

    existing = await db.business_profiles.find_one({"owner_user_id": user.id})
    if not existing:
        # Claim flow: a real owner takes over an admin-created directory record that
        # was added with their mobile number (PRD §17). Their onboarding input becomes
        # authoritative and the record re-enters the pending verification queue.
        existing = await db.business_profiles.find_one(
            {"owner_user_id": None, "primary_contact_mobile": user.mobile}
        )

    profile = BusinessProfile(
        owner_user_id=user.id,
        business_name=payload.business_name.strip(),
        business_types=payload.business_types,
        city=payload.city.strip(),
        state=payload.state.strip(),
        primary_contact_name=payload.name.strip(),
        primary_contact_mobile=user.mobile,
        verification_status="pending",
        is_published=False,
        initials=_initials(payload.business_name),
    )

    if existing:
        business_id = str(existing["_id"])
        update = profile.to_mongo()
        update.pop("created_at", None)
        update["updated_at"] = now
        # Keyed like an imported listing, so a later directory import recognises this
        # business instead of adding it a second time.
        update["match_key"] = _match_key(profile.business_name, profile.city)
        await db.business_profiles.update_one({"_id": existing["_id"]}, {"$set": update})
    else:
        result = await db.business_profiles.insert_one(
            {**profile.to_mongo(), "match_key": _match_key(profile.business_name, profile.city)}
        )
        business_id = str(result.inserted_id)
        await db.business_contacts.insert_one(
            BusinessContact(
                business_id=business_id,
                contact_name=payload.name.strip(),
                contact_type="primary",
                mobile=user.mobile,
            ).to_mongo()
        )
        await db.verification_records.insert_one(
            VerificationRecord(business_id=business_id, status="pending").to_mongo()
        )

    await db.business_commodities.delete_many({"business_id": business_id})
    if payload.commodity_ids:
        await db.business_commodities.insert_many(
            [
                BusinessCommodity(business_id=business_id, commodity_id=cid).to_mongo()
                for cid in payload.commodity_ids
            ]
        )
        # Traded commodities seed the watchlist, which is also the notification set (PRD §60).
        for cid in payload.commodity_ids:
            await db.watchlist.update_one(
                {"user_id": user.id, "commodity_id": cid},
                {"$setOnInsert": {"user_id": user.id, "commodity_id": cid, "created_at": now,
                                   "updated_at": now}},
                upsert=True,
            )

    await db.users.update_one(
        {"_id": to_object_id(user.id)},
        {
            "$set": {
                "name": payload.name.strip(),
                "onboarding_completed": True,
                "contacts_permission_granted": payload.contacts_permission_granted,
                "updated_at": now,
            }
        },
    )

    await db.notifications.insert_one(
        Notification(
            user_id=user.id,
            notif_type="verification_update",
            title="Profile submitted for verification",
            body="You have full access to MandiVista while our team reviews your business.",
        ).to_mongo()
    )
    await db.analytics_events.insert_one(
        AnalyticsEvent(
            user_id=user.id,
            event="onboarding_completed",
            props={"business_types": payload.business_types, "state": payload.state},
        ).to_mongo()
    )

    refreshed = User.from_mongo(await db.users.find_one({"_id": to_object_id(user.id)}))
    sub = await get_or_create_subscription(db, user.id)
    return {
        "success": True,
        "user": _public_user(refreshed),
        "business": await _public_business(business_id),
        "entitlements": entitlements(sub),
    }


@router.get("/me")
async def me(user: User = Depends(get_current_user)):
    db = get_db()
    business = await db.business_profiles.find_one({"owner_user_id": user.id})
    sub = await get_or_create_subscription(db, user.id)
    from app.services.mutual import businesses_with_mutuals

    mutual_count = sum((await businesses_with_mutuals(db, user.id)).values())
    unread = await db.notifications.count_documents({"user_id": user.id, "read": False})
    return {
        "user": _public_user(user),
        "business": await _public_business(str(business["_id"])) if business else None,
        "entitlements": entitlements(sub),
        "mutual_contacts_count": mutual_count,
        "unread_notifications": unread,
    }


@router.patch("/me/language")
async def set_language(payload: LanguageIn, user: User = Depends(get_current_user)):
    db = get_db()
    await db.users.update_one(
        {"_id": to_object_id(user.id)},
        {"$set": {"language": payload.language, "updated_at": datetime.now(timezone.utc)}},
    )
    return {"success": True, "language": payload.language}


async def _public_business(business_id: str) -> dict | None:
    db = get_db()
    doc = await db.business_profiles.find_one({"_id": to_object_id(business_id)})
    profile = BusinessProfile.from_mongo(doc)
    if not profile:
        return None
    links = await db.business_commodities.find({"business_id": business_id}).to_list(200)
    commodity_ids = [link["commodity_id"] for link in links]
    commodities = []
    if commodity_ids:
        oids = [to_object_id(cid) for cid in commodity_ids]
        async for c in db.commodities.find({"_id": {"$in": oids}}):
            commodities.append({"id": str(c["_id"]), "name": c["name"], "slug": c["slug"]})
    return {
        "id": profile.id,
        "business_name": profile.business_name,
        "business_types": profile.business_types,
        "city": profile.city,
        "state": profile.state,
        "address": profile.address,
        "business_since": profile.business_since,
        "overview": profile.overview,
        "primary_contact_name": profile.primary_contact_name,
        "gst_number": profile.gst_number,
        "iec_number": profile.iec_number,
        "verification_status": profile.verification_status,
        "trusted_by_mandivista": profile.trusted_by_mandivista,
        "initials": profile.initials,
        "is_published": profile.is_published,
        "commodities": commodities,
    }
