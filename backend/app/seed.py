"""Idempotent seed data.

Seeds the reference layer the app needs to function (commodities, grades, market
sources) plus a modest normalized market-observation history so Batch 3 has real
structured data flowing through the same pipeline the live sources will use.

Commodity photographs are intentionally left empty: PRD §57 requires authentic
licensed photography, which is sourced in the Commodities/Market batches.
"""

import logging
import random
from datetime import datetime, timedelta, timezone

from app.core.config import settings
from app.core.db import get_db
from app.models.entities import Commodity, CommodityGrade, MarketObservation, MarketSource

logger = logging.getLogger(__name__)

COMMODITIES = [
    ("coriander-seed", "Dhaniya", "धनिया", "spices", 7800, "Kota", "Rajasthan"),
    ("jeera", "Jeera", "जीरा", "spices", 22500, "Unjha", "Gujarat"),
    ("turmeric", "Turmeric", "हल्दी", "spices", 13800, "Nizamabad", "Telangana"),
    ("red-chilli", "Red Chilli", "लाल मिर्च", "spices", 16400, "Guntur", "Andhra Pradesh"),
    ("fennel", "Saunf", "सौंफ", "spices", 11200, "Mandsaur", "Madhya Pradesh"),
    ("wheat", "Wheat", "गेहूं", "grains", 2680, "Indore", "Madhya Pradesh"),
    ("maize", "Maize", "मक्का", "grains", 2190, "Davangere", "Karnataka"),
    ("paddy", "Paddy", "धान", "grains", 2310, "Karnal", "Haryana"),
    ("barley", "Barley", "जौ", "grains", 2050, "Jaipur", "Rajasthan"),
    ("chana", "Chana", "चना", "pulses", 6150, "Delhi", "Delhi"),
    ("tur-arhar", "Tur", "तूर", "pulses", 9800, "Latur", "Maharashtra"),
    ("moong", "Moong", "मूंग", "pulses", 7450, "Jalna", "Maharashtra"),
    ("urad", "Urad", "उड़द", "pulses", 8300, "Indore", "Madhya Pradesh"),
    ("soybean", "Soybean", "सोयाबीन", "oilseeds", 4620, "Indore", "Madhya Pradesh"),
    ("mustard", "Mustard", "सरसों", "oilseeds", 5480, "Jaipur", "Rajasthan"),
    ("groundnut", "Groundnut", "मूंगफली", "oilseeds", 6350, "Rajkot", "Gujarat"),
    ("cotton", "Cotton", "कपास", "cotton", 7250, "Rajkot", "Gujarat"),
    ("kapas-narma", "Kapas", "नरमा", "cotton", 7050, "Adilabad", "Telangana"),
]

# A second reporting mandi per commodity, so the app shows what it is for: the same
# good priced differently across trading centres. Pairs are the real trading centres
# named in the approved mockups (design-references/06-my-market.png, 07-commodities.png).
# Seed data only — real prices arrive through the WhatsApp ingestion pipeline.
SECONDARY_MARKETS = {
    "coriander-seed": ("Gondal", "Gujarat"),
    "jeera": ("Jodhpur", "Rajasthan"),
    "turmeric": ("Erode", "Tamil Nadu"),
    "red-chilli": ("Warangal", "Telangana"),
    "fennel": ("Neemuch", "Madhya Pradesh"),
    "wheat": ("Bhopal", "Madhya Pradesh"),
    "maize": ("Nizamabad", "Telangana"),
    "paddy": ("Kaithal", "Haryana"),
    "barley": ("Kota", "Rajasthan"),
    "chana": ("Akola", "Maharashtra"),
    "tur-arhar": ("Akola", "Maharashtra"),
    "moong": ("Merta City", "Rajasthan"),
    "urad": ("Jalgaon", "Maharashtra"),
    "soybean": ("Ujjain", "Madhya Pradesh"),
    "mustard": ("Alwar", "Rajasthan"),
    "groundnut": ("Junagadh", "Gujarat"),
    "cotton": ("Adilabad", "Telangana"),
    "kapas-narma": ("Warangal", "Telangana"),
}

CORIANDER_GRADES = [
    ("Double Parrot", "Bright green, uniform bold berries — the premium export grade.", "Bright green"),
    ("Single Parrot", "Green with mild colour variation, strong domestic and export demand.", "Green"),
    ("Scooter", "Medium body with mixed colour, widely used by grinding units.", "Green-yellow"),
    ("Eagle", "Bold berry with lighter colour, favoured for oil and seed use.", "Light green"),
    ("Badami", "Almond-toned berries, mainly domestic grinding and masala blends.", "Badami / tan"),
]

