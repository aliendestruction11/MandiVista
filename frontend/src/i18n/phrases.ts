/**
 * Phrase-level Hindi for the Market, Commodities, News and Encyclopedia screens.
 *
 * These screens were built with English literals. Rather than rekey every string,
 * `p("Day High")` looks the phrase up here and falls back to the English text, so a
 * missing translation degrades to English instead of showing a key.
 *
 * Data that comes from the backend (news copy, encyclopedia prose, factor explanations)
 * is still English — that needs Hindi content, not a UI string.
 */
export const PHRASES_HI: Record<string, string> = {
  "Producing Regions in India": "भारत के उत्पादक क्षेत्र",
  "Major Producing Countries": "प्रमुख उत्पादक देश",
  "Storage & Handling": "भंडारण और रख-रखाव",
  "These are the types you will hear traders ask for. Price depends on the grade.": "व्यापारी इन्हीं प्रकारों की माँग करते हैं। भाव ग्रेड पर निर्भर करता है।",
  "Ordered by importance. Exact production shares are not shown.": "महत्त्व के क्रम में। उत्पादन का सटीक हिस्सा नहीं दिखाया गया है।",
  // Request form, commodity guide, onboarding steps
  "Your Business": "आपका व्यवसाय",
  "Brokerage Request": "ब्रोकरेज अनुरोध",
  "Find Me a Contact": "मेरे लिए संपर्क खोजें",
  "Tell us what you want to trade. Our team will call you with a match.": "बताइए आप क्या व्यापार करना चाहते हैं। हमारी टीम आपको सही मिलान के साथ कॉल करेगी।",
  "Tell us who you are looking for. Our team will find the right businesses.": "बताइए आप किसे खोज रहे हैं। हमारी टीम सही व्यवसाय ढूँढेगी।",
  "I want to": "मैं चाहता हूँ",
  "Buy": "खरीदना",
  "Sell": "बेचना",
  "Both": "दोनों",
  "e.g. Jeera, Dhaniya": "जैसे जीरा, धनिया",
  "Quantity": "मात्रा",
  "optional": "वैकल्पिक",
  "Quintal": "क्विंटल",
  "Ton": "टन",
  "Location": "स्थान",
  "mandi or city": "मंडी या शहर",
  "e.g. Unjha, Kota": "जैसे ऊंझा, कोटा",
  "Target price": "लक्षित भाव",
  "₹ per quintal, optional": "₹ प्रति क्विंटल, वैकल्पिक",
  "When do you need it?": "आपको कब चाहिए?",
  "Urgent": "तुरंत",
  "This week": "इस सप्ताह",
  "Flexible": "लचीला",
  "Anything else?": "कुछ और?",
  "Grade, packing, payment terms…": "ग्रेड, पैकिंग, भुगतान की शर्तें…",
  "How can we reach you?": "हम आपसे कैसे संपर्क करें?",
  "Your name": "आपका नाम",
  "Mobile number": "मोबाइल नंबर",
  "Best time to call": "कॉल का सही समय",
  "Any time": "कभी भी",
  "Morning": "सुबह",
  "Afternoon": "दोपहर",
  "Evening": "शाम",
  "Only the MandiVista team sees this request. It is never shown to other traders.": "यह अनुरोध केवल मंडीविस्टा टीम देखती है। अन्य व्यापारियों को कभी नहीं दिखता।",
  "Send Request": "अनुरोध भेजें",
  "Request received": "अनुरोध मिल गया",
  "Our team will call you on": "हमारी टीम आपको कॉल करेगी",
  "soon. You do not need to do anything else.": "जल्द ही। आपको और कुछ करने की ज़रूरत नहीं।",
  "Back": "वापस",
  "Tell us which commodity": "कमोडिटी बताइए",
  "Enter your name": "अपना नाम लिखें",
  "Enter a 10-digit mobile number": "10 अंकों का मोबाइल नंबर लिखें",
  "Could not send. Please try again.": "भेज नहीं सके। फिर कोशिश करें।",
  "Commodity Guide": "कमोडिटी गाइड",
  "A complete reference on": "पूरी जानकारी:",
  "covering varieties, production, uses and trade.": "किस्में, उत्पादन, उपयोग और व्यापार।",
  "Numeric quality specifications are not shown until a licensed source is connected.": "गुणवत्ता के आँकड़े तब तक नहीं दिखाए जाते जब तक कोई मान्य स्रोत नहीं जुड़ता।",
  "Where it is grown": "कहाँ उगता है",
  "Main producing states in India": "भारत के मुख्य उत्पादक राज्य",
  "Major producing countries": "प्रमुख उत्पादक देश",
  "Crop Cycle": "फसल चक्र",
  "Sowing": "बुवाई",
  "Harvesting": "कटाई",
  "Shelf life": "भंडारण अवधि",
  "Uses & Applications": "उपयोग",
  "Trade Highlights": "व्यापार की खास बातें",
  "Trade Classification": "व्यापार वर्गीकरण",
  "About": "के बारे में",
  // Market tab
  "Real prices. Real data. Real insights.": "असली भाव, असली आँकड़े, असली जानकारी",
  "MARKET PULSE": "मार्केट पल्स",
  "Market Insights": "मार्केट जानकारी",
  "Market News": "मार्केट समाचार",
  "Market Summary": "मार्केट सारांश",
  "Market Analysis": "मार्केट विश्लेषण",
  "Price Trend (7 days)": "भाव रुझान (7 दिन)",
  "Arrivals (Today)": "आवक (आज)",
  "Trend Signal": "रुझान संकेत",
  "From observed price momentum": "दर्ज भावों की गति के आधार पर",
  Bags: "बोरी",
  Bullish: "तेजी",
  Bearish: "मंदी",
  Neutral: "स्थिर",
  "No signal": "कोई संकेत नहीं",
  "No data": "आँकड़े नहीं",
  Live: "लाइव",

  // Commodities tab
  "Explore, analyse and track major commodities": "प्रमुख कमोडिटी देखें, समझें और ट्रैक करें",
  "Search commodities…": "कमोडिटी खोजें…",
  "All Commodities": "सभी कमोडिटी",
  Commodity: "कमोडिटी",
  Change: "बदलाव",
  "My Watchlist": "मेरी वॉचलिस्ट",
  "Track. Analyse. Grow.": "ट्रैक करें, समझें, आगे बढ़ें",
  Plans: "प्लान",
  "Pro unlocks longer history, unlimited alerts and deeper analysis.":
    "प्रो में लंबा इतिहास, असीमित अलर्ट और गहरा विश्लेषण मिलता है।",

  // Commodity market page
  "Current Price (reference mandi)": "वर्तमान भाव (संदर्भ मंडी)",
  "Day High": "दिन का उच्च",
  "Day Low": "दिन का न्यूनतम",
  "Period High": "अवधि का उच्च",
  "Period Low": "अवधि का न्यूनतम",
  "Prev Close": "पिछला बंद",
  Observations: "दर्ज आँकड़े",
  Arrivals: "आवक",
  "Major Mandi Prices": "प्रमुख मंडी भाव",
  "Reporting mandis": "भाव देने वाली मंडियाँ",
  Highest: "सर्वाधिक",
  Lowest: "न्यूनतम",
  Average: "औसत",
  "Grades & Quality": "किस्म और गुणवत्ता",
  "Export Snapshot": "निर्यात झलक",
  "Show price chart": "भाव चार्ट देखें",
  "Show arrivals chart": "आवक चार्ट देखें",
  "In Watchlist": "वॉचलिस्ट में",
  "Add to Watchlist": "वॉचलिस्ट में जोड़ें",
  "Read Full Analysis": "पूरा विश्लेषण पढ़ें",
  "Added to watchlist": "वॉचलिस्ट में जोड़ा गया",
  "Removed from watchlist": "वॉचलिस्ट से हटाया गया",
  "Open Market Page": "मार्केट पेज खोलें",
  "Open the market page": "मार्केट पेज खोलें",

  // AI analysis
  "Key Factors Affecting the Market": "मार्केट को प्रभावित करने वाले कारक",
  Outlook: "आगे का रुझान",
  "Observed low": "दर्ज न्यूनतम",
  "Observed high": "दर्ज उच्च",
  History: "इतिहास",
  "What to Watch Next": "आगे किस पर नज़र रखें",
  "Open the factor-by-factor market analysis": "कारक-दर-कारक विश्लेषण खोलें",

  // News
  "Stay updated with market developments": "मार्केट की हलचल से जुड़े रहें",
  "Search news…": "समाचार खोजें…",
  "All News": "सभी समाचार",
  "Top News": "मुख्य समाचार",
  "News Detail": "समाचार विवरण",
  "Key Takeaways": "मुख्य बातें",
  "Related Commodities": "संबंधित कमोडिटी",
  "More Related News": "और संबंधित समाचार",
  "View All": "सभी देखें",
  "Saved to your reading list": "पढ़ने की सूची में सहेजा गया",
  "Removed from saved news": "सहेजे समाचारों से हटाया गया",
  "Try a commodity name like coriander or chana.": "धनिया या चना जैसा नाम आज़माएँ।",

  // Encyclopedia
  Encyclopedia: "विश्वकोश",
  Market: "मार्केट",
  Overview: "परिचय",
  "Varieties & Grades": "किस्में और ग्रेड",
  Cultivation: "खेती",
  Quality: "गुणवत्ता",
  Uses: "उपयोग",
  "Trade & Export": "व्यापार और निर्यात",
  Nutrition: "पोषण",
  "Quick Facts": "मुख्य तथ्य",
  "Harvest season": "कटाई का मौसम",
  "Major growing states": "प्रमुख उत्पादक राज्य",
  "HSN heading": "HSN शीर्षक",
  "Sowing season": "बुवाई का मौसम",
  "Sowing method": "बुवाई विधि",
  "Soil type": "मिट्टी",
  Irrigation: "सिंचाई",
  Family: "कुल",
  Origin: "उत्पत्ति",
  Type: "प्रकार",
  "Major producers": "प्रमुख उत्पादक",
  "Major Uses": "प्रमुख उपयोग",
  "Quality Parameters": "गुणवत्ता मानक",
  "Standard not published": "मानक प्रकाशित नहीं",
  Premium: "प्रीमियम",
  "Nutritional Information": "पोषण जानकारी",
  "Encyclopedia entry not published yet": "विश्वकोश प्रविष्टि अभी प्रकाशित नहीं",
  "Cultivation guide not published yet.": "खेती की जानकारी अभी प्रकाशित नहीं।",
  "Use cases not published yet.": "उपयोग की जानकारी अभी प्रकाशित नहीं।",
};

