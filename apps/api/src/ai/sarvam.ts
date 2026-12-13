import type { CompileContext, IntentModel } from "@scout/compiler";
import type { AiLang, AiProviders, AiVoice, Speech, Transcript } from "./types.js";
import { STRUCTURED_TASKS, checkStructuredInput, type StructuredModel } from "./structured.js";
import { prepareSpokenText } from "./spoken-text.js";

export { prepareSpokenText };

export interface SarvamTtsRequest {
  text: string;
  language_code: string;
  model?: string;
  speaker?: string;
  pitch?: number;
  pace?: number;
  loudness?: number;
  temperature?: number;
  speech_sample_rate?: 8000 | 16000 | 22050 | 24000 | 32000 | 44100 | 48000;
  enable_preprocessing?: boolean;
  output_audio_codec?: string;
}

/** The slice of the Sarvam SDK we use, so tests can fake it. The real SarvamAIClient satisfies it. */
export interface SarvamLike {
  speechToText: { transcribe(req: { file: File; model?: string; mode?: string; language_code?: string }): Promise<{ transcript: string; language_code?: string }> };
  textToSpeech: { convert(req: SarvamTtsRequest): Promise<{ audios: string[] }> };
  chat: { completions(req: { model: string; messages: Array<{ role: "system" | "user" | "assistant"; content: string }>; temperature?: number; max_tokens?: number }): Promise<{ choices: Array<{ message?: { content?: string | null } }> }> };
}

export const SARVAM_MODELS = { stt: "saaras:v4", tts: "bulbul:v4-flash", narratorTts: "bulbul:v3", chat: "sarvam-105b-conversations" } as const;

const EXT: Array<[RegExp, string]> = [
  [/webm/i, "webm"],
  [/ogg|opus/i, "ogg"],
  [/mp4|m4a|aac/i, "mp4"],
  [/wav/i, "wav"],
  [/mpeg|mp3/i, "mp3"],
];
const extFor = (mime: string) => EXT.find(([re]) => re.test(mime))?.[1] ?? "webm";

