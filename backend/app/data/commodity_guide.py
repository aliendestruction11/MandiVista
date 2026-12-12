"""Plain-language trade guide content shown on the Commodity Guide tab.

Written for someone who does not know the commodity. Names are the terms used in Indian
mandis. Only qualitative facts live here — no prices, shares or numeric quality limits,
which need a licensed source (PRD §40, §57). The tab labels these as ordered, not measured.
"""

# slug -> [(variety / grade name, what it is, what it is used for)]
VARIETIES: dict[str, list[tuple[str, str, str]]] = {
    "jeera": [
        ("Europe quality", "Machine-cleaned cumin with very little dust and foreign matter.", "Exports to strict buyers"),
        ("Singapore quality", "Cleaned cumin, slightly lower standard than Europe quality.", "Export and branded packing"),
        ("Machine-cleaned", "Passed through cleaning machines; the usual trading lot at Unjha.", "Domestic packers and grinders"),
        ("Local / ordinary", "Basic lot with more dust and broken seed.", "Grinding and masala units"),
    ],
    "turmeric": [
        ("Finger", "The side fingers of the plant. Cleaner, brighter and more valued.", "Powder, retail and export"),
        ("Bulb", "The thick mother rhizome. Harder, cheaper and slower to sell.", "Grinding and industrial use"),
        ("Salem / Erode", "Well-known Tamil Nadu types with a deep yellow colour.", "Premium powder"),
        ("Nizamabad / Sangli", "Large trading centres; lots are sold by finger or bulb.", "Domestic spice and dye use"),
    ],
    "red-chilli": [
        ("Teja (S17)", "Very hot chilli with bright red colour.", "Powder, export and oleoresin"),
        ("Byadgi", "Deep red colour but mild heat and wrinkled skin.", "Colour in masalas and food"),
        ("Guntur Sannam", "Medium-hot, widely traded, bright red.", "Everyday powder and export"),
        ("Kashmiri", "Rich colour with low heat.", "Colour for curries and sauces"),
    ],
    "fennel": [
        ("Gujarat (bold green)", "Long, bold, green seeds. The premium type.", "Mouth freshener and table use"),
        ("Lucknowi", "Small, sweet, thin seeds with a strong smell.", "Premium mouth freshener"),
        ("Rajasthan / MP regular", "Mixed size and colour, usual market lot.", "Spice blends and grinding"),
    ],
    "wheat": [
        ("Sharbati", "Golden, bold, sweet grain, mainly from Madhya Pradesh.", "Premium atta"),
        ("Lokwan", "Hard, bold grain from Maharashtra and Gujarat.", "Chapati flour"),
        ("Durum", "Very hard wheat with high protein.", "Pasta and semolina"),
        ("Mill quality", "Mixed wheat bought on general specification.", "Flour mills"),
    ],
    "maize": [
        ("Yellow maize", "The common trading grain. Mostly used as feed and starch.", "Poultry feed and starch"),
        ("White maize", "Less common, grown for food use.", "Flour and local food"),
        ("Kharif / Rabi crop", "Two crops a year with different moisture and prices.", "Check season when buying"),
    ],
    "paddy": [
        ("Basmati", "Long, aromatic grain. Sold at a clear premium.", "Export and premium rice"),
        ("Non-basmati (common)", "Medium and short grain varieties.", "Daily-use rice"),
        ("Sona Masoori / Swarna", "Popular south and east varieties.", "Regional table rice"),
    ],
    "barley": [
        ("Malt barley", "Clean, uniform grain with good germination.", "Breweries and malt makers"),
        ("Feed barley", "General grain without malting quality.", "Cattle feed and flour"),
    ],
    "chana": [
        ("Desi (Kala chana)", "Small, dark, rough-coated gram. The main Indian type.", "Dal, besan and roasted snacks"),
        ("Kabuli", "Larger, cream coloured chickpea, sold by size.", "Chhole and export"),
        ("Chana dal", "Split and polished desi chana.", "Cooking and besan"),
    ],
    "tur-arhar": [
        ("Desi tur", "Local whole pigeon pea, the main crop.", "Tur dal"),
        ("Gulbarga / Latur", "Well known producing and milling centres in Karnataka and Maharashtra.", "Premium dal"),
        ("Imported tur", "Brought in from Africa and Myanmar to meet demand.", "Dal mills"),
    ],
    "moong": [
        ("Green moong (whole)", "Whole green gram with the skin on.", "Sprouts and whole cooking"),
        ("Moong dal (split)", "Split and husked green gram, yellow in colour.", "Dal and snacks"),
        ("Moong chilka", "Split with the green skin left on.", "Everyday dal"),
    ],
    "urad": [
        ("Black urad (whole)", "Whole black gram with the black skin.", "Dal makhani and papad"),
        ("Urad dal (split)", "Husked and split, white in colour.", "Idli, dosa and papad batter"),
        ("Urad chilka", "Split with the black skin left on.", "Everyday dal"),
    ],
    "soybean": [
        ("Yellow soybean", "The standard crop grown mainly in Madhya Pradesh.", "Oil crushing and meal"),
        ("Soy meal (after crushing)", "What is left after oil is taken out.", "Animal feed and protein"),
    ],
    "mustard": [
        ("Yellow mustard", "Larger, pale seed with a milder taste.", "Food use and oil"),
        ("Black / brown mustard (raya)", "Small dark seed with a sharp taste.", "Mustard oil and spice"),
        ("Rapeseed-mustard", "Trade name used for the whole group in India.", "Crushing for oil"),
    ],
    "groundnut": [
        ("Bold (Java)", "Large kernels, sold by count per weight.", "Table use and export"),
        ("Spanish / Bunch (TJ)", "Smaller kernels with higher oil content.", "Oil crushing"),
        ("Shelled kernels", "Kernels removed from the shell.", "Sorting, snacks and oil"),
    ],
    "cotton": [
        ("Short staple", "Shorter fibre, used for coarse yarn.", "Bedding and rough fabric"),
        ("Medium staple", "The common Indian lint grade.", "General textiles"),
        ("Long staple", "Longer, finer fibre that fetches more.", "Fine yarn and shirting"),
    ],
    "kapas-narma": [
        ("Narma (American cotton)", "The main cotton type grown in India.", "Spinning mills"),
        ("Desi cotton", "Older shorter-fibre type.", "Coarse fabric and cotton waste"),
        ("Kapas (unginned)", "Raw cotton with seed, sold before ginning.", "Ginning units"),
    ],
}

