"""The ~40 commodities the pipeline understands, with the names traders actually type.

Aliases are matched as whole words, case-insensitively; Devanagari spellings are included
because many groups write in Hindi. Add a line here to teach the parser a new commodity —
`ensure_commodities()` creates the record the first time it is needed.
"""

# slug, trade name, Hindi, category, [aliases]
CATALOG = [
    ("coriander-seed", "Dhaniya", "धनिया", "spices", ["dhaniya", "dhania", "coriander", "धनिया", "dhaniya seed"]),
    ("jeera", "Jeera", "जीरा", "spices", ["jeera", "zeera", "cumin", "जीरा"]),
    ("fennel", "Saunf", "सौंफ", "spices", ["saunf", "sonf", "variyali", "fennel", "सौंफ"]),
    ("turmeric", "Turmeric", "हल्दी", "spices", ["haldi", "turmeric", "हल्दी"]),
    ("red-chilli", "Red Chilli", "लाल मिर्च", "spices", ["mirchi", "mirch", "chilli", "chili", "red chilli", "lal mirch", "मिर्च", "लाल मिर्च"]),
    ("ajwain", "Ajwain", "अजवाइन", "spices", ["ajwain", "ajwayan", "carom", "अजवाइन"]),
    ("methi", "Methi", "मेथी", "spices", ["methi", "fenugreek", "मेथी"]),
    ("black-pepper", "Black Pepper", "काली मिर्च", "spices", ["kali mirch", "black pepper", "pepper", "काली मिर्च"]),
    ("dry-ginger", "Dry Ginger", "सौंठ", "spices", ["sonth", "saunth", "dry ginger", "सौंठ"]),
    ("isabgol", "Isabgol", "इसबगोल", "spices", ["isabgol", "psyllium", "इसबगोल"]),
    ("wheat", "Wheat", "गेहूं", "grains", ["gehu", "gehun", "wheat", "गेहूं", "गेहूँ"]),
    ("maize", "Maize", "मक्का", "grains", ["makka", "maize", "corn", "मक्का"]),
    ("paddy", "Paddy", "धान", "grains", ["dhan", "paddy", "धान"]),
    ("rice", "Rice", "चावल", "grains", ["chawal", "rice", "basmati", "चावल"]),
    ("barley", "Barley", "जौ", "grains", ["jau", "barley", "जौ"]),
    ("bajra", "Bajra", "बाजरा", "grains", ["bajra", "bajri", "pearl millet", "बाजरा"]),
    ("jowar", "Jowar", "ज्वार", "grains", ["jowar", "sorghum", "ज्वार"]),
    ("chana", "Chana", "चना", "pulses", ["chana", "gram", "desi chana", "चना"]),
    ("kabuli-chana", "Kabuli Chana", "काबुली चना", "pulses", ["kabuli", "kabuli chana", "काबुली"]),
    ("tur-arhar", "Tur", "तूर", "pulses", ["tur", "pigeon peas", "pigeon pea", "arhar", "toor", "तुअर", "अरहर", "तूर"]),
    ("moong", "Moong", "मूंग", "pulses", ["moong", "mung", "मूंग"]),
    ("urad", "Urad", "उड़द", "pulses", ["urad", "udad", "उड़द"]),
    ("masoor", "Masoor", "मसूर", "pulses", ["masoor", "lentil", "मसूर"]),
    ("green-peas", "Green Peas", "मटर", "pulses", ["matar", "peas", "green peas", "dried green peas", "हरे मटर", "मटर"]),
    ("rajma", "Rajma", "राजमा", "pulses", ["rajma", "राजमा"]),
    ("guar-seed", "Guar Seed", "ग्वार", "pulses", ["guar seed", "guar", "ग्वार"]),
    ("soybean", "Soybean", "सोयाबीन", "oilseeds", ["soyabean", "soybean", "soya", "सोयाबीन"]),
    ("mustard", "Mustard", "सरसों", "oilseeds", ["sarson", "mustard", "rai", "सरसों"]),
    ("groundnut", "Groundnut", "मूंगफली", "oilseeds", ["groundnut", "mungfali", "moongfali", "peanut", "मूंगफली"]),
    ("sesame", "Sesame", "तिल", "oilseeds", ["til", "sesame", "तिल"]),
    ("castor-seed", "Castor Seed", "अरंडी", "oilseeds", ["arandi", "castor", "रेंडी", "अरंडी"]),
    ("sunflower", "Sunflower", "सूरजमुखी", "oilseeds", ["sunflower", "surajmukhi", "सूरजमुखी"]),
    ("cotton", "Cotton", "कपास", "cotton", ["rui", "cotton", "kapas", "narma", "cottonseed", "binola", "कपास", "नरमा", "बिनौला", "रुई"]),
    ("sugar", "Sugar", "चीनी", "others", ["sugar", "chini", "cheeni", "चीनी"]),
    # Daily in the Khoj feed — added after the first coverage review.
    ("chana-dal", "Chana Dal", "चना दाल", "pulses", ["chana dal", "chickpeas split", "चना दाल"]),
    ("tur-dal", "Tur Dal", "तूर दाल", "pulses", ["tur dal", "toor dal", "arhar dal", "pigeon peas split", "तूर दाल", "अरहर दाल"]),
    ("urad-dal", "Urad Dal", "उड़द दाल", "pulses", ["urad dal", "black matpe split", "उड़द दाल"]),
    ("moong-dal", "Moong Dal", "मूंग दाल", "pulses", ["moong dal", "mung dal", "green mung split", "मूंग दाल", "हरी मूंग की दाल"]),
    ("masoor-dal", "Masoor Dal", "मसूर दाल", "pulses", ["masoor dal", "red lentil split", "मसूर दाल"]),
    ("moth-beans", "Moth Beans", "मोठ", "pulses", ["moth beans", "moth", "mat beans", "मोठ"]),
    ("cowpea", "Cowpea", "चौली", "pulses", ["cowpea", "black eyed beans", "chawli", "chaula", "चौली"]),
    ("yellow-peas", "Yellow Peas", "सफ़ेद मटर", "pulses", ["yellow peas", "dried yellow peas", "white peas", "सफ़ेद मटर", "सफेद मटर"]),
    ("safflower", "Safflower", "कुसुम", "oilseeds", ["safflower", "kusum", "कुसुम"]),
    ("flaxseed", "Flaxseed", "अलसी", "oilseeds", ["flaxseed", "linseed", "alsi", "अलसी"]),
    ("taramira", "Taramira", "तारामीरा", "oilseeds", ["taramira", "tara mira", "तारामीरा"]),
    ("nigella", "Nigella (Kalonji)", "कलोंजी", "spices", ["nigella seeds", "nigella", "kalonji", "कलोंजी"]),
    ("finger-millet", "Ragi", "रागी", "grains", ["finger millet", "ragi", "रागी"]),
    ("soya-doc", "Soya DOC", "सोया डीओसी", "meals", ["soya doc", "soyabean doc", "soybean meal", "soyabean meal", "soya meal", "सोया डीओसी"]),
    ("mustard-doc", "Mustard DOC", "सरसों डीओसी", "meals", ["mustard doc", "sarson doc", "rapeseed meal", "rapeseed doc", "mustard meal", "सरसों डीओसी"]),
    ("groundnut-doc", "Groundnut DOC", "मूंगफली डीओसी", "meals", ["groundnut doc", "groundnut meal", "groundnut cake", "मूंगफली डीओसी"]),
    ("castor-doc", "Castor DOC", "अरंडी खली", "meals", ["castor doc", "castormeal", "castor meal", "castor cake", "अरंडी खली"]),
    ("soybean-oil", "Soybean Oil", "सोयाबीन तेल", "oils", ["soyabean oil", "soybean oil", "soya oil", "सोयाबीन तेल"]),
    ("mustard-oil", "Mustard Oil", "सरसों तेल", "oils", ["mustard oil", "sarson oil", "सरसों तेल"]),
    ("sunflower-oil", "Sunflower Oil", "सूरजमुखी तेल", "oils", ["sunflower oil", "सूरजमुखी तेल"]),
    ("palm-oil", "Palm Oil", "पाम तेल", "oils", ["palm oil", "palmolein", "पाम तेल"]),
    ("groundnut-oil", "Groundnut Oil", "मूंगफली तेल", "oils", ["groundnut oil", "peanut oil", "मूँगफली तेल", "मूंगफली तेल"]),
    ("cottonseed-oil", "Cottonseed Oil", "बिनौला तेल", "oils", ["cottonseed oil", "बिनौला तेल"]),
]