/** The model's job: turn one spoken instruction into a ResearchOp proposal. Rules verify it afterwards (see guardModelOp). */
export const INTENT_SYSTEM_PROMPT = `You convert ONE spoken instruction from an Indian small-business owner (Hindi, English or Hinglish; it may be transcribed in Devanagari) into ONE JSON object. Output JSON only: no prose, no code fences.

Operations:
- create_investigation: {"operation":"create_investigation","scope":{"objective":"<the user's words, max 400 chars>","market":"IN","category":"<what the user is asking about, in plain words: a product, a service, an app, a brand, a topic>","topics":["<the angle or customer concern the user named, if any>"],"brandOrigin":"any"|"indian","priceMax":<rupees, optional>,"priceMin":<rupees, optional>,"currency":"INR","exclude":["<brands/terms the user negated>"]},"requestedTasks":["comparable_ads"|"consumer_discussions"|"price_check"]}  (requestedTasks default: comparable_ads and consumer_discussions)
- revise_investigation (only if "current" is given): {"operation":"revise_investigation","baseRevision":<current.revision>,"scopePatch":{<only fields that change; null removes priceMax/priceMin>},"preserve":[<tasks the user said to keep>],"requestedTasks":[<tasks to run>]}
- restore_revision: {"operation":"restore_revision","baseRevision":<current.revision>,"targetRevision":<n>}   ("go back to the original" = 1)
- export_investigation: {"operation":"export_investigation","revision":<current.revision>,"format":"markdown"|"obsidian"|"google_docs"}
- clarify: {"operation":"clarify","reason":"ambiguous_reference"|"missing_category"|"unsupported"|"conflicting_constraints","question":"<short question in the user's language>","options":[<up to 4 short options>]}

Rules:
- The subject can be ANYTHING: a product, a service, an app, a brand, a campaign, a topic. Never limit it to beauty or to the examples below. Take "category" from the user's own words, in plain words (for example "running shoes", "food delivery app", "credit card app", "project management software"). Never invent one the user did not say.
- "capture" is the ad or page the user has open. Use it ONLY when they point at it ("this", "yeh", "isi jaisa", "like this"). If they name their own subject, ignore the capture completely, and never copy its words into "category" or "topics".
- Amounts are rupees ("1.5k" = 1500, "paanch sau" = 500, "पाँच सौ" = 500). Never invent a number, brand or category the user did not say.
- If "current" is given, the user is continuing that investigation: use revise_investigation (or restore/export). Use create_investigation only if "current" is null.
- "preserve" lists tasks ONLY when the user explicitly says to keep them ("keep", "rehne do", "same rakho"). Otherwise use [].
- "exclude" holds brands/terms the user wants removed ("not X", "X nahi", "X hata do"). In a revise, scopePatch.exclude is the FULL new list.
- Put a task in requestedTasks when the user asks about it: ads -> comparable_ads, customers/complaints/reviews -> consumer_discussions, price/cost/budget -> price_check.
- If they say "this"/"yeh"/"isi" and no capture is given, use clarify, and write the question in the user's language.
- If you cannot tell what they are asking about, use clarify with reason "missing_category" and no options.

Examples (utterance + current -> output):
"only under 500, keep the customer research" + current rev 1 -> {"operation":"revise_investigation","baseRevision":1,"scopePatch":{"priceMax":500},"preserve":["consumer_discussions"],"requestedTasks":["price_check"]}
"Lakmé ko hata do aur sticky feel dekho" + current rev 2 -> {"operation":"revise_investigation","baseRevision":2,"scopePatch":{"exclude":["Lakmé"],"topics":["sticky feel"]},"preserve":[],"requestedTasks":["consumer_discussions"]}
"show me ads for running shoes and what customers say about sizing" + current null -> {"operation":"create_investigation","scope":{"objective":"show me ads for running shoes and what customers say about sizing","market":"IN","category":"running shoes","topics":["sizing"],"brandOrigin":"any","currency":"INR","exclude":[]},"requestedTasks":["comparable_ads","consumer_discussions"]}
"I liked the Zomato ad, find similar food delivery ads" + current null -> {"operation":"create_investigation","scope":{"objective":"I liked the Zomato ad, find similar food delivery ads","market":"IN","category":"food delivery","topics":[],"brandOrigin":"any","currency":"INR","exclude":[]},"requestedTasks":["comparable_ads"]}
"find more like this" + current null + capture {"title":"Kesari Skin sunscreen ad"} -> {"operation":"create_investigation","scope":{"objective":"find more like this","market":"IN","category":"sunscreen","topics":[],"brandOrigin":"any","currency":"INR","exclude":[]},"requestedTasks":["comparable_ads","consumer_discussions"]}
"find moisturiser ads, customers say sticky" + current null -> {"operation":"create_investigation","scope":{"objective":"find moisturiser ads, customers say sticky","market":"IN","category":"moisturiser","topics":["sticky feel"],"brandOrigin":"any","currency":"INR","exclude":[]},"requestedTasks":["comparable_ads","consumer_discussions"]}`;

