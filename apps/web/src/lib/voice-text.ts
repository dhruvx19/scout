/** Pure voice helpers (no DOM), so they can be unit-tested. Browser glue lives in voice.ts. */
export { spokenAck, spokenFinding, spokenInsight, spokenSummary } from "@scout/exports";
import { spokenHindi } from "@scout/exports";

export type VoiceLang = "hi-IN" | "en-IN";

export const VOICE_LANGS: Array<{ code: VoiceLang; label: string; hint: string }> = [
  { code: "hi-IN", label: "हिन्दी", hint: "Hindi or Hinglish" },
  { code: "en-IN", label: "English", hint: "Indian English" },
];

export const isVoiceLang = (v: unknown): v is VoiceLang => v === "hi-IN" || v === "en-IN";

export function voiceSampleText(lang: VoiceLang): string {
  return lang === "hi-IN"
    ? "नमस्ते! मैं Scout हूँ। इस हफ़्ते आपकी दुकान के ₹500 से कम वाले किस offer को promote करें?"
    : "Hi! I'm Scout. Let's pick what to promote for your shop under ₹500 this week.";
}

/**
 * A friendly, actionable message for a SpeechRecognition error code, or null when the
 * "error" is just us stopping the microphone.
 */
export function voiceErrorMessage(code: string): string | null {
  switch (code) {
    case "aborted":
      return null;
    case "not-allowed":
    case "service-not-allowed":
      return "The microphone is blocked. Allow it in the address bar (the lock icon), then tap the mic again. You can still type.";
    case "audio-capture":
      return "No microphone was found. Plug one in or check your system sound settings. You can still type.";
    case "no-speech":
      return "I didn't hear anything. Tap the mic and try again, a little closer to the microphone.";
    case "network":
      return "The browser's speech service couldn't be reached. Check your internet and try again, or type instead.";
    case "language-not-supported":
      return "This browser can't recognise that language. Switch the language or type instead.";
    default:
      return `Voice input stopped (${code}). Try again, or type instead.`;
  }
}

type Voice = { lang: string; name: string; localService?: boolean };

/** Pick the best installed voice for a language: exact locale, then same language, preferring Google/Microsoft quality voices. */
export function pickVoiceIndex(voices: Voice[], lang: VoiceLang): number {
  const prefix = lang.slice(0, 2).toLowerCase();
  const score = (v: Voice) => {
    const l = v.lang.replace("_", "-").toLowerCase();
    let s = 0;
    if (l === lang.toLowerCase()) s += 4;
    else if (l.startsWith(prefix)) s += 2;
    else return -1;
    if (/google|microsoft|natural|neural/i.test(v.name)) s += 1;
    return s;
  };
  let best = -1;
  let bestScore = -1;
  voices.forEach((v, i) => {
    const sc = score(v);
    if (sc > bestScore) {
      best = i;
      bestScore = sc;
    }
  });
  return best;
}

const DEVICE_HINGLISH_WORDS: Readonly<Record<string, string>> = {
  namaste: "नमस्ते",
  dukaan: "दुकान",
  dukaanein: "दुकानें",
  dukaanon: "दुकानों",
  aap: "आप",
  aapka: "आपका",
  aapki: "आपकी",
  aapke: "आपके",
  aapse: "आपसे",
  maine: "मैंने",
  mera: "मेरा",
  meri: "मेरी",
  mere: "मेरे",
  hoon: "हूँ",
  hai: "है",
  hain: "हैं",
  kya: "क्या",
  kaise: "कैसे",
  kahan: "कहाँ",
  haan: "हाँ",
  nahi: "नहीं",
  nahin: "नहीं",
  theek: "ठीक",
  achha: "अच्छा",
  accha: "अच्छा",
  abhi: "अभी",
  pehle: "पहले",
  phir: "फिर",
  beech: "बीच",
  zyada: "ज़्यादा",
  sabse: "सबसे",
  boliye: "बोलिए",
  bataiye: "बताइए",
  shuru: "शुरू",
  karo: "करो",
  karoon: "करूँ",
  karenge: "करेंगे",
  raha: "रहा",
  rahi: "रही",
  rahe: "रहे",
  mein: "में",
  aur: "और",
  toh: "तो",
  bhi: "भी",
  hafta: "हफ़्ता",
  hafte: "हफ़्ते",
  ka: "का",
  ki: "की",
  ke: "के",
  ko: "को",
  se: "से",
  pe: "पे",
};

