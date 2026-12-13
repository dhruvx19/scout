import { randomUUID } from "node:crypto";
import { StreetReport, type StreetFinding, type StreetProgress, type StreetPhrase, type StreetPlace } from "@scout/contracts";
import { LinkError, parseLink, resolveMapsShortLink } from "./links.js";
import { findListing, nameMatches } from "./profile.js";
import type { AdRow, OnboardingTools, PlaceRow, Review } from "./tools.js";
import { norm } from "./verify.js";
import { kindOfSite, webPresence, type WebPresence } from "./web-enrich.js";
import { tavilyShop } from "./tavily.js";
import { nearbyShops } from "./nearby.js";
import { distinctListings, localPeers, peerBenchmark, matchesListing, standing } from "./local-peers.js";
import { createStageLog, type StageAudit, type StagePolicy } from "./stages.js";

/**
 * The Gali Report: one shop against its street, for an owner who has never been shown it. Fixed rules compute every number and
 * every sentence from what the tools returned; no model is asked for a fact. That keeps it cheap (about $0.01 to $0.08 a shop),
 * fast, and safe to show to someone who has not signed in.
 */

export interface StreetReportOptions {
  /** A Google Maps link, or the shop's name and area as text. */
  query: string;
  tools: OnboardingTools;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  now?: () => Date;
  /** Rivals listed (default 10). */
  maxRivals?: number;
  /** Rivals, nearest first, checked for live Meta ads; each check is one paid call (default 5). */
  adsChecks?: number;
  maxReviews?: number;
  /** Live progress for the owner's screen: each step as it starts and ends, with what it found so far. */
  onProgress?: (e: Extract<StreetProgress, { type: "step" }>) => void;
  /** Firecrawl key: when set, the open web is searched for the shop and its own site is read, beside the Maps calls. */
  firecrawlKey?: string;
  /** Tavily key: real photos of the shop, what it sells and more pages about it, beside Firecrawl. */
  tavilyKey?: string;
  /** Count every shop mapped within 500 m (OpenStreetMap, free). On in live mode. */
  osm?: boolean;
  /** Ceiling for the whole run in micro-USD. Zero or less means no ceiling is configured. */
  maxMicroUsd?: number;
  /** The per-stage record for this run, after the audit. */
  onStages?: (audit: StageAudit) => void;
}

const placeKey = (p: Pick<PlaceRow, "placeId" | "cid" | "title">) => p.placeId ?? p.cid ?? norm(p.title);
const mapsUrlOf = (p: PlaceRow) =>
  p.placeId ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.title)}&query_place_id=${encodeURIComponent(p.placeId)}` : p.cid ? `https://maps.google.com/?cid=${p.cid}` : undefined;
const adsLibraryUrl = (name: string) =>
  `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=IN&q=${encodeURIComponent(name)}&search_type=keyword_unordered`;
const fmtInt = (n: number) => n.toLocaleString("en-IN");
/** For lines Scout says: a median of an even count can land on ".5", and nobody has half a review. */
const sayInt = (n: number) => Math.round(n).toLocaleString("en-IN");
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** The speech route's limit (MAX_SPEAK_CHARS): a longer line is refused and Scout loses its own voice. */
const STORY_MAX = 400;

/**
 * The report told aloud as a short story: Scout's flight over the street, what it noticed, one next step. A beat only
 * says what a finding says, so nothing is added for effect. Beats that do not fit are dropped from the back.
 */
export function tellStory(rivals: number, beats: string[], ending: string): string {
  if (!rivals && !beats.length) return "";
  const opening = !rivals
    ? "Maine Google Maps pe aapke ilaake ki ek udaan bhari."
    : `Maine Google Maps pe aapke ilaake ki ek udaan bhari, toh aap jaisi ${rivals === 1 ? "ek aur dukaan dikhi" : `${rivals} dukaanein dikhin`}.`;
  const middle = beats.slice(0, 3);
  const told = () => [opening, ...middle, ending].join(" ");
  while (told().length > STORY_MAX && middle.length) middle.pop();
  return told();
}

/**
 * The area to search, from a listing's address: the last two parts before the state and PIN, e.g.
 * "12, 12th Main Rd, Indiranagar, Bengaluru, Karnataka 560038" -> "Indiranagar, Bengaluru". Falls back to the city.
 */