const HI_MONTHS: Record<string, string> = {
  Jan: "जन॰", Feb: "फ़र॰", Mar: "मार्च", Apr: "अप्रैल", May: "मई", Jun: "जून",
  Jul: "जुल॰", Aug: "अग॰", Sep: "सित॰", Oct: "अक्टू॰", Nov: "नव॰", Dec: "दिस॰",
};

/** Exact phrase first, then the few patterned strings the app builds at run time. */
export function translatePhrase(text: string): string {
  const exact = PHRASES_HI[text];
  if (exact) return exact;
  let m = text.match(/^(?:· )?(\d+)([mhd]) ago$/);
  if (m) {
    const unit = { m: "मिनट", h: "घंटे", d: "दिन" }[m[2] as "m" | "h" | "d"];
    return `${text.startsWith("· ") ? "· " : ""}${m[1]} ${unit} पहले`;
  }
  m = text.match(/^(· )?(just now|yesterday)$/);
  if (m) return `${m[1] ?? ""}${m[2] === "yesterday" ? "कल" : "अभी"}`;
  m = text.match(/^(\d{1,2}) ([A-Z][a-z]{2})( \d{4})?$/);
  if (m && HI_MONTHS[m[2]]) return `${m[1]} ${HI_MONTHS[m[2]]}${m[3] ?? ""}`;
  m = text.match(/^(.*?) ?\/ ?(quintal|Quintal)$/);
  if (m) return `${m[1]}/क्विंटल`;
  return text;
}

