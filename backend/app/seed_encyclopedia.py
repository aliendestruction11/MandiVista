"""Batch 4 seed — commodity encyclopedia content, grade detail and market news.

Encyclopedia entries carry only widely-established agronomy/trade facts (botanical
name, family, origin, season, growing states, HSN heading, common uses). Anything
that needs a licensed feed — nutrition tables, export volumes, numeric quality
specifications — is deliberately left unset so the UI renders "source not
connected" instead of an invented figure (PRD §40, §57, §78).

News rows are flagged `is_sample: True`: they are illustrative desk copy for the
preview build, not a licensed news feed.
"""

import logging
from datetime import datetime, timedelta, timezone

from app.core.db import get_db
from app.models.entities import MarketNews

logger = logging.getLogger(__name__)

# slug -> encyclopedia payload
ENCYCLOPEDIA: dict[str, dict] = {
    "coriander-seed": {
        "botanical_name": "Coriandrum sativum",
        "family": "Apiaceae",
        "origin": "Mediterranean region",
        "type": "Spice seed",
        "major_producers": ["India", "Russia", "Morocco", "Bulgaria"],
        "about": (
            "Coriander seeds are the dried fruits of the Coriandrum sativum plant. They are round, "
            "light brown to greenish, with a warm aroma and a citrusy note. Both the seed and the "
            "fresh leaf are used in food, beverages and traditional medicine."
        ),
        "highlights": [
            "Warm, sweet and slightly nutty aroma",
            "Core ingredient in Indian masala blends",
            "Grown mainly as a rabi crop",
            "Steady domestic grinding plus export demand",
        ],
        "quick_facts": {
            "harvest_season": "February – April",
            "growing_states": "Rajasthan, Madhya Pradesh, Gujarat",
            "hsn_heading": "0909",
            "shelf_life": "12 – 24 months in dry storage",
        },
        "cultivation": {
            "sowing_season": "October – November",
            "sowing_method": "Line sowing",
            "soil_type": "Well-drained loamy soil",
            "irrigation": "Light to moderate",
            "harvesting": "February – April",
        },
        "uses": [
            {"title": "Culinary", "detail": "Whole and ground seed in curries, masalas and pickles."},
            {"title": "Medicinal", "detail": "Traditional use as a digestive."},
            {"title": "Essential oil", "detail": "Coriander oil for flavour and fragrance."},
            {"title": "Industrial", "detail": "Food processing and beverage flavouring."},
        ],
    },
    "jeera": {
        "botanical_name": "Cuminum cyminum",
        "family": "Apiaceae",
        "origin": "Eastern Mediterranean and West Asia",
        "type": "Spice seed",
        "major_producers": ["India", "Syria", "Turkey", "Iran"],
        "about": (
            "Cumin is a rabi spice seed with a strong, warm and slightly bitter flavour. India is "
            "the largest producer and consumer, with Gujarat and Rajasthan accounting for the bulk "
            "of the crop."
        ),
        "highlights": [
            "Gujarat and Rajasthan dominate Indian production",
            "Unjha is the benchmark mandi",
            "Large export book across West Asia and East Asia",
        ],
        "quick_facts": {
            "harvest_season": "February – March",
            "growing_states": "Gujarat, Rajasthan",
            "hsn_heading": "0909",
            "shelf_life": "12 – 24 months in dry storage",
        },
        "cultivation": {
            "sowing_season": "October – November",
            "sowing_method": "Broadcast or line sowing",
            "soil_type": "Sandy loam, well drained",
            "irrigation": "Light, moisture-sensitive at flowering",
            "harvesting": "February – March",
        },
        "uses": [
            {"title": "Culinary", "detail": "Tempering, masalas and ground spice blends."},
            {"title": "Medicinal", "detail": "Traditional digestive preparations."},
            {"title": "Oleoresin", "detail": "Cumin oil and oleoresin extraction."},
        ],
    },
    "turmeric": {
        "botanical_name": "Curcuma longa",
        "family": "Zingiberaceae",
        "origin": "South Asia",
        "type": "Spice rhizome",
        "major_producers": ["India", "Bangladesh", "Myanmar", "Indonesia"],
        "about": (
            "Turmeric is a rhizome crop that is boiled, dried and polished before trade. Its colour "
            "value comes from curcumin content, which varies sharply by variety and region."
        ),
        "highlights": [
            "India is the largest producer, consumer and exporter",
            "Nizamabad, Erode and Sangli are key markets",
            "Curcumin content drives price differentials",
        ],
        "quick_facts": {
            "harvest_season": "January – March",
            "growing_states": "Telangana, Maharashtra, Tamil Nadu, Andhra Pradesh",
            "hsn_heading": "0910",
            "shelf_life": "24 months as dried finger/bulb",
        },
        "cultivation": {
            "sowing_season": "May – July",
            "sowing_method": "Rhizome planting on ridges",
            "soil_type": "Well-drained loam or sandy loam",
            "irrigation": "Regular, high water requirement",
            "harvesting": "January – March",
        },
        "uses": [
            {"title": "Culinary", "detail": "Ground turmeric across Indian cooking."},
            {"title": "Colour & extract", "detail": "Curcumin extraction for food colour."},
            {"title": "Wellness", "detail": "Nutraceutical and traditional medicine demand."},
        ],
    },
    "red-chilli": {
        "botanical_name": "Capsicum annuum",
        "family": "Solanaceae",
        "origin": "Central and South America",
        "type": "Spice fruit",
        "major_producers": ["India", "China", "Peru", "Bangladesh"],
        "about": (
            "Dry red chilli is traded by variety, with pungency and colour value setting the price. "
            "Guntur is the largest Indian market and a major export origin."
        ),
        "highlights": [
            "Traded variety-wise (Teja, 334, Byadgi and others)",
            "Guntur is the price benchmark",
            "Cold-storage stocks influence the price cycle",
        ],
        "quick_facts": {
            "harvest_season": "January – April",
            "growing_states": "Andhra Pradesh, Telangana, Karnataka, Madhya Pradesh",
            "hsn_heading": "0904",
            "shelf_life": "12 months, longer in cold storage",
        },
        "cultivation": {
            "sowing_season": "June – August (nursery)",
            "sowing_method": "Transplanted seedlings",
            "soil_type": "Well-drained black or red loam",
            "irrigation": "Moderate, sensitive to waterlogging",
            "harvesting": "January – April",
        },
        "uses": [
            {"title": "Culinary", "detail": "Whole, powder and paste across cuisines."},
            {"title": "Colour extract", "detail": "Oleoresin and paprika colour extraction."},
        ],
    },
    "fennel": {
        "botanical_name": "Foeniculum vulgare",
        "family": "Apiaceae",
        "origin": "Mediterranean region",
        "type": "Spice seed",
        "major_producers": ["India", "China", "Egypt"],
        "about": (
            "Fennel is a rabi seed spice with a sweet, anise-like aroma, traded largely for mouth "
            "freshener, masala and medicinal use."
        ),
        "highlights": [
            "Gujarat and Rajasthan lead Indian production",
            "Colour and boldness drive grade premiums",
        ],
        "quick_facts": {
            "harvest_season": "February – April",
            "growing_states": "Gujarat, Rajasthan, Madhya Pradesh",
            "hsn_heading": "0909",
            "shelf_life": "12 – 24 months in dry storage",
        },
        "cultivation": {
            "sowing_season": "October – November",
            "sowing_method": "Transplanting or line sowing",
            "soil_type": "Well-drained loam",
            "irrigation": "Moderate",
            "harvesting": "February – April",
        },
        "uses": [
            {"title": "Culinary", "detail": "Masalas, bakery and mouth fresheners."},
            {"title": "Medicinal", "detail": "Traditional digestive use."},
        ],
    },
    "wheat": {
        "botanical_name": "Triticum aestivum",
        "family": "Poaceae",
        "origin": "Fertile Crescent",
        "type": "Cereal grain",
        "major_producers": ["China", "India", "Russia", "United States"],
        "about": (
            "Wheat is India's principal rabi cereal. Trade moves on mill demand, government "
            "procurement and open-market stock policy."
        ),
        "highlights": [
            "MSP and procurement shape the price floor",
            "Mill and flour demand set the pace off-season",
        ],
        "quick_facts": {
            "harvest_season": "March – April",
            "growing_states": "Uttar Pradesh, Madhya Pradesh, Punjab, Haryana, Rajasthan",
            "hsn_heading": "1001",
            "shelf_life": "12 months in proper storage",
        },
        "cultivation": {
            "sowing_season": "November – December",
            "sowing_method": "Line sowing / seed drill",
            "soil_type": "Loam to clay loam",
            "irrigation": "4 – 6 irrigations typical",
            "harvesting": "March – April",
        },
        "uses": [
            {"title": "Milling", "detail": "Atta, maida, suji and bran."},
            {"title": "Processing", "detail": "Bakery, biscuit and pasta industry."},
        ],
    },
    "maize": {
        "botanical_name": "Zea mays",
        "family": "Poaceae",
        "origin": "Mesoamerica",
        "type": "Cereal grain",
        "major_producers": ["United States", "China", "Brazil", "India"],
        "about": (
            "Maize in India moves mainly into poultry feed, starch and ethanol, so feed and "
            "industrial demand matter more than food demand."
        ),
        "highlights": [
            "Poultry feed is the largest demand pillar",
            "Starch and ethanol offtake has grown sharply",
        ],
        "quick_facts": {
            "harvest_season": "September – October (kharif), February – March (rabi)",
            "growing_states": "Karnataka, Madhya Pradesh, Bihar, Maharashtra",
            "hsn_heading": "1005",
            "shelf_life": "6 – 12 months, moisture sensitive",
        },
        "cultivation": {
            "sowing_season": "June – July (kharif), October – November (rabi)",
            "sowing_method": "Line sowing",
            "soil_type": "Well-drained loam",
            "irrigation": "Moderate",
            "harvesting": "September – October, February – March",
        },
        "uses": [
            {"title": "Feed", "detail": "Poultry and cattle feed."},
            {"title": "Industrial", "detail": "Starch, glucose and ethanol."},
        ],
    },
    "paddy": {
        "botanical_name": "Oryza sativa",
        "family": "Poaceae",
        "origin": "Asia",
        "type": "Cereal grain",
        "major_producers": ["China", "India", "Bangladesh", "Indonesia"],
        "about": (
            "Paddy is traded variety-wise, with basmati and non-basmati following very different "
            "demand and export cycles."
        ),
        "highlights": [
            "Basmati and non-basmati price independently",
            "Export policy is a major swing factor",
        ],
        "quick_facts": {
            "harvest_season": "October – November (kharif)",
            "growing_states": "West Bengal, Uttar Pradesh, Punjab, Haryana, Andhra Pradesh",
            "hsn_heading": "1006",
            "shelf_life": "12 months as paddy",
        },
        "cultivation": {
            "sowing_season": "June – July",
            "sowing_method": "Transplanting or direct seeding",
            "soil_type": "Clay to clay loam",
            "irrigation": "High water requirement",
            "harvesting": "October – November",
        },
        "uses": [
            {"title": "Milling", "detail": "Rice, broken rice and bran."},
            {"title": "By-products", "detail": "Rice bran oil and husk."},
        ],
    },
    "barley": {
        "botanical_name": "Hordeum vulgare",
        "family": "Poaceae",
        "origin": "Fertile Crescent",
        "type": "Cereal grain",
        "major_producers": ["Russia", "France", "Germany", "India"],
        "about": (
            "Barley demand in India splits between malting for the brewing industry and feed or "
            "food use, with malt-grade commanding a premium."
        ),
        "highlights": [
            "Malt-grade earns a clear premium over feed-grade",
            "Rajasthan and Uttar Pradesh lead production",
        ],
        "quick_facts": {
            "harvest_season": "March – April",
            "growing_states": "Rajasthan, Uttar Pradesh, Madhya Pradesh, Haryana",
            "hsn_heading": "1003",
            "shelf_life": "12 months in dry storage",
        },
        "cultivation": {
            "sowing_season": "November – December",
            "sowing_method": "Line sowing",
            "soil_type": "Loam, tolerates saline soil",
            "irrigation": "Low to moderate",
            "harvesting": "March – April",
        },
        "uses": [
            {"title": "Malting", "detail": "Brewing and malt extract."},
            {"title": "Feed & food", "detail": "Cattle feed and health foods."},
        ],
    },
    "chana": {
        "botanical_name": "Cicer arietinum",
        "family": "Fabaceae",
        "origin": "West Asia",
        "type": "Pulse",
        "major_producers": ["India", "Australia", "Turkey", "Myanmar"],
        "about": (
            "Chana is India's largest pulse crop, traded as desi or kabuli. Besan and dal milling "
            "demand set the tone through the year."
        ),
        "highlights": [
            "Largest pulse crop in India by volume",
            "Desi and kabuli trade as separate markets",
        ],
        "quick_facts": {
            "harvest_season": "February – April",
            "growing_states": "Madhya Pradesh, Maharashtra, Rajasthan, Karnataka",
            "hsn_heading": "0713",
            "shelf_life": "12 months, watch for infestation",
        },
        "cultivation": {
            "sowing_season": "October – November",
            "sowing_method": "Line sowing",
            "soil_type": "Well-drained loam to clay loam",
            "irrigation": "One or two light irrigations",
            "harvesting": "February – April",
        },
        "uses": [
            {"title": "Milling", "detail": "Chana dal and besan."},
            {"title": "Food processing", "detail": "Snacks and roasted gram."},
        ],
    },
    "tur-arhar": {
        "botanical_name": "Cajanus cajan",
        "family": "Fabaceae",
        "origin": "Indian subcontinent",
        "type": "Pulse",
        "major_producers": ["India", "Myanmar", "Malawi", "Tanzania"],
        "about": (
            "Tur (arhar) is a kharif pulse milled into tur dal. Domestic supply gaps are met by "
            "imports, so import policy moves the market quickly."
        ),
        "highlights": [
            "Import policy is a primary price driver",
            "Latur and Akola are leading markets",
        ],
        "quick_facts": {
            "harvest_season": "December – February",
            "growing_states": "Maharashtra, Karnataka, Madhya Pradesh, Telangana",
            "hsn_heading": "0713",
            "shelf_life": "12 months in dry storage",
        },
        "cultivation": {
            "sowing_season": "June – July",
            "sowing_method": "Line sowing, often intercropped",
            "soil_type": "Well-drained black or red soil",
            "irrigation": "Largely rainfed",
            "harvesting": "December – February",
        },
        "uses": [{"title": "Milling", "detail": "Tur dal for household and institutional demand."}],
    },
    "moong": {
        "botanical_name": "Vigna radiata",
        "family": "Fabaceae",
        "origin": "Indian subcontinent",
        "type": "Pulse",
        "major_producers": ["India", "Myanmar", "China"],
        "about": (
            "Moong is a short-duration pulse grown across kharif, rabi and summer seasons, which "
            "keeps fresh supply arriving several times a year."
        ),
        "highlights": [
            "Short duration crop, multiple seasons",
            "Traded as whole moong, dal and sprouting grade",
        ],
        "quick_facts": {
            "harvest_season": "September – October, and summer crop in May – June",
            "growing_states": "Rajasthan, Maharashtra, Karnataka, Madhya Pradesh",
            "hsn_heading": "0713",
            "shelf_life": "12 months in dry storage",
        },
        "cultivation": {
            "sowing_season": "June – July and March – April",
            "sowing_method": "Line sowing",
            "soil_type": "Well-drained sandy loam",
            "irrigation": "Low to moderate",
            "harvesting": "September – October, May – June",
        },
        "uses": [{"title": "Milling & food", "detail": "Moong dal, sprouts and snack processing."}],
    },
    "urad": {
        "botanical_name": "Vigna mungo",
        "family": "Fabaceae",
        "origin": "Indian subcontinent",
        "type": "Pulse",
        "major_producers": ["India", "Myanmar"],
        "about": (
            "Urad is milled into urad dal and is central to South Indian batter demand, which keeps "
            "offtake steady through the year."
        ),
        "highlights": [
            "Batter and dal demand is year-round",
            "Myanmar arrivals influence domestic prices",
        ],
        "quick_facts": {
            "harvest_season": "October – November",
            "growing_states": "Madhya Pradesh, Uttar Pradesh, Rajasthan, Tamil Nadu",
            "hsn_heading": "0713",
            "shelf_life": "12 months in dry storage",
        },
        "cultivation": {
            "sowing_season": "June – July",
            "sowing_method": "Line sowing",
            "soil_type": "Loam to clay loam",
            "irrigation": "Largely rainfed",
            "harvesting": "October – November",
        },
        "uses": [{"title": "Milling & food", "detail": "Urad dal, papad and idli/dosa batter."}],
    },
    "soybean": {
        "botanical_name": "Glycine max",
        "family": "Fabaceae",
        "origin": "East Asia",
        "type": "Oilseed",
        "major_producers": ["Brazil", "United States", "Argentina", "India"],
        "about": (
            "Soybean is crushed for oil and meal. Crush margins, meal export demand and global "
            "prices drive the domestic market more than food demand."
        ),
        "highlights": [
            "Oil and meal crush economics set the price",
            "Madhya Pradesh and Maharashtra dominate the crop",
        ],
        "quick_facts": {
            "harvest_season": "September – October",
            "growing_states": "Madhya Pradesh, Maharashtra, Rajasthan",
            "hsn_heading": "1201",
            "shelf_life": "6 – 12 months, moisture sensitive",
        },
        "cultivation": {
            "sowing_season": "June – July",
            "sowing_method": "Line sowing / seed drill",
            "soil_type": "Well-drained black soil",
            "irrigation": "Largely rainfed",
            "harvesting": "September – October",
        },
        "uses": [
            {"title": "Crushing", "detail": "Soy oil and de-oiled cake."},
            {"title": "Feed", "detail": "Soymeal for poultry and cattle feed."},
        ],
    },
    "mustard": {
        "botanical_name": "Brassica juncea",
        "family": "Brassicaceae",
        "origin": "Asia",
        "type": "Oilseed",
        "major_producers": ["India", "Canada", "China"],
        "about": (
            "Mustard is India's principal rabi oilseed. Oil demand, oil-meal exports and edible oil "
            "import duties are the main drivers."
        ),
        "highlights": [
            "Rajasthan is the largest producing state",
            "Kachi ghani oil demand supports the crop",
        ],
        "quick_facts": {
            "harvest_season": "February – March",
            "growing_states": "Rajasthan, Haryana, Madhya Pradesh, Uttar Pradesh",
            "hsn_heading": "1207",
            "shelf_life": "9 – 12 months in dry storage",
        },
        "cultivation": {
            "sowing_season": "October – November",
            "sowing_method": "Line sowing",
            "soil_type": "Sandy loam to loam",
            "irrigation": "One or two irrigations",
            "harvesting": "February – March",
        },
        "uses": [
            {"title": "Crushing", "detail": "Mustard oil and oil cake."},
            {"title": "Culinary", "detail": "Whole seed for tempering and pickles."},
        ],
    },
    "groundnut": {
        "botanical_name": "Arachis hypogaea",
        "family": "Fabaceae",
        "origin": "South America",
        "type": "Oilseed",
        "major_producers": ["China", "India", "Nigeria", "United States"],
        "about": (
            "Groundnut trades for both crushing and the higher-value edible/HPS export market, "
            "where kernel size and aflatoxin control decide the premium."
        ),
        "highlights": [
            "Gujarat is the largest producing state",
            "HPS export grade earns a premium over crushing grade",
        ],
        "quick_facts": {
            "harvest_season": "October – November",
            "growing_states": "Gujarat, Rajasthan, Andhra Pradesh, Tamil Nadu, Karnataka",
            "hsn_heading": "1202",
            "shelf_life": "6 – 12 months in shell",
        },
        "cultivation": {
            "sowing_season": "June – July",
            "sowing_method": "Line sowing",
            "soil_type": "Sandy loam, well drained",
            "irrigation": "Moderate, critical at pegging",
            "harvesting": "October – November",
        },
        "uses": [
            {"title": "Crushing", "detail": "Groundnut oil and cake."},
            {"title": "Edible / HPS", "detail": "Table nuts and export kernels."},
        ],
    },
    "cotton": {
        "botanical_name": "Gossypium hirsutum",
        "family": "Malvaceae",
        "origin": "Americas and Asia",
        "type": "Fibre crop",
        "major_producers": ["India", "China", "United States", "Brazil"],
        "about": (
            "Cotton is traded on staple length and micronaire. Spinning mill demand, yarn exports "
            "and global futures all feed into Indian prices."
        ),
        "highlights": [
            "Staple length and micronaire set the grade",
            "Mill and yarn export demand drive the cycle",
        ],
        "quick_facts": {
            "harvest_season": "October – February",
            "growing_states": "Gujarat, Maharashtra, Telangana, Punjab, Haryana",
            "hsn_heading": "5201",
            "shelf_life": "Stores well as baled lint",
        },
        "cultivation": {
            "sowing_season": "May – July",
            "sowing_method": "Line sowing / dibbling",
            "soil_type": "Deep black cotton soil",
            "irrigation": "Moderate, part rainfed",
            "harvesting": "October – February",
        },
        "uses": [
            {"title": "Textiles", "detail": "Lint for spinning into yarn."},
            {"title": "By-products", "detail": "Cottonseed oil and cake."},
        ],
    },
    "kapas-narma": {
        "botanical_name": "Gossypium hirsutum",
        "family": "Malvaceae",
        "origin": "Americas and Asia",
        "type": "Fibre crop (unginned)",
        "major_producers": ["India"],
        "about": (
            "Kapas (narma) is unginned seed cotton as traded in the mandi. Its price tracks lint "
            "value and ginning outturn, so it moves with the cotton market."
        ),
        "highlights": [
            "Traded unginned, price tracks lint and seed value",
            "Ginning outturn determines realisation",
        ],
        "quick_facts": {
            "harvest_season": "October – February",
            "growing_states": "Telangana, Maharashtra, Gujarat, Punjab",
            "hsn_heading": "5201",
            "shelf_life": "Handle promptly, moisture sensitive",
        },
        "cultivation": {
            "sowing_season": "May – July",
            "sowing_method": "Line sowing / dibbling",
            "soil_type": "Deep black cotton soil",
            "irrigation": "Moderate, part rainfed",
            "harvesting": "October – February",
        },
        "uses": [{"title": "Ginning", "detail": "Ginned into lint and cottonseed."}],
    },
}

