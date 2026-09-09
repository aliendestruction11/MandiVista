"""Emergent Managed Object Storage.

Commodity photographs (PRD §57) are uploaded by admins and served back through our
own API, so the storage key never leaves the backend. Screens only ever see the
`photo_url` recorded on the commodity document.
"""

import logging
import os

import requests

logger = logging.getLogger(__name__)

STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY")
APP_NAME = "mandivista"

_storage_key: str | None = None


class StorageError(RuntimeError):
    """Raised when object storage cannot serve the request."""


def init_storage() -> str:
    global _storage_key
    if _storage_key:
        return _storage_key
    if not EMERGENT_KEY:
        raise StorageError("EMERGENT_LLM_KEY is not configured")
    response = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_KEY}, timeout=30)
    if response.status_code != 200:
        raise StorageError(f"Storage init failed ({response.status_code})")
    _storage_key = response.json()["storage_key"]
    return _storage_key


def _reset() -> None:
    global _storage_key
    _storage_key = None


def put_object(path: str, data: bytes, content_type: str) -> dict:
    key = init_storage()
    response = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data,
        timeout=120,
    )
    if response.status_code == 503:
        _reset()
        key = init_storage()
        response = requests.put(
            f"{STORAGE_URL}/objects/{path}",
            headers={"X-Storage-Key": key, "Content-Type": content_type},
            data=data,
            timeout=120,
        )
    if response.status_code == 402:
        raise StorageError("Storage quota exhausted — add credits to upload photos")
    if response.status_code != 200:
        raise StorageError(f"Upload failed ({response.status_code})")
    return response.json()


def get_object(path: str) -> tuple[bytes, str]:
    key = init_storage()
    response = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    if response.status_code == 503:
        _reset()
        key = init_storage()
        response = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    if response.status_code != 200:
        raise StorageError(f"Could not read object ({response.status_code})")
    return response.content, response.headers.get("Content-Type", "application/octet-stream")


def commodity_photo_path(commodity_id: str, extension: str) -> str:
    return f"{APP_NAME}/commodities/{commodity_id}/{extension}"
