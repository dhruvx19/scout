import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { FastifyInstance } from "fastify";
import { MemoryStore, Rewind } from "@scout/rewind";
import { ReplayProvider, type ReplayFixture } from "@scout/research";
import { buildApp, MemoryCaptures } from "../src/app.js";
import { signSession, verifySession } from "../src/phone.js";
import { BOLNA_BASE, createAgent, isE164, isQuietHours, placeCall, scoutAgentConfig, SCOUT_PHONE_PROMPT } from "../src/bolna.js";

const SECRET = "test-secret-0123456789abcdef";
const fixture: ReplayFixture = JSON.parse(readFileSync(new URL("../../../packages/research/fixtures/synthetic-sunscreen.json", import.meta.url), "utf8"));
const app = (phoneSecret?: string) => buildApp({ rewind: new Rewind(new MemoryStore()), provider: new ReplayProvider(fixture), captures: new MemoryCaptures(), storeKind: "memory", phoneSecret });

describe("phone session tokens", () => {
  it("accepts a fresh token and rejects forged, expired and malformed ones", () => {
    const t = signSession(SECRET, { now: 1_000_000_000_000 });
    expect(verifySession(SECRET, t, 1_000_000_000_000 + 60_000).ok).toBe(true);
    expect(verifySession("another-secret-0123456789", t, 1_000_000_000_000 + 1000)).toMatchObject({ ok: false, reason: "forged" });
    expect(verifySession(SECRET, t, 1_000_000_000_000 + 3_600_000)).toMatchObject({ ok: false, reason: "expired" });
    expect(verifySession(SECRET, t.replace(/.$/, "x"), 1_000_000_000_000)).toMatchObject({ ok: false });
    for (const bad of [undefined, 42, "", "a.b", "zz.123456789012.sig"]) expect(verifySession(SECRET, bad).ok).toBe(false);
  });
});

describe("POST /v1/phone/ask (what Bolna's agent calls mid-call)", () => {
  const ask = (a: FastifyInstance, session: string, utterance: string, extra: Record<string, unknown> = {}) =>
    a.inject({ method: "POST", url: "/v1/phone/ask", payload: { session, utterance, ...extra } });

  it("does not exist unless a phone secret is configured", async () => {
    const a = await app();
    expect((await ask(a, "x", "hi")).statusCode).toBe(404);
  });

  it("rejects a forged or missing session", async () => {
    const a = await app(SECRET);
    expect((await ask(a, "nonce.123.sig", "find sunscreen ads")).statusCode).toBe(401);
    expect((await a.inject({ method: "POST", url: "/v1/phone/ask", payload: { utterance: "x" } })).statusCode).toBe(401);
  });

  it("runs a whole call: create, change your mind, go back, in the caller's language", async () => {
    const a = await app(SECRET);
    const s = signSession(SECRET);

    const first = (await ask(a, s, "Find similar Indian sunscreen ads and check whether customers complain about white cast")).json();
    expect(first.lang).toBe("en-IN");
    expect(first.speak).toMatch(/Revision 1 is ready/);
    expect(first.speak).toMatch(/recorded sample data/);
    expect(first.speak).toMatch(/The main thing:/);
    expect(first.revision).toBe(1);

    const second = (await ask(a, s, "Actually, only under ₹500, keep the customer research")).json();
    expect(second.speak).toMatch(/Revision 2 is ready/);
    expect(second.speak).toMatch(/new search/);

    const back = (await ask(a, s, "go back to the original investigation")).json();
    expect(back.revision).toBe(3);
    expect(back.speak).toMatch(/No new searches needed/);
  });

  it("answers in Hindi to Devanagari speech", async () => {
    const a = await app(SECRET);
    const r = (await ask(a, signSession(SECRET), "भारतीय सनस्क्रीन के विज्ञापन खोजो और देखो कि ग्राहक व्हाइट कास्ट की शिकायत करते हैं या नहीं")).json();
    expect(r.lang).toBe("hi-IN");
    expect(r.speak).toMatch(/वर्ज़न 1 तैयार है/);
  });

  it("asks a clarifying question out loud instead of guessing", async () => {
    const a = await app(SECRET);
    const r = (await ask(a, signSession(SECRET), "find more like this")).json();
    expect(r.needs_answer).toBe(true);
    expect(r.speak.length).toBeGreaterThan(10);
  });

  it("starts a different topic when the caller moves on (no home screen on a phone)", async () => {
    const a = await app(SECRET);
    const s = signSession(SECRET);
    await ask(a, s, "Find sunscreen ads for white cast");
    const r = (await ask(a, s, "Now find moisturiser ads and see what customers say about sticky", { start_new: true })).json();
    expect(r.revision).toBe(1);
    expect(r.speak).toMatch(/Revision 1 is ready/);
  });

  it("keeps one caller's investigation private from another's", async () => {
    const a = await app(SECRET);
    await ask(a, signSession(SECRET), "Find sunscreen ads for white cast");
    const other = (await ask(a, signSession(SECRET), "only under 500")).json();
    // a second call has no open investigation, so the rules ask what to look for instead of editing someone else's
    expect(other.needs_answer).toBe(true);
  });
});