/** Pull the first JSON object out of a model reply (tolerates code fences and <think> blocks). */
export function extractJson(reply: string): unknown {
  const cleaned = reply.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/```(?:json)?/gi, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no JSON object in model reply");
  return JSON.parse(cleaned.slice(start, end + 1));
}

type VoiceTuning = {
  pitch?: number;
  pace?: number;
  loudness?: number;
  temperature?: number;
  speech_sample_rate?: 8000 | 16000 | 22050 | 24000 | 32000 | 44100 | 48000;
  enable_preprocessing?: boolean;
};

type VoiceProfile = VoiceTuning & {
  model: string;
  speaker?: string;
  byLang?: Partial<Record<AiLang, VoiceTuning>>;
};

/**
 * Scout's voice (`scout`) is Bulbul v4 Flash `kavya_hi_conversational` with a bright, birdlike lift that still reads as a
 * young woman, not a cartoon: Hindi `pitch: 0.25, pace: 1.05` raised her median pitch from about 240 to 286 Hz (three
 * semitones) and quickened her about 7%, measured over three runs each on 2026-12-13. Past `pitch: 0.3` her peaks pass
 * 360 Hz and turn squeaky. English gets a little less lift, because high pitch sounds more synthetic in English.
 * `temperature` showed no reliable effect, so it is left to Sarvam. `prepareSpokenText` handles pronunciation and register.
 * Reel voice-overs (`narrator`) keep Bulbul v3's adult default.
 * Persona ids are model-specific: v3 rejects a v4 id and v4-flash rejects a v3 speaker name.
 */
const KAVYA_WARM_INFLUENCER_PROFILE: VoiceProfile = {
  model: SARVAM_MODELS.tts,
  speaker: "kavya_hi_conversational",
  loudness: 1.0,
  speech_sample_rate: 24000,
  enable_preprocessing: true,
  byLang: {
    "hi-IN": { pitch: 0.25, pace: 1.05 },
    "en-IN": { pitch: 0.2, pace: 1.03 },
  },
};

const VOICES: Record<AiVoice, VoiceProfile> = {
  scout: KAVYA_WARM_INFLUENCER_PROFILE,
  narrator: { model: SARVAM_MODELS.narratorTts },
};

export function sarvamIntentModel(client: SarvamLike): IntentModel {
  return {
    name: `sarvam:${SARVAM_MODELS.chat}`,
    async propose(text: string, ctx: CompileContext) {
      const user = JSON.stringify({
        utterance: text,
        current: ctx.current ? { revision: ctx.current.revision, scope: ctx.current.scope } : null,
        capture: ctx.capture ? { title: ctx.capture.title, selectedText: ctx.capture.selectedText } : null,
      });
      const r = await client.chat.completions({
        model: SARVAM_MODELS.chat,
        temperature: 0,
        max_tokens: 700,
        messages: [
          { role: "system", content: INTENT_SYSTEM_PROMPT },
          { role: "user", content: user },
        ],
      });
      return extractJson(r.choices[0]?.message?.content ?? "");
    },
  };
}

export function sarvamStructured(client: SarvamLike): StructuredModel {
  return {
    name: `sarvam:${SARVAM_MODELS.chat}`,
    async run(task, input) {
      const problem = checkStructuredInput(task, input);
      if (problem) throw new Error(problem);
      const spec = STRUCTURED_TASKS[task];
      const r = await client.chat.completions({
        model: SARVAM_MODELS.chat,
        temperature: spec.temperature ?? 0,
        max_tokens: spec.maxTokens,
        messages: [
          { role: "system", content: spec.system },
          { role: "user", content: JSON.stringify(input) },
        ],
      });
      return extractJson(r.choices[0]?.message?.content ?? "");
    },
  };
}

export function sarvamProviders(client: SarvamLike, opts: { sttMode?: string } = {}): AiProviders {
  return {
    name: "sarvam",
    structured: sarvamStructured(client),
    async transcribe(audio, mime, lang, script): Promise<Transcript> {
      const file = new File([audio], `clip.${extFor(mime)}`, { type: mime.split(";")[0] || "audio/webm" });
      const r = await client.speechToText.transcribe({ file, model: SARVAM_MODELS.stt, mode: script === "roman" ? "translit" : opts.sttMode ?? "codemix", language_code: lang === "auto" ? "unknown" : lang });
      return { text: (r.transcript ?? "").trim(), language: r.language_code, provider: `sarvam:${SARVAM_MODELS.stt}` };
    },
    async speak(text, lang, voice = "scout"): Promise<Speech> {
      const profile = VOICES[voice] ?? VOICES.scout;
      const { model, speaker, byLang, ...base } = profile;
      const tuned = { ...base, ...(byLang?.[lang] ?? {}) };
      const r = await client.textToSpeech.convert({
        text: prepareSpokenText(text, lang, { female: voice === "scout" }),
        language_code: lang,
        model,
        speaker,
        ...tuned,
        output_audio_codec: "mp3",
      });
      const b64 = r.audios?.[0];
      if (!b64) throw new Error("Sarvam returned no audio");
      return { audio: Buffer.from(b64, "base64"), mime: "audio/mpeg", provider: speaker ? `sarvam:${model}:${speaker}` : `sarvam:${model}` };
    },
    understand: sarvamIntentModel(client),
  };
}
