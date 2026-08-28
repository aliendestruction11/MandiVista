"""Demo directory + market-news seed for Connect / Business Profile (Batch 2).

These are placeholder businesses so Connect, ranking, Mutual Contacts and the
Business Profile can be exercised end to end. Real businesses arrive through the
admin CSV/Excel import (PRD §80) in Batch 6, at which point this seed is skipped.
"""

import logging
from datetime import datetime, timedelta, timezone

from app.core.db import get_db
from app.models.entities import BusinessContact, BusinessProfile, MarketNews

logger = logging.getLogger(__name__)

# name, types, city, state, commodity slugs, verified, featured, trusted, since, mobile, overview
BUSINESSES = [
    ("VSP Exports Pvt. Ltd.", ["exporter"], "Unjha", "Gujarat",
     ["coriander-seed", "jeera", "fennel"], True, False, True, 2012, "9825011001",
     "Leading exporter of premium quality spices and seeds from India to 40+ countries since 2012."),
    ("Agro Global Impex", ["importer", "trader"], "Delhi", "Delhi",
     ["coriander-seed", "jeera", "moong"], True, False, False, 2009, "9811022002",
     "Importer and distributor of pulses and spices serving north Indian processing units."),
    ("Shree Balaji Traders", ["trader"], "Indore", "Madhya Pradesh",
     ["coriander-seed", "mustard", "fennel"], True, False, False, 2004, "9425033003",
     "Family-run trading house dealing in oilseeds and whole spices across central India."),
    ("RK Global Traders", ["trader", "broker"], "Jaipur", "Rajasthan",
     ["coriander-seed", "fennel", "jeera"], False, False, False, 2015, "9414044004",
     "Rajasthan-based trading and broking house focused on spice mandis of Kota and Ramganj."),
    ("Mehta Impex", ["importer"], "Chennai", "Tamil Nadu",
     ["jeera", "turmeric"], True, False, False, 2011, "9840055005",
     "South India importer supplying spice grinding and blending units."),
    ("Sai Exim Pvt. Ltd.", ["exporter"], "Mumbai", "Maharashtra",
     ["coriander-seed", "jeera", "tur-arhar"], True, False, False, 2008, "9820066006",
     "Container exporter of Indian agri commodities with in-house quality laboratory."),
    ("Oceanic Exports", ["exporter"], "Mundra", "Gujarat",
     ["coriander-seed", "jeera"], True, True, False, 2013, "9825077007",
     "Port-based exporter handling bulk and container shipments from Mundra and Kandla."),
    ("Natural Spices Pvt. Ltd.", ["processor", "manufacturer"], "Rajkot", "Gujarat",
     ["coriander-seed", "jeera", "fennel"], True, True, True, 2006, "9825088008",
     "Steam-sterilised spice processing with sortex, grinding and private-label packing."),
    ("AK Traders", ["trader"], "Unjha", "Gujarat",
     ["coriander-seed", "fennel"], True, True, False, 2010, "9825099009",
     "Unjha mandi trader specialising in fennel and coriander lots for exporters."),
    ("JMD Imports", ["importer"], "Delhi", "Delhi",
     ["moong", "urad", "jeera"], False, True, False, 2016, "9811010010",
     "Pulse importer with warehousing near Najafgarh handling container lots."),
    ("Kota Agro Commodities", ["trader", "processor"], "Kota", "Rajasthan",
     ["coriander-seed", "soybean", "mustard"], True, False, False, 2001, "9414111011",
     "Kota mandi trader and processor with cleaning and grading facility."),
    ("Ramganj Coriander House", ["trader"], "Ramganj Mandi", "Rajasthan",
     ["coriander-seed"], True, False, True, 1998, "9414122012",
     "Specialist coriander house dealing in Double Parrot, Eagle and Badami grades."),
    ("Unjha Spice Brokers", ["broker"], "Unjha", "Gujarat",
     ["jeera", "fennel", "coriander-seed"], False, False, False, 2018, "9825133013",
     "Broking desk connecting Unjha mandi sellers with exporters and grinders."),
    ("Nizam Turmeric Traders", ["trader", "processor"], "Nizamabad", "Telangana",
     ["turmeric"], True, False, False, 2007, "9848144014",
     "Nizamabad turmeric trading and polishing unit serving domestic buyers."),
    ("Guntur Chilli Exports", ["exporter", "processor"], "Guntur", "Andhra Pradesh",
     ["red-chilli"], True, False, False, 2005, "9848155015",
     "Cold-storage backed chilli exporter handling Teja and 334 varieties."),
    ("Latur Dal Mills", ["processor", "manufacturer"], "Latur", "Maharashtra",
     ["tur-arhar", "chana"], True, False, False, 1995, "9822166016",
     "Dal milling unit processing tur and chana for national brands."),
    ("Karnal Rice Exports", ["exporter"], "Karnal", "Haryana",
     ["paddy", "wheat"], True, False, False, 2003, "9812177017",
     "Basmati and non-basmati rice exporter with own milling capacity."),
    ("Davangere Maize Traders", ["trader"], "Davangere", "Karnataka",
     ["maize"], False, False, False, 2014, "9845188018",
     "Maize aggregator supplying poultry feed and starch industries."),
    ("Rajkot Oil Mills", ["processor", "manufacturer"], "Rajkot", "Gujarat",
     ["groundnut", "mustard"], True, False, False, 1999, "9825199019",
     "Groundnut and mustard crushing unit with refined and filtered oil lines."),
    ("Indore Soya Traders", ["trader"], "Indore", "Madhya Pradesh",
     ["soybean", "urad"], True, False, False, 2010, "9425200020",
     "Soybean and urad trading desk operating across Madhya Pradesh mandis."),
    ("Adilabad Cotton Co.", ["trader", "processor"], "Adilabad", "Telangana",
     ["cotton", "kapas-narma"], True, False, False, 2008, "9848211021",
     "Ginning and pressing unit sourcing kapas from Adilabad and Nanded belts."),
    ("Jalna Moong House", ["trader"], "Jalna", "Maharashtra",
     ["moong", "tur-arhar"], False, False, False, 2017, "9822222022",
     "Moong and tur aggregator serving Maharashtra dal mills."),
    ("Mandsaur Fennel Traders", ["trader"], "Mandsaur", "Madhya Pradesh",
     ["fennel", "coriander-seed"], True, False, False, 2012, "9425233023",
     "Mandsaur mandi trader dealing in fennel and coriander seed lots."),
    ("North India Warehousing", ["warehouse"], "Karnal", "Haryana",
     ["wheat", "paddy", "chana"], True, False, False, 2015, "9812244024",
     "WDRA-registered warehousing with 40,000 MT capacity across three locations."),
    ("Kota Storage Solutions", ["warehouse"], "Kota", "Rajasthan",
     ["coriander-seed", "soybean"], False, False, False, 2019, "9414255025",
     "Scientific storage godowns with fumigation and pledge financing support."),
    ("Gujarat Agri Warehouse", ["warehouse"], "Unjha", "Gujarat",
     ["jeera", "fennel"], True, False, False, 2016, "9825266026",
     "Mandi-adjacent warehousing for spice lots with weighbridge on site."),
    ("Bikaner Pulse Mills", ["processor"], "Bikaner", "Rajasthan",
     ["moong", "chana"], True, False, False, 2002, "9414277027",
     "Pulse milling and sortex unit supplying institutional buyers."),
    ("Barmer Isabgol Exports", ["exporter", "processor"], "Barmer", "Rajasthan",
     ["coriander-seed", "jeera"], False, False, False, 2020, "9414288028",
     "Emerging exporter of seed spices from western Rajasthan."),
]

