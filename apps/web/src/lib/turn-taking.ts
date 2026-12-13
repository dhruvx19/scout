/**
 * Turn-taking: when has the owner finished speaking, and which sentences Scout can answer on the spot.
 * Pure, no browser APIs, so every rule is unit-tested.
 *
 * Silence alone is a poor end-of-turn signal in Hinglish: owners pause mid-sentence on fillers and joining words
 * ("aur…", "matlab…", "jo…"). So the wait depends on what was said: a sentence that sounds finished ends quickly,
 * one that trails off on a joining word gets more time.
 */
import type { VoiceLang } from "./voice-text";

/** Wait this long after a sentence that sounds complete. */
export const QUICK_END_MS = 750;
/** The default wait when we can't tell. */
export const NORMAL_END_MS = 1300;
/** Wait this long when the owner stopped on a joining word or filler and is probably still thinking. */
export const PATIENT_END_MS = 2400;

// Words that mean "I'm not done": conjunctions, fillers, postpositions and articles in English, Hindi and Hinglish.
const TRAILING = new Set([
  "and", "or", "but", "so", "because", "the", "a", "an", "of", "to", "for", "with", "in", "on", "at", "um", "uh", "umm", "like", "my", "your", "is", "are", "was", "which", "that", "if", "then", "also",
  "aur", "ya", "lekin", "par", "magar", "toh", "to", "ki", "ke", "ka", "ko", "se", "mein", "me", "jo", "jaise", "matlab", "woh", "wo", "yeh", "ye", "kyunki", "phir", "fir", "bhi", "mera", "meri", "mere",
  "और", "या", "लेकिन", "पर", "मगर", "तो", "की", "के", "का", "को", "से", "में", "जो", "जैसे", "मतलब", "वो", "वह", "यह", "ये", "क्योंकि", "फिर", "भी", "मेरा", "मेरी", "मेरे",
]);

