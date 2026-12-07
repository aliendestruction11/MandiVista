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
    ("cardamom", "Cardamom", "इलायची", "spices", ["elaichi", "cardamom", "इलायची"]),
    ("dry-ginger", "Dry Ginger", "सौंठ", "spices", ["sonth", "saunth", "dry ginger", "सौंठ"]),
    ("garlic", "Garlic", "लहसुन", "spices", ["lahsun", "lehsun", "garlic", "लहसुन"]),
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
    ("tur-arhar", "Tur", "तूर", "pulses", ["tur", "arhar", "toor", "तुअर", "अरहर", "तूर"]),
    ("moong", "Moong", "मूंग", "pulses", ["moong", "mung", "मूंग"]),
    ("urad", "Urad", "उड़द", "pulses", ["urad", "udad", "उड़द"]),
    ("masoor", "Masoor", "मसूर", "pulses", ["masoor", "lentil", "मसूर"]),
    ("green-peas", "Green Peas", "मटर", "pulses", ["matar", "peas", "green peas", "मटर"]),
    ("rajma", "Rajma", "राजमा", "pulses", ["rajma", "राजमा"]),
    ("guar-seed", "Guar Seed", "ग्वार", "pulses", ["guar seed", "guar", "ग्वार"]),
    ("soybean", "Soybean", "सोयाबीन", "oilseeds", ["soyabean", "soybean", "soya", "सोयाबीन"]),
    ("mustard", "Mustard", "सरसों", "oilseeds", ["sarson", "mustard", "rai", "सरसों"]),
    ("groundnut", "Groundnut", "मूंगफली", "oilseeds", ["groundnut", "mungfali", "moongfali", "peanut", "मूंगफली"]),
    ("sesame", "Sesame", "तिल", "oilseeds", ["til", "sesame", "तिल"]),
    ("castor-seed", "Castor Seed", "अरंडी", "oilseeds", ["arandi", "castor", "रेंडी", "अरंडी"]),
    ("sunflower", "Sunflower", "सूरजमुखी", "oilseeds", ["sunflower", "surajmukhi", "सूरजमुखी"]),
    ("cotton", "Cotton", "रुई", "cotton", ["rui", "cotton", "रुई"]),
    ("kapas-narma", "Kapas", "कपास", "cotton", ["kapas", "narma", "कपास", "नरमा"]),
    ("cottonseed", "Cottonseed", "बिनौला", "cotton", ["binola", "cottonseed", "बिनौला"]),
    ("onion", "Onion", "प्याज", "others", ["pyaz", "onion", "प्याज"]),
    ("jaggery", "Jaggery", "गुड़", "others", ["gur", "gud", "jaggery", "गुड़"]),
    ("sugar", "Sugar", "चीनी", "others", ["sugar", "chini", "cheeni", "चीनी"]),
]