export function areaOf(place: Pick<PlaceRow, "address" | "city">): string | undefined {
  const parts = (place.address ?? "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .filter((p) => !/\b\d{6}\b/.test(p) && !/^india$/i.test(p) && !/^\d+[a-z]?$/i.test(p));
  const tail = parts.slice(-2).filter((p) => !/^(no\.?|shop|plot|#)\s*\d/i.test(p));
  if (tail.length) return tail.join(", ");
  return place.city;
}

/** The Google Maps search that shows the shop's street: its category in its area. */
export function streetSearch(place: PlaceRow): string {
  const what = place.category ?? "Shops";
  const where = areaOf(place);
  return where ? `${what} in ${where}` : what;
}

/* ------------------------------------------------------------ customers' words */

const STOP = new Set(
  `a an the and or but if so to of in on at by for with from as is are was were be been being it its this that these those i me my we our you your he she they them
   their his her there here very really just also too much more most many some any all no not only than then when what which who how why can could will would should
   shall may might must do does did done have has had get got go went come came one two three time times day days visit visited place shop store
   good nice great best awesome excellent amazing superb wonderful fantastic perfect lovely love loved like liked ok okay fine well
   hai hain ka ki ke ko se me mein bhi aur ya par pe tha thi the toh to bahut bohot accha acha achha bhot ek kuch nahi nhi na jo yeh ye woh wo
   staff people guys sir mam customer customers owner food items item thing things`
    .split(/\s+/)
    .filter(Boolean),
);
/** A phrase must come from at least this many different reviews: one customer's words are an anecdote. */
const MIN_REVIEWS_FOR_PHRASE = 2;

const tokens = (text: string) => norm(text).split(" ").filter((t) => t.length > 1 && !/^\d+$/.test(t));

/**
 * Phrases the shop's customers keep using, counted once per review. Two-word phrases first (they say what, "filter coffee"),
 * then single words not already inside a chosen pair. A phrase whose reviews average 2.5 stars or less is a complaint.
 */
export function customerPhrases(reviews: readonly Review[], limit = 6, shopName?: string): StreetPhrase[] {
  // The shop's own name is not something customers "say about" it: "Ajanta" in Ajanta Sweets' reviews is noise.
  const own = new Set(shopName ? tokens(shopName) : []);
  type Tally = { reviews: number[] };
  const pairs = new Map<string, Tally>();
  const words = new Map<string, Tally>();
  reviews.forEach((r, i) => {
    const seenPairs = new Set<string>();
    const seenWords = new Set<string>();
    // Within a sentence, filler words are dropped and the words that carry meaning are paired: "the service was very slow" -> "service slow".
    for (const sentence of r.text.split(/[.!?\n]+/)) {
      const t = tokens(sentence).filter((w) => !STOP.has(w) && !own.has(w));
      t.forEach((a, k) => {
        if (a.length >= 4) seenWords.add(a);
        const b = t[k + 1];
        if (b) seenPairs.add(`${a} ${b}`);
      });
    }
    for (const p of seenPairs) (pairs.get(p) ?? pairs.set(p, { reviews: [] }).get(p)!).reviews.push(i);
    for (const w of seenWords) (words.get(w) ?? words.set(w, { reviews: [] }).get(w)!).reviews.push(i);
  });

  const rank = (m: Map<string, Tally>, min: number) =>
    [...m.entries()].filter(([, v]) => v.reviews.length >= min).sort((x, y) => y[1].reviews.length - x[1].reviews.length || x[0].localeCompare(y[0]));

  const chosen: Array<[string, Tally]> = [];
  for (const entry of rank(pairs, MIN_REVIEWS_FOR_PHRASE)) {
    if (chosen.length >= limit) break;
    chosen.push(entry);
  }
  const inPairs = new Set(chosen.flatMap(([p]) => p.split(" ")));
  for (const entry of rank(words, MIN_REVIEWS_FOR_PHRASE)) {
    if (chosen.length >= limit) break;
    if (!inPairs.has(entry[0])) chosen.push(entry);
  }

  return chosen
    .map(([phrase, { reviews: idx }]): StreetPhrase => {
      const rated = idx.map((i) => reviews[i]!.rating).filter((x): x is number => typeof x === "number");
      const meanRating = rated.length ? Math.round((rated.reduce((s, x) => s + x, 0) / rated.length) * 10) / 10 : undefined;
      const tone = meanRating === undefined ? "neutral" : meanRating <= 2.5 ? "complaint" : meanRating >= 4 ? "praise" : "neutral";
      // The example must agree with the tone: a complaint quotes a low-star review, praise a high-star one. The shortest
      // such review reads best out loud.
      const fits = (i: number) => { const r = reviews[i]!.rating; return r === undefined || tone === "neutral" || (tone === "complaint" ? r <= 2 : r >= 4); };
      const pool = idx.filter(fits).length ? idx.filter(fits) : idx;
      const example = pool.map((i) => reviews[i]!.text).sort((a, b) => a.length - b.length)[0]!;
      return { phrase, reviews: idx.length, ...(meanRating !== undefined ? { meanRating } : {}), tone, example: clip(example, 160) };
    })
    // More reviews first; at a tie a pair beats a single word, because it says what ("filter coffee", not "coffee").
    .sort((a, b) => b.reviews - a.reviews || b.phrase.split(" ").length - a.phrase.split(" ").length || a.phrase.localeCompare(b.phrase));
}

/* ------------------------------------------------------------ locating the shop */

/** A street address rather than a shop name: a PIN code, a house number first, or a road word with a comma. */
export function looksLikeAddress(q: string): boolean {
  return /\b\d{6}\b/.test(q) || /^\s*(?:no\.?\s*)?\d+[\w/-]*\s*,/i.test(q) ||
    (q.includes(",") && /\b(road|rd|marg|nagar|street|st|gali|lane|sector|colony|bazaar|bazar|chowk|cross|main|layout|phase)\b/i.test(q));
}

/**
 * One retry for a provider call that failed for a passing reason (a timeout, a 5xx, a dropped connection). An abort
 * or an answer about the owner's input is final. Live demos fail on the one blip that a second try would have survived.
 */
export async function once<T>(call: () => Promise<T>, signal?: AbortSignal, waitMs = 700): Promise<T> {
  try {
    return await call();
  } catch (e) {
    if (signal?.aborted || e instanceof LinkError || (e as { name?: string })?.name === "AbortError") throw e;
    await new Promise((r) => setTimeout(r, waitMs));
    if (signal?.aborted) throw e;
    return call();
  }
}

async function locateShop(o: StreetReportOptions, spend: (r: { costMicro: number }) => void): Promise<{ shop: PlaceRow; viaText: boolean }> {
  const q = o.query.trim();
  const looksLikeLink = /^(https?:\/\/|www\.|maps\.app\.goo\.gl|goo\.gl\/maps|(maps\.)?google\.)/i.test(q);
  if (looksLikeLink) {
    let link = parseLink(q);
    if (link.kind === "maps" && link.short) link = parseLink(await resolveMapsShortLink(link.url, o.fetchImpl, 8000, o.signal));
    if (link.kind !== "maps") throw new LinkError("Paste the shop's Google Maps link, or type its name and area.");
    if (link.short) throw new LinkError("Could not read that Google Maps link.");
    const { place, found } = await findListing(o.tools, link, o.signal);
    spend(found);
    return { shop: place, viaText: false };
  }
  const found = await once(() => o.tools.mapsSearch(q, o.signal), o.signal);
  spend(found);
  const name = q.split(",")[0]!.trim();
  // A typed address ("12, MG Road, Indiranagar, Bengaluru 560038") names no shop: Google Maps' own first result for
  // the address is the listing at it, exactly as if the owner had pasted that listing's link.
  const hit = found.places.find((p) => nameMatches(name, p.title)) ?? (looksLikeAddress(q) ? found.places[0] : undefined);
  if (!hit) {
    // A copy of Scout without its Maps key answers from a recording: blaming the owner's spelling would be untrue.
    if (o.tools.mode === "replay") {
      const samples = found.places.slice(0, 3).map((p) => p.title).join(", ");
      throw new LinkError(
        `This copy of Scout is running without its live Google Maps key, so it can only show recorded sample shops${samples ? ` (${clip(samples, 120)})` : ""}. Your shop will work once the server's keys are on.`,
      );
    }
    throw new LinkError(
      found.places.length
        ? `Google Maps did not return a shop named "${clip(name, 60)}". Add its area, or paste its Google Maps link.`
        : "Google Maps found nothing for that. Add the area and city, type the full address, or paste the shop's Google Maps link.",
    );
  }
  return { shop: hit, viaText: true };
}

/* ------------------------------------------------------------ the report */

const toStreetPlace = (p: PlaceRow, rank?: number): StreetPlace => ({
  title: p.title,
  ...(p.category ? { category: p.category } : {}),
  ...(p.address ? { address: p.address } : {}),
  ...(p.rating ? { rating: p.rating } : {}),
  ...(rank ? { rank } : {}),
  ...(mapsUrlOf(p) ? { mapsUrl: mapsUrlOf(p) } : {}),
  ...(validLatLng(p) ? { lat: p.lat, lng: p.lng } : {}),
});
const validLatLng = (p: PlaceRow): p is PlaceRow & { lat: number; lng: number } =>
  typeof p.lat === "number" && typeof p.lng === "number" && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180 && !(p.lat === 0 && p.lng === 0);

/** An advertiser is this business only if its page name matches the listing's name (an ad search by name also finds other pages). */
const adsFor = (title: string, ads: readonly AdRow[]) => ads.filter((a) => norm(title) === norm(a.pageName));

/** Identity only: no reviews, rivals, ads or model calls before the owner confirms. */
export async function lookupStreetShop(o: Pick<StreetReportOptions, "query" | "tools" | "fetchImpl" | "signal">) {
  const { shop } = await locateShop(o, () => {});
  return { mode: o.tools.mode, shop: toStreetPlace(shop) };
}

export async function buildStreetReport(o: StreetReportOptions): Promise<StreetReport> {
  const now = o.now ?? (() => new Date());
  const maxRivals = o.maxRivals ?? 10;
  const adsChecks = o.adsChecks ?? 5;
  let microUsd = 0;
  let calls = 0;
  const spend = (r: { costMicro: number }) => {
    microUsd += r.costMicro;
    calls += 1;
  };
  const notes: string[] = [];
  const t0 = Date.now();
  const adsAllowed = Boolean(o.tools.adsSearch) && adsChecks > 0;
  const policy: StagePolicy = { mode: o.tools.mode, web: false, ads: adsAllowed, osm: Boolean(o.osm), maxMicroUsd: o.maxMicroUsd ?? 0 };
  const stages = createStageLog(policy);
  const providerCalls = (n: number) => (o.tools.mode === "live" ? n : 0);
  const emit = (e: Omit<Extract<StreetProgress, { type: "step" }>, "type" | "at">) => {
    try { o.onProgress?.({ type: "step", at: Date.now() - t0, ...e }); } catch { /* a slow or closed screen never stops the report */ }
  };

  emit({ step: "locate", state: "start", detail: "Finding the shop on Google Maps" });
  const beforeLocate = { microUsd, calls };
  const { shop } = await locateShop(o, spend);
  stages.record({ stage: "locate", outcome: "ran", calls: providerCalls(calls - beforeLocate.calls), microUsd: microUsd - beforeLocate.microUsd, found: 1 });
  const search = streetSearch(shop);
  emit({ step: "locate", state: "done", detail: shop.address ?? shop.title, shop: toStreetPlace(shop) });
  emit({ step: "street", state: "start", detail: `Searching Google Maps for "${search}"` });
  emit({ step: "reviews", state: "start", detail: "Reading recent customer reviews" });

  // The street and the shop's reviews do not depend on each other.
  const ref = shop.placeId ?? shop.cid ?? shop.title;
  // The open web, in parallel with the Maps calls: listing pages, social profiles, news, the shop's own site.
  // The open web, in parallel with the Maps calls: Firecrawl (listing apps, social, news, the shop's own site) and
  // Tavily (real photos, what it sells, more pages). Either is enough; both are merged.
  const readsWeb = !!(o.firecrawlKey || o.tavilyKey);
  let webFailed = false;
  policy.web = readsWeb;
  if (readsWeb) emit({ step: "web", state: "start", detail: `Searching the web for "${shop.title}"` });
  const webP: Promise<StreetReport["web"]> = readsWeb
    ? Promise.all([
        webPresence({ key: o.firecrawlKey, shopName: shop.title, area: areaOf(shop), website: shop.website, fetchImpl: o.fetchImpl, signal: o.signal }),
        tavilyShop({ key: o.tavilyKey, shopName: shop.title, area: areaOf(shop), fetchImpl: o.fetchImpl, signal: o.signal }),
      ]).then(([fc, tv]) => {
        // A service that did not answer is not a shop that is not on the web: say which one happened.
        webFailed = Boolean(fc?.failed || tv?.failed);
        const w = mergeWeb(fc, tv);
        emit(w
          ? { step: "web", state: "done", detail: [`${w.mentions.length} pages name the shop`, w.photos?.length ? `${w.photos.length} real photos` : "", w.products?.length ? `${w.products.length} products listed` : ""].filter(Boolean).join(", "), sites: w.mentions.map((m) => m.site) }
          : webFailed
            ? { step: "web", state: "skip", detail: "The web could not be read this time" }
            : { step: "web", state: "skip", detail: "Nothing on the web named this shop" });
        return w;
      })
    : Promise.resolve(undefined);
  const nearbyP = o.osm && typeof shop.lat === "number" && typeof shop.lng === "number"
    ? nearbyShops({ lat: shop.lat, lng: shop.lng, fetchImpl: o.fetchImpl, signal: o.signal }).catch(() => undefined)
    : Promise.resolve(undefined);
  const streetP = once(() => o.tools.mapsSearch(search), o.signal).then((r) => {
    emit({ step: "street", state: "done", detail: `${r.places.length} listings for "${search}"`, places: r.places.slice(0, 12).map((p) => toStreetPlace(p)) });
    return r;
  });
  const reviewsP = o.tools.mapsReviews(ref, o.maxReviews ?? 40).then((r) => {
    emit({ step: "reviews", state: "done", detail: `${r.reviews.length} reviews read`, phrases: customerPhrases(r.reviews, 4, shop.title).map((p) => p.phrase) });
    return r;
  }, (e: unknown) => {
    emit({ step: "reviews", state: "skip", detail: "Reviews could not be read this time" });
    throw e;
  });
  const [streetR0, reviewsR] = await Promise.allSettled([streetP, reviewsP]);
  // The shop is already found: a failed street search costs the comparison, not the whole answer.
  const streetFailed = streetR0.status === "rejected";
  if (streetFailed) {
    if (o.signal?.aborted) throw streetR0.reason;
    emit({ step: "street", state: "skip", detail: "The street could not be read this time" });
    notes.push("The shops around could not be read this time, so there is no comparison with them.");
  }
  const streetR = { value: streetR0.status === "fulfilled" ? streetR0.value : { places: [] as PlaceRow[], costMicro: 0 } };
  spend(streetR.value);
  const listings = streetR.value.places.length;
  stages.record({ stage: "street", outcome: streetFailed ? "skipped" : listings > 0 ? "ran" : "short", ...(streetFailed ? { reason: "the street search failed twice" } : listings > 0 ? {} : { reason: "Google Maps returned no listings for the street search" }), calls: providerCalls(streetFailed ? 2 : 1), microUsd: streetR.value.costMicro, found: listings });
  let reviews: Review[] = [];
  if (reviewsR.status === "fulfilled") {
    spend(reviewsR.value);
    reviews = reviewsR.value.reviews;
    stages.record({ stage: "reviews", outcome: reviews.length > 0 ? "ran" : "short", ...(reviews.length > 0 ? {} : { reason: "the reviews call returned no reviews" }), calls: providerCalls(1), microUsd: reviewsR.value.costMicro, found: reviews.length });
  } else {
    stages.record({ stage: "reviews", outcome: "skipped", reason: "the reviews call failed", calls: providerCalls(1), microUsd: 0, found: 0 });
    notes.push("The shop's reviews could not be read this time, so there are no customer phrases.");
  }

  const street = distinctListings(streetR.value.places);
  const shopRank = street.find(row => matchesListing(row, shop))?.rank;
  const cohort = localPeers(shop, street, maxRivals);
  const rivalsRaw = cohort.peers;
  notes.push(cohort.scope && shop.category
    ? `Peer sample: ${rivalsRaw.length} of ${cohort.eligible} eligible returned listings, ${cohort.categoryMatch === "related" ? `in categories related to "${shop.category}" (the exact label had too few peers)` : `matching primary category "${shop.category}"`} and ${cohort.scope}. Not a census, market share or customer catchment.`
    : "Peer benchmark unavailable: listing needs a stable ID, primary category, and PIN or city with valid coordinates.");
  // A name match is not proof of outlet-level ad targeting. Skip ambiguous names.
  const nameCounts = new Map<string, number>();
  for (const { p } of street) nameCounts.set(norm(p.title), (nameCounts.get(norm(p.title)) ?? 0) + 1);
  const adState = new Map<string, { runs: boolean; count: number }>();
  if (adsAllowed) {
    const toCheck = [shop, ...rivalsRaw.slice(0, adsChecks).map(({ p }) => p)].filter(p => (nameCounts.get(norm(p.title)) ?? 0) <= 1);
    emit({ step: "ads", state: "start", detail: `Checking the Meta Ad Library for ${toCheck.length} names`, checking: toCheck.map((p) => p.title) });
    const results = await Promise.allSettled(toCheck.map((p) => o.tools.adsSearch!(p.title)));
    results.forEach((r, i) => {
      if (r.status !== "fulfilled") return;
      spend(r.value);
      const mine = adsFor(toCheck[i]!.title, r.value.ads);
      adState.set(placeKey(toCheck[i]!), { runs: mine.length > 0, count: mine.length });
    });
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    stages.record({ stage: "ads", outcome: fulfilled.length === toCheck.length ? "ran" : "short", ...(fulfilled.length === toCheck.length ? {} : { reason: `${toCheck.length - fulfilled.length} of ${toCheck.length} ad checks failed` }), calls: providerCalls(fulfilled.length), microUsd: fulfilled.reduce((n, r) => n + (r.status === "fulfilled" ? r.value.costMicro : 0), 0), found: adState.size });
    const checked = adState.size - (adState.has(placeKey(shop)) ? 1 : 0);
    emit({ step: "ads", state: "done", detail: `${[...adState.values()].filter((a) => a.runs).length} of ${adState.size} names run Meta ads` });
    notes.push(`Meta Ad Library name searches succeeded for ${checked} of ${rivalsRaw.length} sampled peers; ambiguous or failed checks are unknown. A matching page does not prove outlet targeting or local ad cost.`);
  } else {
    emit({ step: "ads", state: "skip", detail: "Ads were not checked in this run" });
    notes.push("Meta ads were not checked in this run.");
    stages.record({ stage: "ads", outcome: "skipped", reason: "ad checks are off in this run", calls: 0, microUsd: 0, found: 0 });
  }
  const withAds = (p: PlaceRow, rank?: number): StreetPlace => {
    const a = adState.get(placeKey(p));
    return { ...toStreetPlace(p, rank), ...(a ? { runsMetaAds: a.runs, adCount: a.count, adsUrl: adsLibraryUrl(p.title) } : {}) };
  };
  const shopOut = withAds(shop, shopRank);
  const rivals = rivalsRaw.map(({ p, rank }) => withAds(p, rank));
  notes.push(`"Rank" is the order of one Google Maps search ("${search}") as the provider saw it, not a guarantee of what every customer sees. Positions are original returned order; duplicate listings are excluded from the peer sample.`);

  const phrases = customerPhrases(reviews, 6, shop.title);
  const web = await webP.catch(() => undefined);
  const osmNearby = await nearbyP;
  if (readsWeb && !web) {
    notes.push(webFailed
      ? "The open web could not be read this time (the search service did not answer), so this report does not say whether the shop appears online."
      : "The open web was searched and no page named this shop.");
  }
  if (readsWeb) {
    const pages = web?.mentions.length ?? 0;
    stages.record({
      stage: "web",
      outcome: pages > 0 ? "ran" : webFailed ? "skipped" : "short",
      ...(pages > 0 ? {} : { reason: webFailed ? "the web search service did not answer" : "the web was searched and no page named the shop" }),
      calls: 0,
      microUsd: 0,
      found: pages,
    });
  } else {
    stages.record({ stage: "web", outcome: "skipped", reason: "no Firecrawl or Tavily key is configured", calls: 0, microUsd: 0, found: 0 });
  }
  const nearbyTotal = osmNearby?.total ?? 0;
  stages.record({ stage: "osm", outcome: "ran", ...(nearbyTotal > 0 ? {} : { reason: "OpenStreetMap listed no other shops within 500 m" }), calls: 0, microUsd: 0, found: nearbyTotal });
  const audit = stages.finish();
  o.onStages?.(audit);
  const findings: StreetFinding[] = [];
  const beats: Partial<Record<StreetFinding["kind"], string>> = {}; // each finding, as a line of the story
  const shopLink = shopOut.mapsUrl ? [{ label: `${shop.title} on Google Maps`, url: shopOut.mapsUrl }] : [{ label: `${shop.title} on Google Maps` }];
  const searchLink = { label: `Google Maps: ${search}`, url: `https://www.google.com/maps/search/${encodeURIComponent(search)}` };

  // 1. Where the shop shows up.
  if (shopRank) {
    beats.rank = shopRank <= 3
      ? `Search mein aap ${shopRank} number pe aate hain, yeh jagah bachani hai.`
      : `Search mein aap ${shopRank} number pe hain, aapse pehle ${shopRank - 1} dukaanein dikhti hain.`;
    findings.push({
      kind: "rank",
      text: `${shop.title} is #${shopRank} of ${streetR.value.places.length} returned Google Maps results for "${search}".`,
      spoken: shopRank <= 3
        ? `Google Maps pe "${search}" search karo toh aap ${shopRank} number pe aate ho. Achhi jagah hai, isko bachana hai.`
        : `Google Maps pe "${search}" search karo toh aap ${shopRank} number pe aate ho. Upar ${shopRank - 1} dukaanein hain.`,
      evidence: [searchLink],
    });
  } else if ((shop.placeId || shop.cid) && streetR.value.places.length) {
    beats.rank = "Bas, is search mein mujhe aapki dukaan pakki tarah nahi mili.";
    findings.push({
      kind: "rank",
      text: `No exact listing ID match for ${shop.title} in the ${streetR.value.places.length} returned Google Maps results for "${search}".`,
      spoken: `Is search mein aapki dukaan ka exact listing ID nahi mila.`,
      evidence: [searchLink],
    });
  }

  // Comparable sample, not the most famous outlier or unknown values treated as zero.
  const benchmark = peerBenchmark(rivals);
  const count = shop.rating && Number.isSafeInteger(shop.rating.count) && shop.rating.count >= 0 ? shop.rating.count : undefined;
  const countMedian = benchmark.reviewMedian;
  const ratingMedian = benchmark.ratingMedian;
  const peerEvidence = [searchLink, ...rivals.filter(p => p.rating).flatMap(p => p.mapsUrl ? [{ label: p.title, url: p.mapsUrl }] : [])];
  notes.push(`Review count available for ${benchmark.countCoverage}/${rivals.length} peers; star ratings with reviews for ${benchmark.ratingCoverage}/${rivals.length}. At least 3 valid peers per metric; missing is not zero. This measures listing visibility and reputation, not sales.`);
  if (count !== undefined && countMedian !== undefined) {
    const position = count > countMedian ? "above" : count < countMedian ? "below" : "equal to";
    const st = standing(count, rivals.flatMap(p => p.rating && Number.isSafeInteger(p.rating.count) && p.rating.count >= 0 ? [p.rating.count] : []));
    const where = st ? ` More than ${st.beats} of ${st.of} peers${st.toMedian ? `; ${fmtInt(st.toMedian)} more reviews would reach the median` : ""}.` : "";
    const index = countMedian > 0 ? ` (index ${(count / countMedian * 100).toFixed(0)}; peer median = 100)` : "";
    beats.reviews = `Google pe aapke ${fmtInt(count)} reviews hain, aur baaki dukaanon ka beech ka aankda ${sayInt(countMedian)} hai${count > countMedian ? ". Aap aage hain!" : count < countMedian ? ". Thoda aur chalna hai." : ", yaani barabari."}`;
    findings.push({
      kind: "reviews",
      text: `${shop.title} has ${fmtInt(count)} Google reviews, ${position} the sample median of ${fmtInt(countMedian)} across ${benchmark.countCoverage} peers${index}.${where}`,
      spoken: `Aapke ${fmtInt(count)} Google reviews hain. ${benchmark.countCoverage} milti-julti dukaanon ka beech ka aankda ${sayInt(countMedian)} hai.`,
      evidence: [...shopLink, ...peerEvidence],
    });
  }
  if (shop.rating && count !== undefined && count > 0 && shop.rating.value >= 1 && shop.rating.value <= 5 && ratingMedian !== undefined) {
    beats.rating = `Aapki rating ${shop.rating.value.toFixed(1)} hai, aur aas-paas ka beech ka aankda ${ratingMedian.toFixed(1)}.`;
    findings.push({
      kind: "rating",
      text: `Rated ${shop.rating.value.toFixed(1)}; sample median ${ratingMedian.toFixed(1)} across ${benchmark.ratingCoverage} peers with reviews.`,
      spoken: `Aapki rating ${shop.rating.value.toFixed(1)} hai. Milti-julti dukaanon ka beech ka aankda ${ratingMedian.toFixed(1)} hai.`,
      evidence: [...shopLink, ...peerEvidence],
    });
  }

  // 4. Who on the street pays for attention.
  const checkedRivals = rivals.filter((r) => r.runsMetaAds !== undefined);
  if (checkedRivals.length) {
    const advertisers = checkedRivals.filter((r) => r.runsMetaAds);
    const shopAds = shopOut.runsMetaAds;
    beats.ads = `Maine ${checkedRivals.length} dukaanon ke naam Meta ke ads mein bhi dhoondhe: ${advertisers.length ? `${advertisers.length} ke naam se ad mila.` : "kisi ka ad nahi mila."}`;
    findings.push({
      kind: "ads",
      text: `${advertisers.length} of ${checkedRivals.length} checked peers had a name-matched Meta Ad Library result${advertisers.length ? ` (${advertisers.map(a => a.title).join(", ")})` : ""}. Shop: ${shopAds === undefined ? "not verified" : shopAds ? "name match found" : "no name match found"}. This does not establish local spend or reach cost.`,
      spoken: `${checkedRivals.length} dukaanon ke naam check kiye. ${advertisers.length} ke naam se ads mile. Isse ad ka kharcha pata nahi chalta.`,
      evidence: (advertisers.length ? advertisers : checkedRivals).slice(0, 5).map((r) => ({ label: `${r.title} in the Meta Ad Library`, ...(r.adsUrl ? { url: r.adsUrl } : {}) })),
    });
  }

  // 5. The customers' own words: the strongest praise is the hook; the strongest complaint is the thing to fix first.
  const withText = reviews.length;
  const praise = phrases.find((p) => p.tone === "praise") ?? phrases.find((p) => p.tone === "neutral");
  if (praise) {
    beats.voice = `Phir maine aapke graahakon ki suni: ${withText} mein se ${praise.reviews} reviews mein ek hi baat, "${praise.phrase}".`;
    findings.push({
      kind: "voice",
      text: `Customers say "${praise.phrase}" in ${praise.reviews} of ${withText} recent reviews. That is the reel's hook, in their words.`,
      spoken: `Aapke ${withText} reviews mein se ${praise.reviews} mein log "${praise.phrase}" bolte hain. Reel isi se shuru karenge.`,
      evidence: [{ label: `Review: "${clip(praise.example, 90)}"`, ...(shopOut.mapsUrl ? { url: shopOut.mapsUrl } : {}) }],
    });
  }
  const complaint = phrases.find((p) => p.tone === "complaint");
  if (complaint) {
    beats.complaint = `Haan, ek kaanta bhi hai: ${complaint.reviews} reviews mein "${complaint.phrase}" ki shikayat.`;
    findings.push({
      kind: "complaint",
      text: `"${complaint.phrase}" comes up in ${complaint.reviews} reviews averaging ${complaint.meanRating?.toFixed(1)} stars. Worth fixing before paying for reach.`,
      spoken: `${complaint.reviews} reviews mein "${complaint.phrase}" ki shikayat hai. Ad se pehle isko theek karna behtar hoga.`,
      evidence: [{ label: `Review: "${clip(complaint.example, 90)}"`, ...(shopOut.mapsUrl ? { url: shopOut.mapsUrl } : {}) }],
    });
  }

  const order: StreetFinding["kind"][] = ["voice", "ads", "rank", "reviews", "complaint", "rating"];
  const told = order.flatMap((kind) => beats[kind] ?? []);
  const ending = praise
    ? `Toh chaliye, is hafte ki reel "${praise.phrase}" se hi shuru karte hain!`
    : complaint ? "Toh pehle yeh kaanta nikaalte hain, phir reel." : "Chaliye, ab is hafte ki reel banate hain.";
  const spoken = tellStory(rivalsRaw.length, told, ending);

  return StreetReport.parse({
    id: `gr_${randomUUID().slice(0, 12)}`,
    mode: o.tools.mode,
    generatedAt: now().toISOString(),
    search,
    shop: shopOut,
    rivals,
    phrases,
    findings,
    spoken,
    reviewsRead: withText,
    ...(web ? { web } : {}),
    ...(osmNearby && (osmNearby.total > 0 || osmNearby.drivers?.length) ? { nearby: osmNearby } : {}),
    cost: { microUsd, calls },
    notes,
  });
}

/** Firecrawl's pages and Tavily's photos, products and pages, as one "on the web" block. Pure, so tested. */
export function mergeWeb(fc: WebPresence | undefined, tv: Awaited<ReturnType<typeof tavilyShop>>): StreetReport["web"] {
  // A failed read contributes nothing: it must not turn into an empty "we found nothing" block.
  if (fc?.failed) fc = undefined;
  if (tv?.failed) tv = undefined;
  if (!fc && !tv) return undefined;
  // one entry per site: a shop's Swiggy or Justdial page often comes back twice under different URLs. A count
  // ("6,312 followers") found on any of them is kept.
  const mentions: NonNullable<StreetReport["web"]>["mentions"] = [];
  for (const m of fc?.mentions ?? []) {
    const seen = mentions.find((x) => x.site === m.site);
    if (!seen) mentions.push({ ...m });
    else if (!seen.stat && m.stat) seen.stat = m.stat;
  }
  for (const p of tv?.pages ?? []) {
    let site = "";
    try { site = new URL(p.url).hostname.replace(/^www\./, ""); } catch { continue; }
    if (mentions.some((m) => m.url === p.url) || mentions.filter((m) => m.site === site).length >= 1) continue;
    mentions.push({ title: p.title, url: p.url, ...(p.snippet ? { snippet: p.snippet } : {}), site, kind: kindOfSite(p.url, fc?.site ? new URL(fc.site.url).hostname.replace(/^www\./, "") : undefined) });
  }
  const by = (k: string) => [...new Set(mentions.filter((m) => m.kind === k).map((m) => m.site))];
  return {
    mentions: mentions.slice(0, 10),
    ...(fc?.site ? { site: fc.site } : {}),
    onListings: by("listing"),
    onSocial: by("social"),
    source: [fc ? "Firecrawl" : "", tv ? "Tavily" : ""].filter(Boolean).join(" + "),
    ...(tv?.photos.length ? { photos: tv.photos.map(({ url, caption, source }) => ({ url, source, ...(caption ? { caption } : {}) })) } : {}),
    ...(tv?.products.length ? { products: tv.products } : {}),
    ...(tv?.menu.length ? { menu: tv.menu } : {}),
  };
}