const words = (text: string) => text.toLowerCase().replace(/[.,!?।'"“”‘’]/g, " ").split(/\s+/).filter(Boolean);

/**
 * How long to wait in silence before ending the owner's turn, given what they have said so far.
 * Nothing said yet: keep waiting (the caller's no-speech timer decides).
 */
export function endOfTurnDelay(text: string): number {
  const t = text.trim();
  if (!t) return PATIENT_END_MS;
  if (/[?？]$/.test(t) || /[.!।]$/.test(t)) return QUICK_END_MS;
  const w = words(t);
  const last = w[w.length - 1] ?? "";
  if (TRAILING.has(last)) return PATIENT_END_MS;
  if (quickReply(t, "en-IN") || quickReply(t, "hi-IN")) return QUICK_END_MS; // "hi", "namaste", "thank you": answer straight away
  // A short phrase without punctuation might be the start of a longer request; three words or more usually isn't.
  return w.length >= 3 ? NORMAL_END_MS : NORMAL_END_MS + 300;
}

export type QuickIntent = "greeting" | "capabilities" | "identity" | "thanks" | "bye" | "how-are-you";

const has = (t: string, re: RegExp) => re.test(t);

/** Recognise small talk Scout can answer at once, without research. Returns null for anything else. */
export function quickIntent(text: string): QuickIntent | null {
  const t = ` ${text.toLowerCase().replace(/[.,!?।'"“”‘’]/g, " ").replace(/\s+/g, " ").trim()} `;
  if (t.trim().length === 0) return null;
  // Longer sentences are real requests even when they open with a greeting ("hi, find bakery ads near me").
  const capability = has(t, / (what can you do|what do you do|how can you help|how will you help|kya kar sakt|kya kar sakte|kya karte ho|kya karti ho|kaise madad|kya madad|madad kar sakt|help me with what|क्या कर सकत|क्या करते|क्या करती|कैसे मदद|क्या मदद|मदद कर सकत)/);
  if (capability) return "capabilities";
  const n = words(text).length;
  if (n > 9) return null;
  if (has(t, / (who are you|what are you|aap kaun|tum kaun|kaun ho|आप कौन|तुम कौन|कौन हो)/)) return "identity";
  if (has(t, / (how are you|kaise ho|kaisi ho|kaise hain|kya haal|कैसे हो|कैसी हो|कैसे हैं|क्या हाल)/)) return "how-are-you";
  if (n <= 5 && has(t, / (thank you|thanks|thank u|shukriya|dhanyavaad|dhanyawad|धन्यवाद|शुक्रिया)/)) return "thanks";
  if (n <= 4 && has(t, / (bye|goodbye|see you|alvida|chalo bye|अलविदा|बाय)/)) return "bye";
  if (n <= 5 && has(t, / (hi|hii|hello|hey|helo|namaste|namaskar|ram ram|sat sri akal|salaam|adaab|नमस्ते|नमस्कार|राम राम|हेलो|हाय)( |$)/)) return "greeting";
  return null;
}

/** True when the sentence is written in Devanagari, so the reply should be too. */
const devanagari = (text: string) => /[ऀ-ॿ]/.test(text);

/**
 * Scout's instant answer to small talk, in the owner's language. Short, warm, and always ends by inviting the one
 * thing Scout is for, so the conversation moves forward. Null when the sentence is a real request.
 */
export function quickReply(text: string, lang: VoiceLang): string | null {
  const intent = quickIntent(text);
  if (!intent) return null;
  const hindi = lang === "hi-IN" || devanagari(text);
  const replies: Record<QuickIntent, [string, string]> = {
    greeting: [
      "नमस्ते! मैं स्काउट हूँ। बताइए, आपकी दुकान में इस हफ्ते क्या बेचना है? मैं देखूँगी कि आस-पास क्या चल रहा है।",
      "Hi! I'm Scout. Tell me what you'd like to sell more of this week, and I'll check what's working near your shop.",
    ],
    capabilities: [
      "मैं आपकी दुकान की मार्केटिंग करती हूँ। आप बोलिए क्या बेचना है, मैं आस-पास की दुकानें और ग्राहकों की बातें देखकर बताऊँगी कि क्या दिखाना है, फिर रील, पोस्टर और व्हाट्सऐप मैसेज बनाऊँगी। आपके हाँ कहने पर ही कुछ जाएगा। तो, इस हफ्ते क्या बेचना है?",
      "I do your shop's marketing. Tell me what you want to sell, I'll look at nearby shops and what customers say, tell you what to promote, then make the reel, the poster and the WhatsApp message. Nothing goes out until you say yes. So, what should we sell this week?",
    ],
    identity: [
      "मैं स्काउट हूँ, आपकी दुकान की मार्केटिंग साथी। आप बोलिए, मैं रिसर्च करके रील और पोस्टर बनाती हूँ।",
      "I'm Scout, your shop's marketing helper. You talk, I research and make the reel and poster.",
    ],
    "how-are-you": [
      "मैं बढ़िया हूँ, शुक्रिया! आपकी दुकान कैसी चल रही है? इस हफ्ते क्या बेचना है?",
      "I'm good, thanks! How's the shop doing? What would you like to sell this week?",
    ],
    thanks: ["अरे, कोई बात नहीं! और कुछ चाहिए तो बस बोलिए।", "You're welcome! Say the word if you need anything else."],
    bye: ["ठीक है, फिर मिलते हैं। जब चाहें बस बोलिए।", "Okay, see you soon. Just talk to me whenever you need."],
  };
  return replies[intent][hindi ? 0 : 1];
}

/** After these, Scout keeps the conversation open and listens again; after a goodbye it stops. */
export const keepsListening = (intent: QuickIntent | null) => intent !== null && intent !== "bye";

/**
 * Scout's own words, which speech engines mishear in Hinglish: "kaun ads chala raha hai" comes back as "kaun Arts
 * chala raha hai" (Sarvam, tested 11 Dec). Fixed only in contexts where the right word is certain, so "arts and
 * crafts" stays as it is. Pure, so tested.
 */
export function fixScoutWords(text: string): string {
  return text
    .replace(/\b(arts?|adds|aids)\b(?=\s+(chala|chalate|chalata|chalti|chal|laga|lagate|run|running|chalaa|चला|चलाते|लगा))/gi, "ads")
    .replace(/\b(arts?|adds)\b(?=\s+(library|spend|budget|ka kharcha|campaign))/gi, "ads")
    .replace(/\b(rail|real)\b(?=\s+(bana|banao|banado|bana do|banaiye|chahiye|for|of|बना))/gi, "reel");
}