_BASE = [
    "Store in a clean, dry, well-ventilated godown. Moisture is the main cause of mould and loss.",
    "Use food-grade jute or PP bags and stack them on pallets, away from walls and the floor.",
    "Keep away from strong smells and chemicals, which the produce can absorb.",
    "Check stock regularly for insects. Fumigate only through a licensed operator.",
]

STORAGE_BY_CATEGORY: dict[str, list[str]] = {
    "spices": _BASE + ["Spices lose colour and aroma in heat and light. Keep them cool and covered."],
    "pulses": _BASE + ["Pulses are attacked by weevils. Clean lots store much longer."],
    "grains": _BASE + ["Dry the grain well before storing. Hot, damp grain heats up and spoils."],
    "oilseeds": _BASE + ["Oilseeds turn rancid in heat and damp. Sell or crush within the season."],
    "cotton": [
        "Keep kapas and lint dry. Wet cotton stains and loses grade.",
        "Store away from fire risk with clear aisles and no open flames.",
        "Cover bales and keep them off the ground.",
    ],
}


# --- Uploaded guide (app/data/commodity_guide.json) ---------------------------------------
import json as _json
from pathlib import Path as _Path

# guide id -> app slug(s). Ids that already match are not listed.
GUIDE_ALIASES: dict[str, list[str]] = {
    "dhaniya": ["coriander-seed"],
    "saunf": ["fennel"],
    "kalonji": ["nigella"],
    "ragi": ["finger-millet"],
    "tur": ["tur-arhar"],
    "moth": ["moth-beans"],
    "castor": ["castor-seed"],
    "cotton-kapas": ["cotton", "kapas-narma"],
}


