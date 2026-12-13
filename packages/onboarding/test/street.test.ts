import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { StreetReport } from "@scout/contracts";
import {
  areaOf,
  looksLikeAddress,
  buildStreetReport, tellStory,
  lookupStreetShop,
  parseLink,
  findListing,
  createReplayTools,
  createTregTools,
  customerPhrases,
  readAdRows,
  streetSearch,
  LinkError,
  type OnboardingFixture,
  type OnboardingTools,
} from "../src/index.js";

const fx: OnboardingFixture = JSON.parse(readFileSync(new URL("../fixtures/sample-business.json", import.meta.url), "utf8"));
const at = () => new Date("2026-12-05T10:00:00Z");

describe("areaOf / streetSearch", () => {
  it("takes the locality and city from an Indian address, dropping the door number, state and PIN", () => {
    expect(areaOf({ address: "12, 12th Main Rd, Indiranagar, Bengaluru, Karnataka 560038" })).toBe("Indiranagar, Bengaluru");
    expect(areaOf({ address: "Shop 4, Civil Lines, Bareilly, Uttar Pradesh 243001, India" })).toBe("Civil Lines, Bareilly");
    expect(areaOf({ city: "Jaipur" })).toBe("Jaipur");
    expect(streetSearch(fx.place)).toBe("Cafe in Indiranagar, Bengaluru");
  });
});

describe("customerPhrases", () => {
  it("counts a phrase once per review, pairs the words that carry meaning, and marks low-rated ones as complaints", () => {
    const phrases = customerPhrases(fx.reviews);
    const by = Object.fromEntries(phrases.map((p) => [p.phrase, p]));
    expect(by["filter coffee"]).toMatchObject({ reviews: 2, tone: "praise", meanRating: 5 });
    expect(by["service slow"]).toMatchObject({ reviews: 2, tone: "complaint", meanRating: 2 });
    // Words already inside a chosen pair are not listed again on their own.
    expect(by["coffee"]).toBeUndefined();
    // Every example is a real review's words.
    for (const p of phrases) expect(fx.reviews.some((r) => r.text.startsWith(p.example.replace(/…$/, "")))).toBe(true);
  });

  it("never turns one customer's words into a pattern", () => {
    expect(customerPhrases([{ text: "The kaju katli melts in the mouth", rating: 5 }])).toEqual([]);
  });

  it("drops filler, Hinglish included", () => {
    const phrases = customerPhrases([
      { text: "Bahut accha hai, fresh rusk milta hai", rating: 5 },
      { text: "Fresh rusk and good tea", rating: 5 },
    ]);
    expect(phrases[0]).toMatchObject({ phrase: "fresh rusk", reviews: 2 });
    expect(phrases.map((p) => p.phrase)).not.toContain("bahut accha");
  });
});

describe("tellStory", () => {
  it("drops the last beats rather than outgrow the speech route, and keeps the next step", () => {
    const beat = (n: number) => `Beat ${n} ${"x".repeat(150)}.`;
    const told = tellStory(3, [beat(1), beat(2), beat(3)], "Chaliye, reel banate hain.");
    expect(told.length).toBeLessThanOrEqual(400);
    expect(told).toContain("Beat 1");
    expect(told).not.toContain("Beat 2");
    expect(told.endsWith("Chaliye, reel banate hain.")).toBe(true);
  });
  it("says nothing when there is nothing to tell", () => {
    expect(tellStory(0, [], "Chaliye, reel banate hain.")).toBe("");
  });
});