# The one mandi (or plant hub) whose own series represents each commodity in the app.
# Chosen from how many of the last 90 days each market actually quoted the commodity in the
# connected groups — see admin → Forecast & Compare. `pick_benchmark()` falls back to the
# densest market of the moment if the one named here goes quiet.
BENCHMARKS: dict[str, tuple[str, str | None]] = {
    # spices
    "coriander-seed": ("Rajkot", "Gujarat"), "jeera": ("Unjha", "Gujarat"),
    "fennel": ("Unjha", "Gujarat"), "isabgol": ("Unjha", "Gujarat"),
    "methi": ("Rajkot", "Gujarat"), "nigella": ("Rajkot", "Gujarat"),
    "turmeric": ("Nizamabad", "Telangana"), "red-chilli": ("Guntur", "Andhra Pradesh"),
    "ajwain": ("Neemuch", "Madhya Pradesh"),
    # grains
    "wheat": ("Delhi", "Delhi"), "maize": ("Sangli", "Maharashtra"), "jowar": ("Lucknow", "Uttar Pradesh"),
    "bajra": ("Dahod", "Gujarat"), "paddy": ("Sirsa", "Haryana"), "rice": ("Kolkata", "West Bengal"),
    "barley": ("Jodhpur", "Rajasthan"), "finger-millet": ("Lucknow", "Uttar Pradesh"),
    # pulses
    "chana": ("Delhi", "Delhi"), "kabuli-chana": ("Indore", "Madhya Pradesh"),
    "tur-arhar": ("Akola", "Maharashtra"), "moong": ("Delhi", "Delhi"), "urad": ("Delhi", "Delhi"),
    "masoor": ("Delhi", "Delhi"), "rajma": ("Lucknow", "Uttar Pradesh"), "moth-beans": ("Delhi", "Delhi"),
    "cowpea": ("Jaipur", "Rajasthan"), "green-peas": ("Kanpur", "Uttar Pradesh"),
    "yellow-peas": ("Kanpur", "Uttar Pradesh"), "guar-seed": ("Nohar", "Rajasthan"),
    "chana-dal": ("Delhi", "Delhi"), "tur-dal": ("Delhi", "Delhi"), "urad-dal": ("Delhi", "Delhi"),
    "moong-dal": ("Delhi", "Delhi"), "masoor-dal": ("Delhi", "Delhi"),
    # oilseeds
    "mustard": ("Kota", "Rajasthan"), "soybean": ("Neemuch", "Madhya Pradesh"),
    "groundnut": ("Rajkot", "Gujarat"), "sesame": ("Rajkot", "Gujarat"),
    "castor-seed": ("Rajkot", "Gujarat"), "sunflower": ("Yadgir", "Karnataka"),
    "safflower": ("Latur", "Maharashtra"), "flaxseed": ("Ashta", "Madhya Pradesh"),
    "taramira": ("Sumerpur", "Rajasthan"),
    # edible oils (quoted by plant, not mandi)
    "soybean-oil": ("Dhule", "Maharashtra"), "mustard-oil": ("Kota", "Rajasthan"),
    "sunflower-oil": ("Dhule", "Maharashtra"), "palm-oil": ("Kandla", "Gujarat"),
    "groundnut-oil": ("Jamnagar", "Gujarat"), "cottonseed-oil": ("Dhule", "Maharashtra"),
    # oilmeal / DOC (quoted by plant)
    "soya-doc": ("Kota", "Rajasthan"), "mustard-doc": ("Kota", "Rajasthan"),
    # cotton & others
    "cotton": ("Rajkot", "Gujarat"), "sugar": ("Mumbai", "Maharashtra"),
}
