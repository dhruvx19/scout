import { spokenHindi } from "@scout/exports";
import type { AiLang } from "./types.js";

const DEVANAGARI_RE = /[\u0900-\u097F]/;

/** Unambiguous Romanized Hindi words -> Devanagari so Sarvam Bulbul uses native Indic phonics instead of English guesses. */
const HINGLISH_WORDS: Readonly<Record<string, string>> = {
  namaste: "नमस्ते",
  namaskar: "नमस्कार",
  shukriya: "शुक्रिया",
  dhanyavaad: "धन्यवाद",
  maaf: "माफ़",
  kijiye: "कीजिए",
  dijiye: "दीजिए",
  lijiye: "लीजिए",
  rakhiye: "रखिए",
  kahiye: "कहिए",
  chuniye: "चुनिए",
  poochiye: "पूछिए",
  boliye: "बोलिए",
  bataiye: "बताइए",
  batao: "बताओ",
  bataya: "बताया",
  bata: "बता",
  chaliye: "चलिए",
  chalo: "चलो",
  kariye: "करिए",
  karein: "करें",
  karenge: "करेंगे",
  karoon: "करूँ",
  karo: "करो",
  karna: "करना",
  karne: "करने",
  karte: "करते",
  karta: "करता",
  karti: "करती",
  kar: "कर",
  kiye: "किये",
  chahiye: "चाहिए",
  chahein: "चाहें",
  chahenge: "चाहेंगे",
  poochunga: "पूछूँगा",
  poochungi: "पूछूँगी",
  poochhungi: "पूछूँगी",
  poochhein: "पूछें",
  poochho: "पूछो",
  poochh: "पूछ",
  dukaan: "दुकान",
  dukan: "दुकान",
  dukaanein: "दुकानें",
  dukaanon: "दुकानों",
  ilaaka: "इलाका",
  ilaake: "इलाके",
  aas: "आस",
  paas: "पास",
  graahak: "ग्राहक",
  graahakon: "ग्राहकों",
  aankda: "आँकड़ा",
  taareef: "तारीफ़",
  shikayat: "शिकायत",
  udaan: "उड़ान",
  bhari: "भरी",
  dekh: "देख",
  dikhi: "दिखी",
  dikhin: "दिखीं",
  dikhta: "दिखता",
  dikhti: "दिखती",
  dikhte: "दिखते",
  dhoondhte: "ढूँढते",
  beech: "बीच",
  zyada: "ज़्यादा",
  jyada: "ज़्यादा",
  sabse: "सबसे",
  sabhi: "सभी",
  abhi: "अभी",
  pehle: "पहले",
  pahle: "पहले",
  pehla: "पहला",
  pehli: "पहली",
  phir: "फिर",
  baad: "बाद",
  dobara: "दोबारा",
  thoda: "थोड़ा",
  thodi: "थोड़ी",
  der: "देर",
  theek: "ठीक",
  achha: "अच्छा",
  accha: "अच्छा",
  haan: "हाँ",
  nahi: "नहीं",
  nahin: "नहीं",
  aap: "आप",
  aapka: "आपका",
  aapki: "आपकी",
  aapke: "आपके",
  aapse: "आपसे",
  aapko: "आपको",
  hamara: "हमारा",
  hamari: "हमारी",
  hamare: "हमारे",
  humare: "हमारे",
  mera: "मेरा",
  meri: "मेरी",
  mere: "मेरे",
  maine: "मैंने",
  apna: "अपना",
  apni: "अपनी",
  apne: "अपने",
  khud: "ख़ुद",
  hoon: "हूँ",
  hain: "हैं",
  hai: "है",
  hoga: "होगा",
  hogi: "होगी",
  honge: "होंगे",
  hua: "हुआ",
  hui: "हुई",
  hue: "हुए",
  tha: "था",
  thi: "थी",
  raha: "रहा",
  rahi: "रही",
  rahe: "रहे",
  rahein: "रहें",
  rehta: "रहता",
  rehti: "रहती",
  rehte: "रहते",
  gaya: "गया",
  gayi: "गयी",
  gaye: "गये",
  mil: "मिल",
  mila: "मिला",
  mili: "मिली",
  mile: "मिले",
  milta: "मिलता",
  milti: "मिलती",
  julti: "जुलती",
  suna: "सुना",
  suni: "सुनी",
  bolte: "बोलते",
  kya: "क्या",
  kaise: "कैसे",
  kahan: "कहाँ",
  kaun: "कौन",
  kis: "किस",
  kisi: "किसी",
  kyunki: "क्योंकि",
  kyon: "क्यों",
  kyun: "क्यों",
  isliye: "इसलिए",
  matlab: "मतलब",
  yaani: "यानी",
  zikr: "ज़िक्र",
  kharcha: "ख़र्चा",
  nateeja: "नतीजा",
  jaanch: "जाँच",
  ginti: "गिनती",
  behtar: "बेहतर",
  koshish: "कोशिश",
  paayi: "पायी",
  paaya: "पाया",
  paaye: "पाये",
  lagbhag: "लगभग",
  jagah: "जगह",
  wahan: "वहाँ",
  yahan: "यहाँ",
  kahin: "कहीं",
  bikta: "बिकता",
  bikti: "बिकती",
  wapas: "वापस",
  hafte: "हफ़्ते",
  din: "दिन",
  mahine: "महीने",
  saal: "साल",
  cheez: "चीज़",
  baat: "बात",
  naam: "नाम",
  shabd: "शब्द",
  peela: "पीला",
  neele: "नीले",
  laal: "लाल",
  ghere: "घेरे",
  baaki: "बाक़ी",
  asli: "असली",
  doori: "दूरी",
  bada: "बड़ा",
  badi: "बड़ी",
  bade: "बड़े",
  pata: "पता",
  chal: "चल",
  chalta: "चलता",
  chalti: "चलती",
  chalata: "चलाता",
  chalati: "चलाती",
  chalate: "चलाते",
  likha: "लिखा",
  likhe: "लिखे",
  likhne: "लिखने",
  khush: "ख़ुश",
  sahi: "सही",
  galat: "ग़लत",
  khaas: "ख़ास",
  alawa: "अलावा",
  naya: "नया",
  nayi: "नयी",
  naye: "नये",
  purana: "पुराना",
  purani: "पुरानी",
  dono: "दोनों",
  mein: "में",
  toh: "तो",
  aur: "और",
  lekin: "लेकिन",
  magar: "मगर",
  agar: "अगर",
  yeh: "ये",
  woh: "वो",
  iss: "इस",
  iski: "इसकी",
  iske: "इसके",
  iska: "इसका",
  isko: "इसको",
  isse: "इससे",
  inke: "इनके",
  inki: "इनकी",
  inka: "इनका",
  inse: "इनसे",
  unke: "उनके",
  unki: "उनकी",
  uska: "उसका",
  uski: "उसकी",
  uske: "उसके",
  usse: "उससे",
  jaise: "जैसे",
  waise: "वैसे",
  aisi: "ऐसी",
  aisa: "ऐसा",
  vaise: "वैसे",
  upar: "ऊपर",
  neeche: "नीचे",
  aage: "आगे",
  peeche: "पीछे",
  andar: "अंदर",
  bahar: "बाहर",
  door: "दूर",
  saath: "साथ",
  liye: "लिए",
  diya: "दिया",
  liya: "लिया",
  dena: "देना",
  dene: "देने",
  lena: "लेना",
  lene: "लेने",
  rakhna: "रखना",
  kitna: "कितना",
  kitne: "कितने",
  kitni: "कितनी",
  sakta: "सकता",
  sakti: "सकती",
  sakte: "सकते",
  padi: "पड़ी",
  pada: "पड़ा",
  pade: "पड़े",
  wala: "वाला",
  wali: "वाली",
  wale: "वाले",
  aate: "आते",
  jaate: "जाते",
  banate: "बनाते",
  bana: "बना",
  bechein: "बेचें",
  bech: "बेच",
  shuru: "शुरू",
  kam: "कम",
  bhi: "भी",
  koi: "कोई",
  kuch: "कुछ",
  kuchh: "कुछ",
  kaam: "काम",
  paisa: "पैसा",
  paise: "पैसे",
  rupaye: "रुपये",
  tarah: "तरह",
  samjhe: "समझें",
  samjhein: "समझें",
  ek: "एक",
  teen: "तीन",
  chaar: "चार",
  paanch: "पाँच",
  saat: "सात",
  aath: "आठ",
  nau: "नौ",
  das: "दस",
  bohot: "बहुत",
  bahut: "बहुत",
  kaafi: "काफ़ी",
  jab: "जब",
  tab: "तब",
  sab: "सब",
  har: "हर",
  bina: "बिना",
  sirf: "सिर्फ़",
  tum: "तुम",
  hum: "हम",
  aa: "आ",
  ja: "जा",
  bol: "बोल",
  sun: "सुन",
  bolo: "बोलो",
  suno: "सुनो",
  dekho: "देखो",
  dekhiye: "देखिए",
  banao: "बनाओ",
  banaiye: "बनाइए",
  samjho: "समझो",
  samjhiye: "समझिए",
  bhejo: "भेजो",
  bhejiye: "भेजिए",
  bhej: "भेज",
  becho: "बेचो",
  bechiye: "बेचिए",
  rakho: "रखो",
  karu: "करूँ",
  karun: "करूँ",
  kare: "करें",
  hoti: "होती",
  hota: "होता",
  hote: "होते",
  chalega: "चलेगा",
  milega: "मिलेगा",
  milegi: "मिलेगी",
  milenge: "मिलेंगे",
  dega: "देगा",
  degi: "देगी",
  denge: "देंगे",
  lega: "लेगा",
  legi: "लेगी",
  lenge: "लेंगे",
};

