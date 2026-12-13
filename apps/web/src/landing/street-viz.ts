import type { StreetPlace, StreetProgress, StreetReport } from "@scout/contracts";

/** Pure helpers for the live progress list and the street charts, so they are tested without a DOM. */

export type StepId = "locate" | "street" | "reviews" | "ads" | "web";
export type StepEvent = Extract<StreetProgress, { type: "step" }>;
export interface StepView {
  id: StepId;
  title: string;
  hindi: string;
  /** What this step tells the owner, in their words: why Scout spends time on it. */
  why: { en: string; hi: string };
  state: "waiting" | "running" | "done" | "skip";
  detail?: string;
  at?: number;
}
export interface Progress {
  steps: StepView[];
  shop?: StreetPlace;
  places: StreetPlace[];
  phrases: string[];
  checking: string[];
  sites: string[];
}

const TITLES: Record<StepId, [string, string]> = {
  locate: ["Finding your shop on Google Maps", "दुकान की खोज"],
  street: ["Reading your street", "आसपास की दुकानें"],
  reviews: ["Reading what customers write", "ग्राहकों की राय"],
  ads: ["Checking who runs ads nearby", "आसपास के विज्ञापन"],
  web: ["Reading the web about your shop", "इंटरनेट पर आपकी दुकान"],
};
/** Why each step exists, said as what the owner gets from it (shown while it waits and runs). */
export const WHY: Record<StepId, { en: string; hi: string }> = {
  locate: { en: "So every number after this is about your shop, not one with a similar name.", hi: "ताकि आगे की हर बात आपकी ही दुकान की हो, मिलते-जुलते नाम वाली की नहीं।" },
  street: { en: "Your customers compare you with these shops. Their ratings set the bar you are judged against.", hi: "ग्राहक आपकी तुलना इन्हीं दुकानों से करते हैं। इनकी रेटिंग ही आपका पैमाना है।" },
  reviews: { en: "Their own words tell you what to show in a reel and what to fix before you spend on ads.", hi: "ग्राहकों के अपने शब्द बताते हैं कि रील में क्या दिखाएँ और ads से पहले क्या ठीक करें।" },
  ads: { en: "If a nearby shop already pays for ads, you need a different angle, not the same ad.", hi: "अगर पास की दुकान पहले से ads चला रही है, तो आपको अलग बात चाहिए, वही ad नहीं।" },
  web: { en: "Listings, photos and your menu online: what a new customer sees before visiting.", hi: "लिस्टिंग, फ़ोटो और ऑनलाइन मेन्यू: नया ग्राहक आने से पहले यही देखता है।" },
};
/** Steps that always run; the web step appears only when the server reads the web (it has a Firecrawl key). */
const ALWAYS: StepId[] = ["locate", "street", "reviews", "ads"];

export const emptyProgress = (): Progress => ({
  steps: ALWAYS.map((id) => ({ id, title: TITLES[id][0], hindi: TITLES[id][1], why: WHY[id], state: "waiting" })),
  places: [],
  phrases: [],
  checking: [],
  sites: [],
});

/** Fold one streamed event into the progress shown on screen. */
export function applyStep(p: Progress, e: StepEvent): Progress {
  const state: StepView["state"] = e.state === "start" ? "running" : e.state;
  const known = p.steps.some((s) => s.id === e.step) ? p.steps : [...p.steps.slice(0, 1), { id: e.step, title: TITLES[e.step][0], hindi: TITLES[e.step][1], why: WHY[e.step], state: "waiting" as const }, ...p.steps.slice(1)];
  const steps = known.map((s) => (s.id === e.step ? { ...s, state, detail: e.detail ?? s.detail, at: e.state === "start" ? s.at : e.at } : s));
  return {
    steps,
    shop: e.shop ?? p.shop,
    places: e.places ?? p.places,
    phrases: e.phrases ?? p.phrases,
    checking: e.checking ?? p.checking,
    sites: e.sites ?? p.sites,
  };
}

export const doneFraction = (p: Progress) => p.steps.filter((s) => s.state === "done" || s.state === "skip").length / p.steps.length;

/** Metres east (dx) and north (dy) of `from`, by an equirectangular projection: exact enough within a few km. */
export function offsetMetres(from: { lat: number; lng: number }, to: { lat: number; lng: number }) {
  const R = 6_371_000;
  const rad = Math.PI / 180;
  return { dx: (to.lng - from.lng) * rad * R * Math.cos(((from.lat + to.lat) / 2) * rad), dy: (to.lat - from.lat) * rad * R };
}

/**
 * Rings for "Who is around you". The reach covers the cluster, not the stray: one listing 7 km off used to stretch the
 * rings to 8 km and squeeze every real neighbour into a blob at the centre. A shop more than three times the median
 * distance (and past 400 m) is an outlier: it is drawn on the edge with its real distance written beside it.
 * At most five rings, on round steps.
 */
export function plotScale(distances: number[]): { reach: number; rings: number[]; outlier: (d: number) => boolean } {
  const ds = distances.filter((d) => Number.isFinite(d));
  const mid = median(ds) ?? 0;
  const limit = Math.max(400, mid * 3);
  const outlier = (d: number) => d > limit;
  const far = Math.max(250, ...ds.filter((d) => !outlier(d)));
  const step = [100, 250, 500, 1000, 2000, 5000, 10_000].find((s) => far / s <= 5) ?? 10_000;
  const reach = Math.ceil(far / step) * step;
  return { reach, rings: Array.from({ length: reach / step }, (_, i) => (i + 1) * step), outlier };
}