describe("Bolna agent definition and the call safety rails", () => {
  const cfg = scoutAgentConfig({ publicUrl: "https://scout.example.com/" });
  const tools = cfg.agent_config.tasks[0]!.tools_config;

  it("wires Sarvam speech, Sarvam-105B, and one tool that posts to /v1/phone/ask", () => {
    expect(tools.llm_agent.llm_config).toMatchObject({ provider: "sarvam", model: "sarvam-105b-conversations" });
    expect(tools.transcriber).toMatchObject({ provider: "sarvam", model: "saaras:v4" });
    expect(tools.synthesizer.provider).toBe("sarvam");
    expect(tools.api_tools.tools.map((t) => t.name)).toEqual(["scout_ask"]);
    expect(tools.api_tools.tools_params.scout_ask).toMatchObject({ url: "https://scout.example.com/v1/phone/ask", method: "POST" });
    expect(tools.api_tools.tools_params.scout_ask.param).toMatchObject({ session: "%(session)s", utterance: "%(utterance)s" });
  });

  it("keeps the session private, never reads links, and carries no secrets", () => {
    expect(SCOUT_PHONE_PROMPT).toContain("{{session}}");
    expect(SCOUT_PHONE_PROMPT).toMatch(/Never speak, spell or ask the caller/);
    expect(SCOUT_PHONE_PROMPT).toMatch(/Never read out links/);
    expect(JSON.stringify(cfg)).not.toMatch(/bn-|sk-|api[_-]?key["']?\s*:\s*["'][^"']{8,}/i);
  });

  it("validates phone numbers as E.164", () => {
    expect(isE164("+919876543210")).toBe(true);
    for (const bad of ["9876543210", "+0123456789", "+91 98765 43210", "", "+91"]) expect(isE164(bad)).toBe(false);
  });

  it("knows quiet hours in India time: 22:00 to 08:00", () => {
    const ist = (h: number, m = 0) => new Date(Date.UTC(2026, 10, 30, h, m) - 5.5 * 3600_000);
    expect(isQuietHours(ist(23, 0))).toBe(true);
    expect(isQuietHours(ist(3, 30))).toBe(true);
    expect(isQuietHours(ist(7, 59))).toBe(true);
    expect(isQuietHours(ist(8, 0))).toBe(false);
    expect(isQuietHours(ist(14, 0))).toBe(false);
    expect(isQuietHours(ist(21, 59))).toBe(false);
    expect(isQuietHours(ist(22, 0))).toBe(true);
  });

  it("creates an agent and places a call with the key in the header only, never the body", async () => {
    const seen: Array<{ url: string; headers: Record<string, string>; body: string }> = [];
    const fake = (async (url: string, init: RequestInit) => {
      seen.push({ url, headers: init.headers as Record<string, string>, body: String(init.body) });
      return new Response(JSON.stringify(url.endsWith("/call") ? { execution_id: "e-1", status: "queued" } : { agent_id: "a-1" }), { status: 200 });
    }) as unknown as typeof fetch;
    expect((await createAgent("KEY123", cfg, fake)).agent_id).toBe("a-1");
    const call = await placeCall("KEY123", { agentId: "a-1", to: "+919876543210", session: "s.1.sig" }, fake);
    expect(call).toEqual({ execution_id: "e-1", status: "queued" });
    expect(seen[0]!.url).toBe(`${BOLNA_BASE}/v2/agent`);
    expect(seen[1]!.url).toBe(`${BOLNA_BASE}/call`);
    expect(JSON.parse(seen[1]!.body)).toEqual({ agent_id: "a-1", recipient_phone_number: "+919876543210", user_data: { session: "s.1.sig" } });
    for (const r of seen) {
      expect(r.headers.Authorization).toBe("Bearer KEY123");
      expect(r.body).not.toContain("KEY123");
    }
  });

  it("refuses a bad number before any request is made, and surfaces Bolna's errors", async () => {
    let called = false;
    const never = (async () => {
      called = true;
      return new Response("{}");
    }) as unknown as typeof fetch;
    await expect(placeCall("K", { agentId: "a", to: "98765", session: "s" }, never)).rejects.toThrow(/E\.164/);
    expect(called).toBe(false);
    const bad = (async () => new Response(JSON.stringify({ message: "Invalid from_phone_number" }), { status: 400 })) as unknown as typeof fetch;
    await expect(placeCall("K", { agentId: "a", to: "+919876543210", session: "s" }, bad)).rejects.toThrow(/400/);
  });
});