/** Short particles that overlap with English words and are only converted inside an already-Hindi sentence. */
const CONTEXTUAL_HINDI_WORDS: Readonly<Record<string, string>> = {
  ka: "का",
  ki: "की",
  ke: "के",
  ko: "को",
  se: "से",
  pe: "पे",
  ho: "हो",
  ya: "या",
  ye: "ये",
  wo: "वो",
  jo: "जो",
  na: "ना",
  par: "पर",
  tak: "तक",
  mat: "मत",
  ab: "अब",
  un: "उन",
  aaj: "आज",
  kal: "कल",
  de: "दे",
  le: "ले",
  lo: "लो",
};

/**
 * English words a North Indian shopkeeper uses inside Hindi, spelled as they say them. Left in Roman script, Bulbul
 * switches to an English accent mid-sentence ("offer" as an American would say it), which is what makes a Hindi line
 * sound dubbed. Only lowercase words are rewritten, plus the brands below, so shop names ("Ajanta Sweets") stay as typed.
 */
const LOANWORDS: Readonly<Record<string, string>> = {
  offer: "ऑफ़र", offers: "ऑफ़र", discount: "डिस्काउंट", sale: "सेल", price: "प्राइस", rate: "रेट", budget: "बजट",
  promote: "प्रमोट", promotion: "प्रमोशन", marketing: "मार्केटिंग", brand: "ब्रांड", brands: "ब्रांड्स",
  reel: "रील", reels: "रील्स", post: "पोस्ट", posts: "पोस्ट", story: "स्टोरी", video: "वीडियो", photo: "फ़ोटो", photos: "फ़ोटो",
  poster: "पोस्टर", ad: "ऐड", ads: "ऐड्स", review: "रिव्यू", reviews: "रिव्यूज़", rating: "रेटिंग", comment: "कमेंट", comments: "कमेंट्स",
  customer: "कस्टमर", customers: "कस्टमर्स", shop: "शॉप", area: "एरिया", market: "मार्केट", order: "ऑर्डर", orders: "ऑर्डर्स",
  delivery: "डिलीवरी", online: "ऑनलाइन", live: "लाइव", sample: "सैंपल", data: "डेटा", report: "रिपोर्ट", brief: "ब्रीफ़",
  version: "वर्ज़न", link: "लिंक", search: "सर्च", list: "लिस्ट", listing: "लिस्टिंग", listings: "लिस्टिंग", page: "पेज",
  screen: "स्क्रीन", button: "बटन", app: "ऐप", call: "कॉल", message: "मैसेज", number: "नंबर", time: "टाइम", minute: "मिनट",
  busy: "बिज़ी", ready: "रेडी", free: "फ़्री", sorry: "सॉरी", please: "प्लीज़", okay: "ओके", ok: "ओके", thank: "थैंक", thanks: "थैंक्स",
  idea: "आइडिया", plan: "प्लान", tip: "टिप", trend: "ट्रेंड", trending: "ट्रेंडिंग", festival: "फ़ेस्टिवल", gift: "गिफ़्ट", gifting: "गिफ़्टिंग",
  sweets: "स्वीट्स", coffee: "कॉफ़ी", cafe: "कैफ़े", menu: "मेन्यू", combo: "कॉम्बो", pack: "पैक", stock: "स्टॉक", new: "न्यू",
};
const LOAN_BRANDS: Readonly<Record<string, string>> = {
  Instagram: "इंस्टाग्राम", WhatsApp: "व्हाट्सऐप", Whatsapp: "व्हाट्सऐप", Google: "गूगल", Maps: "मैप्स", Facebook: "फ़ेसबुक",
  YouTube: "यूट्यूब", Reddit: "रेडिट", Diwali: "दिवाली", Holi: "होली",
};