describe("buildStreetReport (replay sample)", () => {
  it("reads the shop's street, its rivals, who advertises and its customers' words, and says only what it found", async () => {
    const report = await buildStreetReport({ query: "Masala & Co. Café, Indiranagar", tools: createReplayTools(fx), now: at });
    expect(() => StreetReport.parse(report)).not.toThrow();
    expect(report.mode).toBe("replay");
    expect(report.search).toBe("Cafe in Indiranagar, Bengaluru");
    expect(report.shop).toMatchObject({ title: "Masala & Co. Café", rank: 3, runsMetaAds: false });
    expect(report.rivals).toHaveLength(8);
    expect(report.rivals.map((r) => r.rank)).toEqual([1, 2, 4, 5, 6, 7, 8, 9]);
    expect(report.rivals.find((r) => r.title === "Brew & Bun")).toMatchObject({ runsMetaAds: true, adCount: 1 });
    expect(report.rivals.filter((r) => r.runsMetaAds !== undefined)).toHaveLength(5);

    const kinds = report.findings.map((f) => f.kind);
    expect(kinds).toEqual(expect.arrayContaining(["rank", "reviews", "ads", "voice", "complaint"]));
    const reviews = report.findings.find((f) => f.kind === "reviews")!;
    expect(reviews.text).toContain("1,280 Google reviews, above the sample median of 1,217.5 across 8 peers (index 105");
    // The analyst's line keeps the exact median; what Scout says out loud is a whole number of reviews.
    expect(reviews.spoken).toContain("beech ka aankda 1,218 hai");
    expect(reviews.spoken).not.toMatch(/\d\.5/);
    const ads = report.findings.find((f) => f.kind === "ads")!;
    expect(ads.text).toContain("2 of 5 checked peers had a name-matched Meta Ad Library result");
    const voice = report.findings.find((f) => f.kind === "voice")!;
    expect(voice.spoken).toContain('"filter coffee"');

    // The spoken story is built only from findings: every number in it appears in a finding or the rival count.
    const allowed = new Set(report.findings.flatMap((f) => f.spoken.match(/[\d.,]+\d/g) ?? []).concat(String(report.rivals.length)));
    for (const n of report.spoken.match(/[\d.,]+\d/g) ?? []) expect(allowed.has(n)).toBe(true);
    expect(report.spoken.startsWith("Maine Google Maps pe aapke ilaake ki ek udaan bhari, toh aap jaisi 8 dukaanein dikhin. Phir maine aapke graahakon ki suni:")).toBe(true);
    expect(report.spoken.endsWith('is hafte ki reel "filter coffee" se hi shuru karte hain!')).toBe(true);
    expect(report.spoken.length).toBeLessThanOrEqual(400);
    expect(report.cost).toEqual({ microUsd: 0, calls: 9 });
  });

  it("scopes the report without changing raw search rank or spending on unrelated peers", async () => {
    const base = createReplayTools(fx);
    const outside = { ...fx.place, title: "Other PIN", placeId: "outside", address: "Other road, 560099", rating: { value: 5, count: 99999 } };
    const wrongCategory = { ...fx.place, title: "Restaurant", placeId: "wrong", category: "Restaurant" };
    const unknown = { ...fx.street![0]!, title: "No rating", placeId: "no-rating", rating: undefined };
    const rows = [outside, wrongCategory, fx.place, unknown, ...fx.street!.filter(x => x.placeId !== fx.place.placeId)];
    const checked: string[] = [];
    const tools: OnboardingTools = { ...base, async mapsSearch(q) {
      const found = await base.mapsSearch(q);
      return q === "Cafe in Indiranagar, Bengaluru" ? { ...found, places: rows } : found;
    }, async adsSearch(name) { checked.push(name); if (name === fx.place.title) throw new Error("unavailable"); return { ads: [], costMicro: 0 }; } };
    const report = await buildStreetReport({ query: fx.place.title, tools, now: at });
    expect(report.shop.rank).toBe(3);
    expect(report.rivals.map(r => r.title)).not.toContain("Other PIN");
    expect(report.rivals.map(r => r.title)).not.toContain("Restaurant");
    expect(checked).not.toContain("Other PIN"); expect(checked).not.toContain("Restaurant");
    expect(report.notes.join(" ")).toContain("8/9 peers");
    expect(report.findings.find(x => x.kind === "ads")?.text).toContain("Shop: not verified");
    expect(report.findings.find(x => x.kind === "ads")?.text).not.toMatch(/cheap|runs none/i);
  });

  it("does not invent a benchmark when the cohort is sparse or the shop has no rating", async () => {
    const base = createReplayTools(fx);
    const own = { ...fx.place, rating: undefined };
    const tools: OnboardingTools = { ...base, async mapsSearch(q) {
      const found = await base.mapsSearch(q);
      return { ...found, places: q === "Cafe in Indiranagar, Bengaluru" ? [own, ...fx.street!.slice(0,2)] : [own] };
    } };
    const report = await buildStreetReport({ query: fx.place.title, tools, now: at, adsChecks: 0 });
    expect(report.findings.map(x => x.kind)).not.toContain("reviews");
    expect(report.findings.map(x => x.kind)).not.toContain("rating");
    expect(report.notes.join(" ")).toContain("2/2 peers");
  });

  it("round trips the lookup's Maps URL into the exact listing used by profile setup", async () => {
    const tools = createReplayTools(fx);
    const { shop } = await lookupStreetShop({ query: fx.place.title, tools });
    const link = parseLink(shop.mapsUrl!);
    expect(link.kind).toBe("maps");
    if (link.kind !== "maps") throw new Error("Expected Maps link");
    expect((await findListing(tools, link)).place).toEqual(fx.place);
  });

  it("finds the shop from a typed address, which names no shop", async () => {
    const base = createReplayTools(fx);
    const address = "12, 100 Feet Road, Indiranagar, Bengaluru 560038";
    const tools: OnboardingTools = { ...base, async mapsSearch(q) {
      const found = await base.mapsSearch(q);
      return q === address ? { ...found, places: [fx.place, ...fx.street!.slice(0, 2)] } : found;
    } };
    const { shop } = await lookupStreetShop({ query: address, tools });
    expect(shop.title).toBe(fx.place.title);
  });

  it("tells a shop name from an address", () => {
    expect(looksLikeAddress("12, MG Road, Bengaluru")).toBe(true);
    expect(looksLikeAddress("Ajanta Sweets, Station Road, Bareilly")).toBe(true);
    expect(looksLikeAddress("Shop 4, Lajpat Nagar 110024")).toBe(true);
    expect(looksLikeAddress("Ajanta Sweets, Bareilly")).toBe(false);
    expect(looksLikeAddress("Masala & Co. Café, Indiranagar")).toBe(false);
  });

  it("finds the shop from a Google Maps link", async () => {
    const report = await buildStreetReport({
      query: "https://www.google.com/maps/place/Masala+%26+Co.+Caf%C3%A9/@12.97,77.64,17z",
      tools: createReplayTools(fx),
      now: at,
    });
    expect(report.shop.title).toBe("Masala & Co. Café");
  });

  it("refuses a name Google Maps does not return, rather than reporting on the wrong shop", async () => {
    await expect(buildStreetReport({ query: "Some Other Bakery, Indiranagar", tools: createReplayTools(fx) })).rejects.toBeInstanceOf(LinkError);
  });

  it("refuses a website link: the street needs a Maps listing or a name", async () => {
    await expect(buildStreetReport({ query: "https://masalaandco.example/", tools: createReplayTools(fx) })).rejects.toThrow(/Google Maps link/);
  });

  it("still reports when ads cannot be checked or reviews cannot be read, and says so", async () => {
    const { adsSearch: _drop, ...noAds } = createReplayTools(fx);
    const tools: OnboardingTools = { ...noAds, async mapsReviews() { throw new Error("reviews down"); } };
    const report = await buildStreetReport({ query: "Masala & Co. Café", tools, now: at });
    expect(report.rivals.every((r) => r.runsMetaAds === undefined)).toBe(true);
    expect(report.phrases).toEqual([]);
    expect(report.findings.map((f) => f.kind)).not.toContain("ads");
    expect(report.notes.join(" ")).toMatch(/not checked/);
    expect(report.notes.join(" ")).toMatch(/reviews could not be read/);
  });

  it("only credits ads to a page whose name matches the listing", async () => {
    // A live-shaped double: the ad checks charge, so this run is not a replay and must not claim to be one.
    const tools: OnboardingTools = {
      ...createReplayTools(fx),
      mode: "live",
      async adsSearch() {
        return { ads: [{ pageName: "Brewing Supplies India" }, { pageName: "Kaapi Katte Café" }], costMicro: 1100 };
      },
    };
    const report = await buildStreetReport({ query: "Masala & Co. Café", tools, now: at, adsChecks: 2 });
    expect(report.rivals.find((r) => r.title === "Kaapi Katte Café")).toMatchObject({ runsMetaAds: true, adCount: 1 });
    expect(report.rivals.find((r) => r.title === "Brew & Bun")).toMatchObject({ runsMetaAds: false, adCount: 0 });
    expect(report.cost.microUsd).toBe(3 * 1100);
  });
});