// Added after a Hindi audit of every screen: labels that come from the API, the legal /
// help copy, plans, and the strings built at run time.
Object.assign(PHRASES_HI, {
  "Export Prices": "निर्यात भाव", "SEA India": "SEA इंडिया",
  "Soya DOC": "सोया डीओसी", "Mustard DOC": "सरसों डीओसी", "Groundnut DOC": "मूंगफली डीओसी", "Castor DOC": "अरंडी खली",
  "Oilmeal & DOC": "खली और डीओसी",

  // categories
  All: "सभी", Spices: "मसाले", Oilseeds: "तिलहन", Pulses: "दालें", Grains: "अनाज", Others: "अन्य",
  grains: "अनाज", spices: "मसाले", pulses: "दालें", oilseeds: "तिलहन", oils: "तेल", others: "अन्य", ALL: "सभी",
  "MandiVista Desk": "मंडीविस्टा डेस्क", Source: "स्रोत",
  // months on charts
  Oct: "अक्टू॰", Nov: "नव॰", Dec: "दिस॰",
  "₹ / Quintal": "₹ / क्विंटल", "₹/Quintal": "₹/क्विंटल", "/qtl": "/क्विं.",
  // business types
  Exporter: "निर्यातक", Importer: "आयातक", Processor: "प्रोसेसर", Trader: "व्यापारी",
  Broker: "दलाल", Wholesaler: "थोक व्यापारी", Retailer: "खुदरा व्यापारी", Farmer: "किसान", Miller: "मिलर",
  // commodity names
  Dhaniya: "धनिया", Jeera: "जीरा", Saunf: "सौंफ", Tur: "तुअर", Kapas: "कपास", Chana: "चना",
  Barley: "जौ", Cotton: "कपास", Groundnut: "मूंगफली", Maize: "मक्का", Moong: "मूंग", Mustard: "सरसों",
  Paddy: "धान", "Red Chilli": "लाल मिर्च", Soybean: "सोयाबीन", Turmeric: "हल्दी", Urad: "उड़द", Wheat: "गेहूं",
  "Shared contacts": "साझा संपर्क",
  "Latest updates on commodities, trade, policy and global markets.": "जिंसों, व्यापार, नीति और वैश्विक बाज़ारों की ताज़ा खबरें।",
  "Search news, e.g. coriander, export…": "खबर खोजें, जैसे धनिया, निर्यात…",
  "e.g. Rakesh Sharma": "जैसे राकेश शर्मा",
  "Change the app language from Profile → Language.": "ऐप की भाषा ऊपर दिए भाषा बटन से बदलें।",
  Hindi: "हिन्दी",
  // alerts
  "left. Pro removes the cap.": "बाकी। Pro में कोई सीमा नहीं।",
  "Alerts are checked against stored mandi observations each time this screen opens. Push delivery to your phone starts once notifications are switched on in a build.":
    "यह स्क्रीन खुलने पर अलर्ट को दर्ज मंडी भावों से मिलाया जाता है। फ़ोन पर नोटिफ़िकेशन तब आएंगे जब ऐप में नोटिफ़िकेशन चालू होंगे।",
  // privacy
  "How MandiVista protects you": "मंडीविस्टा आपको कैसे सुरक्षित रखता है",
  "Your number is never displayed": "आपका नंबर कभी नहीं दिखता",
  "No trader sees your phone number as text. Calls and WhatsApp messages are placed through the app.":
    "कोई भी व्यापारी आपका फ़ोन नंबर लिखा हुआ नहीं देखता। कॉल और व्हाट्सऐप संदेश ऐप के ज़रिए होते हैं।",
  "Contacts stay on your device": "संपर्क आपके फ़ोन में ही रहते हैं",
  "Contact matching only counts how many contacts you share with a business. Your contact list is never shown to anyone.":
    "संपर्क मिलान सिर्फ़ गिनता है कि किसी बिज़नेस से आपके कितने संपर्क साझा हैं। आपकी संपर्क सूची किसी को नहीं दिखती।",
  "Nothing public without approval": "मंज़ूरी के बिना कुछ भी सार्वजनिक नहीं",
  "Your business appears in Connect only after the MandiVista team approves it.":
    "आपका बिज़नेस Connect में तभी दिखता है जब मंडीविस्टा टीम उसे मंज़ूर कर दे।",
  "Search results are not for sale": "सर्च रिज़ल्ट बिकाऊ नहीं हैं",
  "A paid plan can never move a business above a more relevant one in search.":
    "पेड प्लान किसी बिज़नेस को ज़्यादा प्रासंगिक बिज़नेस से ऊपर नहीं कर सकता।",
  "No public ratings": "कोई सार्वजनिक रेटिंग नहीं",
  "MandiVista has no public reviews, ratings or reputation scores. Nobody can damage your standing with a rating.":
    "मंडीविस्टा में कोई सार्वजनिक रिव्यू, रेटिंग या स्कोर नहीं है। रेटिंग से कोई आपकी साख नहीं बिगाड़ सकता।",
  "No bulk export": "थोक डाउनलोड नहीं",
  "The trader directory cannot be exported or downloaded in bulk by anyone.": "व्यापारी डायरेक्टरी को कोई भी थोक में डाउनलोड या एक्सपोर्ट नहीं कर सकता।",
  "Your data": "आपका डेटा",
  "MandiVista stores your name, mobile number, business details and the commodities you follow. You can edit them any time from Personal and Business Information.":
    "मंडीविस्टा आपका नाम, मोबाइल नंबर, बिज़नेस विवरण और आपकी चुनी जिंसें रखता है। आप इन्हें कभी भी निजी और बिज़नेस जानकारी से बदल सकते हैं।",
  "To delete your account and everything linked to it, contact support from Help & Support.":
    "अपना खाता और उससे जुड़ा सब कुछ हटवाने के लिए सहायता से संपर्क करें।",
  "The full privacy policy and terms document will be linked here once your legal copy is finalised.":
    "पूरी गोपनीयता नीति और शर्तें कानूनी प्रति तैयार होने पर यहाँ जुड़ेंगी।",
  // help
  "Frequently asked questions": "अक्सर पूछे जाने वाले सवाल",
  "Why is my business not visible in Connect yet?": "मेरा बिज़नेस Connect में अभी क्यों नहीं दिख रहा?",
  "Every business profile is reviewed by the MandiVista team before it appears publicly. You keep full access to prices, news and search while the review is pending.":
    "हर बिज़नेस प्रोफ़ाइल सार्वजनिक होने से पहले मंडीविस्टा टीम जाँचती है। जाँच के दौरान भाव, खबरें और सर्च पहले की तरह चलते रहते हैं।",
  "How do I get the Verified badge?": "वेरिफ़ाइड बैज कैसे मिलेगा?",
  "Why can I not see a trader's phone number?": "मुझे व्यापारी का फ़ोन नंबर क्यों नहीं दिखता?",
  "How many traders can I contact on the Free plan?": "Free प्लान में मैं कितने व्यापारियों से संपर्क कर सकता हूँ?",
  "Where do the mandi prices come from?": "मंडी के भाव कहाँ से आते हैं?",
  "Why does an analysis sometimes say a factor is unavailable?": "विश्लेषण में कभी कोई कारक 'उपलब्ध नहीं' क्यों लिखा होता है?",
  "Contact us": "हमसे संपर्क करें",
  "WhatsApp support": "व्हाट्सऐप सहायता", "Fastest way to reach the team": "टीम तक पहुँचने का सबसे तेज़ तरीका",
  "Email support": "ईमेल सहायता", "For account and verification queries": "खाते और वेरिफ़िकेशन के सवालों के लिए",
  "Support contact details are not configured yet. Share your support WhatsApp number and email and both buttons go live.":
    "सहायता के संपर्क विवरण अभी जोड़े नहीं गए हैं।",
  // plans
  FREE: "FREE", Monthly: "मासिक", Yearly: "वार्षिक", "Free Forever": "हमेशा मुफ़्त",
  "Start discovering the market": "बाज़ार को जानना शुरू करें", Free: "Free",
  "Create business profile": "बिज़नेस प्रोफ़ाइल बनाएँ", "Basic business directory": "बुनियादी बिज़नेस डायरेक्टरी",
  "Basic commodity prices": "बुनियादी जिंस भाव", "Limited business discovery": "सीमित बिज़नेस खोज",
  "Limited market information": "सीमित बाज़ार जानकारी", "Masked premium information": "प्रीमियम जानकारी छुपी हुई",
  "MandiVista Pro": "मंडीविस्टा Pro", "Everything available here": "यहाँ की हर सुविधा",
  "Full contact details for every business": "हर बिज़नेस का पूरा संपर्क विवरण",
  "Unlimited business contacts": "असीमित बिज़नेस संपर्क", "See who your mutual contacts are": "देखें आपके साझा संपर्क कौन हैं",
  "Full AI market analysis and price outlook": "पूरा AI बाज़ार विश्लेषण और भाव अनुमान",
  "Unlimited price alerts": "असीमित भाव अलर्ट", "Enhanced profile visibility": "प्रोफ़ाइल की बेहतर दृश्यता",
  "Eligible for Trusted by MandiVista review": "'मंडीविस्टा द्वारा विश्वसनीय' जाँच के योग्य",
  "Visibility never overrides search relevance": "दृश्यता सर्च की प्रासंगिकता को कभी नहीं बदलती",
  "Choose MandiVista Pro": "मंडीविस्टा Pro चुनें",
  "Online payment is not switched on yet, so plans cannot be purchased in-app.": "ऑनलाइन भुगतान अभी चालू नहीं है, इसलिए ऐप में प्लान नहीं ख़रीदा जा सकता।",
  "Pro improves how often your profile is seen. It never moves you up search results — relevance is not for sale.":
    "Pro से आपकी प्रोफ़ाइल ज़्यादा बार दिखती है। यह सर्च में आपको ऊपर नहीं करता — प्रासंगिकता बिकाऊ नहीं है।",
  // mutual contacts
  "shared contacts across": "साझा संपर्क कुल", businesses: "बिज़नेस में",
  "No phone contacts synced yet. Allow contact access and MandiVista compares only hashed numbers to find people you both already know.":
    "अभी कोई फ़ोन संपर्क सिंक नहीं हुआ। संपर्क की अनुमति दें; मंडीविस्टा सिर्फ़ कूट-रूप (हैश) नंबर मिलाकर साझा जान-पहचान ढूँढता है।",
  "Names are a Pro feature": "नाम देखना Pro सुविधा है",
  "On the Free plan you see how many contacts you share with a business, which is enough to judge trust. Pro shows their names — taken from your own phonebook, so you never learn a name you did not already have.":
    "Free में आप देखते हैं कि बिज़नेस से कितने संपर्क साझा हैं, भरोसे के लिए यह काफ़ी है। Pro में नाम दिखते हैं — आपकी अपनी फ़ोनबुक से।",
  "A mutual contact is anyone saved in both phonebooks — they do not need to be on MandiVista. Only hashed numbers are compared, and names shown always come from your own contacts.":
    "साझा संपर्क वह है जो दोनों की फ़ोनबुक में हो — उसका मंडीविस्टा पर होना ज़रूरी नहीं। सिर्फ़ हैश नंबर मिलाए जाते हैं और नाम आपके अपने संपर्कों से आते हैं।",
  // saved news
  "Nothing saved yet": "अभी कुछ सहेजा नहीं गया",
  "Tap the bookmark on any story in Market News to keep it here.": "मार्केट न्यूज़ में किसी खबर का बुकमार्क दबाएँ, वह यहाँ रहेगी।",
  "Open Market News": "मार्केट न्यूज़ खोलें",
  // business settings
  "Verification pending": "जाँच जारी है", "Select state": "राज्य चुनें", "Business details": "बिज़नेस विवरण",
  Compliance: "अनुपालन", GSTIN: "GSTIN",
  "Only you see your GSTIN in full. Other traders always see it masked.": "आपका GSTIN पूरा सिर्फ़ आपको दिखता है। दूसरों को हमेशा छुपा हुआ दिखता है।",
  "Something went wrong. Please try again.": "कुछ गड़बड़ हुई। कृपया फिर कोशिश करें।",
  Commodities: "जिंसें", "Admin Panel": "एडमिन पैनल",
  "Ingestion, verification and settings": "डेटा, वेरिफ़िकेशन और सेटिंग",
});