const EN_ACRONYMS: Readonly<Record<string, string>> = {
  AI: "A I",
  UI: "U I",
  UX: "U X",
  CTA: "C T A",
  MRP: "M R P",
  GST: "G S T",
  OTP: "O T P",
  UPI: "U P I",
  COD: "C O D",
  URL: "U R L",
  SEO: "S E O",
  KYC: "K Y C",
  EMI: "E M I",
  FAQ: "F A Q",
  B2B: "B to B",
  B2C: "B to C",
  D2C: "D to C",
};

const HI_ACRONYMS: Readonly<Record<string, string>> = {
  AI: "ए आई",
  UI: "यू आई",
  UX: "यू एक्स",
  CTA: "सी टी ए",
  MRP: "एम आर पी",
  GST: "जी एस टी",
  OTP: "ओ टी पी",
  UPI: "यू पी आई",
  COD: "सी ओ डी",
  URL: "यू आर एल",
  SEO: "एस ई ओ",
  KYC: "के वाई सी",
  EMI: "ई एम आई",
  FAQ: "एफ ए क्यू",
  B2B: "बी टू बी",
  B2C: "बी टू सी",
  D2C: "डी टू सी",
};

const RATE_UNIT_EN: Readonly<Record<string, string>> = {
  month: "per month",
  mo: "per month",
  week: "per week",
  wk: "per week",
  day: "per day",
  year: "per year",
  yr: "per year",
  kg: "per kilogram",
  litre: "per litre",
  liter: "per litre",
  piece: "per piece",
};

