"""Plain-language "About" copy for commodities the seeded encyclopedia does not cover.

Two or three sentences each, written for a trader who knows the mandi but not this
commodity: what it is, where it comes from and what moves it. Qualitative only — no
prices, shares or measured quality limits, which need a licensed source (PRD §40, §57).

The database wins: an admin-edited `encyclopedia.about` overrides anything here.
"""

# slug -> {about, botanical_name, family}
ABOUT: dict[str, dict[str, str]] = {
    # --- spices ---------------------------------------------------------------------
    "ajwain": {
        "about": (
            "Ajwain is the small, ridged seed of a carom plant, sharp in smell and bitter on the "
            "tongue because of its thymol. Rajasthan and Gujarat grow almost all of it, and lots are "
            "judged on cleanliness, seed boldness and a greenish-brown colour. Grinders, masala units "
            "and the ayurvedic trade are the steady buyers."
        ),
        "botanical_name": "Trachyspermum ammi",
        "family": "Apiaceae",
    },
    "methi": {
        "about": (
            "Methi is the hard, golden-brown fenugreek seed, bitter on its own and used in tempering, "
            "pickles and masala blends. Rajasthan and Madhya Pradesh are the main growing belts, with "
            "Gujarat adding a smaller rabi crop. Buyers look for uniform colour, low dust and no "
            "admixture of soil or stones."
        ),
        "botanical_name": "Trigonella foenum-graecum",
        "family": "Fabaceae",
    },
    "black-pepper": {
        "about": (
            "Black pepper is the dried unripe berry of a climbing vine, picked and sun-dried until the "
            "skin wrinkles and blackens. Kerala and Karnataka grow most of India's crop, and Kochi sets "
            "the reference price. Bulk density, light berries and moisture decide the grade, and imports "
            "from Vietnam and Sri Lanka set the ceiling in most years."
        ),
        "botanical_name": "Piper nigrum",
        "family": "Piperaceae",
    },
    "dry-ginger": {
        "about": (
            "Dry ginger, or sonth, is ginger rhizome that has been peeled or scraped and sun-dried until "
            "it is hard and light. Kerala, Karnataka and the North East supply most of it, and Cochin and "
            "Calicut types are the known trade names. Oil content, fibre and a clean, unbleached look "
            "decide the price; grinders and ayurvedic units are the main buyers."
        ),
        "botanical_name": "Zingiber officinale",
        "family": "Zingiberaceae",
    },
    "isabgol": {
        "about": (
            "Isabgol is the husk of the psyllium seed, a light flake that swells many times its size in "
            "water. North Gujarat around Unjha is both the growing belt and the processing hub, and India "
            "supplies most of the world's husk. Pharmaceutical and fibre-supplement buyers drive demand, "
            "so purity and swelling volume matter more than looks."
        ),
        "botanical_name": "Plantago ovata",
        "family": "Plantaginaceae",
    },
    "nigella": {
        "about": (
            "Nigella, sold as kalonji, is a small matte-black seed with a sharp, slightly bitter smell, "
            "used on breads, in pickles and in ayurvedic oils. Madhya Pradesh, Rajasthan and West Bengal "
            "grow it, and imports from Turkey, Egypt and Syria fill the gaps. Lots are judged on blackness, "
            "freedom from dust and the absence of lighter, older seed."
        ),
        "botanical_name": "Nigella sativa",
        "family": "Ranunculaceae",
    },
    # --- grains ---------------------------------------------------------------------
    "rice": {
        "about": (
            "Rice here means milled grain, not paddy: the crop after hulling and polishing, sold as raw, "
            "steam or parboiled (sella). Basmati from Punjab, Haryana and western UP trades on grain length "
            "and ageing, while non-basmati sells on broken percentage and head-rice yield. Export policy "
            "moves this market faster than the weather does."
        ),
        "botanical_name": "Oryza sativa",
        "family": "Poaceae",
    },
    "bajra": {
        "about": (
            "Bajra, or pearl millet, is a hardy kharif grain that gives a crop where rainfall is too thin "
            "for maize. Rajasthan grows the most, followed by Uttar Pradesh, Haryana and Gujarat. Feed "
            "mills and poultry units take the bulk of it; a grey, bold grain goes to the food trade, where "
            "the Shri Anna millet push has lifted interest."
        ),
        "botanical_name": "Pennisetum glaucum",
        "family": "Poaceae",
    },
    "jowar": {
        "about": (
            "Jowar, or sorghum, is grown in both kharif and rabi, with the rabi crop of Maharashtra and "
            "Karnataka giving the whiter, bolder grain that the food trade wants. Colour is the first thing "
            "a buyer checks: white jowar goes for rotis and flour, duller and weather-stained lots go to "
            "feed and starch. Fodder value makes it worth growing even in a poor price year."
        ),
        "botanical_name": "Sorghum bicolor",
        "family": "Poaceae",
    },
    "finger-millet": {
        "about": (
            "Ragi, or finger millet, is a small reddish-brown grain grown mostly in Karnataka, with Tamil "
            "Nadu, Uttarakhand and Odisha adding to it. It stores well and is valued for calcium and fibre, "
            "so the flour and health-food trade has grown faster than the mandi trade. Lots are judged on "
            "colour, freedom from sand and a clean, non-musty smell."
        ),
        "botanical_name": "Eleusine coracana",
        "family": "Poaceae",
    },
    "sugar": {
        "about": (
            "Sugar is sold by grain size and colour: S, M and L grades, with refined and plantation-white "
            "lots quoted separately. Uttar Pradesh and Maharashtra crush the most cane, and the season runs "
            "from the start of crushing in November to the following autumn. Unlike most commodities here, "
            "the price is steered by policy — monthly release quotas, a floor price for mills, export "
            "permission and how much cane juice goes to ethanol."
        ),
        "botanical_name": "Saccharum officinarum",
        "family": "Poaceae",
    },
    # --- pulses ---------------------------------------------------------------------
    "kabuli-chana": {
        "about": (
            "Kabuli chana is the large, cream-coloured chickpea, sold by count per 100 grams — the bolder "
            "the seed, the higher the price. Madhya Pradesh, Maharashtra and Karnataka grow most of it, and "
            "imports arrive when the domestic crop is short. Colour, uniformity and a smooth, unwrinkled "
            "skin decide whether a lot goes to export or to the local chhole trade."
        ),
        "botanical_name": "Cicer arietinum",
        "family": "Fabaceae",
    },
    "masoor": {
        "about": (
            "Masoor is the lentil, sold whole as a small reddish-brown seed that splits to an orange dal. "
            "Madhya Pradesh and Uttar Pradesh lead the rabi crop, and Canadian and Australian lentil fills "
            "the rest of the mill demand. Buyers separate small desi masoor, prized for taste, from bold "
            "imported seed that mills to a brighter dal."
        ),
        "botanical_name": "Lens culinaris",
        "family": "Fabaceae",
    },
    "moth-beans": {
        "about": (
            "Moth is a small, drought-hardy kharif bean grown mostly in western Rajasthan, where little "
            "else survives the sand and heat. Most of the crop goes to processors who split it or fry it "
            "for namkeen, so uniform small seed with no admixture carries the premium. Monsoon rainfall in "
            "Bikaner, Jodhpur and Nagaur sets the year."
        ),
        "botanical_name": "Vigna aconitifolia",
        "family": "Fabaceae",
    },
    "cowpea": {
        "about": (
            "Cowpea, or lobia, is a fast-growing bean sold white, brown or red depending on the type, and "
            "used both as a pulse and as fodder. It is grown across Rajasthan, Maharashtra, Karnataka and "
            "the eastern states, usually as a short kharif crop. Buyers pay for uniform colour and clean, "
            "unbroken seed; weevil damage is the usual complaint."
        ),
        "botanical_name": "Vigna unguiculata",
        "family": "Fabaceae",
    },
    "rajma": {
        "about": (
            "Rajma is the kidney bean, traded by type and colour — light speckled Chitra, dark red, and the "
            "small hill rajma of Jammu and Himachal that carries a clear premium. Maharashtra, Karnataka and "
            "the northern hills grow it, and imports from Myanmar and China cover shortfalls. Cooking time "
            "and skin condition matter as much as size."
        ),
        "botanical_name": "Phaseolus vulgaris",
        "family": "Fabaceae",
    },
    "green-peas": {
        "about": (
            "Green peas here means the dried pea, not the vegetable: a hard round seed used whole, split or "
            "milled into besan substitutes. Uttar Pradesh and Madhya Pradesh grow the rabi crop, and imports "
            "arrive when duty allows. Colour fade and insect damage are the usual grade cuts."
        ),
        "botanical_name": "Pisum sativum",
        "family": "Fabaceae",
    },
    "yellow-peas": {
        "about": (
            "Yellow peas are almost entirely an import trade, arriving from Canada, Russia and Ukraine and "
            "milled into dal and besan blends. Because supply follows duty notifications and shipping rather "
            "than the Indian crop, prices here react to policy announcements first. Buyers check splitting "
            "yield, colour and moisture on arrival."
        ),
        "botanical_name": "Pisum sativum",
        "family": "Fabaceae",
    },
    "chana-dal": {
        "about": (
            "Chana dal is desi chana split and polished, the form most households and caterers buy. Mills in "
            "Madhya Pradesh, Rajasthan and Maharashtra set the pace, and the dal price follows whole chana "
            "with a milling margin on top. Bright colour, even size and a low percentage of broken grain "
            "carry the premium."
        ),
        "botanical_name": "Cicer arietinum",
        "family": "Fabaceae",
    },
    "tur-dal": {
        "about": (
            "Tur dal is split pigeon pea, the everyday dal of most of India, milled mainly in Maharashtra, "
            "Karnataka and Gujarat. Its price follows whole tur, the pace of imports from Myanmar and East "
            "Africa, and any stock limits the government puts in place. Buyers judge colour, polish and how "
            "much of the lot is broken."
        ),
        "botanical_name": "Cajanus cajan",
        "family": "Fabaceae",
    },
    "urad-dal": {
        "about": (
            "Urad dal is split black gram, sold with the skin on (chilka) or fully dehusked for idli and "
            "papad makers. Madhya Pradesh, Uttar Pradesh and Maharashtra mill most of it, and Myanmar supplies "
            "the import leg. The dehusked white dal carries the premium, and papad units pay more for a lot "
            "that grinds to a smooth, elastic batter."
        ),
        "botanical_name": "Vigna mungo",
        "family": "Fabaceae",
    },
    "moong-dal": {
        "about": (
            "Moong dal is split green gram, sold skinned and yellow or with the green skin on. Rajasthan, "
            "Madhya Pradesh, Maharashtra and Karnataka supply the whole seed that mills split. It is the "
            "quickest-cooking dal in the trade, so caterers and packers pay for bright, uniform colour and "
            "a low broken percentage."
        ),
        "botanical_name": "Vigna radiata",
        "family": "Fabaceae",
    },
    "masoor-dal": {
        "about": (
            "Masoor dal is split lentil, orange-pink and the fastest of the dals to cook. Mills work both "
            "the small desi seed, which is prized for taste, and bolder imported lentil, which gives a "
            "brighter dal. Colour, polish and freedom from stones decide the price."
        ),
        "botanical_name": "Lens culinaris",
        "family": "Fabaceae",
    },
    # --- oilseeds -------------------------------------------------------------------
    "castor-seed": {
        "about": (
            "Castor seed is a mottled, bean-like oilseed grown mainly in north Gujarat and Rajasthan, and "
            "India supplies most of the world's crop. The oil is industrial, not edible, and goes into "
            "lubricants, surfactants and chemicals, so demand follows exports and the chemical industry "
            "rather than the food trade. Oil content and moisture set the price."
        ),
        "botanical_name": "Ricinus communis",
        "family": "Euphorbiaceae",
    },
    "sesame": {
        "about": (
            "Sesame, or til, is sold by colour — white, brown and black — with clean white seed going to "
            "export and the bakery trade. Gujarat, Rajasthan, Madhya Pradesh and West Bengal grow most of "
            "it, and India is a long-standing exporter. Oil content, purity after sortex and freedom from "
            "pesticide residue decide which lots reach the export buyers."
        ),
        "botanical_name": "Sesamum indicum",
        "family": "Pedaliaceae",
    },
    "sunflower": {
        "about": (
            "Sunflower seed is crushed for a light, neutral oil, and the Indian crop comes mainly from "
            "Karnataka, with Telangana, Maharashtra and Haryana adding to it. The domestic crop is small "
            "against demand, so imported sunflower oil sets the tone for the seed price. Oil content and "
            "seed fill are the parameters that move the rate."
        ),
        "botanical_name": "Helianthus annuus",
        "family": "Asteraceae",
    },
    "safflower": {
        "about": (
            "Safflower, or kardi, is a thistle-like rabi oilseed grown in Maharashtra, Karnataka and "
            "Telangana on stored soil moisture. The oil is valued for its light taste and high linoleic "
            "content, and the petals have a separate dye and herbal trade. Area has shrunk over the years, "
            "so arrivals are thin and prices can move sharply."
        ),
        "botanical_name": "Carthamus tinctorius",
        "family": "Asteraceae",
    },
    "flaxseed": {
        "about": (
            "Flaxseed, or alsi, is a small glossy oilseed, usually brown and sometimes golden. Madhya "
            "Pradesh, Chhattisgarh, Uttar Pradesh and Bihar grow the rabi crop. The oil goes to paints, "
            "inks and industrial use, while the seed itself has grown into a health-food item, which now "
            "pulls a share of the clean, bold lots away from the crushers."
        ),
        "botanical_name": "Linum usitatissimum",
        "family": "Linaceae",
    },
    "taramira": {
        "about": (
            "Taramira is a hardy mustard-family oilseed grown on light, dry soils of Rajasthan, Haryana and "
            "western Uttar Pradesh, often where nothing else is sown. The oil is pungent and mostly "
            "industrial or local in use, and the cake goes to cattle. Arrivals are small and concentrated, "
            "so a few mandis set the price."
        ),
        "botanical_name": "Eruca sativa",
        "family": "Brassicaceae",
    },
    "guar-seed": {
        "about": (
            "Guar is grown for the gum in its seed, not for food, and western Rajasthan supplies most of the "
            "world's crop. Splits and powder go to oil and gas drilling, food thickening and textiles, so the "
            "price follows export demand and gum stocks more than it follows the local market. A dry monsoon "
            "in Bikaner, Jodhpur and Churu is the main supply risk."
        ),
        "botanical_name": "Cyamopsis tetragonoloba",
        "family": "Fabaceae",
    },
    # --- edible oils ----------------------------------------------------------------
    "mustard-oil": {
        "about": (
            "Mustard oil is the cooking oil of north and east India, sold as pungent kachi ghani from "
            "expellers or as refined oil from solvent plants. Its price tracks mustard seed, the crushing "
            "margin and how cheap imported palm and soya oil are at the time. Pungency, colour and the "
            "absence of blending are what buyers check."
        ),
    },
    "soybean-oil": {
        "about": (
            "Soybean oil is largely an import trade, arriving crude from Argentina and Brazil and refined at "
            "Indian ports, with domestic crushing adding the rest. It is the volume oil for packers and the "
            "food industry. Import duty, the dollar rate and Chicago futures move this price more than the "
            "Indian soybean crop does."
        ),
    },
    "sunflower-oil": {
        "about": (
            "Sunflower oil is light in colour and taste and is mostly imported from Russia and Ukraine, with "
            "a small domestic crush. Black Sea supply, freight and duty set the landed cost, and south Indian "
            "demand keeps it moving. Refined lots are sold on colour and free fatty acid."
        ),
    },
    "palm-oil": {
        "about": (
            "Palm oil is the cheapest and highest-volume edible oil in the Indian market, imported from "
            "Indonesia and Malaysia as crude or refined palmolein. It sets the floor for every other edible "
            "oil, so a move in Malaysian futures or in export levies there is felt in every Indian oil market "
            "within days. Melting point and colour separate the grades."
        ),
    },
    "groundnut-oil": {
        "about": (
            "Groundnut oil, or singdana tel, is the traditional cooking oil of Gujarat, Rajasthan and "
            "parts of the south, sold filtered or cold-pressed. It carries a clear premium over palm and "
            "soya oil and follows the groundnut crop in Saurashtra closely. Buyers look for a strong nutty "
            "smell and clear colour, and watch for blending."
        ),
    },
    "cottonseed-oil": {
        "about": (
            "Cottonseed oil is a by-product of the cotton crop, crushed from the seed left after ginning, "
            "and is used in frying and by the snack industry. Supply follows the cotton season rather than "
            "any oil crop, so a short kapas year tightens it. Refined lots are judged on colour and free "
            "fatty acid."
        ),
    },
    # --- oilmeal / DOC ---------------------------------------------------------------
    "soya-doc": {
        "about": (
            "Soya DOC is the meal left after soybean oil is extracted, toasted and sold on protein content. "
            "It is the backbone of Indian poultry feed, and Madhya Pradesh, Maharashtra and Rajasthan plants "
            "set the ex-plant rate. Protein, fibre and urease activity decide the grade, and non-GMO "
            "certification earns a premium in Europe and Iran."
        ),
    },
    "mustard-doc": {
        "about": (
            "Mustard DOC, also called sarson khal, is what is left after mustard seed is crushed for oil. "
            "It is a steady cattle feed in India and a large export item to South Korea, Thailand and "
            "Vietnam. Protein, residual oil and sand content decide the price, and supply simply follows how "
            "much seed the Rajasthan and Haryana plants are crushing."
        ),
    },
    "groundnut-doc": {
        "about": (
            "Groundnut DOC is the cake or meal left after groundnut is crushed, and it is the richest common "
            "protein feed in the Indian market. Saurashtra crushers set the rate, and cattle feed plants are "
            "the main buyers. Aflatoxin is the parameter that decides whether a lot can be exported, so "
            "clean, dry storage matters more here than for any other meal."
        ),
    },
    "castor-doc": {
        "about": (
            "Castor DOC is the cake left after castor oil extraction. Unlike other oilmeals it is not a feed "
            "— castor carries ricin and allergens — so it is sold as an organic manure, valued for nitrogen "
            "and for suppressing nematodes. North Gujarat plants quote it by the tonne, and demand comes "
            "from plantations, organic farms and export buyers in East Asia and Europe."
        ),
    },
}
