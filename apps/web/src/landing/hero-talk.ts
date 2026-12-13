/**
 * The hero's spoken conversation, as pure rules (tested): what Scout says first, how it reads what the owner said,
 * and the shops it suggests trying. No model decides anything here, so it is fast and never makes up a shop.
 */

export type HeroLang = "hinglish" | "hindi" | "english";

export const HERO_LANGS: Array<{ id: HeroLang; label: string; recognise: "hi-IN" | "en-IN"; speak: "hi-IN" | "en-IN" }> = [
  // Hinglish is recognised as Indian English so shop names come back in Latin letters, the way Google Maps lists them.
  { id: "hinglish", label: "Hinglish", recognise: "en-IN", speak: "hi-IN" },
  { id: "hindi", label: "हिन्दी", recognise: "hi-IN", speak: "hi-IN" },
  { id: "english", label: "English", recognise: "en-IN", speak: "en-IN" },
];

/** Real shops people know, to show what a search looks like. All but the last three were run end to end on 11 Dec. */
export const TRY_SHOPS = [
  "Haldiram's, Chandni Chowk, Delhi",
  "Brahmins' Coffee Bar, Basavanagudi, Bengaluru",
  "Karachi Bakery, Banjara Hills, Hyderabad",
  "Ajanta Sweets, Civil Lines, Bareilly",
  "Anand Sweets, Jayanagar, Bengaluru",
  "Vidyarthi Bhavan, Gandhi Bazaar, Bengaluru",
  "Theobroma, Bandra West, Mumbai",
  "Chitale Bandhu, Deccan Gymkhana, Pune",
  "Laxmi Misthan Bhandar, Johari Bazaar, Jaipur",
  "Grand Sweets, Adyar, Chennai",
] as const;

export const GREETING: Record<HeroLang, string> = {
  hinglish: "Namaste, main Scout hoon. Aapki dukaan ka naam aur area kya hai?",
  hindi: "नमस्ते, मैं Scout हूँ। आपकी दुकान का नाम और इलाका क्या है?",
  english: "Hi, I'm Scout. What's your shop called, and where is it?",
};

export const SEARCHING_SAID: Record<HeroLang, (shop: string) => string> = {
  hinglish: (s) => `Achha, ${s}. Aas-paas ki dukaanein aur reviews dekh raha hoon.`,
  hindi: (s) => `अच्छा, ${s}। आसपास की दुकानें और रिव्यू देख रही हूँ।`,
  english: (s) => `Got it, ${s}. I'm checking nearby shops and reviews.`,
};

export const TOO_SHORT_SAID: Record<HeroLang, string> = {
  hinglish: "Dukaan ka naam aur area dono boliye, jaise Ajanta Sweets, Civil Lines, Bareilly.",
  hindi: "दुकान का नाम और इलाका दोनों बोलिए, जैसे अजंता स्वीट्स, सिविल लाइन्स, बरेली।",
  english: "Say the shop's name and the area, like Ajanta Sweets, Civil Lines, Bareilly.",
};

export type Heard =
  | { kind: "help" }
  | { kind: "shop"; query: string }
  | { kind: "short" }
  | { kind: "empty" };

const HELP = /\b(link|kaise|kaha|kahan|kidhar|pata nahi|nahi pata|how|help|madad|samajh|maps)\b|लिंक|कैसे|कहाँ|पता नहीं|मदद/i;
const FILLER = /^(haan|han|ji|hmm+|umm+|ok(ay)?|accha|acha|theek hai|yes|no|nahi|हाँ|जी|ठीक है)[.!?, ]*$/i;
/** Words people say before the name: "meri dukaan ka naam ... hai", "my shop is ...". */
const LEAD = /^(meri|mera|hamari|hamara|my|our)\s+(dukaan|dukan|shop|store)\s+(ka naam\s+)?(is\s+|hai\s+)?|^(dukaan|shop)\s+(ka naam\s+)?|\s+(hai|he)\s*[.!]?$/gi;

/** Read one spoken turn. Pure, so tested. A shop query keeps the owner's words (minus "meri dukaan ka naam ... hai"). */
export function readHeard(said: string): Heard {
  const s = said.trim().replace(/\s+/g, " ");
  if (!s) return { kind: "empty" };
  if (/^https?:\/\//i.test(s)) return { kind: "shop", query: s };
  if (HELP.test(s) && !/,/.test(s)) return { kind: "help" };
  if (FILLER.test(s)) return { kind: "short" };
  const query = s.replace(LEAD, "").trim().replace(/[.!?]+$/, "");
  return query.split(" ").length < 2 && query.length < 8 ? { kind: "short" } : { kind: "shop", query };
}

/** Speech recognisers drop commas: "ajanta sweets civil lines bareilly" still searches fine, so leave it as said. */
export const isMapsLink = (s: string) => /^(https?:\/\/)?(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|maps\.google\.)/i.test(s.trim());

/**
 * Scout speaking up while it works, the way a helper beside you would: once when the shop is found, once when the
 * customers' words are in. Only after a spoken question (someone who typed is reading, not listening).
 */
export const FOUND_SAID: Record<HeroLang, (shop: string, where?: string) => string> = {
  hinglish: (s, w) => `Mil gayi${w ? `, ${w} wali` : ""} ${s}. Ab aas-paas dekh raha hoon.`,
  hindi: (s, w) => `मिल गई${w ? `, ${w} वाली` : ""} ${s}। अब आसपास देख रही हूँ।`,
  english: (s, w) => `Found it: ${s}${w ? ` on ${w}` : ""}. Now looking around it.`,
};
export const HEARD_CUSTOMERS_SAID: Record<HeroLang, (phrase: string) => string> = {
  hinglish: (p) => `Reviews mein "${p}" ka zikr mila.`,
  hindi: (p) => `रिव्यू में "${p}" का ज़िक्र मिला।`,
  english: (p) => `Some of the reviews mention "${p}".`,
};
/** The first part of an address, "Kali Bari Road" from "Kali Bari Road, Shyam Ganj, Bareilly 243005". */
export const streetOf = (address?: string) => address?.split(",")[0]?.trim().replace(/^\d+[,\s]*/, "") || undefined;

/**
 * Which language the owner is using, from what they said or typed, so there is no language switch to find.
 * Devanagari is Hindi. Roman letters with everyday Hindi words ("meri dukaan", "kya", "hai") are Hinglish. Otherwise
 * English. A bare shop name and area says nothing either way: keep the language Scout was already using.
 */
const HINGLISH_WORDS = /\b(hai|hain|hoon|hu|kya|kaise|kahan|mera|meri|mere|apna|apni|dukaan|dukan|ka|ki|ke|ko|se|mein|aur|bhi|ji|bhai|wala|wali|wale|nahi|nahin|haan|achha|accha|batao|bataiye|boliye|chahiye|hafte|kuch|yahan|wahan)\b/gi;
export function heroLangOf(said: string, current: HeroLang = "hinglish"): HeroLang {
  if (/[ऀ-ॿ]/.test(said)) return "hindi";
  const words = said.toLowerCase().match(/[a-z]+/g) ?? [];
  if (words.length < 3) return current;
  const hindiWords = (said.match(HINGLISH_WORDS) ?? []).length;
  if (hindiWords >= 2 || hindiWords / words.length >= 0.25) return "hinglish";
  return /\b(the|is|my|what|should|this|week|sell|shop|where|how|i)\b/i.test(said) && hindiWords === 0 ? "english" : current;
}