const RATE_UNIT_HI: Readonly<Record<string, string>> = {
  month: "हर महीने",
  mo: "हर महीने",
  week: "हर हफ्ते",
  wk: "हर हफ्ते",
  day: "हर दिन",
  year: "हर साल",
  yr: "हर साल",
  kg: "प्रति किलो",
  litre: "प्रति लीटर",
  liter: "प्रति लीटर",
  piece: "प्रति पीस",
};

function maskTokens(text: string, re: RegExp, prefix: string, bag: string[]): string {
  return text.replace(re, (match) => {
    const idx = bag.length;
    bag.push(match);
    return `\uE000${prefix}${idx}\uE001`;
  });
}

function unmaskTokens(text: string, prefix: string, bag: string[], transform?: (raw: string) => string): string {
  const re = new RegExp(`\\uE000${prefix}(\\d+)\\uE001`, "g");
  return text.replace(re, (_, rawIdx) => {
    const val = bag[Number(rawIdx)] ?? "";
    return transform ? transform(val) : val;
  });
}

function normalizeCommonSymbols(text: string, lang: AiLang): string {
  const hi = lang === "hi-IN";
  let out = text
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s*[—–·|]+\s*/g, ", ")
    .replace(/\s*(?:\.\.\.|…)\s*/g, ". ")
    .replace(/\s*;\s*/g, ", ")
    // Colons between labels and values ("Found it: Ajanta") get a clean pause; keep clock times like 10:30 intact.
    .replace(/(?<!\d):(?:\s+|$)/g, ", ")
    .replace(/\(\s*([^)]+?)\s*\)/g, ", $1, ")
    .replace(/\s*&\s*/g, " and ");

  // Currency ranges ("₹50–200", "₹500 - ₹1,000", "₹500 to ₹1,000") and single rupee amounts ("₹500").
  out = out
    .replace(/₹\s*([\d,]+(?:\.\d+)?)\s*(?:[-–]|\bto\b)\s*₹?\s*([\d,]+(?:\.\d+)?)/gi, hi ? "$1 से $2 रुपये" : "$1 to $2 rupees")
    .replace(/₹\s*([\d,]+(?:\.\d+)?)/g, hi ? "$1 रुपये" : "$1 rupees");

  // Rate slashes ("/month", "/kg") and paired alternatives ("Hindi/Hinglish") outside URLs.
  out = out.replace(/\/(month|mo|week|wk|day|year|yr|kg|lit(?:re|er)|piece)\b/gi, (_, unit: string) => {
    const key = unit.toLowerCase();
    return ` ${hi ? RATE_UNIT_HI[key] : RATE_UNIT_EN[key]}`;
  });
  out = out.replace(/([A-Za-z\u0900-\u097F]+)\s*\/\s*([A-Za-z\u0900-\u097F]+)/g, hi ? "$1 या $2" : "$1 or $2");

  // Percentages, counts with +, 24x7, and measurement units.
  out = out
    .replace(/(\d+(?:\.\d+)?)\s*%/g, hi ? "$1 परसेंट" : "$1 percent")
    .replace(/(\d+(?:,\d+)*)\+/g, hi ? "$1 प्लस" : "$1 plus")
    .replace(/\b24\s*[x×]\s*7\b/gi, hi ? "24 बाय 7" : "24 by 7")
    .replace(/\b(\d+(?:\.\d+)?)\s*km\b/gi, hi ? "$1 किलोमीटर" : "$1 kilometres")
    .replace(/\b(\d+(?:\.\d+)?)\s*m\b/g, hi ? "$1 मीटर" : "$1 metres")
    .replace(/\b(\d+(?:\.\d+)?)\s*hrs?\b/gi, hi ? "$1 घंटे" : "$1 hours")
    .replace(/\b(\d+(?:\.\d+)?)\s*mins?\b/gi, hi ? "$1 मिनट" : "$1 minutes")
    .replace(/\b(\d+(?:\.\d+)?)\s*secs?\b/gi, hi ? "$1 सेकंड" : "$1 seconds")
    .replace(/\b(\d+(?:\.\d+)?)\s*s\b/g, hi ? "$1 सेकंड" : "$1 seconds");

  // Common Latin abbreviations that TTS either clips or spells awkwardly.
  out = out
    .replace(/\bvs\.?(?=\s|$)/gi, "versus")
    .replace(/\be\.g\.(?=\s|$|,)/gi, "for example,")
    .replace(/\bi\.e\.(?=\s|$|,)/gi, "that is,")
    .replace(/\betc\.?(?=\s|$|,)/gi, "and so on")
    .replace(/\bapprox\.?(?=\s|$)/gi, "approximately")
    .replace(/\bRd\.(?=\s*(?:[₹0-9]|$))/g, "Road.")
    .replace(/\bRd\.?(?=[,\s]|$)/g, "Road")
    .replace(/\bCo\.(?=$)/g, "Co.")
    .replace(/\bCo\.(?=[,\s])/g, "Co");

  // In Hindi, decimal ratings like 4.3 read much more naturally as "4 पॉइंट 3" than textbook "दशमलव".
  if (hi) out = out.replace(/\b(\d+(?:,\d+)*)\.(\d+)\b/g, "$1 पॉइंट $2");
  else out = out.replace(/।/g, ".");

  // Expand uppercase acronyms so Bulbul never pronounces "AI", "UPI", or "MRP" as single syllables.
  const acronyms = hi ? HI_ACRONYMS : EN_ACRONYMS;
  out = out.replace(/\b(AI|UI|UX|CTA|MRP|GST|OTP|UPI|COD|URL|SEO|KYC|EMI|FAQ|B2B|B2C|D2C)\b/g, (m) => acronyms[m] ?? m);

  return out;
}