# Parameter NAMES only — numeric limits stay unset until MandiVista publishes its
# own grade standards (PRD §51). The UI shows "standard not published yet".
QUALITY_PARAMETERS = [
    "Moisture",
    "Foreign matter",
    "Admixture",
    "Damaged / discoloured",
    "Broken / splits",
]

CORIANDER_GRADE_DETAIL = {
    "Double Parrot": {
        "characteristics": ["Bright green colour", "Bold, uniform berry", "Premium export grade"],
        "commercial_use": "Export and premium whole-spice packing",
    },
    "Single Parrot": {
        "characteristics": ["Green with mild variation", "Bold berry", "Export and domestic"],
        "commercial_use": "Export and branded domestic packing",
    },
    "Scooter": {
        "characteristics": ["Medium body", "Mixed colour", "Value grade"],
        "commercial_use": "Grinding units and masala blending",
    },
    "Eagle": {
        "characteristics": ["Bold berry", "Lighter colour", "Good oil recovery"],
        "commercial_use": "Oil extraction and seed purpose",
    },
    "Badami": {
        "characteristics": ["Badami / tan tone", "Economical grade"],
        "commercial_use": "Domestic grinding and masala blends",
    },
}

# headline, category, is_top, summary, body paragraphs, takeaways, commodity slugs
NEWS: list[tuple] = [
    (
        "Coriander holds firm as arrivals ease in Rajasthan and MP mandis",
        "Spices",
        True,
        "Arrivals slipped in several key markets while grinding demand stayed steady, keeping prices supported.",
        [
            "Coriander arrivals have eased in a number of producing-belt mandis across Rajasthan and Madhya Pradesh over the past week, and traders report that lower daily supply is being absorbed comfortably by grinding units.",
            "Kota and Ramganj report steady counters with limited pressure on bold, clean lots, while lower grades continue to move at a discount.",
            "Traders expect the tone to stay firm as long as daily arrivals remain below the recent average, though a sharp pickup in supply could cap gains.",
        ],
        ["Arrivals easing in key mandis", "Grinding demand steady", "Bold clean lots holding a premium"],
        ["coriander-seed"],
    ),
    (
        "Jeera stays range-bound as export enquiries balance rising arrivals",
        "Spices",
        True,
        "Unjha counters held a narrow band as fresh supply met steady overseas enquiry.",
        [
            "Cumin traded in a narrow band this week, with fresh arrivals at Unjha and Rajkot balanced against steady export enquiries.",
            "Exporters report continued interest for machine-cleaned lots, while domestic buyers remain selective and are buying to cover near-term needs.",
        ],
        ["Arrivals rising seasonally", "Export enquiry steady", "Buyers covering near-term needs only"],
        ["jeera"],
    ),
    (
        "Turmeric supported by steady domestic demand ahead of festive buying",
        "Spices",
        False,
        "Nizamabad and Erode report firm counters as stockists return for quality finger lots.",
        [
            "Turmeric prices held firm across Nizamabad and Erode, supported by steady demand from masala units and stockists returning for quality finger material.",
            "Traders note that curcumin-rich lots continue to attract a premium, while ordinary bulb material moves slowly.",
        ],
        ["Masala unit demand steady", "Quality finger lots at a premium"],
        ["turmeric"],
    ),
    (
        "Chana demand steady as dal mills buy on dips",
        "Pulses",
        False,
        "Improved arrivals capped upside, but mill buying at lower levels limited the downside.",
        [
            "Chana traded with a steady bias as improved arrivals capped the upside while dal mills stepped in on dips.",
            "Besan demand from the snack segment continues to provide a floor to the market.",
        ],
        ["Arrivals improving", "Mill buying supports dips"],
        ["chana"],
    ),
    (
        "Tur holds as mills buy fresh arrivals in Maharashtra markets",
        "Pulses",
        False,
        "Latur and Akola report steady offtake with quality-linked price spreads widening.",
        [
            "Tur traded steady in Maharashtra markets, with mills buying fresh arrivals and quality-linked spreads widening between clean and moisture-affected lots.",
        ],
        ["Mill offtake steady", "Quality spreads widening"],
        ["tur-arhar"],
    ),
    (
        "Mustard under mild pressure as arrivals improve in Rajasthan",
        "Oilseeds",
        False,
        "Higher daily arrivals weighed on counters even as crushers maintained routine buying.",
        [
            "Mustard came under mild pressure as daily arrivals improved across Rajasthan mandis, with crushers maintaining routine buying rather than building stock.",
            "Oil and cake realisations will decide how much of the extra supply the market absorbs in the coming days.",
        ],
        ["Arrivals improving", "Crushers buying to routine needs", "Oil and cake realisation is the swing factor"],
        ["mustard"],
    ),
    (
        "Soybean tracks crush margins as meal demand stays steady",
        "Oilseeds",
        False,
        "Plants ran to routine schedules with meal offtake providing support.",
        [
            "Soybean prices tracked crush economics through the week, with steady meal offtake from the feed sector providing support to plant buying.",
        ],
        ["Crush margins are the driver", "Feed sector meal demand steady"],
        ["soybean"],
    ),
    (
        "Wheat steady as mill demand meets open market supply",
        "Grains",
        False,
        "Flour mills continued routine buying while open-market supply kept counters balanced.",
        [
            "Wheat held steady as flour mills continued routine buying and open-market supply kept counters balanced across north Indian markets.",
        ],
        ["Mill buying routine", "Supply keeping prices balanced"],
        ["wheat"],
    ),
    (
        "Maize firm on feed demand from poultry sector",
        "Grains",
        False,
        "Feed millers stayed active, keeping counters firm in southern markets.",
        [
            "Maize traded firm as poultry feed millers stayed active in southern markets, with starch units also buying to routine schedules.",
        ],
        ["Poultry feed demand active", "Starch unit buying steady"],
        ["maize"],
    ),
    (
        "Cotton counters steady as spinning mills buy selectively",
        "Others",
        False,
        "Mills bought to cover near-term needs while arrivals stayed seasonal.",
        [
            "Cotton counters held steady with spinning mills buying selectively to cover near-term yarn commitments.",
        ],
        ["Mills buying selectively", "Arrivals in line with season"],
        ["cotton", "kapas-narma"],
    ),
    (
        "Barley demand supported by malting sector enquiries",
        "Grains",
        False,
        "Malt-grade lots continued to trade at a premium to feed-grade material.",
        [
            "Barley found support from malting sector enquiries, with malt-grade lots holding a clear premium over feed-grade material in Rajasthan markets.",
        ],
        ["Malting enquiries active", "Malt-grade premium intact"],
        ["barley"],
    ),
    (
        "Fennel steady as bold, green lots attract better bids",
        "Spices",
        False,
        "Quality-linked spreads widened as buyers focused on colour and boldness.",
        [
            "Fennel traded steady with buyers focusing on bold, green material, widening the spread against ordinary lots.",
        ],
        ["Quality-linked spreads widening", "Buyer focus on colour and boldness"],
        ["fennel"],
    ),
]