describe("shop lookup deadline", () => {
  it("forwards cancellation to the real Maps fetch and does not start a pre-aborted call", async () => {
    let calls = 0;
    const fetchImpl = (async (_url: string, init: RequestInit) => {
      calls++;
      return new Promise<Response>((_resolve, reject) => {
        const signal = init.signal!;
        if (signal.aborted) reject(signal.reason);
        else signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      });
    }) as typeof fetch;
    const tools = createTregTools({ token: "test", fetchImpl });
    const controller = new AbortController();
    const pending = lookupStreetShop({ query: fx.place.title, tools, signal: controller.signal });
    await Promise.resolve();
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(calls).toBe(1);
    await expect(lookupStreetShop({ query: fx.place.title, tools, signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
    expect(calls).toBe(1);
  });
});

describe("Treg ads search", () => {
  it("sends the verified ads endpoint and reads advertiser names from nested rows", async () => {
    const seen: Array<{ url: string; body: unknown }> = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      seen.push({ url, body: JSON.parse(String(init.body)) });
      return new Response(JSON.stringify({ result: { data: { results: [[{ page_name: "Brew & Bun", ad_archive_id: "123" }], [{ snapshot: { page_name: "X" } }]] } } }), {
        status: 200,
        headers: { "x-treg-cost-micro": "1100" },
      });
    }) as unknown as typeof fetch;
    const tools = createTregTools({ token: "t", fetchImpl });
    const r = await tools.adsSearch!("Brew & Bun");
    expect(seen[0]!.url).toBe("https://treg.to/call/anyapi.facebook.ads_search");
    expect(seen[0]!.body).toEqual({ query: "Brew & Bun", country: "IN", adType: "all" });
    expect(r.ads).toEqual([{ pageName: "Brew & Bun", adUrl: "https://www.facebook.com/ads/library/?id=123" }]);
    expect(r.costMicro).toBe(1100);
  });

  it("ignores rows with no advertiser", () => {
    expect(readAdRows({ rows: [{ id: 1 }, { pageName: "A", id: 2 }] })).toEqual([{ pageName: "A", adUrl: "https://www.facebook.com/ads/library/?id=2" }]);
  });
});

describe("customer phrases are about the shop, quoted fairly", () => {
  it("drops the shop's own name and generic words, and quotes a low-star review for a complaint", async () => {
    const { customerPhrases } = await import("../src/street.js");
    const reviews = [
      { rating: 5, text: "Good food with good quality. Ajanta is the best." },
      { rating: 1, text: "Quality has gone down, customer service at Ajanta is rude." },
      { rating: 1, text: "Poor quality milk badam this time. Ajanta customer care never answered." },
      { rating: 1, text: "Quality bad." },
      { rating: 5, text: "Kaju katli is fresh. Loved it." },
      { rating: 5, text: "Their kaju katli is the best in town." },
    ];
    const out = customerPhrases(reviews, 6, "Ajanta Sweets");
    const names = out.map((p) => p.phrase);
    expect(names.some((n) => n.includes("ajanta"))).toBe(false);
    expect(names).not.toContain("customer");
    const q = out.find((p) => p.phrase === "quality")!;
    expect(q.tone).toBe("complaint");
    expect(q.example).toBe("Quality bad.");
    expect(names).toContain("kaju katli");
  });
});

describe("the open-web step (Firecrawl)", () => {
  it("streams a web step and adds the pages that name the shop to the report", async () => {
    const events: string[] = [];
    const f = (async (url: string) => {
      if (String(url).startsWith("https://api.firecrawl.dev/v2/search")) {
        return new Response(JSON.stringify({ success: true, data: { web: [
          { url: "https://www.zomato.com/bengaluru/masala-co", title: `${fx.place.title} - Zomato`, description: "4.3 ratings 1,204 reviews" },
          { url: "https://www.instagram.com/masalaco/", title: `${fx.place.title} (@masalaco)`, description: "2,100 followers" },
        ] } }));
      }
      return new Response("{}", { status: 404 });
    }) as unknown as typeof fetch;
    const r = await buildStreetReport({ query: fx.place.title, tools: createReplayTools(fx), now: at, firecrawlKey: "fc-test", fetchImpl: f, onProgress: (e) => events.push(`${e.step}:${e.state}`) });
    expect(events).toEqual(expect.arrayContaining(["web:start", "web:done"]));
    expect(r.web?.onListings).toEqual(["zomato.com"]);
    expect(r.web?.mentions.find((m) => m.site === "instagram.com")?.stat).toBe("2,100 followers");
    expect(StreetReport.parse(r).web?.source).toBe("Firecrawl");
  });
});

import { mergeWeb as mw } from "../src/street.js";
describe("web mentions", () => {
  it("keeps one entry per site and the count from any duplicate", () => {
    const m = (url: string, stat?: string) => ({ title: "t", url, site: new URL(url).hostname, kind: "listing" as const, ...(stat ? { stat } : {}) });
    const w = mw({ mentions: [m("https://swiggy.com/a"), m("https://swiggy.com/b", "4.3 (1.2k ratings)"), m("https://justdial.com/x")], onListings: [], onSocial: [] } as never, undefined);
    expect(w!.mentions.map((x) => x.site)).toEqual(["swiggy.com", "justdial.com"]);
    expect(w!.mentions[0]!.stat).toBe("4.3 (1.2k ratings)");
  });
});