function transliterateHinglishToDevanagari(text: string): string {
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const isHindiContext = DEVANAGARI_RE.test(text) || words.some((w) => Object.hasOwn(HINGLISH_WORDS, w));
  if (!isHindiContext) return text;

  let out = text
    .replace(/\bScout\b/g, "स्काउट")
    .replace(/\baas-paas\b/gi, "आस-पास")
    .replace(/\bmilti-julti\b/gi, "मिलती-जुलती")
    .replace(/\b(se|aaj|yeh|woh|aise|wahi|isi)\s+hi\b/gi, (_, lead: string) => `${HINGLISH_WORDS[lead.toLowerCase()] ?? CONTEXTUAL_HINDI_WORDS[lead.toLowerCase()] ?? lead} ही`)
    .replace(/\blog\b(?!\s+(?:in|out|on|off)\b)/gi, "लोग");

  // "main" in Hinglish ("main Scout hoon", "isliye main pehle", "Aaj Main busy hoon") vs English "12th Main" / "Main Road" / "main thing".
  out = out.replace(
    /\bmain\b(?!\s+(?:road|rd|street|st|lane|thing|reason|point|focus|idea|issue|market|bazaar|branch|counter|menu|page|screen)\b)/gi,
    (m, offset: number, full: string) => {
      const before = full.slice(Math.max(0, offset - 20), offset).trim();
      if (m[0] === "M" && /\d+(?:st|nd|rd|th)?$/i.test(before)) return m;
      return "मैं";
    },
  );

  // "is" at clause boundaries before a Hindi word ("is hafte", "is dukaan", "is baat", "is report").
  out = out.replace(/\bis\b(?=\s+(?:hafte|dukaan|dukan|ilaake|baat|tarah|report|saal|mahine|din)\b)/gi, "इस");

  // "do" in Hindi commands/numbers ("do din", "bhej do", "kar do", "bana do").
  out = out.replace(/\bdo\b(?=\s+(?:din|hafte|mahine|saal|log|dukaanein|baat)\b)/gi, "दो");
  out = out.replace(/\b(bhej|kar|bana|de|rakh|bata|dikha)\s+do\b/gi, (_, v: string) => `${HINGLISH_WORDS[v.toLowerCase()] ?? CONTEXTUAL_HINDI_WORDS[v.toLowerCase()] ?? v} दो`);

  out = out.replace(/\b[A-Za-z]+\b/g, (token) => {
    const lower = token.toLowerCase();
    if (Object.hasOwn(HINGLISH_WORDS, lower)) return HINGLISH_WORDS[lower]!;
    // Avoid converting capitalized proper nouns ("Ho", "Ko", "Log", "The") via contextual map.
    if (/^[A-Z]/.test(token) && lower !== "ye" && lower !== "wo" && lower !== "aaj") return token;
    if (Object.hasOwn(CONTEXTUAL_HINDI_WORDS, lower)) return CONTEXTUAL_HINDI_WORDS[lower]!;
    return token;
  });
  // English loanwords, said the North Indian way. Lowercase only, so a capitalised shop or product name is kept.
  out = out.replace(/\b[A-Za-z]+\b/g, (token) => LOAN_BRANDS[token] ?? (token === token.toLowerCase() && Object.hasOwn(LOANWORDS, token) ? LOANWORDS[token]! : token));

  return out;
}

