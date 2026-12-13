import type { CompileContext, IntentModel } from "@scout/compiler";
import { gatewayProviders } from "./gateway.js";
import { sarvamProviders, type SarvamLike } from "./sarvam.js";
import type { AiLang, AiVoice, AiProviders, Capabilities, Speech, Tier, Transcript } from "./types.js";
import type { StructuredTask } from "./structured.js";

export * from "./types.js";
export { STRUCTURED_TASKS, STRUCTURED_TASK_NAMES, checkStructuredInput, type StructuredModel, type StructuredTask } from "./structured.js";
export { createLimits, createSqlLimits, ensureUsageTable, type Limits, type SqlLike } from "./limits.js";
export { sarvamProviders, sarvamIntentModel, extractJson, prepareSpokenText, SARVAM_MODELS, INTENT_SYSTEM_PROMPT, type SarvamLike } from "./sarvam.js";
export { gatewayProviders, GatewayError } from "./gateway.js";
export { openrouterProviders, OPENROUTER_DEFAULT_MODEL, type BrainTrace } from "./openrouter.js";

export interface AiOptions {
  /** Our own Sarvam client (built from SARVAM_API_KEY). When present, AI runs `direct`. */
  sarvam?: SarvamLike;
  sttMode?: string;
  /** Understands instructions ahead of Sarvam (OpenAI, from OPENAI_API_KEY), after the brain when there is one. Speech is unaffected. */
  intent?: IntentModel;
  /** A hosted Scout API holding the keys. Used when there is no key of our own. */
  gatewayUrl?: string;
  /** Scout's brain (OpenRouter): tried first for understanding and the JSON tasks; speech never goes here. */
  brain?: AiProviders;
  fetch?: typeof fetch;
  now?: () => number;
}

export interface Ai {
  capabilities(): Promise<Capabilities>;
  transcribe(audio: Uint8Array, mime: string, lang: AiLang | "auto", script?: "roman"): Promise<(Transcript & { tier: Tier }) | null>;
  speak(text: string, lang: AiLang, voice?: AiVoice): Promise<(Speech & { tier: Tier }) | null>;
  /** A model for the compiler, or undefined when no AI is reachable (the rules then run alone). */
  intentModel(): IntentModel | undefined;
  /** Run a named JSON task through the ladder. Null when no AI backend can (callers then use what they have without a model). */
  structured(task: StructuredTask, input: unknown): Promise<{ value: unknown; tier: Tier } | null>;
}

const DOWN_FOR_MS = 30_000;
const CAPS_TTL_MS = 30_000;

/**
 * The fallback ladder, decided per call:
 *   1. our own keys (direct: OpenRouter, then OpenAI for understanding, then Sarvam)  ->  2. the hosted Scout cloud (gateway)  ->  3. off (the app falls back to browser speech + rules).
 * A failing tier is skipped for 30 s so a dead gateway does not slow every request.
 */
export function createAi(opts: AiOptions): Ai {
  const now = opts.now ?? Date.now;
  const direct: AiProviders | undefined = opts.sarvam ? sarvamProviders(opts.sarvam, { sttMode: opts.sttMode }) : undefined;
  const gw = opts.gatewayUrl ? gatewayProviders(opts.gatewayUrl, opts.fetch) : undefined;
  let gwDownUntil = 0;
  let capsCache: { at: number; value: Capabilities } | undefined;

  const gwUsable = () => gw && now() >= gwDownUntil;
  const gwFailed = () => {
    gwDownUntil = now() + DOWN_FOR_MS;
    capsCache = undefined;
  };

  const brain = opts.brain;
  const openai: AiProviders | undefined = opts.intent ? { name: opts.intent.name, understand: opts.intent } : undefined;
  async function viaLadder<T>(pick: (p: AiProviders) => ((...a: never[]) => Promise<T>) | undefined, run: (p: AiProviders) => Promise<T>): Promise<{ value: T; tier: Tier } | null> {
    for (const own of [brain, openai, direct]) {
      if (!own || !pick(own)) continue;
      try {
        return { value: await run(own), tier: "direct" };
      } catch {
        /* down, out of credit or a provider error: try the next one */
      }
    }
    if (gw && gwUsable() && pick(gw)) {
      try {
        return { value: await run(gw), tier: "gateway" };
      } catch {
        gwFailed();
      }
    }
    return null;
  }

  return {
    async capabilities() {
      if (direct) return { transcribe: "direct", speak: "direct", understand: "direct", label: brain ? "Sarvam + OpenRouter" : "Sarvam" };
      const off: Capabilities = { transcribe: "off", speak: "off", understand: opts.intent ? "direct" : "off", label: "Offline (browser speech and rules)" };
      if (!gw || !gwUsable()) return off;
      if (capsCache && now() - capsCache.at < CAPS_TTL_MS) return capsCache.value;
      const remote = await gw.capabilities();
      if (!remote) {
        gwFailed();
        return off;
      }
      const t = (x: Tier): Tier => (x === "off" ? "off" : "gateway");
      const value: Capabilities = { transcribe: t(remote.transcribe), speak: t(remote.speak), understand: opts.intent ? "direct" : t(remote.understand), label: "Scout cloud" };
      capsCache = { at: now(), value };
      return value;
    },
    async transcribe(audio, mime, lang, script) {
      const r = await viaLadder((p) => p.transcribe, (p) => p.transcribe!(audio, mime, lang, script));
      return r ? { ...r.value, tier: r.tier } : null;
    },
    async speak(text, lang, voice) {
      const r = await viaLadder((p) => p.speak, (p) => p.speak!(text, lang, voice));
      return r ? { ...r.value, tier: r.tier } : null;
    },
    async structured(task, input) {
      return viaLadder((p) => p.structured?.run as never, (p) => p.structured!.run(task, input));
    },
    intentModel() {
      if (!brain?.understand && !opts.intent && !direct?.understand && !gw) return undefined;
      return {
        name: "ladder:understand",
        async propose(text: string, ctx: CompileContext) {
          const r = await viaLadder((p) => p.understand?.propose as never, (p) => p.understand!.propose(text, ctx));
          if (!r) throw new Error("no AI backend reachable");
          return r.value;
        },
      };
    },
  };
}
