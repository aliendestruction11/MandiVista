"""Mobile + OTP authentication (PRD §6). No email login anywhere."""

import logging
import re
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user, to_object_id
from app.core.config import settings
from app.core.db import get_db
from app.core.security import (
    create_access_token,
    create_refresh_token,
    generate_otp,
    hash_otp,
    sha256,
    verify_otp,
)
from app.models.entities import (
    AnalyticsEvent,
    OtpChallenge,
    RefreshIn,
    RefreshToken,
    RequestOtpIn,
    User,
    VerifyOtpIn,
)
from app.services.entitlements import entitlements, get_or_create_subscription
from app.services.sms import get_sms_provider

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["auth"])

MOBILE_RE = re.compile(r"^[6-9]\d{9}$")


def normalise_mobile(raw: str) -> str:
    digits = re.sub(r"\D", "", raw or "")
    if digits.startswith("91") and len(digits) == 12:
        digits = digits[2:]
    if len(digits) > 10:
        digits = digits[-10:]
    if not MOBILE_RE.match(digits):
        raise HTTPException(status_code=400, detail="Enter a valid 10-digit Indian mobile number")
    return digits


def _now() -> datetime:
    return datetime.now(timezone.utc)


@router.post("/request-otp")
async def request_otp(payload: RequestOtpIn):
    mobile = normalise_mobile(payload.mobile)
    db = get_db()
    now = _now()

    recent_sends = await db.otp_challenges.count_documents(
        {"mobile": mobile, "created_at": {"$gte": now - timedelta(hours=1)}}
    )
    if recent_sends >= settings.OTP_MAX_SENDS_PER_HOUR:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many attempts. Please try again after some time.",
        )

    live = await db.otp_challenges.find_one(
        {"mobile": mobile, "consumed": False, "expires_at": {"$gt": now}},
        sort=[("created_at", -1)],
    )
    if live:
        last_sent = live.get("last_sent_at") or live["created_at"]
        if last_sent.tzinfo is None:
            last_sent = last_sent.replace(tzinfo=timezone.utc)
        wait = settings.OTP_RESEND_COOLDOWN_SECONDS - int((now - last_sent).total_seconds())
        if wait > 0:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Please wait {wait}s before requesting a new code",
            )

    await db.otp_challenges.update_many(
        {"mobile": mobile, "consumed": False}, {"$set": {"consumed": True}}
    )

    code = generate_otp()
    challenge = OtpChallenge(
        mobile=mobile,
        code_hash=hash_otp(code),
        expires_at=now + timedelta(seconds=settings.OTP_TTL_SECONDS),
    )
    await db.otp_challenges.insert_one(challenge.to_mongo())

    provider = await get_sms_provider()
    await provider.send_otp(mobile, code)

    existing = await db.users.find_one({"mobile": mobile})
    response = {
        "sent": True,
        "mobile": mobile,
        "masked_mobile": f"+91 {mobile[:2]}XXX XX{mobile[-3:]}",
        "expires_in": settings.OTP_TTL_SECONDS,
        "resend_after": settings.OTP_RESEND_COOLDOWN_SECONDS,
        "is_new_user": existing is None,
    }
    if provider.exposes_code and mobile != settings.ADMIN_MOBILE:
        # Development-only convenience so the flow is testable before SMS credentials exist.
        response["dev_code"] = code
    return response


