"""Public media reads.

Only commodity photographs are served here and they are public by design — every
trader sees the same picture of dhaniya. Anything private stays behind its own
authenticated route.
"""

from fastapi import APIRouter, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response

from app.services.storage import StorageError, get_object

router = APIRouter(prefix="/media", tags=["media"])

PUBLIC_PREFIX = "mandivista/commodities/"


@router.get("/{path:path}")
async def read_media(path: str):
    if not path.startswith(PUBLIC_PREFIX) or ".." in path:
        raise HTTPException(status_code=404, detail="Not found")
    try:
        content, content_type = await run_in_threadpool(get_object, path)
    except StorageError:
        raise HTTPException(status_code=404, detail="Image not available")
    return Response(
        content=content,
        media_type=content_type,
        headers={"Cache-Control": "public, max-age=86400"},
    )
