import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { InvestigationView } from "@scout/contracts";
import { phoneReply, spokenAck, type SpokenLang } from "@scout/exports";

/**
 * Phone channel. A Bolna voice agent talks to the caller; when the caller says what they noticed or want changed, the agent
 * calls POST /v1/phone/ask with the caller's words and reads back the `speak` field. Every call carries a signed session
 * token minted by our own call script, so there is no public "create session" endpoint and an old or forged token is useless.
 */

const b64 = (b: Buffer) => b.toString("base64url");
const sign = (secret: string, body: string) => b64(createHmac("sha256", secret).update(body).digest());

export function signSession(secret: string, opts: { now?: number; ttlSeconds?: number; nonce?: string } = {}): string {
  const nonce = opts.nonce ?? randomBytes(6).toString("hex");
  const exp = Math.floor(((opts.now ?? Date.now()) + (opts.ttlSeconds ?? 1800) * 1000) / 1000);
  const body = `${nonce}.${exp}`;
  return `${body}.${sign(secret, body)}`;
}

export function verifySession(secret: string, token: unknown, now = Date.now()): { ok: true; nonce: string } | { ok: false; reason: "malformed" | "forged" | "expired" } {
  if (typeof token !== "string") return { ok: false, reason: "malformed" };
  const [nonce, exp, mac] = token.split(".");
  if (!nonce || !exp || !mac || !/^[a-f0-9]{6,32}$/.test(nonce) || !/^\d{9,12}$/.test(exp)) return { ok: false, reason: "malformed" };
  const want = Buffer.from(sign(secret, `${nonce}.${exp}`));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return { ok: false, reason: "forged" };
  if (Number(exp) * 1000 < now) return { ok: false, reason: "expired" };
  return { ok: true, nonce };
}

const isDevanagari = (s: string) => /[ऀ-ॿ]/.test(s);
const MAX_ASKS_PER_SESSION = 40;
const SETTLE_MS = 20_000;

interface Opts {
  secret: string;
  now?: () => number;
  fail: (status: number, code: "validation_failed" | "unauthorized" | "budget_exceeded", message: string) => never;
}

export async function registerPhoneRoutes(app: FastifyInstance, o: Opts) {
  const now = o.now ?? Date.now;
  const asks = new Map<string, number>();
  const id = () => `k_${randomBytes(10).toString("hex")}`;

  app.post("/v1/phone/ask", async (req) => {
    const b = (req.body ?? {}) as { session?: unknown; utterance?: unknown; lang?: unknown; start_new?: unknown };
    const v = verifySession(o.secret, b.session, now());
    if (!v.ok) o.fail(401, "unauthorized", `This call's session is ${v.reason}.`);
    const nonce = (v as { nonce: string }).nonce;
    const utterance = typeof b.utterance === "string" ? b.utterance.trim() : "";
    if (!utterance || utterance.length > 600) o.fail(400, "validation_failed", "utterance must be 1 to 600 characters.");
    const n = (asks.get(nonce) ?? 0) + 1;
    asks.set(nonce, n);
    if (n > MAX_ASKS_PER_SESSION) o.fail(429, "budget_exceeded", "This call has used all its requests.");

    const lang: SpokenLang = b.lang === "hi-IN" || b.lang === "en-IN" ? b.lang : isDevanagari(utterance) ? "hi-IN" : "en-IN";
    const startNew = b.start_new === true || b.start_new === "true";
    const headers = { "x-scout-project": `phone-${nonce}`, "x-scout-phone-session": String(b.session), "content-type": "application/json" };
    const call = async (method: "GET" | "POST", url: string, payload?: unknown) => {
      const r = await app.inject({ method, url, headers, payload: payload as never });
      return { status: r.statusCode, json: r.json() as any };
    };
    const spoken = (speak: string, extra: Record<string, unknown> = {}) => ({ speak, lang, ...extra });
    const ask = (q: string, options?: string[]) => spoken(options?.length ? `${q} ${lang === "hi-IN" ? "जैसे:" : "For example:"} ${options.join(", ")}.` : q, { needs_answer: true });

    const list = await call("GET", "/v1/investigations");
    const open = (list.json.investigations ?? [])[0] as { id: string; activeRevision: number } | undefined;
    let res;
    if (!open || startNew) res = await call("POST", "/v1/investigations", { text: utterance, channel: "phone", idempotencyKey: id() });
    else {
      res = await call("POST", `/v1/investigations/${open.id}/revise`, { text: utterance, channel: "phone", baseRevision: open.activeRevision, idempotencyKey: id() });
      // "That sounds like a new investigation": on a phone there is no home screen, so just start one
      if (res.status === 422 && res.json?.error?.code === "clarification_needed" && /new investigation/i.test(res.json.error.message ?? "") && !res.json.error.details) {
        res = await call("POST", "/v1/investigations", { text: utterance, channel: "phone", idempotencyKey: id() });
      }
    }

    if (res.status === 422 && res.json?.error?.code === "clarification_needed") return ask(res.json.error.message, res.json.error.details?.options);
    if (res.status >= 400) return spoken(lang === "hi-IN" ? "अरे, सॉरी! अभी मैं ये नहीं कर पाई। एक बार फिर से बोलिए।" : "Sorry, I couldn't do that just now. Please say it once more.", { error: res.json?.error?.code ?? "error" });
    // "iss hafte kya promote karu?": the move's own spoken line (MOVE-02), in the words the rules built from the street's reviews
    if (res.json?.move?.spoken) return spoken(String(res.json.move.spoken), { revision: res.json.revision?.number, move: true });
    if (res.json?.export) return spoken(spokenAck("export", lang), { exported: true });

    const invId = (res.json as InvestigationView).investigation.id;
    const t0 = now();
    let view = res.json as InvestigationView;
    while ((!view.run || view.run.status === "running") && now() - t0 < SETTLE_MS && view.run) {
      await new Promise((r) => setTimeout(r, 400));
      view = (await call("GET", `/v1/investigations/${invId}`)).json as InvestigationView;
    }
    const replay = view.evidence.some((e) => e.provenance.mode === "replay");
    return spoken(phoneReply(view, lang, { replay }), { revision: view.revision.number, status: view.run?.status ?? "completed" });
  });
}
