"""What counts as demo data, and how to remove it.

Demo data is anything invented to make the app look populated before real data
existed: synthetic prices, made-up WhatsApp groups, sample queue messages, demo
business profiles and demo news stories. It is created only when SEED_DEMO_DATA is
on. Databases seeded before that flag existed still hold some, so a super admin can
remove it from the admin dashboard.

Real data (chat imports, approved WhatsApp messages, Sea of India export prices,
admin entries) never carries these markers and is never touched.
"""

from app.seed import DEMO_SOURCE_NAME, LEGACY_DEMO_SOURCE_NAME

# Sources an older seed created by name although nothing ever fed them. They are
# removed only when no price or message points at them.
LEGACY_UNFED_SOURCES = (
    "Market Wizard",
    "Agriworld",
    "Krishi Vyapaar Services",
    "Curated Broker Reports",
    "UPAg",
    "TRADESTAT / DGCI&S",
    "IMD Weather",
)


async def demo_source_ids(db) -> list[str]:
    """Sources whose every price is synthetic."""
    ids = []
    async for source in db.market_sources.find(
        {"$or": [{"is_sample": True}, {"name": {"$in": [DEMO_SOURCE_NAME, LEGACY_DEMO_SOURCE_NAME]}}]},
        {"_id": 1},
    ):
        ids.append(str(source["_id"]))
    return ids


async def demo_observation_query(db) -> dict:
    return {"$or": [{"is_demo": True}, {"source_id": {"$in": await demo_source_ids(db)}}]}


# Demo business profiles created before the is_sample marker existed. They were all
# owned by the literal string "seed", which no real sign-up can produce.
DEMO_OWNER = "seed"


def _sample_business_query() -> dict:
    return {"$or": [{"is_sample": True}, {"owner_user_id": DEMO_OWNER}]}


async def _sample_business_ids(db) -> list[str]:
    return [str(b["_id"]) async for b in db.business_profiles.find(_sample_business_query(), {"_id": 1})]


async def demo_data_counts(db) -> dict:
    source_ids = await demo_source_ids(db)
    unfed = await _unreferenced_legacy_sources(db)
    return {
        "prices": await db.market_observations.count_documents(await demo_observation_query(db)),
        "sample_messages": await db.raw_market_inputs.count_documents(
            {"$or": [{"is_sample": True}, {"source_id": {"$in": source_ids}}]}
        ),
        "sources": len(source_ids) + len(unfed),
        "businesses": await db.business_profiles.count_documents(_sample_business_query()),
        "news": await db.market_news.count_documents({"is_sample": True}),
    }


async def _unreferenced_legacy_sources(db) -> list:
    found = []
    async for source in db.market_sources.find({"name": {"$in": list(LEGACY_UNFED_SOURCES)}}):
        sid = str(source["_id"])
        used = await db.market_observations.count_documents({"source_id": sid}, limit=1) or \
            await db.raw_market_inputs.count_documents({"source_id": sid}, limit=1)
        if not used:
            found.append(source["_id"])
    return found


async def clear_demo_data(db) -> dict:
    """Delete every demo price, sample message and invented source. Idempotent."""
    source_ids = await demo_source_ids(db)
    prices = await db.market_observations.delete_many(await demo_observation_query(db))
    messages = await db.raw_market_inputs.delete_many(
        {"$or": [{"is_sample": True}, {"source_id": {"$in": source_ids}}]}
    )
    from bson import ObjectId

    oids = [ObjectId(s) for s in source_ids] + await _unreferenced_legacy_sources(db)
    sources = await db.market_sources.delete_many({"_id": {"$in": oids}}) if oids else None

    # Demo businesses, with everything hanging off them, and demo stories.
    business_ids = await _sample_business_ids(db)
    if business_ids:
        for collection in (db.business_contacts, db.business_commodities, db.saved_traders, db.contact_events):
            await collection.delete_many({"business_id": {"$in": business_ids}})
    businesses = await db.business_profiles.delete_many(_sample_business_query())
    news_ids = [str(n["_id"]) async for n in db.market_news.find({"is_sample": True}, {"_id": 1})]
    if news_ids:
        await db.saved_news.delete_many({"news_id": {"$in": news_ids}})
    news = await db.market_news.delete_many({"is_sample": True})

    return {
        "prices": prices.deleted_count,
        "sample_messages": messages.deleted_count,
        "sources": sources.deleted_count if sources else 0,
        "businesses": businesses.deleted_count,
        "news": news.deleted_count,
    }
