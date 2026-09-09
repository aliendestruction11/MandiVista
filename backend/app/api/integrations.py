"""Integration settings — super admin only.

Credentials are written here and read nowhere else. Responses contain masked
values only, so the frontend never receives a usable secret even for an admin.
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models.entities import AdminAuditLog, User
from app.services.integrations import (
    INTEGRATIONS,
    IntegrationError,
    describe,
    describe_all,
    save_integration,
    set_active,
    test_integration,
)

router = APIRouter(prefix="/admin/integrations", tags=["admin-integrations"])


async def require_super_admin(user: User = Depends(get_current_user)) -> User:
    """Only a super admin may see or change credentials."""
    if user.role != "super_admin":
        raise HTTPException(status_code=403, detail="Super admin access required")
    return user


async def _audit(db, admin_id: str, action: str, key: str, detail: dict | None = None):
    await db.admin_audit_logs.insert_one(
        AdminAuditLog(
            admin_user_id=admin_id,
            action=action,
            record_type="integration",
            record_id=key,
            new_value=detail,
        ).to_mongo()
    )


class SaveIn(BaseModel):
    provider: str = Field(min_length=2, max_length=40)
    # Values are free-form per provider; secrets left blank keep what is stored.
    values: dict[str, str] = Field(default_factory=dict)


class ActivateIn(BaseModel):
    active: bool


@router.get("")
async def list_integrations(admin: User = Depends(require_super_admin)):
    db = get_db()
    return {
        "items": await describe_all(db),
        "note": "Secrets are encrypted on the server. Only the last four characters are ever shown.",
    }


@router.get("/{key}")
async def get_integration(key: str, admin: User = Depends(require_super_admin)):
    if key not in INTEGRATIONS:
        raise HTTPException(status_code=404, detail="Unknown integration")
    return await describe(get_db(), key)


@router.put("/{key}")
async def save(key: str, payload: SaveIn, admin: User = Depends(require_super_admin)):
    if key not in INTEGRATIONS:
        raise HTTPException(status_code=404, detail="Unknown integration")
    db = get_db()
    try:
        result = await save_integration(db, key, payload.provider, payload.values, admin.id)
    except IntegrationError as error:
        raise HTTPException(status_code=422, detail=str(error))
    # Never log the values themselves.
    await _audit(db, admin.id, "integration_saved", key, {"provider": payload.provider})
    return result


@router.post("/{key}/test")
async def test(key: str, admin: User = Depends(require_super_admin)):
    if key not in INTEGRATIONS:
        raise HTTPException(status_code=404, detail="Unknown integration")
    db = get_db()
    try:
        result = await test_integration(db, key)
    except IntegrationError as error:
        raise HTTPException(status_code=422, detail=str(error))
    await _audit(db, admin.id, "integration_tested", key, {"ok": result["ok"]})
    return {**result, "integration": await describe(db, key)}


@router.post("/{key}/activate")
async def activate(key: str, payload: ActivateIn, admin: User = Depends(require_super_admin)):
    if key not in INTEGRATIONS:
        raise HTTPException(status_code=404, detail="Unknown integration")
    db = get_db()
    try:
        result = await set_active(db, key, payload.active, admin.id)
    except IntegrationError as error:
        raise HTTPException(status_code=422, detail=str(error))
    await _audit(
        db,
        admin.id,
        "integration_activated" if payload.active else "integration_deactivated",
        key,
    )
    return result
