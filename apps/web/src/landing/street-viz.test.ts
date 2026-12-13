import { describe, expect, it } from "vitest";
import { applyStep, barWidth, distanceLabel, doneFraction, emptyProgress, offsetMetres, plotScale, reviewBars, reviewStanding, shortCount } from "./street-viz";
import { readNdjson } from "../lib/api";

describe("live street progress", () => {
  it("folds streamed steps into what the owner sees", () => {
    let p = emptyProgress();
    p = applyStep(p, { type: "step", step: "locate", state: "start" });
    expect(p.steps[0]!.state).toBe("running");
    p = applyStep(p, { type: "step", step: "locate", state: "done", at: 2600, shop: { title: "Ajanta Sweets" } });
    p = applyStep(p, { type: "step", step: "ads", state: "skip", detail: "Ads were not checked" });
    expect(p.shop?.title).toBe("Ajanta Sweets");
    expect(p.steps[0]).toMatchObject({ state: "done", at: 2600 });
    expect(doneFraction(p)).toBe(0.5);
  });

  it("reads NDJSON split across chunks", async () => {
    const enc = new TextEncoder();
    const parts = ['{"a":1}\n{"b"', ':2}\n', '{"c":3}'];
    const body = new ReadableStream<Uint8Array>({ start(c) { parts.forEach((x) => c.enqueue(enc.encode(x))); c.close(); } });
    const got: unknown[] = [];
    await readNdjson(body, (v) => got.push(v));
    expect(got).toEqual([{ a: 1 }, { b: 2 }, { c: 3 }]);
  });

  it("reads server-sent events too (the stream's format on Vercel)", async () => {
    const enc = new TextEncoder();
    const parts = ['data: {"a":1}\n\n: ping\n\ndata: {"b"', ':2}\n\n', 'data: {"c":3}'];
    const body = new ReadableStream<Uint8Array>({ start(c) { parts.forEach((x) => c.enqueue(enc.encode(x))); c.close(); } });
    const got: unknown[] = [];
    await readNdjson(body, (v) => got.push(v));
    expect(got).toEqual([{ a: 1 }, { b: 2 }, { c: 3 }]);
  });
});

describe("street charts", () => {
  it("places a rival 1 km north and roughly 1 km east", () => {
    const n = offsetMetres({ lat: 28.364, lng: 79.43 }, { lat: 28.373, lng: 79.43 });
    expect(n.dy).toBeGreaterThan(990);
    expect(n.dy).toBeLessThan(1010);
    const e = offsetMetres({ lat: 28.364, lng: 79.43 }, { lat: 28.364, lng: 79.4402 });
    expect(e.dx).toBeGreaterThan(990);
    expect(e.dx).toBeLessThan(1010);
  });

  it("keeps the shop among the bars and drops unrated rivals", () => {
    const bars = reviewBars({
      shop: { title: "Me", rating: { value: 4.7, count: 36 } },
      rivals: [{ title: "Big", rating: { value: 4.2, count: 59182 } }, { title: "Unrated" }, ...Array.from({ length: 9 }, (_, i) => ({ title: `R${i}`, rating: { value: 4, count: 100 + i } }))],
    });
    expect(bars.find((b) => b.self)?.title).toBe("Me");
    expect(bars.some((b) => b.title === "Unrated")).toBe(false);
    expect(bars[0]!.title).toBe("Big");
    // to scale, so 2,869 against 189 looks fifteen to one, with a sliver kept for the smallest shop
    expect(barWidth(189, 2869)).toBeCloseTo(0.066, 2);
    expect(barWidth(1, 59182)).toBe(0.015);
    expect(reviewStanding(bars)).toEqual({ kind: "behind", times: 1644, leader: "Big" });
    expect(reviewStanding(reviewBars({ shop: { title: "Me", rating: { value: 4.3, count: 2869 } }, rivals: [{ title: "Ganpati", rating: { value: 3.8, count: 189 } }] }))).toEqual({ kind: "lead", times: 15, next: "Ganpati" });
    expect(shortCount(18465)).toBe("18k");
    expect(shortCount(2869)).toBe("2.9k");
  });
});

describe("what customers say, as actions", () => {
  it("sorts review themes separately from menu and listed products", async () => {
    const { customerView, langOfSpeech } = await import("./street-viz");
    const v = customerView({
      phrases: [
        { phrase: "kaju katli", reviews: 3, tone: "praise", example: "Kaju katli is a must." },
        { phrase: "fresh", reviews: 3, tone: "praise", example: "Always fresh." },
        { phrase: "quality", reviews: 4, tone: "complaint", example: "Quality bad." },
        { phrase: "milk badam", reviews: 2, tone: "neutral", example: "Milk badam." },
        { phrase: "crowded", reviews: 2, tone: "praise", example: "Popular but crowded." },
      ],
      web: { mentions: [], onListings: [], onSocial: [], source: "Tavily", products: ["Gulab Jamun", "Kaju Katli", "  sambar  vada  "], menu: [{ item: "ITEMS AT", price: "₹109", source: "swiggy.com" }, { item: "OFF UPTO", price: "₹120", source: "swiggy.com" }, { item: "Sambar vada", price: "₹95", source: "zomato.com" }] },
    } as never);
    expect(v.love.map((x) => x.phrase)).toEqual(["kaju katli", "fresh", "crowded"]);
    expect(v.fix.map((x) => x.phrase)).toEqual(["quality"]);
    expect(v.mentioned).toEqual(["milk badam"]);
    expect(v.catalogue).toEqual([
      { item: "Sambar vada", source: "menu", price: "₹95" },
      { item: "Gulab Jamun", source: "listing" },
      { item: "Kaju Katli", source: "listing" },
    ]);
    expect(customerView({ phrases: [{ phrase: "crowded", reviews: 2, tone: "neutral", example: "Usually crowded." }] }).catalogue).toEqual([]);

    expect(langOfSpeech("मेरी दुकान")).toBe("hi");
    expect(langOfSpeech("meri dukaan")).toBe("en");
  });
});

describe("who is around you: the plot's scale", () => {
  it("fits the cluster and pins a stray listing to the edge instead of stretching the rings", () => {
    // the replay café: seven neighbours within about a kilometre, one listing 7 km off
    const s = plotScale([720, 512, 464, 641, 634, 1064, 7114, 528]);
    expect(s.reach).toBe(1250);
    expect(s.rings).toEqual([250, 500, 750, 1000, 1250]);
    expect(s.outlier(7114)).toBe(true);
    expect(s.outlier(1064)).toBe(false);
  });
  it("keeps a tight street tight and never shows more than five rings", () => {
    expect(plotScale([80, 120, 150])).toMatchObject({ reach: 300, rings: [100, 200, 300] });
    for (const ds of [[300, 2600, 2700], [9000, 12_000, 15_000], [40, 60, 3900]]) expect(plotScale(ds).rings.length).toBeLessThanOrEqual(5);
  });
  it("writes distances the way a shopkeeper says them", () => {
    expect(distanceLabel(637)).toBe("640 m");
    expect(distanceLabel(1064)).toBe("1.1 km");
    expect(distanceLabel(7114)).toBe("7.1 km");
    expect(distanceLabel(12_400)).toBe("12 km");
  });
});