@router.post("/verify-otp")
async def verify_otp_route(payload: VerifyOtpIn):
    mobile = normalise_mobile(payload.mobile)
    db = get_db()
    now = _now()

    doc = await db.otp_challenges.find_one(
        {"mobile": mobile, "consumed": False}, sort=[("created_at", -1)]
    )
    challenge = OtpChallenge.from_mongo(doc)
    if not challenge:
        raise HTTPException(status_code=400, detail="Request a new code to continue")

    expires_at = challenge.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < now:
        raise HTTPException(status_code=400, detail="That code has expired. Request a new one.")

    # Claim an attempt atomically before checking the code, so parallel guesses
    # cannot slip past the cap between a read and a write.
    claimed = await db.otp_challenges.update_one(
        {
            "_id": to_object_id(challenge.id),
            "consumed": False,
            "attempts": {"$lt": settings.OTP_MAX_ATTEMPTS},
        },
        {"$inc": {"attempts": 1}},
    )
    if not claimed.modified_count:
        await db.otp_challenges.update_one(
            {"_id": to_object_id(challenge.id)}, {"$set": {"consumed": True}}
        )
        raise HTTPException(status_code=429, detail="Too many wrong attempts. Request a new code.")

    if not verify_otp(payload.code.strip(), challenge.code_hash):
        remaining = settings.OTP_MAX_ATTEMPTS - (challenge.attempts + 1)
        detail = "Incorrect code."
        if remaining > 0:
            detail = f"Incorrect code. {remaining} attempt{'s' if remaining != 1 else ''} left."
        raise HTTPException(status_code=400, detail=detail)

    used = await db.otp_challenges.update_one(
        {"_id": to_object_id(challenge.id), "consumed": False},
        {"$set": {"consumed": True, "updated_at": now}},
    )
    if not used.modified_count:
        # Another request already spent this code.
        raise HTTPException(status_code=400, detail="Request a new code to continue")

    user_doc = await db.users.find_one({"mobile": mobile})
    if user_doc:
        user = User.from_mongo(user_doc)
        # Reactivation restores the prior account state (PRD §66).
        if user.account_status == "deactivated":
            await db.users.update_one(
                {"_id": to_object_id(user.id)},
                {"$set": {"account_status": "active", "updated_at": now}},
            )
            user.account_status = "active"
        await db.users.update_one(
            {"_id": to_object_id(user.id)}, {"$set": {"last_login_at": now, "updated_at": now}}
        )
        is_new = False
    else:
        user = User(mobile=mobile)
        result = await db.users.insert_one(user.to_mongo())
        user.id = str(result.inserted_id)
        is_new = True

    sub = await get_or_create_subscription(db, user.id)
    tokens = await _issue_tokens(user)
    await db.analytics_events.insert_one(
        AnalyticsEvent(
            user_id=user.id, event="signup" if is_new else "login", props={"mobile": mobile}
        ).to_mongo()
    )

    return {
        **tokens,
        "is_new_user": is_new,
        "user": _public_user(user),
        "entitlements": entitlements(sub),
    }


@router.post("/refresh")
async def refresh(payload: RefreshIn):
    from app.core.security import decode_token

    decoded = decode_token(payload.refresh_token, "refresh")
    if not decoded:
        raise HTTPException(status_code=401, detail="Session expired. Please sign in again.")
    db = get_db()
    stored = await db.refresh_tokens.find_one(
        {"token_hash": sha256(payload.refresh_token), "revoked": False}
    )
    if not stored:
        raise HTTPException(status_code=401, detail="Session expired. Please sign in again.")
    doc = await db.users.find_one({"_id": to_object_id(decoded["sub"])})
    user = User.from_mongo(doc)
    if not user:
        raise HTTPException(status_code=401, detail="Account not found")
    await db.refresh_tokens.update_one({"_id": stored["_id"]}, {"$set": {"revoked": True}})
    return await _issue_tokens(user)


@router.post("/logout")
async def logout(payload: RefreshIn, user: User = Depends(get_current_user)):
    db = get_db()
    await db.refresh_tokens.update_one(
        {"token_hash": sha256(payload.refresh_token), "user_id": user.id},
        {"$set": {"revoked": True}},
    )
    return {"success": True}


async def _issue_tokens(user: User) -> dict:
    db = get_db()
    access = create_access_token(user.id, user.role)
    refresh_token, expires_at = create_refresh_token(user.id)
    await db.refresh_tokens.insert_one(
        RefreshToken(
            user_id=user.id, token_hash=sha256(refresh_token), expires_at=expires_at
        ).to_mongo()
    )
    return {
        "access_token": access,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "expires_in": settings.ACCESS_TOKEN_TTL_MINUTES * 60,
    }


def _public_user(user: User) -> dict:
    return {
        "id": user.id,
        "name": user.name,
        "mobile": user.mobile,
        "language": user.language,
        "role": user.role,
        "account_status": user.account_status,
        "onboarding_completed": user.onboarding_completed,
        "contacts_permission_granted": user.contacts_permission_granted,
    }
