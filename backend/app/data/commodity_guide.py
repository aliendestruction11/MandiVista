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


def _load_guide() -> dict[str, dict]:
    path = _Path(__file__).with_name("commodity_guide.json")
    if not path.exists():
        return {}
    out: dict[str, dict] = {}
    for item in _json.loads(path.read_text(encoding="utf-8")).get("commodities", []):
        for slug in GUIDE_ALIASES.get(item["id"], [item["id"]]):
            out[slug] = item
    return out


GUIDE: dict[str, dict] = _load_guide()


def _split_dash(text: str) -> tuple[str, str | None]:
    for sep in (" \u2013 ", " - ", ": "):
        if sep in text:
            a, b = text.split(sep, 1)
            return a.strip(), b.strip()
    return text.strip(), None


def guide_varieties(item: dict) -> list[dict]:
    rows = []
    for v in item.get("varieties", []):
        name, desc = _split_dash(v)
        # "GC-1, GC-2 – Gujarat series": keep the list as the title, the explanation below it.
        rows.append({"name": name, "description": desc, "use": None})
    return rows


def guide_uses(item: dict) -> list[dict]:
    rows = []
    for u in item.get("uses", []):
        title, detail = _split_dash(u)
        if detail is None and " (" in u and u.endswith(")"):
            title, detail = u.split(" (", 1)[0].strip(), u.split(" (", 1)[1][:-1].strip()
        rows.append({"title": title, "detail": detail or ""})
    return rows
