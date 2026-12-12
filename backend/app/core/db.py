"""Mongo connection + index setup."""

import logging

from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from app.core.config import settings

logger = logging.getLogger(__name__)

_client = AsyncIOMotorClient(settings.MONGO_URL)
db: AsyncIOMotorDatabase = _client[settings.DB_NAME]


def get_db() -> AsyncIOMotorDatabase:
    return db


def close_client() -> None:
    _client.close()


async def ensure_indexes() -> None:
    await db.users.create_index("mobile", unique=True)
    await db.otp_challenges.create_index("mobile")
    await db.otp_challenges.create_index("expires_at")
    await db.refresh_tokens.create_index("token_hash", unique=True)
    await db.refresh_tokens.create_index("user_id")

    await db.business_profiles.create_index("owner_user_id")
    await db.business_profiles.create_index("verification_status")
    await db.business_profiles.create_index([("business_name", "text"), ("overview", "text")])
    await db.business_profiles.create_index([("state", 1), ("business_types", 1)])
    await db.business_profiles.create_index("primary_contact_mobile")
    # An import of 13,000 rows asks "is this business already listed?" once per row.
    # A folded key answers it with an index instead of a case-insensitive regex scan
    # of the whole collection, which made the import quadratic.
    await db.business_profiles.create_index("match_key")

    await db.business_contacts.create_index("business_id")
    await db.business_contacts.create_index("mobile")
    await db.business_commodities.create_index([("business_id", 1), ("commodity_id", 1)])
    await db.verification_records.create_index("business_id")
    await db.mutual_contact_matches.create_index([("user_id", 1), ("matched_business_id", 1)])
    await db.saved_traders.create_index([("user_id", 1), ("business_id", 1)], unique=True)

    await db.commodities.create_index("slug", unique=True)
    await db.commodities.create_index("category")
    await db.commodity_grades.create_index("commodity_id")

    await db.market_observations.create_index([("commodity_id", 1), ("observed_on", -1)])
    await db.market_observations.create_index("validation_status")
    await db.market_sources.create_index("name", unique=True)
    await db.raw_market_inputs.create_index("received_at")
    await db.market_reports.create_index([("commodity_id", 1), ("report_date", -1)])
    await db.market_news.create_index("published_at")
    await db.saved_news.create_index([("user_id", 1), ("news_id", 1)], unique=True)

    await db.forecasts.create_index([("commodity_id", 1), ("created_at", -1)])
    await db.forecast_outcomes.create_index("forecast_id")

    await db.watchlist.create_index([("user_id", 1), ("commodity_id", 1)], unique=True)
    await db.price_alerts.create_index([("user_id", 1), ("status", 1)])
    await db.user_contacts.create_index([("user_id", 1), ("mobile_hash", 1)], unique=True)
    await db.user_contacts.create_index("mobile_hash")
    await db.notifications.create_index([("user_id", 1), ("created_at", -1)])
    await db.subscriptions.create_index("user_id", unique=True)
    await db.contact_events.create_index([("user_id", 1), ("contact_date", 1)])
    await db.admin_audit_logs.create_index([("created_at", -1)])
    await db.analytics_events.create_index([("created_at", -1)])
    logger.info("Mongo indexes ensured")
