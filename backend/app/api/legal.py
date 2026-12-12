"""Policy, terms, consent records and account deletion (DPDP Act, 2023).

Consent here is a stored record, not a side effect of an OS permission dialog: it carries the
purpose, the version of the notice that was shown and the time, so a withdrawal can be proved
and an old consent can be matched to the words the user actually read.
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from fastapi.responses import HTMLResponse
from pydantic import BaseModel

from app.api.deps import get_current_user, to_object_id
from app.core.db import get_db
from app.data.legal import CONTACT_CONSENT_NOTICE, POLICY_VERSION, PRIVACY, TERMS
from app.models.entities import User

router = APIRouter(tags=["legal"])

#: Collections holding personal data, and the field each one keys on.
#: Payment records are deliberately absent: the policy keeps invoices for as long as tax law
#: requires, and the subscription row is what proves what was charged.
USER_DATA = [
    ("user_contacts", "user_id"),
    ("watchlist", "user_id"),
    ("price_alerts", "user_id"),
    ("saved_traders", "user_id"),
    ("saved_news", "user_id"),
    ("notifications", "user_id"),
    ("contact_events", "user_id"),
    ("user_preferences", "user_id"),
    ("help_requests", "user_id"),
    ("analytics_events", "user_id"),
    ("refresh_tokens", "user_id"),
    ("consents", "user_id"),
    ("push_tokens", "user_id"),
]


def _sections(doc: list[tuple[str, list[str]]]) -> list[dict]:
    return [{"title": title, "body": body} for title, body in doc]


@router.get("/legal/privacy")
async def privacy_policy():
    return {"version": POLICY_VERSION, "title": "Privacy Policy", "sections": _sections(PRIVACY)}


@router.get("/legal/terms")
async def terms_of_use():
    return {"version": POLICY_VERSION, "title": "Terms of Use", "sections": _sections(TERMS)}


@router.get("/legal/consent-notice")
async def consent_notice():
    """The exact notice shown before contact matching is switched on."""
    return CONTACT_CONSENT_NOTICE


def _html(title: str, doc: list[tuple[str, list[str]]]) -> str:
    body = "".join(
        f"<h2>{t}</h2>" + "".join(f"<p>{p}</p>" for p in paras) for t, paras in doc
    )
    return (
        "<!doctype html><html lang='en'><head><meta charset='utf-8'>"
        "<meta name='viewport' content='width=device-width,initial-scale=1'>"
        f"<title>MandiVista — {title}</title><style>"
        "body{font-family:system-ui,-apple-system,sans-serif;max-width:720px;margin:0 auto;"
        "padding:32px 20px;color:#0B1F3A;line-height:1.6}h1{font-size:1.6rem}"
        "h2{font-size:1.05rem;margin-top:28px}p{margin:8px 0}"
        "small{color:#64748B}</style></head><body>"
        f"<h1>MandiVista — {title}</h1><small>Version {POLICY_VERSION}</small>{body}"
        "</body></html>"
    )


@router.get("/legal/privacy.html", response_class=HTMLResponse)
async def privacy_html():
    """Public page for the Play Store listing, which needs a URL rather than a screen."""
    return HTMLResponse(_html("Privacy Policy", PRIVACY))


@router.get("/legal/terms.html", response_class=HTMLResponse)
async def terms_html():
    return HTMLResponse(_html("Terms of Use", TERMS))


# --- consent records ----------------------------------------------------------------


class ConsentIn(BaseModel):
    purpose: str = "contact_sync"
    granted: bool
    version: str | None = None


async def record_consent(db, user_id: str, purpose: str, granted: bool, version: str | None) -> dict:
    now = datetime.now(timezone.utc)
    doc = {
        "user_id": user_id,
        "purpose": purpose,
        "granted": granted,
        "version": version or POLICY_VERSION,
        "updated_at": now,
    }
    await db.consents.update_one(
        {"user_id": user_id, "purpose": purpose},
        {"$set": doc, "$setOnInsert": {"created_at": now}},
        upsert=True,
    )
    return doc


async def has_consent(db, user_id: str, purpose: str = "contact_sync") -> bool:
    row = await db.consents.find_one({"user_id": user_id, "purpose": purpose})
    return bool(row and row.get("granted"))


@router.get("/consents")
async def my_consents(user: User = Depends(get_current_user)):
    db = get_db()
    rows = await db.consents.find({"user_id": user.id}).to_list(20)
    return {
        "policy_version": POLICY_VERSION,
        "items": [
            {
                "purpose": r["purpose"],
                "granted": bool(r.get("granted")),
                "version": r.get("version"),
                "updated_at": r.get("updated_at"),
            }
            for r in rows
        ],
    }


@router.post("/consents")
async def set_consent(payload: ConsentIn, user: User = Depends(get_current_user)):
    """Give or withdraw a consent. Withdrawing erases what that consent allowed us to keep."""
    db = get_db()
    doc = await record_consent(db, user.id, payload.purpose, payload.granted, payload.version)
    erased = 0
    if payload.purpose == "contact_sync" and not payload.granted:
        result = await db.user_contacts.delete_many({"user_id": user.id})
        erased = result.deleted_count
        await db.users.update_one(
            {"_id": to_object_id(user.id)},
            {"$set": {"contacts_permission_granted": False, "updated_at": doc["updated_at"]}},
        )
    return {"purpose": doc["purpose"], "granted": doc["granted"], "version": doc["version"], "erased": erased}


# --- account deletion ----------------------------------------------------------------


@router.delete("/account")
async def delete_account(user: User = Depends(get_current_user)):
    """In-app account deletion, which the Play Store requires and the DPDP Act expects."""
    db = get_db()
    now = datetime.now(timezone.utc)
    removed: dict[str, int] = {}
    for collection, field in USER_DATA:
        result = await db[collection].delete_many({field: user.id})
        if result.deleted_count:
            removed[collection] = result.deleted_count

    # An owned directory listing is unlinked rather than deleted: it is a business record other
    # members may have saved, and it goes back to being unclaimed.
    await db.business_profiles.update_many(
        {"owner_user_id": user.id},
        {"$set": {"owner_user_id": None, "publication_status": "unlisted", "updated_at": now}},
    )
    await db.users.delete_one({"_id": to_object_id(user.id)})
    return {"deleted": True, "removed": removed}
