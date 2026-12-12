"""Push notifications through Expo's service.

A device registers its Expo push token; the server sends to it when an alert fires. Tokens
go stale when an app is reinstalled or uninstalled, so Expo's "DeviceNotRegistered" reply
removes the token rather than being retried.
"""

import logging
from datetime import datetime, timezone
from typing import Any

import httpx

logger = logging.getLogger(__name__)

EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"
#: Expo accepts up to 100 messages per request.
BATCH = 100


async def save_token(db, user_id: str, token: str, platform: str | None = None) -> None:
    now = datetime.now(timezone.utc)
    await db.push_tokens.update_one(
        {"token": token},
        {
            "$set": {"user_id": user_id, "platform": platform, "updated_at": now},
            "$setOnInsert": {"token": token, "created_at": now},
        },
        upsert=True,
    )


async def forget_token(db, token: str) -> int:
    result = await db.push_tokens.delete_one({"token": token})
    return result.deleted_count


async def tokens_for(db, user_ids: list[str]) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    async for row in db.push_tokens.find({"user_id": {"$in": user_ids}}):
        out.setdefault(row["user_id"], []).append(row["token"])
    return out


async def send(db, messages: list[dict[str, Any]]) -> int:
    """Deliver messages already addressed with a `to` token. Returns how many Expo accepted."""
    if not messages:
        return 0
    sent = 0
    async with httpx.AsyncClient(timeout=20) as client:
        for start in range(0, len(messages), BATCH):
            chunk = messages[start : start + BATCH]
            try:
                response = await client.post(EXPO_PUSH_URL, json=chunk)
                response.raise_for_status()
                tickets = response.json().get("data", [])
            except Exception as exc:  # a push is never worth failing the caller for
                logger.warning("Push send failed: %s", exc)
                continue
            for message, ticket in zip(chunk, tickets):
                if ticket.get("status") == "ok":
                    sent += 1
                    continue
                error = (ticket.get("details") or {}).get("error")
                if error == "DeviceNotRegistered":
                    await forget_token(db, message["to"])
                else:
                    logger.warning("Push rejected: %s", ticket)
    return sent


def message_for(token: str, title: str, body: str, data: dict | None = None) -> dict[str, Any]:
    return {
        "to": token,
        "title": title,
        "body": body,
        "sound": "default",
        "channelId": "default",
        "priority": "high",
        "data": data or {},
    }