# Synthetic prices (development and tests only) are filed under this source, and
# every row also carries is_demo=True, so they can never be mistaken for a real feed
# and can always be removed. Databases seeded before this change filed them under
# "AGMARKNET"; nothing in the app has ever ingested real AGMARKNET data.
DEMO_SOURCE_NAME = "Demo prices (synthetic)"
LEGACY_DEMO_SOURCE_NAME = "AGMARKNET"


async def run_seed() -> None:
    db = get_db()
    now = datetime.now(timezone.utc)

    # --- commodities ----------------------------------------------------
    for slug, name, name_hi, category, base_price, market, state in COMMODITIES:
        initial = Commodity(
            slug=slug,
            name=name,
            name_hi=name_hi,
            category=category,
            description=None,
            photo_url=None,
            encyclopedia={"reference_market": market, "reference_state": state},
        ).to_mongo()
        initial.pop("name", None)  # `name` is set below; Mongo rejects it in both operators
        await db.commodities.update_one(
            {"slug": slug},
            # The trade name follows this list on every start-up, so databases seeded earlier
            # pick up renames (e.g. "Coriander Seed" -> "Dhaniya").
            {"$set": {"name": name}, "$setOnInsert": initial},
            upsert=True,
        )

    coriander = await db.commodities.find_one({"slug": "coriander-seed"})
    # Once an admin has edited this commodity's varieties they own them: putting a
    # deleted grade back, or a renamed one back alongside its new name, on every
    # restart would quietly undo their work.
    if coriander and not coriander.get("grades_curated_by_admin"):
        coriander_id = str(coriander["_id"])
        for grade_name, description, colour in CORIANDER_GRADES:
            existing = await db.commodity_grades.find_one(
                {"commodity_id": coriander_id, "grade_name": grade_name}
            )
            if not existing:
                await db.commodity_grades.insert_one(
                    CommodityGrade(
                        commodity_id=coriander_id,
                        grade_name=grade_name,
                        description=description,
                        colour=colour,
                        characteristics=[],
                        photo_url=None,
                    ).to_mongo()
                )

    # --- demo prices (60 days) — development and tests only -------------
    if settings.SEED_DEMO_DATA and await db.market_observations.count_documents({}) == 0:
        await db.market_sources.update_one(
            {"name": DEMO_SOURCE_NAME},
            {"$setOnInsert": {**MarketSource(name=DEMO_SOURCE_NAME, source_type="demo").to_mongo(), "is_sample": True}},
            upsert=True,
        )
        demo_source = await db.market_sources.find_one({"name": DEMO_SOURCE_NAME})
        source_id = str(demo_source["_id"])
        rng = random.Random(20260601)
        docs = []
        for slug, name, _hi, _cat, base_price, market, state in COMMODITIES:
            commodity = await db.commodities.find_one({"slug": slug})
            if not commodity:
                continue
            commodity_id = str(commodity["_id"])
            price = float(base_price)
            # Each mandi quotes the same commodity slightly differently.
            venues = [(market, state, 1.0)]
            secondary = SECONDARY_MARKETS.get(slug)
            if secondary:
                venues.append((secondary[0], secondary[1], rng.uniform(0.985, 1.012)))
            for offset in range(59, -1, -1):
                day = (now - timedelta(days=offset)).date().isoformat()
                drift = rng.uniform(-0.022, 0.024)
                price = max(base_price * 0.82, price * (1 + drift))
                for venue_name, venue_state, venue_factor in venues:
                    modal = round(price * venue_factor, 2)
                    spread = modal * rng.uniform(0.02, 0.05)
                    arrivals = round(rng.uniform(3500, 12500), 0)
                    docs.append(
                        MarketObservation(
                            commodity_id=commodity_id,
                            market_name=venue_name,
                            state=venue_state,
                            observed_on=day,
                            price=modal,
                            min_price=round(modal - spread, 2),
                            max_price=round(modal + spread, 2),
                            modal_price=modal,
                            arrivals=arrivals,
                            direction="up" if drift > 0 else "down",
                            source_id=source_id,
                            validation_status="auto_validated",
                        ).to_mongo()
                        | {"is_demo": True, "arrivals_unit": "bags"}
                    )
        if docs:
            await db.market_observations.insert_many(docs)
        logger.info("Seeded %s demo market observations", len(docs))

    logger.info("Seed complete")