/**
 * Normalize punctuation, numbers, units, acronyms, and Romanized Hindi into clean spoken form so
 * Sarvam Bulbul pronounces both English and Hindi clearly and delivers clauses with natural conviction.
 * `female`: the speaking voice is a woman's (Kavya), so first-person Hindi verbs are made feminine.
 */
export function prepareSpokenText(text: string, lang: AiLang = "hi-IN", opts: { female?: boolean } = {}): string {
  const trimmed = text.trim();
  if (!trimmed) return "";

  const urls: string[] = [];
  const quotes: string[] = [];

  let out = maskTokens(trimmed, /https?:\/\/\S+|\b(?:[a-z0-9-]+\.)+(?:com|in|org|net|ai|io|app)\b/gi, "U", urls);
  // Protect quoted customer/product phrases ("filter coffee", "white cast") from Hindi word substitution.
  out = maskTokens(out, /["“][^"”]+["”]/g, "Q", quotes);

  out = normalizeCommonSymbols(out, lang);
  // Spoken North Indian register (ये/वो) and, for Kavya, feminine first person. Runs while quotes are still masked, so a
  // customer's own words ("देख रहा हूँ" from a man's review) are never rewritten.
  if (lang === "hi-IN") out = spokenHindi(transliterateHinglishToDevanagari(out), opts);

  // Restore quoted phrases without straight quote characters so TTS emphasizes naturally without glottal breaks.
  out = unmaskTokens(out, "Q", quotes, (q) => normalizeCommonSymbols(q.replace(/^["“]|["”]$/g, "").trim(), lang));
  out = unmaskTokens(out, "U", urls);

  out = out
    .replace(/\s*,\s*,+/g, ",")
    .replace(/,\s*([.?!।])/g, "$1")
    .replace(/(?<!\.[A-Z])([.?!।])\s*[.?!।]+/g, "$1")
    .replace(/\s+([,.?!।])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

  if (!out) return trimmed;
  // A Hindi sentence ends in "।": Bulbul gives it Hindi sentence-final intonation rather than an English full stop's.
  if (lang === "hi-IN") out = out.replace(/(?<=[\u0900-\u0963\u0966-\u097F])\.(?=\s|$)/g, "।");
  if (!/[.?!।]$/.test(out)) out += lang === "hi-IN" && DEVANAGARI_RE.test(out) ? "।" : ".";
  return out;
}