/** "640 m", "1.2 km", "7 km". */
export const distanceLabel = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10_000 ? 1 : 0).replace(/\.0$/, "")} km`);

export interface Bar {
  title: string;
  count: number;
  rating?: number;
  self: boolean;
  url?: string;
}

/** The shop and its peers by Google review count, largest first; the shop is always kept even past the cap. */
export function reviewBars(report: Pick<StreetReport, "shop" | "rivals">, cap = 8): Bar[] {
  const toBar = (p: StreetPlace, self: boolean): Bar | null =>
    p.rating ? { title: p.title, count: p.rating.count, rating: p.rating.value, self, ...(p.mapsUrl ? { url: p.mapsUrl } : {}) } : null;
  const rivals = report.rivals.map((r) => toBar(r, false)).filter((b): b is Bar => !!b).sort((a, b) => b.count - a.count).slice(0, cap);
  const me = toBar(report.shop, true);
  return (me ? [...rivals, me] : rivals).sort((a, b) => b.count - a.count);
}

export const median = (xs: readonly number[]) => {
  if (!xs.length) return undefined;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/**
 * Bar length, to scale: a shop with 15 times the reviews gets a bar 15 times as long, so the gap reads at a glance.
 * (A square-root scale kept small shops visible but made 2,869 against 189 look like four to one.) A sliver stays.
 */
export const barWidth = (count: number, max: number) => (max > 0 ? Math.max(0.015, count / max) : 0);

/** Fewer reviews than this and a star rating is one customer's mood, not the shop's standing: shown faded. */
export const FEW_REVIEWS = 10;

/** Where the shop stands on review count, for the one line above the ranking. */
export type Standing = { kind: "lead"; times: number; next: string } | { kind: "behind"; times: number; leader: string } | { kind: "none" };
export function reviewStanding(bars: Bar[]): Standing {
  const me = bars.find((b) => b.self);
  const others = bars.filter((b) => !b.self);
  if (!me || !others.length) return { kind: "none" };
  const top = others[0]!; // bars are sorted largest first
  // "15×", "2.4×": a decimal only where it changes what the owner hears
  const times = (a: number, b: number) => { const r = a / Math.max(1, b); return r >= 10 ? Math.round(r) : Math.round(r * 10) / 10; };
  return me.count >= top.count ? { kind: "lead", times: times(me.count, top.count), next: top.title } : { kind: "behind", times: times(top.count, me.count), leader: top.title };
}

/** Compact Indian count: 18,465 → "18.5k", 36 → "36". */
export const shortCount = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1).replace(/\.0$/, "")}k` : String(n));

export interface CustomerView {
  love: Array<{ phrase: string; reviews: number; example: string }>;
  fix: Array<{ phrase: string; reviews: number; example: string }>;
  /** Things reviews name without praise or complaint: worth knowing, not worth a column. */
  mentioned: string[];
  /** Listed items, not verified stock or sales. Menu rows win when both sources have the item. */
  catalogue: Array<{ item: string; source: "listing" | "menu"; price?: string }>;
}

/** Reviews supply themes only. Listed items need separate catalogue or menu evidence. */
export function customerView(report: Pick<StreetReport, "phrases" | "web">): CustomerView {
  const love = report.phrases.filter((p) => p.tone === "praise").map(({ phrase, reviews, example }) => ({ phrase, reviews, example }));
  const fix = report.phrases.filter((p) => p.tone === "complaint").map(({ phrase, reviews, example }) => ({ phrase, reviews, example }));
  const catalogue: CustomerView["catalogue"] = [];
  const seen = new Set<string>();
  const add = (item: string, source: "listing" | "menu", price?: string) => {
    const trimmed = item.trim();
    const key = trimmed.toLowerCase().replace(/\s+/g, " ");
    if (!key || seen.has(key) || catalogue.length >= 8 || PROMO.test(trimmed)) return;
    seen.add(key);
    catalogue.push({ item: trimmed, source, ...(price ? { price } : {}) });
  };
  for (const row of report.web?.menu ?? []) add(row.item, "menu", row.price);
  for (const item of report.web?.products ?? []) add(item, "listing");
  const mentioned = report.phrases.filter((p) => p.tone === "neutral").map((p) => p.phrase).slice(0, 6);
  return { love: love.slice(0, 4), fix: fix.slice(0, 3), mentioned, catalogue };
}

/** A delivery app's banner scraped as if it were a dish ("ITEMS AT ₹109", "OFF UPTO ₹120"): not something the shop sells. */
const PROMO = /^(items?\s+at|off\s+up\s*to|up\s*to|flat\s+\d|starting\s+at|starts\s+at|offers?$|discount|sale$)\b/i;

/** The language the owner is using, kept for the page (Hindi shows Devanagari; Hinglish and English show English). */
export type ShowLang = "hi" | "en";
const LANG_KEY = "scout.showLang";
export const showLang = (): ShowLang => { try { return localStorage.getItem(LANG_KEY) === "hi" ? "hi" : "en"; } catch { return "en"; } };
export const setShowLang = (l: ShowLang) => {
  try { localStorage.setItem(LANG_KEY, l); } catch { /* storage off */ }
  window.dispatchEvent(new CustomEvent("scout:lang", { detail: l }));
};
/** Devanagari in what they said means they speak Hindi; otherwise show English. Pure, so tested. */
export const langOfSpeech = (said: string): ShowLang => (/[ऀ-ॿ]/.test(said) ? "hi" : "en");
