"""Mutual Contacts = overlap between two users' permitted phone contact books (PRD §22, corrected).

A mutual contact does NOT have to be a MandiVista user. If a number sits in my phonebook and
in the phonebook of the trader I am viewing, that person is a mutual contact.

Privacy rules kept intact:
- Only SHA-256 hashes of numbers are compared; raw numbers are never stored for matching.
- The name shown is the name from MY OWN phonebook, so a viewer never learns a name they did
  not already have.
- Free plan sees the count; Pro sees the names (server-enforced).
"""

from motor.motor_asyncio import AsyncIOMotorDatabase


async def my_contact_map(db: AsyncIOMotorDatabase, user_id: str) -> dict[str, str | None]:
    """hash -> name, from the viewer's own synced phonebook."""
    docs = await db.user_contacts.find({"user_id": user_id}).to_list(20000)
    return {d["mobile_hash"]: d.get("name") for d in docs}


async def _owner_of(db: AsyncIOMotorDatabase, business_id: str) -> str | None:
    from app.api.deps import to_object_id

    business = await db.business_profiles.find_one({"_id": to_object_id(business_id)})
    return business.get("owner_user_id") if business else None


async def mutual_for_business(
    db: AsyncIOMotorDatabase,
    user_id: str,
    business_id: str,
    my_map: dict[str, str | None] | None = None,
) -> dict:
    my_map = my_contact_map(db, user_id) if my_map is None else my_map
    if not isinstance(my_map, dict):
        my_map = await my_map
    if not my_map:
        return {"count": 0, "hashes": []}

    owner_id = await _owner_of(db, business_id)
    if not owner_id or owner_id == user_id:
        return {"count": 0, "hashes": []}

    theirs = await db.user_contacts.find(
        {"user_id": owner_id, "mobile_hash": {"$in": list(my_map.keys())}}
    ).to_list(20000)
    hashes = [d["mobile_hash"] for d in theirs]
    return {"count": len(hashes), "hashes": hashes}


def initials_of(name: str | None) -> str:
    """'Rajesh Kumar' -> 'RK'. Initials only: no face exists for a phonebook contact."""
    words = [w for w in (name or "").replace(".", " ").split() if w[:1].isalnum()]
    if not words:
        return "•"
    return (words[0][0] + (words[1][0] if len(words) > 1 else "")).upper()


async def mutual_names(
    db: AsyncIOMotorDatabase, user_id: str, business_id: str, limit: int = 50
) -> list[dict]:
    my_map = await my_contact_map(db, user_id)
    overlap = await mutual_for_business(db, user_id, business_id, my_map)
    return [
        {"name": my_map.get(h) or "Saved contact", "source": "your phone contacts"}
        for h in overlap["hashes"][:limit]
    ]


async def businesses_with_mutuals(db: AsyncIOMotorDatabase, user_id: str) -> dict[str, int]:
    """business_id -> shared contact count, for every business the viewer overlaps with."""
    my_map = await my_contact_map(db, user_id)
    if not my_map:
        return {}

    counts_by_owner: dict[str, int] = {}
    async for doc in db.user_contacts.find({"mobile_hash": {"$in": list(my_map.keys())}}):
        owner = doc["user_id"]
        if owner == user_id:
            continue
        counts_by_owner[owner] = counts_by_owner.get(owner, 0) + 1

    if not counts_by_owner:
        return {}

    result: dict[str, int] = {}
    async for business in db.business_profiles.find({"owner_user_id": {"$in": list(counts_by_owner)}}):
        result[str(business["_id"])] = counts_by_owner[business["owner_user_id"]]
    return result


async def mutual_with_user(
    db: AsyncIOMotorDatabase,
    viewer_id: str,
    other_user_id: str,
    my_map: dict[str, str | None],
    limit: int = 50,
) -> list[dict]:
    """Viewer's phonebook entries that also sit in `other_user_id`'s phonebook (names are the viewer's own)."""
    if not my_map or not other_user_id or other_user_id == viewer_id:
        return []
    theirs = await db.user_contacts.find(
        {"user_id": other_user_id, "mobile_hash": {"$in": list(my_map.keys())}}
    ).to_list(20000)
    return [
        {"name": my_map.get(d["mobile_hash"]) or "Saved contact", "source": "your phone contacts"}
        for d in theirs[:limit]
    ]