#: Oilmeals the uploaded guide does not carry. Same shape as a guide entry, trade facts only:
#: no production shares, which would need a licensed source.
EXTRA_GUIDE: dict[str, dict] = {
    "mustard-doc": {
        "id": "mustard-doc",
        "local_name": "Sarson khal / Rapeseed meal",
        "hs_code": "2306.41",
        "futures": "None active",
        "benchmark_markets": [
            {"market": "Kota", "state": "Rajasthan", "note": "Large crushing cluster; quoted ex-plant"},
            {"market": "Jaipur / Alwar / Bharatpur", "state": "Rajasthan", "note": "Mustard belt plants"},
            {"market": "Kandla / Mundra", "state": "Gujarat", "note": "Export parcels, quoted USD/t FOB"},
        ],
        "varieties": [
            "Solvent-extracted meal (DOC) – low residual oil, the export and feed standard",
            "Expeller cake (khal) – higher residual oil, sold locally for cattle",
            "De-oiled rapeseed cake for organic manure",
        ],
        "grades_and_specs": [
            "Typical trade specs: protein 35-38%, residual oil 1-2% (solvent) or 5-8% (expeller), moisture ≤10%, sand/silica ≤3%",
            "Export: South Korea, Thailand, Vietnam and Bangladesh buy on protein and sand content; glucosinolates limit poultry inclusion",
            "Quoted ₹/tonne ex-plant for the domestic trade, USD/t FOB for export parcels",
        ],
        "producing_regions": "Rajasthan (Kota, Bharatpur, Alwar, Jaipur), Haryana, Uttar Pradesh and Gujarat crushing clusters",
        "top_states": [],
        "top_countries": [],
        "uses": [
            "Cattle and dairy feed – the largest use in India",
            "Export meal \u2013 feed compounders in East and South-East Asia",
            "Organic manure \u2013 and soil conditioner",
        ],
        "crop_calendar": {
            "season": "Crush year follows the mustard crop",
            "sowing": "Mustard sown Oct to mid-Nov",
            "harvesting": "Mustard harvested Feb to Apr",
            "arrivals": "Meal output peaks Mar to Jul, when crushing is at its heaviest",
        },
        "storage_handling": [
            "Keep at or below 10% moisture in 50 kg PP bags on pallets; damp meal cakes and moulds",
            "Ventilated godowns away from walls; meal picks up smells, so store clear of fertiliser and chemicals",
            "Move stock first-in-first-out; protein does not fall but colour and smell age quickly",
        ],
    },
    "groundnut-doc": {
        "id": "groundnut-doc",
        "local_name": "Mungfali khal / Groundnut meal",
        "hs_code": "2305.00",
        "futures": "None active",
        "benchmark_markets": [
            {"market": "Rajkot", "state": "Gujarat", "note": "Saurashtra crushing hub; ex-plant quotes"},
            {"market": "Junagadh / Gondal", "state": "Gujarat", "note": "Expeller cake and meal"},
            {"market": "Adoni", "state": "Andhra Pradesh", "note": "South Indian crushing centre"},
        ],
        "varieties": [
            "Expeller cake (khal) – higher residual oil, sold to cattle feed",
            "Solvent-extracted meal (DOC) – higher protein, lower oil",
            "De-hulled / high-protein meal for compounders",
        ],
        "grades_and_specs": [
            "Typical trade specs: protein 40-45% (expeller) to 45-50% (solvent), residual oil 1-2% (solvent) or 6-8% (expeller), moisture ≤10%, sand/silica ≤3%",
            "Aflatoxin: buyers test every export parcel, and a failed lot is sold down into the domestic market",
            "Quoted ₹/tonne ex-plant; parcels for export quoted USD/t FOB",
        ],
        "producing_regions": "Saurashtra (Rajkot, Junagadh, Gondal, Jamnagar) in Gujarat; Andhra Pradesh, Karnataka and Tamil Nadu crushing clusters",
        "top_states": [],
        "top_countries": [],
        "uses": [
            "Cattle and dairy feed – the richest common protein feed in the Indian market",
            "Poultry and aqua feed \u2013 where aflatoxin tests pass",
            "Organic manure \u2013 where the cake is unfit for feed",
        ],
        "crop_calendar": {
            "season": "Crush year follows the groundnut crop",
            "sowing": "Kharif groundnut sown Jun to Jul; summer crop Jan to Feb",
            "harvesting": "Kharif harvested Oct to Nov; summer crop Apr to May",
            "arrivals": "Meal output peaks Nov to Feb with the kharif crush",
        },
        "storage_handling": [
            "Aflatoxin grows in damp, warm stock: keep moisture low and godowns dry and ventilated",
            "Store in 50 kg PP bags on pallets, clear of walls; test before every export parcel",
            "Move stock quickly; residual oil in expeller cake turns rancid within a few months",
        ],
    },
    "castor-doc": {
        "id": "castor-doc",
        "local_name": "Arandi khal / Castor cake",
        "hs_code": "2306.49",
        "futures": "None active",
        "benchmark_markets": [
            {"market": "Deesa / Palanpur", "state": "Gujarat", "note": "North Gujarat castor belt; quoted ex-plant"},
            {"market": "Mehsana / Kadi", "state": "Gujarat", "note": "Crushing cluster"},
            {"market": "Kandla / Mundra", "state": "Gujarat", "note": "Export parcels of organic manure"},
        ],
        "varieties": [
            "De-oiled castor cake (DOC) – the standard manure grade",
            "Expeller castor cake – higher residual oil",
            "Detoxified / composted castor meal for certified organic farms",
        ],
        "grades_and_specs": [
            "Grade basis: nitrogen content is what buyers quote, with phosphorus and potash alongside; sold as manure, never by protein",
            "Safety: not a feed at any grade – castor carries ricin and allergens, so it must never enter the feed chain",
            "Quoted ₹/tonne ex-plant; export parcels quoted USD/t FOB, often against organic certification",
        ],
        "producing_regions": "North Gujarat (Banaskantha, Mehsana, Patan, Sabarkantha) and Rajasthan crushing clusters",
        "top_states": [],
        "top_countries": [],
        "uses": [
            "Organic manure \u2013 plantations, horticulture and certified organic farms",
            "Soil treatment \u2013 nematode and pest suppression",
            "Export \u2013 organic fertiliser buyers in East Asia and Europe",
        ],
        "crop_calendar": {
            "season": "Crush year follows the castor crop",
            "sowing": "Castor sown Jul to Aug (kharif), with irrigated sowing into Sep",
            "harvesting": "Picked Dec to Mar in several rounds",
            "arrivals": "Cake output peaks Feb to May with the main crush",
        },
        "storage_handling": [
            "Store dry and covered; wet cake heats, caked lumps and loses its manure value",
            "Keep it well away from feed, fodder and grain — castor cake is toxic to cattle and poultry",
            "Bag on pallets in ventilated sheds; label clearly so it is never mistaken for an oilmeal feed",
        ],
    },
}


def _load_guide() -> dict[str, dict]:
    path = _Path(__file__).with_name("commodity_guide.json")
    if not path.exists():
        return {}
    out: dict[str, dict] = {}
    for item in _json.loads(path.read_text(encoding="utf-8")).get("commodities", []):
        for slug in GUIDE_ALIASES.get(item["id"], [item["id"]]):
            out[slug] = item
    for slug, item in EXTRA_GUIDE.items():
        out.setdefault(slug, item)
    return out


GUIDE: dict[str, dict] = _load_guide()
