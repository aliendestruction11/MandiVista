import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { storage } from "@/src/utils/storage";

export type Lang = "en" | "hi";

const LANG_KEY = "mv.language";

const dictionary = {
  en: {
    "splash.tagline1": "Market Intelligence.",
    "splash.tagline2": "Trusted Connections.",
    "splash.tagline3": "Better Decisions.",
    "splash.pillar.verified": "Verified\nBusinesses",
    "splash.pillar.trusted": "Trusted\nConnections",
    "splash.pillar.market": "Market\nIntelligence",
    "splash.pillar.ai": "AI Powered\nInsights",
    "splash.pillar.secure": "Secure &\nPrivate",
    "splash.preparing": "Preparing MandiVista for you...",
    "splash.retry": "Try again",
    "splash.offline": "We could not reach MandiVista. Check your connection.",

    "login.welcome": "Welcome to MandiVista",
    "login.subtitle": "Login or sign up to continue",
    "login.placeholder": "Enter mobile number",
    "login.continue": "Continue",
    "login.or": "or continue with",
    "login.google": "Continue with Google",
    "login.apple": "Continue with Apple",
    "login.privacy": "Your privacy and data are 100% secure with MandiVista",
    "login.privacyBold": "100% secure",
    "login.newUser": "New to MandiVista?",
    "login.signup": "Sign up",
    "login.invalid": "Enter a valid 10-digit mobile number",
    "login.socialSoon":
      "Mobile number verification is required for every MandiVista account. Social sign-in is not enabled yet.",

    "otp.title": "Verify your number",
    "otp.subtitle": "Enter the 6-digit code sent to",
    "otp.change": "Change number",
    "otp.resendIn": "Resend code in",
    "otp.resend": "Resend code",
    "otp.verify": "Verify & Continue",
    "otp.devHint": "Development code",
    "otp.sent": "A new code has been sent",

    "onb.step": "Step",
    "onb.of": "of",
    "onb.continue": "Continue",
    "onb.back": "Back",
    "onb.skip": "Not now",

    "onb.profile.title": "Tell us about you",
    "onb.profile.subtitle": "This appears on your business profile in Connect.",
    "onb.profile.name": "Your name",
    "onb.profile.namePh": "e.g. Rakesh Sharma",
    "onb.profile.business": "Business name",
    "onb.profile.businessPh": "e.g. Laxmi Traders",

    "onb.type.title": "What is your business?",
    "onb.type.subtitle": "Select every activity your business does — you can pick more than one.",
    "onb.type.selected": "selected",

    "onb.location.title": "Where do you operate?",
    "onb.location.subtitle": "Buyers and sellers find you by location.",
    "onb.location.state": "State",
    "onb.location.statePh": "Select state",
    "onb.location.city": "City",
    "onb.location.cityPh": "e.g. Kota",
    "onb.location.search": "Search state",

    "onb.commodities.title": "Which commodities do you trade?",
    "onb.commodities.subtitle":
      "These become your watchlist — the commodities we track and notify you about.",
    "onb.commodities.selected": "selected",
    "onb.commodities.searchPh": "Search commodity",
    "onb.commodities.empty": "No commodity matches that search.",

    "onb.contacts.title": "Find your mutual contacts",
    "onb.contacts.body":
      "MandiVista matches your phone contacts against registered business mobile numbers so you can see who you already know at any business.",
    "onb.contacts.point1": "Only mobile numbers are matched — never names or messages.",
    "onb.contacts.point2": "Your contact list is never shown to other businesses.",
    "onb.contacts.point3": "You can turn this off any time from Profile.",
    "onb.contacts.allow": "Allow contact access",
    "onb.contacts.settings": "Open Settings",
    "onb.contacts.blocked":
      "Contact access is turned off for MandiVista. Enable it in Settings to see mutual contacts.",
    "onb.contacts.denied": "No problem — you can enable mutual contacts later from Profile.",
    "onb.contacts.matched": "mutual contacts found",

    "onb.done.title": "You're in",
    "onb.done.pending": "Pending Verification",
    "onb.done.body":
      "Your business profile has been submitted. Our team will review it and your business becomes visible in Connect once approved.",
    "onb.done.access": "You have full access to MandiVista right now — nothing is on hold.",
    "onb.done.cta": "Start exploring",

    "home.title": "Home",
    "home.batch": "Home, Connect, Market, Commodities and Profile arrive in the next batches.",
    "home.signOut": "Sign out",
    "home.verification": "Verification",

    "common.retry": "Try again",
    "common.error": "Something went wrong. Please try again.",
    "common.network": "No internet connection. Please check and retry.",
    "common.required": "This field is required",
    "common.loading": "Loading...",
    "common.language": "English",

    "nav.home": "Home",
    "nav.connect": "Connect",
    "nav.market": "Market",
    "nav.commodities": "Commodities",
    "nav.profile": "Profile",

    "menu.title": "Quick access",
    "menu.saved": "Saved Traders",
    "menu.notifications": "Notifications",
    "menu.language": "Language",
    "menu.help": "Help & Support",
    "menu.helpSoon": "Help & Support opens up with the Profile section in a later batch.",

    "home.pulseTitle": "TODAY'S MARKET PULSE",
    "home.viewMarket": "View Market",
    "home.watchUp": "Watchlist\nUp",
    "home.watchDown": "Watchlist\nDown",
    "home.keyUpdates": "Key Market\nUpdates",
    "home.marketPositive": "Market\nPositive",
    "home.snapshotTitle": "Market Snapshot",
    "home.watchlistSuffix": "(Your Watchlist)",
    "home.viewAll": "View All",
    "home.swipeMore": "Swipe to see more",
    "home.pricesUpdated": "Prices updated",
    "home.aiSummary": "Market Summary",
    "home.readFull": "Read Full Summary",
    "home.topGainers": "Top Gainers",
    "home.topLosers": "Top Losers",
    "home.explore": "Explore Commodities",
    "home.exploreSub": "Discover and add more commodities to your watchlist",
    "home.exploreSwipe": "Swipe to explore more",
    "home.emptyWatchlist": "Your watchlist is empty",
    "home.emptyWatchlistCta": "Add commodities below to start tracking prices",
    "home.summaryPending": "Full AI analysis unlocks once your AI provider key is connected.",
    "trend.bullish": "Bullish",
    "trend.neutral": "Neutral",
    "trend.bearish": "Bearish",
    "trend.unavailable": "No signal",

    "connect.title": "Connect",
    "connect.subtitle": "Find trusted businesses. Build strong relationships.",
    "connect.searchPh": "Search by business name, location or commodity",
    "connect.filters": "Filters",
    "connect.findByType": "Find by Business Type",
    "connect.recommended": "Recommended for You",
    "connect.featured": "Featured Businesses",
    "connect.featuredBadge": "FEATURED",
    "connect.viewProfile": "View Profile",
    "connect.mutual": "mutual contacts",
    "connect.mutualEnable": "Enable contacts for mutual view",
    "connect.cantFindTitle": "Looking for a specific business?",
    "connect.cantFindBody": "Tell us what you need and we'll help you find the right connections.",
    "connect.findForMe": "Find for Me",
    "connect.requestPh": "e.g. I need a coriander buyer in Gujarat who buys 50+ tonnes",
    "connect.send": "Send request",
    "connect.requestSent": "Request sent privately to the MandiVista team.",
    "connect.results": "results",
    "connect.noResults": "No business matches that search yet.",
    "connect.filterLocation": "Location",
    "connect.filterType": "Business Type",
    "connect.filterCommodity": "Commodity",
    "connect.verifiedOnly": "Verified businesses only",
    "connect.apply": "Apply filters",
    "connect.clear": "Clear all",
    "connect.anyState": "Any state",
    "connect.anyCommodity": "Any commodity",

    "bp.title": "Business Profile",
    "bp.verified": "Verified Business",
    "bp.trusted": "Trusted by MandiVista",
    "bp.since": "Since",
    "bp.mutualTitle": "Mutual Contacts",
    "bp.mutualLocked": "Upgrade to Pro to see who you both know",
    "bp.mutualNone": "No mutual contacts found yet",
    "bp.about": "About Business",
    "bp.contactInfo": "Contact Information",
    "bp.call": "Call",
    "bp.whatsapp": "WhatsApp",
    "bp.details": "Business Details",
    "bp.established": "Established",
    "bp.gstin": "GSTIN",
    "bp.iec": "IEC Code",
    "bp.businessType": "Business Type",
    "bp.topCommodities": "Top Commodities",
    "bp.related": "Related Businesses",
    "bp.save": "Save Trader",
    "bp.saveSub": "Save to your list to connect anytime.",
    "bp.saved": "Saved",
    "bp.location": "Business Location",
    "bp.viewOnMap": "View on Map",
    "bp.readMore": "Read more",
    "bp.readLess": "Read less",
    "bp.numbersHidden": "Numbers stay private. Tap Call or WhatsApp to connect.",
    "bp.contactsLeft": "business contacts left today",
    "bp.notFound": "This business is not available.",

    "notif.title": "Notifications",
    "notif.empty": "You're all caught up.",
    "notif.markRead": "Mark all read",

    "saved.title": "Saved Traders",
    "saved.empty": "You haven't saved any businesses yet.",

    "stub.market": "Market opens up in the next batch — live prices, charts, arrivals and AI analysis.",
    "stub.commodities": "Commodities encyclopedia opens up in the next batch — grades, quality and growing regions.",
    "stub.profile": "Profile opens up in the next batch — subscription, watchlist, price alerts and settings.",
  },
  hi: {
    "splash.tagline1": "मार्केट इंटेलिजेंस।",
    "splash.tagline2": "भरोसेमंद संपर्क।",
    "splash.tagline3": "बेहतर निर्णय।",
    "splash.pillar.verified": "सत्यापित\nव्यवसाय",
    "splash.pillar.trusted": "भरोसेमंद\nसंपर्क",
    "splash.pillar.market": "मार्केट\nइंटेलिजेंस",
    "splash.pillar.ai": "AI आधारित\nजानकारी",
    "splash.pillar.secure": "सुरक्षित एवं\nनिजी",
    "splash.preparing": "MandiVista तैयार हो रहा है...",
    "splash.retry": "फिर कोशिश करें",
    "splash.offline": "MandiVista से संपर्क नहीं हो सका। कनेक्शन जाँचें।",

    "login.welcome": "MandiVista में आपका स्वागत है",
    "login.subtitle": "जारी रखने के लिए लॉगिन या साइन अप करें",
    "login.placeholder": "मोबाइल नंबर दर्ज करें",
    "login.continue": "आगे बढ़ें",
    "login.or": "या इससे जारी रखें",
    "login.google": "Google से जारी रखें",
    "login.apple": "Apple से जारी रखें",
    "login.privacy": "आपकी निजता और डेटा MandiVista के साथ 100% सुरक्षित हैं",
    "login.privacyBold": "100% सुरक्षित",
    "login.newUser": "MandiVista पर नए हैं?",
    "login.signup": "साइन अप",
    "login.invalid": "मान्य 10 अंकों का मोबाइल नंबर दर्ज करें",
    "login.socialSoon":
      "हर MandiVista खाते के लिए मोबाइल नंबर सत्यापन आवश्यक है। सोशल साइन-इन अभी उपलब्ध नहीं है।",

    "otp.title": "अपना नंबर सत्यापित करें",
    "otp.subtitle": "इस नंबर पर भेजा 6 अंकों का कोड दर्ज करें",
    "otp.change": "नंबर बदलें",
    "otp.resendIn": "कोड फिर भेजें",
    "otp.resend": "कोड फिर भेजें",
    "otp.verify": "सत्यापित करें",
    "otp.devHint": "डेवलपमेंट कोड",
    "otp.sent": "नया कोड भेज दिया गया है",

    "onb.step": "चरण",
    "onb.of": "/",
    "onb.continue": "आगे बढ़ें",
    "onb.back": "पीछे",
    "onb.skip": "अभी नहीं",

    "onb.profile.title": "अपने बारे में बताएं",
    "onb.profile.subtitle": "यह Connect में आपकी बिज़नेस प्रोफ़ाइल पर दिखेगा।",
    "onb.profile.name": "आपका नाम",
    "onb.profile.namePh": "जैसे राकेश शर्मा",
    "onb.profile.business": "व्यवसाय का नाम",
    "onb.profile.businessPh": "जैसे लक्ष्मी ट्रेडर्स",

    "onb.type.title": "आपका व्यवसाय क्या है?",
    "onb.type.subtitle": "अपनी सभी गतिविधियाँ चुनें — आप एक से अधिक चुन सकते हैं।",
    "onb.type.selected": "चयनित",

    "onb.location.title": "आप कहाँ कार्य करते हैं?",
    "onb.location.subtitle": "खरीदार और विक्रेता आपको स्थान से खोजते हैं।",
    "onb.location.state": "राज्य",
    "onb.location.statePh": "राज्य चुनें",
    "onb.location.city": "शहर",
    "onb.location.cityPh": "जैसे कोटा",
    "onb.location.search": "राज्य खोजें",

    "onb.commodities.title": "आप किन कमोडिटी का व्यापार करते हैं?",
    "onb.commodities.subtitle":
      "ये आपकी वॉचलिस्ट बनेंगी — इन्हीं पर हम नज़र रखेंगे और सूचना देंगे।",
    "onb.commodities.selected": "चयनित",
    "onb.commodities.searchPh": "कमोडिटी खोजें",
    "onb.commodities.empty": "इस खोज से कोई कमोडिटी नहीं मिली।",

    "onb.contacts.title": "अपने म्यूचुअल संपर्क खोजें",
    "onb.contacts.body":
      "MandiVista आपके फ़ोन संपर्कों को रजिस्टर्ड बिज़नेस मोबाइल नंबरों से मिलाता है, जिससे आप देख सकें कि किसी व्यवसाय में आप किसे पहले से जानते हैं।",
    "onb.contacts.point1": "केवल मोबाइल नंबर मिलाए जाते हैं — नाम या संदेश कभी नहीं।",
    "onb.contacts.point2": "आपकी संपर्क सूची किसी अन्य व्यवसाय को नहीं दिखाई जाती।",
    "onb.contacts.point3": "आप इसे प्रोफ़ाइल से कभी भी बंद कर सकते हैं।",
    "onb.contacts.allow": "संपर्क अनुमति दें",
    "onb.contacts.settings": "सेटिंग्स खोलें",
    "onb.contacts.blocked":
      "MandiVista के लिए संपर्क अनुमति बंद है। म्यूचुअल संपर्क देखने हेतु सेटिंग्स में चालू करें।",
    "onb.contacts.denied": "कोई बात नहीं — आप बाद में प्रोफ़ाइल से चालू कर सकते हैं।",
    "onb.contacts.matched": "म्यूचुअल संपर्क मिले",

    "onb.done.title": "आप तैयार हैं",
    "onb.done.pending": "सत्यापन प्रतीक्षित",
    "onb.done.body":
      "आपकी बिज़नेस प्रोफ़ाइल जमा हो गई है। स्वीकृति के बाद आपका व्यवसाय Connect में दिखाई देगा।",
    "onb.done.access": "आपको MandiVista का पूरा उपयोग अभी उपलब्ध है — कुछ भी रोका नहीं गया है।",
    "onb.done.cta": "एक्सप्लोर करें",

    "home.title": "होम",
    "home.batch": "Home, Connect, Market, Commodities और Profile अगले बैच में आएंगे।",
    "home.signOut": "साइन आउट",
    "home.verification": "सत्यापन",

    "common.retry": "फिर कोशिश करें",
    "common.error": "कुछ गड़बड़ हुई। कृपया फिर प्रयास करें।",
    "common.network": "इंटरनेट कनेक्शन नहीं है। कृपया जाँचें।",
    "common.required": "यह जानकारी आवश्यक है",
    "common.loading": "लोड हो रहा है...",
    "common.language": "हिन्दी",

    "nav.home": "होम",
    "nav.connect": "कनेक्ट",
    "nav.market": "मार्केट",
    "nav.commodities": "कमोडिटी",
    "nav.profile": "प्रोफ़ाइल",

    "menu.title": "त्वरित पहुँच",
    "menu.saved": "सहेजे गए व्यापारी",
    "menu.notifications": "सूचनाएं",
    "menu.language": "भाषा",
    "menu.help": "सहायता",
    "menu.helpSoon": "सहायता अनुभाग प्रोफ़ाइल के साथ अगले बैच में आएगा।",

    "home.pulseTitle": "आज का मार्केट पल्स",
    "home.viewMarket": "मार्केट देखें",
    "home.watchUp": "वॉचलिस्ट\nतेजी",
    "home.watchDown": "वॉचलिस्ट\nमंदी",
    "home.keyUpdates": "मुख्य मार्केट\nअपडेट",
    "home.marketPositive": "मार्केट\nसकारात्मक",
    "home.snapshotTitle": "मार्केट स्नैपशॉट",
    "home.watchlistSuffix": "(आपकी वॉचलिस्ट)",
    "home.viewAll": "सभी देखें",
    "home.swipeMore": "और देखने के लिए स्वाइप करें",
    "home.pricesUpdated": "भाव अपडेट",
    "home.aiSummary": "मार्केट सारांश",
    "home.readFull": "पूरा सारांश पढ़ें",
    "home.topGainers": "सर्वाधिक तेजी",
    "home.topLosers": "सर्वाधिक मंदी",
    "home.explore": "कमोडिटी एक्सप्लोर करें",
    "home.exploreSub": "अपनी वॉचलिस्ट में और कमोडिटी जोड़ें",
    "home.exploreSwipe": "और देखने के लिए स्वाइप करें",
    "home.emptyWatchlist": "आपकी वॉचलिस्ट खाली है",
    "home.emptyWatchlistCta": "भाव देखने के लिए नीचे से कमोडिटी जोड़ें",
    "home.summaryPending": "पूर्ण AI विश्लेषण आपकी AI key जुड़ने पर उपलब्ध होगा।",
    "trend.bullish": "तेजी",
    "trend.neutral": "स्थिर",
    "trend.bearish": "मंदी",
    "trend.unavailable": "संकेत नहीं",

    "connect.title": "कनेक्ट",
    "connect.subtitle": "भरोसेमंद व्यवसाय खोजें। मजबूत संबंध बनाएं।",
    "connect.searchPh": "नाम, स्थान या कमोडिटी से खोजें",
    "connect.filters": "फ़िल्टर",
    "connect.findByType": "व्यवसाय प्रकार से खोजें",
    "connect.recommended": "आपके लिए सुझाए गए",
    "connect.featured": "फीचर्ड व्यवसाय",
    "connect.featuredBadge": "फीचर्ड",
    "connect.viewProfile": "प्रोफ़ाइल देखें",
    "connect.mutual": "म्यूचुअल संपर्क",
    "connect.mutualEnable": "म्यूचुअल संपर्क देखने हेतु अनुमति दें",
    "connect.cantFindTitle": "कोई विशेष व्यवसाय चाहिए?",
    "connect.cantFindBody": "हमें बताएं क्या चाहिए, हम सही संपर्क खोजने में मदद करेंगे।",
    "connect.findForMe": "मेरे लिए खोजें",
    "connect.requestPh": "जैसे गुजरात में धनिया खरीदार चाहिए जो 50+ टन खरीदे",
    "connect.send": "अनुरोध भेजें",
    "connect.requestSent": "आपका अनुरोध निजी रूप से MandiVista टीम को भेज दिया गया।",
    "connect.results": "परिणाम",
    "connect.noResults": "इस खोज से कोई व्यवसाय नहीं मिला।",
    "connect.filterLocation": "स्थान",
    "connect.filterType": "व्यवसाय प्रकार",
    "connect.filterCommodity": "कमोडिटी",
    "connect.verifiedOnly": "केवल सत्यापित व्यवसाय",
    "connect.apply": "फ़िल्टर लागू करें",
    "connect.clear": "सभी हटाएं",
    "connect.anyState": "कोई भी राज्य",
    "connect.anyCommodity": "कोई भी कमोडिटी",

    "bp.title": "बिज़नेस प्रोफ़ाइल",
    "bp.verified": "सत्यापित व्यवसाय",
    "bp.trusted": "MandiVista द्वारा भरोसेमंद",
    "bp.since": "स्थापित",
    "bp.mutualTitle": "म्यूचुअल संपर्क",
    "bp.mutualLocked": "कौन-कौन जुड़ा है देखने हेतु Pro लें",
    "bp.mutualNone": "अभी कोई म्यूचुअल संपर्क नहीं मिला",
    "bp.about": "व्यवसाय के बारे में",
    "bp.contactInfo": "संपर्क जानकारी",
    "bp.call": "कॉल",
    "bp.whatsapp": "WhatsApp",
    "bp.details": "व्यवसाय विवरण",
    "bp.established": "स्थापना",
    "bp.gstin": "GSTIN",
    "bp.iec": "IEC कोड",
    "bp.businessType": "व्यवसाय प्रकार",
    "bp.topCommodities": "मुख्य कमोडिटी",
    "bp.related": "संबंधित व्यवसाय",
    "bp.save": "व्यापारी सहेजें",
    "bp.saveSub": "अपनी सूची में सहेजें और कभी भी जुड़ें।",
    "bp.saved": "सहेजा गया",
    "bp.location": "व्यवसाय स्थान",
    "bp.viewOnMap": "मैप पर देखें",
    "bp.readMore": "और पढ़ें",
    "bp.readLess": "कम दिखाएं",
    "bp.numbersHidden": "नंबर निजी रहते हैं। जुड़ने के लिए कॉल या WhatsApp दबाएं।",
    "bp.contactsLeft": "संपर्क आज शेष",
    "bp.notFound": "यह व्यवसाय उपलब्ध नहीं है।",

    "notif.title": "सूचनाएं",
    "notif.empty": "सब देख लिया गया है।",
    "notif.markRead": "सभी पढ़ा हुआ करें",

    "saved.title": "सहेजे गए व्यापारी",
    "saved.empty": "आपने अभी कोई व्यवसाय नहीं सहेजा है।",

    "stub.market": "मार्केट अगले बैच में आएगा — लाइव भाव, चार्ट, आवक और AI विश्लेषण।",
    "stub.commodities": "कमोडिटी एनसाइक्लोपीडिया अगले बैच में — ग्रेड, गुणवत्ता और क्षेत्र।",
    "stub.profile": "प्रोफ़ाइल अगले बैच में — सब्सक्रिप्शन, वॉचलिस्ट, प्राइस अलर्ट और सेटिंग्स।",
  },
} as const;

export type TKey = keyof typeof dictionary.en;

type Ctx = {
  lang: Lang;
  t: (key: TKey) => string;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
};

const I18nContext = createContext<Ctx | undefined>(undefined);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    (async () => {
      const stored = await storage.getItem(LANG_KEY, "en");
      if (stored === "hi" || stored === "en") setLangState(stored);
    })();
  }, []);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    storage.setItem(LANG_KEY, next);
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      lang,
      setLang,
      toggleLang: () => setLang(lang === "en" ? "hi" : "en"),
      t: (key: TKey) => dictionary[lang][key] ?? dictionary.en[key] ?? String(key),
    }),
    [lang, setLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): Ctx {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
