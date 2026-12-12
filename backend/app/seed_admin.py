"""Admin seed — the super admin account, plus (development only) demo WhatsApp groups
and a batch of sample raw messages.

The groups and messages are invented. They are created only when SEED_DEMO_DATA is on,
are flagged `is_sample`, and are removed by Admin → Demo data → Remove. A deployed
database gets its sources from real chat imports and its messages from real groups.
"""

import logging
from datetime import datetime, timedelta, timezone

from app.core.config import settings
from app.core.db import get_db
from app.models.entities import MarketSource, RawMarketInput, User

logger = logging.getLogger(__name__)

# Development placeholder. A deployed host sets ADMIN_MOBILE instead and this number is
# demoted, because it is public knowledge.
PLACEHOLDER_ADMIN_MOBILE = "9999000001"
ADMIN_MOBILE = settings.ADMIN_MOBILE or PLACEHOLDER_ADMIN_MOBILE

if settings.ADMIN_MOBILE and not (
    len(settings.ADMIN_MOBILE) == 10 and settings.ADMIN_MOBILE.isdigit() and settings.ADMIN_MOBILE[0] in "6789"
):
    raise RuntimeError("ADMIN_MOBILE must be a 10-digit Indian mobile number, without +91")

GROUPS = [
    ("Kota Coriander Mandi", ["coriander-seed"], ["Kota"]),
    ("Unjha Market Updates", ["jeera", "fennel"], ["Unjha"]),
    ("Gujarat Spices Prices", ["fennel", "jeera"], ["Gondal", "Unjha"]),
    ("Rajasthan Mandi Bhav", ["mustard", "coriander-seed"], ["Sri Ganganagar", "Kota"]),
    ("MP Mandi Samachar", ["coriander-seed", "soybean", "chana"], ["Neemuch", "Indore"]),
]

MESSAGES = [
    ("Kota Coriander Mandi", "Kota Mandi Dhaniya Double Parrot Quality 7250-7300 Rs/Quintal aavak 4200 bags"),
    ("Kota Coriander Mandi", "Kota coriander seed Eagle 6900-7050 Rs, arrivals steady 3800 bags"),
    ("Kota Coriander Mandi", "Dhaniya Badami Kota 6600 to 6750 rs quintal"),
    ("Unjha Market Updates", "Unjha Jeera Bold 22700-22900 Rs/Quintal, 6500 bags"),
    ("Unjha Market Updates", "Unjha cumin seed FAQ 21800-22000 rs quintal aavak 5200 bori"),
    ("Unjha Market Updates", "Unjha variyali fennel Export Quality 12400-12500 Rs"),
    ("Gujarat Spices Prices", "Gondal fennel seed Export Quality 12300-12600 Rs/Quintal 1800 bags"),
    ("Gujarat Spices Prices", "Gondal saunf bold 11900-12100 rs quintal"),
    ("Rajasthan Mandi Bhav", "Sri Ganganagar mustard seed FAQ 5550-5650 Rs/Quintal, 2900 bags"),
    ("Rajasthan Mandi Bhav", "Sri Ganganagar sarson 5600 rs quintal aavak 3100 bags"),
    ("MP Mandi Samachar", "Neemuch coriander seed Single Parrot 7050-7150 Rs/Quintal 5100 bags"),
    ("MP Mandi Samachar", "Neemuch dhaniya scooter 6750-6850 rs, arrivals 4400 bags"),
    ("MP Mandi Samachar", "Indore soybean plant delivery 4720-4780 Rs/Quintal"),
    ("MP Mandi Samachar", "Indore chana desi 5850-5950 rs quintal 2200 bags"),
    # Deliberately messy lines — these should fail parsing and show up as failures, not guesses.
    ("MP Mandi Samachar", "Bhav aaj tej hai, kal dekhte hain"),
    ("Gujarat Spices Prices", "Namaskar sabhi vyapari bhaiyon ko"),
]


async def run_admin_seed() -> None:
    db = get_db()
    now = datetime.now(timezone.utc)

    admin = await db.users.find_one({"mobile": ADMIN_MOBILE})
    if not admin:
        doc = User(
            mobile=ADMIN_MOBILE,
            name="MandiVista Admin",
            role="super_admin",
            onboarding_completed=True,
            language="en",
        ).to_mongo()
        await db.users.insert_one(doc)
        logger.info("Seeded super admin %s", ADMIN_MOBILE)
    elif admin.get("role") != "super_admin":
        await db.users.update_one({"_id": admin["_id"]}, {"$set": {"role": "super_admin"}})

    if ADMIN_MOBILE != PLACEHOLDER_ADMIN_MOBILE:
        demoted = await db.users.update_one(
            {"mobile": PLACEHOLDER_ADMIN_MOBILE, "role": {"$ne": "user"}}, {"$set": {"role": "user"}}
        )
        if demoted.modified_count:
            logger.warning("Demoted the placeholder admin %s", PLACEHOLDER_ADMIN_MOBILE)

    if not settings.SEED_DEMO_DATA:
        logger.info("Admin seed complete (no demo groups or messages)")
        return

    source_ids: dict[str, str] = {}
    for index, (name, commodities, markets) in enumerate(GROUPS):
        existing = await db.market_sources.find_one({"name": name})
        if existing:
            source_ids[name] = str(existing["_id"])
            continue
        doc = MarketSource(
            name=name,
            source_type="whatsapp_report",
            commodity_coverage=commodities,
            market_coverage=markets,
            is_active=True,
        ).to_mongo()
        doc["is_sample"] = True
        result = await db.market_sources.insert_one(doc)
        source_ids[name] = str(result.inserted_id)
        logger.info("Seeded WhatsApp source %s", name)

    if await db.raw_market_inputs.count_documents({"is_sample": True}) == 0:
        for index, (group, text) in enumerate(MESSAGES):
            doc = RawMarketInput(
                source_id=source_ids.get(group),
                channel="whatsapp",
                content_type="text",
                raw_text=text,
                received_at=now - timedelta(minutes=index * 7 + 3),
            ).to_mongo()
            doc["is_sample"] = True
            await db.raw_market_inputs.insert_one(doc)
        logger.info("Seeded %s raw WhatsApp messages", len(MESSAGES))

    logger.info("Admin seed complete")