/**
 * Normalize typographic separators, currency, units, acronyms, and Hinglish pronouns/words
 * so the browser speechSynthesis fallback selects the Hindi voice and articulates clearly.
 */
export function prepareDeviceSpokenText(text: string, lang: VoiceLang = "hi-IN"): string {
  const hi = lang === "hi-IN";
  let out = text
    .trim()
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s*[—–·|]+\s*/g, ", ")
    .replace(/\s*(?:\.\.\.|…)\s*/g, ". ")
    .replace(/(?<!\d):(?:\s+|$)/g, ", ")
    .replace(/\s*&\s*/g, " and ")
    .replace(/₹\s*([\d,]+(?:\.\d+)?)\s*(?:[-–]|\bto\b)\s*₹?\s*([\d,]+(?:\.\d+)?)/gi, hi ? "$1 से $2 रुपये" : "$1 to $2 rupees")
    .replace(/₹\s*([\d,]+(?:\.\d+)?)/g, hi ? "$1 रुपये" : "$1 rupees")
    .replace(/(\d+(?:\.\d+)?)\s*%/g, "$1 percent")
    .replace(/\b(\d+(?:\.\d+)?)\s*km\b/gi, "$1 kilometres")
    .replace(/\b(\d+(?:\.\d+)?)\s*m\b/g, "$1 metres")
    .replace(/\bAI\b/g, hi ? "ए आई" : "A I")
    .replace(/\bUPI\b/g, hi ? "यू पी आई" : "U P I")
    .replace(/\bMRP\b/g, hi ? "एम आर पी" : "M R P")
    .replace(/\bGST\b/g, hi ? "जी एस टी" : "G S T")
    .replace(/\bOTP\b/g, hi ? "ओ टी पी" : "O T P")
    .replace(/\bCTA\b/g, hi ? "सी टी ए" : "C T A")
    .replace(/\bURL\b/g, hi ? "यू आर एल" : "U R L")
    .replace(/,\s*,+/g, ",")
    .replace(/\s+/g, " ")
    .trim();

  if (hi) {
    const words = out.toLowerCase().match(/[a-z]+/g) ?? [];
    const hindiContext = /[\u0900-\u097F]/.test(out) || words.some((w) => w !== "ka" && w !== "ki" && w !== "ke" && w !== "ko" && w !== "se" && w !== "pe" && Object.hasOwn(DEVICE_HINGLISH_WORDS, w));
    if (hindiContext) {
      out = out
        .replace(/\bScout\b/g, "स्काउट")
        .replace(/\bmain\b(?!\s+(?:road|rd|street|st|lane|thing|reason|point|focus|idea|issue)\b)/gi, (m, offset: number, full: string) => {
          const before = full.slice(Math.max(0, offset - 20), offset).trim();
          return m[0] === "M" && /\d+(?:st|nd|rd|th)?$/i.test(before) ? m : "मैं";
        })
        .replace(/\b[A-Za-z]+\b/g, (token) => {
          const lower = token.toLowerCase();
          return Object.hasOwn(DEVICE_HINGLISH_WORDS, lower) ? DEVICE_HINGLISH_WORDS[lower]! : token;
        });
    }
  }

  // Spoken register (ये/वो) and feminine first person: Scout's device voice is a woman's. Quoted words (a customer's own) stay as said.
  if (hi) out = out.split(/("[^"]*")/).map((part, i) => (i % 2 ? part : spokenHindi(part, { female: true }))).join("");

  return out.replace(/"+/g, "") || text.trim();
}