async def run_batch4_seed() -> None:
    db = get_db()
    now = datetime.now(timezone.utc)

    for slug, payload in ENCYCLOPEDIA.items():
        commodity = await db.commodities.find_one({"slug": slug})
        if not commodity:
            continue
        merged = {**commodity.get("encyclopedia", {}), **payload}
        await db.commodities.update_one(
            {"_id": commodity["_id"]},
            {
                "$set": {
                    "encyclopedia": merged,
                    "description": payload["about"],
                    "updated_at": now,
                }
            },
        )

    coriander = await db.commodities.find_one({"slug": "coriander-seed"})
    if coriander:
        for grade_name, detail in CORIANDER_GRADE_DETAIL.items():
            await db.commodity_grades.update_one(
                {"commodity_id": str(coriander["_id"]), "grade_name": grade_name},
                {
                    "$set": {
                        "characteristics": detail["characteristics"],
                        "commercial_use": detail["commercial_use"],
                        "quality_parameters": {p: None for p in QUALITY_PARAMETERS},
                        "updated_at": now,
                    }
                },
            )

    # News: replace the thin Batch 2 placeholders with the full Batch 4 set once.
    if await db.market_news.count_documents({"is_sample": True}) == 0:
        await db.market_news.delete_many({})
        for index, (headline, category, is_top, summary, body, takeaways, slugs) in enumerate(NEWS):
            commodity_ids = []
            for slug in slugs:
                commodity = await db.commodities.find_one({"slug": slug})
                if commodity:
                    commodity_ids.append(str(commodity["_id"]))
            doc = MarketNews(
                headline=headline,
                summary=summary,
                body="\n\n".join(body),
                category=category,
                commodity_ids=commodity_ids,
                source_name="MandiVista Desk",
                published_at=now - timedelta(hours=index * 4 + 1),
                is_market_wide=not commodity_ids,
            ).to_mongo()
            doc["is_sample"] = True
            doc["is_top"] = is_top
            doc["takeaways"] = takeaways
            await db.market_news.insert_one(doc)
        logger.info("Seeded %s Batch 4 news items", len(NEWS))

    logger.info("Batch 4 seed complete")
