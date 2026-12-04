/** Hindi names for the mandis, cities and states the app shows. Unknown names stay as given. */
const HI: Record<string, string> = {
  Adilabad: "आदिलाबाद", Akola: "अकोला", Alwar: "अलवर", Bhopal: "भोपाल", Davangere: "दावणगेरे",
  Delhi: "दिल्ली", Erode: "इरोड", Gondal: "गोंडल", Guntur: "गुंटूर", Indore: "इंदौर",
  Jaipur: "जयपुर", Jalgaon: "जलगांव", Jalna: "जालना", Jodhpur: "जोधपुर", Junagadh: "जूनागढ़",
  Kaithal: "कैथल", Karnal: "करनाल", Kota: "कोटा", Latur: "लातूर", Mandsaur: "मंदसौर",
  "Merta City": "मेड़ता सिटी", Neemuch: "नीमच", Nizamabad: "निजामाबाद", Rajkot: "राजकोट",
  Ujjain: "उज्जैन", Unjha: "ऊंझा", Warangal: "वारंगल", Chennai: "चेन्नई", Mumbai: "मुंबई",
  Ahmedabad: "अहमदाबाद", Surat: "सूरत", Nagpur: "नागपुर", Hyderabad: "हैदराबाद", Kolkata: "कोलकाता",
  Lucknow: "लखनऊ", Machalpur: "माचलपुर", Mehsana: "मेहसाणा", "Sri Ganganagar": "श्रीगंगानगर",
  Bikaner: "बीकानेर", Udaipur: "उदयपुर", Ramganj: "रामगंज", "Ramganj Mandi": "रामगंज मंडी",
  Baran: "बारां", Mundra: "मुंद्रा", Nashik: "नासिक", Pune: "पुणे", Amravati: "अमरावती",
  Rajasthan: "राजस्थान", Gujarat: "गुजरात", "Madhya Pradesh": "मध्य प्रदेश", Maharashtra: "महाराष्ट्र",
  Karnataka: "कर्नाटक", "Tamil Nadu": "तमिल नाडु", "Uttar Pradesh": "उत्तर प्रदेश",
  "Andhra Pradesh": "आंध्र प्रदेश", Telangana: "तेलंगाना", Haryana: "हरियाणा", Punjab: "पंजाब",
};

export function placeName(name: string | null | undefined, lang: string): string {
  if (!name) return "";
  return lang === "hi" ? HI[name] ?? name : name;
}
