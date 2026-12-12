"""Reference data used by onboarding pickers and (later) Connect filters."""

from fastapi import APIRouter

from app.core.db import get_db

router = APIRouter(prefix="/reference", tags=["reference"])

BUSINESS_TYPES = [
    {"key": "trader", "label": "Trader", "label_hi": "व्यापारी", "icon": "briefcase"},
    {"key": "exporter", "label": "Exporter", "label_hi": "निर्यातक", "icon": "send"},
    {"key": "importer", "label": "Importer", "label_hi": "आयातक", "icon": "download"},
    {"key": "broker", "label": "Broker", "label_hi": "दलाल", "icon": "users"},
    {"key": "processor", "label": "Processor", "label_hi": "प्रोसेसर", "icon": "settings"},
    {"key": "warehouse", "label": "Warehouse", "label_hi": "गोदाम", "icon": "home"},
]

STATES = [
    "Andaman & Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar",
    "Chandigarh", "Chhattisgarh", "Dadra & Nagar Haveli and Daman & Diu", "Delhi", "Goa",
    "Gujarat", "Haryana", "Himachal Pradesh", "Jammu & Kashmir", "Jharkhand", "Karnataka",
    "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur",
    "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan",
    "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
    "West Bengal",
]

#: Spellings other sources use for the same state, so an import does not refuse a row
#: over "Jammu And Kashmir" or "Orissa".
STATE_ALIASES = {
    "jammu and kashmir": "Jammu & Kashmir",
    "jammu & kashmir": "Jammu & Kashmir",
    "j&k": "Jammu & Kashmir",
    "andaman and nicobar islands": "Andaman & Nicobar Islands",
    "the dadra and nagar haveli and daman and diu": "Dadra & Nagar Haveli and Daman & Diu",
    "dadra and nagar haveli and daman and diu": "Dadra & Nagar Haveli and Daman & Diu",
    "dadra and nagar haveli": "Dadra & Nagar Haveli and Daman & Diu",
    "daman and diu": "Dadra & Nagar Haveli and Daman & Diu",
    "orissa": "Odisha",
    "pondicherry": "Puducherry",
    "nct of delhi": "Delhi",
    "new delhi": "Delhi",
    "uttaranchal": "Uttarakhand",
    "chattisgarh": "Chhattisgarh",
}

CATEGORIES = [
    {"key": "grains", "label": "Grains", "label_hi": "अनाज"},
    {"key": "spices", "label": "Spices", "label_hi": "मसाले"},
    {"key": "pulses", "label": "Pulses", "label_hi": "दालें"},
    {"key": "oilseeds", "label": "Oilseeds", "label_hi": "तिलहन"},
    {"key": "oils", "label": "Edible Oils", "label_hi": "तेल"},
    {"key": "meals", "label": "Oilmeal & DOC", "label_hi": "खली & डीओसी"},
    {"key": "cotton", "label": "Cotton", "label_hi": "कपास"},
]


@router.get("/business-types")
async def business_types():
    db = get_db()
    out = []
    for bt in BUSINESS_TYPES:
        count = await db.business_profiles.count_documents(
            {"business_types": bt["key"], "is_published": True}
        )
        out.append({**bt, "count": count})
    return {"business_types": out}


@router.get("/states")
async def states():
    return {"states": STATES}


@router.get("/commodities")
async def commodities():
    db = get_db()
    items = []
    async for doc in db.commodities.find({"publication_status": "published"}).sort("name", 1):
        items.append(
            {
                "id": str(doc["_id"]),
                "slug": doc["slug"],
                "name": doc["name"],
                "name_hi": doc.get("name_hi"),
                "category": doc["category"],
                "photo_url": doc.get("photo_url"),
            }
        )
    return {"categories": CATEGORIES, "commodities": items}