NEWS = [
    ("Government reviews export incentives for seed spices", "Government",
     "The commerce ministry has begun a review of export incentives covering coriander, cumin "
     "and fennel, with industry bodies asked to submit representations this month.",
     ["coriander-seed", "jeera", "fennel"]),
    ("Unseasonal rain reported in key coriander belts", "Weather",
     "Light to moderate unseasonal rainfall has been recorded across parts of Rajasthan and "
     "Madhya Pradesh, with trade watching arrival quality over the coming week.",
     ["coriander-seed"]),
    ("Cumin export shipments pick up ahead of festive demand", "Export",
     "Exporters report firmer enquiry from West Asian buyers, with container bookings rising "
     "from Mundra and Kandla ports.", ["jeera"]),
    ("Pulse import quota notification expected shortly", "Policy",
     "Trade sources indicate the annual import quota notification for select pulses is in the "
     "final stages of inter-ministerial consultation.", ["moong", "urad", "tur-arhar"]),
    ("Arrivals ease in major oilseed mandis", "Supply",
     "Daily arrivals in leading soybean and mustard mandis have moderated from peak levels, "
     "keeping prices range-bound.", ["soybean", "mustard"]),
]


def _initials(name: str) -> str:
    parts = [p for p in name.replace(".", " ").split() if p and p.lower() not in
             ("pvt", "ltd", "co", "and", "&", "the")]
    if not parts:
        return "MV"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[1][0]).upper()


async def run_directory_seed() -> None:
    db = get_db()
    now = datetime.now(timezone.utc)

    if await db.business_profiles.count_documents({"is_published": True}) == 0:
        for (
            name, types, city, state, slugs, verified, featured, trusted, since, mobile, overview
        ) in BUSINESSES:
            profile = BusinessProfile(
                owner_user_id="seed",
                business_name=name,
                business_types=types,
                city=city,
                state=state,
                address=f"{city}, {state}, India",
                business_since=since,
                overview=overview,
                primary_contact_name=None,
                primary_contact_mobile=mobile,
                gst_number=f"{str(24 + since % 10).zfill(2)}AABCV{since}G1Z5",
                iec_number=f"AABCV{since}G" if "exporter" in types or "importer" in types else None,
                website=None,
                verification_status="verified" if verified else "pending",
                trusted_by_mandivista=trusted,
                featured=featured,
                is_published=True,
                initials=_initials(name),
            )
            result = await db.business_profiles.insert_one(profile.to_mongo())
            business_id = str(result.inserted_id)

            await db.business_contacts.insert_one(
                BusinessContact(
                    business_id=business_id,
                    contact_name="Primary contact",
                    contact_type="primary",
                    mobile=mobile,
                ).to_mongo()
            )

            for slug in slugs:
                commodity = await db.commodities.find_one({"slug": slug})
                if commodity:
                    await db.business_commodities.insert_one(
                        {
                            "business_id": business_id,
                            "commodity_id": str(commodity["_id"]),
                            "created_at": now,
                            "updated_at": now,
                        }
                    )
        logger.info("Seeded %s demo businesses", len(BUSINESSES))

    if await db.market_news.count_documents({}) == 0:
        for index, (headline, category, summary, slugs) in enumerate(NEWS):
            commodity_ids = []
            for slug in slugs:
                commodity = await db.commodities.find_one({"slug": slug})
                if commodity:
                    commodity_ids.append(str(commodity["_id"]))
            await db.market_news.insert_one(
                MarketNews(
                    headline=headline,
                    summary=summary,
                    category=category,
                    commodity_ids=commodity_ids,
                    source_name="MandiVista Desk",
                    published_at=now - timedelta(hours=index * 5),
                ).to_mongo()
            )
        logger.info("Seeded %s market news items", len(NEWS))
