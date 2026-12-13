/**
 * Browser voice: speech in (Web Speech API SpeechRecognition) and speech out
 * (speechSynthesis). No keys, no server. Works in Chrome and Edge; where it is
 * missing the UI says so and typing (or Wispr Flow dictation) still works.
 *
 * Privacy: Chrome streams microphone audio to Google's speech service for
 * recognition. Scout stores no audio, only the transcript the user sends.
 */
import { openLiveListen, type LiveListen } from "./live-listen";
import { useVoskInput, voskPossible } from "./vosk-ear";
import { useCallback, useEffect, useRef, useState } from "react";
import { aiApi, ScoutApiError } from "./api";
import { prepareDeviceSpokenText, voiceErrorMessage, type VoiceLang } from "./voice-text";
import { createSessionGuard, isQuietError, type TurnOutcome } from "./voice-session";
import { endOfTurnDelay, NORMAL_END_MS } from "./turn-taking";

interface RecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<RecognitionResultLike>;
}
interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onresult: ((e: RecognitionEventLike) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => RecognitionLike;

const ctor = (): RecognitionCtor | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/**
 * Brave ships the SpeechRecognition object but blocks the Google service behind it, so every start ends in a "network"
 * error ("The browser's speech service couldn't be reached"). Treat Brave, and any browser whose recogniser has already
 * failed that way this session, as having no recogniser: Scout's own recorder (Sarvam) listens instead.
 */
const BROKEN_KEY = "scout.recogniser.broken";
const isBrave = () => typeof navigator !== "undefined" && "brave" in navigator;
let recogniserBroken = (() => {
  if (isBrave()) return true;
  try { return typeof sessionStorage !== "undefined" && sessionStorage.getItem(BROKEN_KEY) === "1"; } catch { return false; }
})();
export function markRecogniserBroken() {
  recogniserBroken = true;
  try { sessionStorage.setItem(BROKEN_KEY, "1"); } catch { /* private mode */ }
}
/** Errors that mean the recogniser itself can't work here (not that the owner was quiet or said no). */
export const brokenRecogniserError = (code: string) => code === "network" || code === "service-not-allowed" || code === "language-not-supported";
export const recognitionSupported = () => ctor() !== null && !recogniserBroken;

/** The server answered that it can't transcribe (no key, over budget). Remembered for the visit so no screen asks again. */
let serverSttDown = false;
export const markServerSttDown = () => { serverSttDown = true; };
export const serverSttAvailable = () => !serverSttDown;
export const synthesisSupported = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";

let speechGeneration = 0;
let releaseAudio: (() => void) | undefined;
let playing = false;
const idleWaiters = new Set<() => void>();
let idleTimer: ReturnType<typeof setTimeout> | undefined;
const IDLE_SETTLE_MS = 300; // a beat after our voice stops, so the mic does not catch its tail
// Chrome's speechSynthesis sometimes never fires onend. Without a deadline the idle gate would stay closed for good and a
// "keep talking" conversation would stall silently, so every reply gets one, sized to its length and capped.
let watchdog: ReturnType<typeof setTimeout> | undefined;
export const speechDeadlineMs = (text: string) => Math.min(30_000, 8_000 + text.length * 90);
function armWatchdog(generation: number, text: string) {
  if (watchdog) clearTimeout(watchdog);
  watchdog = setTimeout(() => {
    watchdog = undefined;
    speechEnded(generation);
  }, speechDeadlineMs(text));
}

function speechEnded(generation: number) {
  if (generation !== speechGeneration) return;
  if (watchdog) { clearTimeout(watchdog); watchdog = undefined; }
  playing = false;
  scheduleIdle();
}
function scheduleIdle() {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    idleTimer = undefined;
    if (playing) return;
    const waiters = [...idleWaiters];
    idleWaiters.clear();
    for (const w of waiters) w();
  }, IDLE_SETTLE_MS);
}
/** Run `cb` once, after our own voice has been quiet for a moment. Returns a cancel function. */
export function whenSpeechIdle(cb: () => void): () => void {
  idleWaiters.add(cb);
  if (!playing) scheduleIdle();
  return () => void idleWaiters.delete(cb);
}
export const isSpeaking = () => playing;

export function stopSpeaking() {
  // Invalidate pending cloud requests before stopping audio. A late resolve or
  // rejection must not start playback (including the device fallback).
  speechGeneration++;
  playing = false;
  if (watchdog) { clearTimeout(watchdog); watchdog = undefined; }
  releaseAudio?.();
  if (synthesisSupported()) window.speechSynthesis.cancel();
  if (idleWaiters.size) scheduleIdle();
}

/** Audio asked for ahead of time, so a line Scout is about to say starts without the wait for it to be made. */
const ahead = new Map<string, Promise<Blob>>();
export function prefetchSpeech(text: string, lang: VoiceLang) {
  const key = `${lang}\n${text}`;
  if (ahead.has(key)) return;
  const audio = aiApi.speak(text, lang);
  audio.catch(() => undefined); // speakSmart sees the same failure and falls back to the device voice
  ahead.set(key, audio);
}
/**
 * Speak a reply. Only the newest, non-cancelled reply owns playback.
 * If cloud playback fails for the current reply, fall back to the device voice.
 */
export async function speakSmart(text: string, lang: VoiceLang, server: boolean, onEnd?: (playedToEnd: boolean) => void) {
  stopSpeaking();
  const generation = speechGeneration;
  playing = true;
  armWatchdog(generation, text);
  if (server) {
    let url: string | undefined;
    let release: (() => void) | undefined;
    let completed = false;
    try {
      const key = `${lang}\n${text}`;
      const early = ahead.get(key);
      ahead.delete(key);
      const blob = await (early ?? aiApi.speak(text, lang));
      if (generation !== speechGeneration) return;
      url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      const objectUrl = url;
      let released = false;
      release = () => {
        if (released) return;
        released = true;
        audio.onended = null;
        audio.onerror = null;
        audio.pause();
        URL.revokeObjectURL(objectUrl);
        if (releaseAudio === release) releaseAudio = undefined;
      };
      releaseAudio = release;
      const done = (playedToEnd: boolean) => {
        if (released) return;
        completed = true;
        release?.();
        if (generation === speechGeneration) {
          speechEnded(generation);
          onEnd?.(playedToEnd);
        }
      };
      audio.onended = () => done(true);
      audio.onerror = () => done(false);
      await audio.play();
      if (generation === speechGeneration && !completed) armWatchdog(generation, text);
      return;
    } catch {
      if (release) release();
      else if (url) URL.revokeObjectURL(url);
      if (generation !== speechGeneration || completed) return;
    }
  }
  speakDevice(text, lang, generation, onEnd);
}

export function speak(text: string, lang: VoiceLang, onEnd?: () => void) {
  stopSpeaking();
  playing = true;
  armWatchdog(speechGeneration, text);
  speakDevice(text, lang, speechGeneration, onEnd);
}

// Device voices carry no gender field, so go by the names Apple, Google and Microsoft ship for Indian languages.
const GIRLS_VOICE = /female|lekha|veena|isha|sangeeta|neerja|swara|heera|kalpana|ananya|aarohi|kavya|Google हिन्दी/i;

/**
 * Which device voice can say this text without mangling it. Devanagari needs a Hindi voice. Roman-script Hinglish
 * ("Aapki dukaan ka naam boliye") sounds right in an Indian English voice and like gibberish in a US or UK one, so it
 * gets an en-IN voice, then a Hindi one. With none of these installed, Scout stays quiet and the words stay on screen.
 * Scout sounds like a girl, so a woman's voice in either language beats a man's (a Mac's en-IN default, Rishi, is one).
 */
export function deviceVoiceFor(
  voices: Array<{ lang: string; name: string }>,
  text: string,
  lang: VoiceLang,
): { index: number; lang: VoiceLang } | null {
  const devanagari = /[\u0900-\u097F]/.test(text);
  const tryLangs: VoiceLang[] = devanagari ? ["hi-IN"] : lang === "hi-IN" ? ["en-IN", "hi-IN"] : ["en-IN", "hi-IN"];
  // Strict match: en-US also starts with "en", but it reads "dukaan" as gibberish.
  const norm = (v: { lang: string }) => v.lang.replace("_", "-").toLowerCase();
  const usable = tryLangs.flatMap((l) => {
    const ok = voices.map((v, i) => ({ v, i })).filter(({ v }) => (l === "hi-IN" ? norm(v).startsWith("hi") : norm(v) === "en-in"));
    // Natural-sounding voices first within a language.
    const rank = ({ v }: { v: { name: string } }) => (/google|microsoft|natural|neural/i.test(v.name) ? 0 : 1);
    return ok.sort((a, b) => rank(a) - rank(b)).map((o) => ({ ...o, lang: l }));
  });
  const best = usable.find(({ v }) => GIRLS_VOICE.test(v.name)) ?? usable[0];
  if (best) return { index: best.i, lang: best.lang };
  // Plain English still reads fine in any English voice.
  if (!devanagari && lang === "en-IN") {
    const i = voices.findIndex((v) => /^en/i.test(v.lang));
    if (i >= 0) return { index: i, lang: "en-IN" };
  }
  return null;
}

/** Chrome and Brave stop a single utterance after about 15 s, cutting Scout off mid-sentence: speak sentence by sentence. */
export function speechChunks(text: string, max = 180): string[] {
  const parts = text.replace(/\s+/g, " ").trim().split(/(?<=[.!?।])\s+/).filter(Boolean);
  const out: string[] = [];
  for (const p of parts) {
    if (p.length <= max) { out.push(p); continue; }
    let rest = p;
    while (rest.length > max) {
      const cut = Math.max(rest.lastIndexOf(", ", max), rest.lastIndexOf(" ", max));
      const at = cut > 40 ? cut + 1 : max;
      out.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}

function speakDevice(text: string, lang: VoiceLang, generation: number, onEnd?: (playedToEnd: boolean) => void) {
  if (generation !== speechGeneration) return;
  const finish = (playedToEnd: boolean) => {
    if (generation !== speechGeneration) return;
    speechEnded(generation);
    onEnd?.(playedToEnd);
  };
  if (!synthesisSupported() || !text.trim()) return finish(false);
  const synth = window.speechSynthesis;
  const voices = synth.getVoices();
  const spoken = prepareDeviceSpokenText(text, lang);
  // An empty list means the browser hasn't loaded its voices yet: speak with the language tag and let it choose.
  // Once voices are known and none can say this properly, stay quiet: silence beats gibberish.
  const pick = voices.length ? deviceVoiceFor(voices, spoken, lang) : { index: -1, lang };
  if (!pick) return finish(false);
  const chunks = speechChunks(spoken);
  let i = 0;
  let completed = false;
  // Matches Kavya's bright, birdlike lift on Sarvam (apps/api/src/ai/sarvam.ts) without tipping into a cartoon voice.
  const pitch = 1.12;
  const rate = 1.03;
  const next = () => {
    if (completed || generation !== speechGeneration) return;
    if (i >= chunks.length) { completed = true; return finish(true); }
    const u = new SpeechSynthesisUtterance(chunks[i++]!);
    u.lang = pick.lang;
    if (pick.index >= 0) u.voice = voices[pick.index] ?? null;
    u.rate = rate;
    u.pitch = pitch;
    u.onend = next;
    u.onerror = () => { if (!completed) { completed = true; finish(false); } };
    synth.speak(u);
  };
  next();
}

export interface VoiceInput {
  supported: boolean;
  listening: boolean;
  /** Asked for the mic but not recording yet (the browser permission prompt). `stop()` cancels it. */
  pending: boolean;
  error: string | null;
  /** `hold`: the owner is holding Space; listen through every pause until `stop()`, never cut a sentence short. */
  start: (o?: { hold?: boolean }) => boolean;
  stop: () => void;
  cancel: () => void;
}

/** How long a pause may last before a tap-started turn ends. Long enough for "umm…" mid-sentence in Hinglish. */
export const PATIENCE_MS = 2400;

/** Push-to-talk style: one utterance per start. `onFinal` fires once with the full transcript. */
type VoiceOpts = { lang: VoiceLang; onInterim: (text: string) => void; onFinal: (text: string, isFinal: boolean) => void; onTurnEnd?: (o: TurnOutcome) => void; onSilent?: () => boolean };

function useBrowserVoiceInput(opts: VoiceOpts & { onBroken: () => void }): VoiceInput {
  const [listening, setListening] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<RecognitionLike | null>(null);
  const handlers = useRef(opts);
  handlers.current = opts;

  // After unmount nothing may fire: the old session is dropped before it can call back into a dead component.
  useEffect(() => () => {
    const old = recRef.current;
    recRef.current = null;
    old?.abort();
  }, []);

  const start = useCallback((o?: { hold?: boolean }) => {
    const Ctor = ctor();
    if (!Ctor) return false;
    if (recRef.current) return false; // one session at a time: a second tap or a reopen must not stack mics
    stopSpeaking(); // never transcribe our own voice
    const rec = new Ctor();
    recRef.current = rec;
    rec.lang = handlers.current.lang;
    // Continuous, so a pause doesn't end the turn: Scout decides when the owner has finished, not the engine.
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    let finalText = "";
    let interimText = "";
    let failed = false;
    let broken = false;
    let patience: ReturnType<typeof setTimeout> | undefined;
    // A tapped turn ends after PATIENCE_MS of quiet once something was said; a held turn ends only on release.
    // How long Scout waits depends on what was said: quick after a finished sentence, patient after "aur…" or "matlab…".
    const waitForMore = () => {
      clearTimeout(patience);
      if (!o?.hold) patience = setTimeout(() => rec.stop(), Math.min(PATIENCE_MS, endOfTurnDelay(interimText)));
    };

    rec.onstart = () => {
      if (recRef.current !== rec) return;
      setError(null);
      setPending(false);
      setListening(true);
    };
    rec.onresult = (e) => {
      if (recRef.current !== rec) return;
      let fin = "";
      let interim = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i]!;
        if (r.isFinal) fin += r[0].transcript;
        else interim += r[0].transcript;
      }
      finalText = fin.trim();
      interimText = (fin + interim).trim();
      handlers.current.onInterim(interimText);
      waitForMore();
    };
    rec.onerror = (e) => {
      if (recRef.current !== rec) return;
      failed = !isQuietError(e.error); // Chrome reports plain silence as "no-speech": a quiet turn, not a failure
      if (brokenRecogniserError(e.error)) {
        // Not the owner's fault and not worth a red message: remember it and let Scout's own recorder take the turn.
        broken = true;
        markRecogniserBroken();
        return;
      }
      const msg = voiceErrorMessage(e.error);
      if (msg) setError(msg);
    };
    rec.onend = () => {
      clearTimeout(patience);
      if (recRef.current !== rec) return; // superseded or unmounted: stay silent
      recRef.current = null;
      setPending(false);
      setListening(false);
      // Some engines end without a final result; a clear interim transcript is still what the user said.
      const said = (finalText || interimText).trim();
      if (broken && !said) return handlers.current.onBroken();
      if (said && !failed) {
        handlers.current.onFinal(said, !!finalText && finalText === said);
        handlers.current.onTurnEnd?.("said");
      } else if (!failed && handlers.current.onSilent?.()) {
        setError(null); // another listener (Wispr Flow) owns this turn's words
      } else handlers.current.onTurnEnd?.(failed ? "error" : "quiet");
    };
    try {
      setPending(true);
      rec.start();
      return true;
    } catch {
      recRef.current = null;
      setPending(false);
      setError("The microphone is already in use. Wait a moment and tap the mic again.");
      handlers.current.onTurnEnd?.("error");
      return false;
    }
  }, []);

  const stop = useCallback(() => recRef.current?.stop(), []);

  const cancel = useCallback(() => {
    const rec = recRef.current;
    recRef.current = null;
    rec?.abort();
    setPending(false);
    setListening(false);
  }, []);

  return { supported: recognitionSupported(), listening, pending, error, start, stop, cancel };
}

/** What to say when neither ear can work: the browser has no usable recogniser and the server has no speech key. */
export const NO_EAR_MESSAGE =
  "I can't hear in this browser right now: voice needs Scout's speech service, which isn't switched on here. Type instead, it works the same.";

/**
 * One ear for every screen. The browser's recogniser where it really works (live words, no upload); otherwise, or the
 * moment it fails with a network error (Brave, a blocked Google service, a weak signal), Scout's own recorder: the clip
 * goes to /v1/ai/transcribe (Sarvam Saaras, good at Hinglish) and the turn carries on without the owner noticing.
 */
export function useVoiceInput(opts: VoiceOpts): VoiceInput {
  type Ear = "browser" | "recorder" | "vosk";
  const bestEar = (): Ear =>
    recognitionSupported() ? "browser"
      : recorderSupported() && serverSttAvailable() ? "recorder"
      : voskPossible() ? "vosk"
      : "browser";
  const [mode, setMode] = useState<Ear>(bestEar);
  const [noEar, setNoEar] = useState<string | null>(null);
  const handlers = useRef(opts);
  handlers.current = opts;
  const lastStart = useRef<{ hold?: boolean } | undefined>(undefined);
  const retry = useRef(false);
  // Move to the next ear that can work and take the same turn there at once; with none left, say so plainly.
  const fallBack = () => {
    const next = bestEar();
    if (next !== mode && (next !== "browser" || recognitionSupported())) {
      retry.current = true;
      setMode(next);
    } else {
      setNoEar(NO_EAR_MESSAGE);
      handlers.current.onTurnEnd?.("error");
    }
  };
  const browser = useBrowserVoiceInput({ ...opts, onBroken: fallBack });
  const recorder = useRecorderInput({
    lang: opts.lang,
    onFinal: (t) => handlers.current.onFinal(t, true),
    onInterim: (t) => handlers.current.onInterim(t),
    onTurnEnd: (o) => handlers.current.onTurnEnd?.(o),
    onSilent: () => handlers.current.onSilent?.() ?? false,
    onUnavailable: fallBack,
  });
  const vosk = useVoskInput({
    lang: opts.lang,
    onInterim: (t) => handlers.current.onInterim(t),
    onFinal: (t, f) => handlers.current.onFinal(t, f),
    onTurnEnd: (o) => handlers.current.onTurnEnd?.(o),
  });
  useEffect(() => {
    if (!retry.current) return;
    retry.current = false;
    (mode === "browser" ? browser : mode === "recorder" ? recorder : vosk).start(lastStart.current);
    // only when the ear changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);
  const ear = mode === "browser" ? browser : mode === "recorder" ? recorder : vosk;
  return {
    supported: browser.supported || recorder.supported || vosk.supported,
    listening: ear.listening || (mode === "recorder" && recorder.transcribing),
    pending: ear.pending || (mode === "vosk" && vosk.loading),
    error: noEar ?? ear.error,
    start: (o) => {
      lastStart.current = o;
      setNoEar(null);
      return ear.start(o);
    },
    stop: () => ear.stop(),
    cancel: () => { browser.cancel(); recorder.cancel(); vosk.cancel(); },
  };
}

/* ---------------------------------------------------------------- recorded speech (server STT) */

export const recorderSupported = () =>
  typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";

const pickMime = () => ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((m) => MediaRecorder.isTypeSupported?.(m)) ?? "";

const SPEECH_RMS = 0.025; // loudness that counts as speech on a normal mic
const MIN_SPEECH_RMS = 0.008; // a quiet laptop mic with noise suppression: still speech above this
const CALIBRATE_MS = 250; // listen to the room this long before deciding what counts as speech
const SILENCE_MS = NORMAL_END_MS; // without live captions, stop this long after the last speech (a held turn ignores it)
const HELD_MIN_MS = 500; // a held turn this long is sent even if the level meter never crossed the line
const NO_SPEECH_MS = 7000;
const MAX_MS = 15000;
const HOLD_MAX_MS = 90000; // a held turn: the owner decides when it ends

export interface RecorderInput extends VoiceInput {
  transcribing: boolean;
}

/**
 * Push-to-talk with server speech recognition: record, stop on silence, send the clip to /v1/ai/transcribe.
 * `onUnavailable` fires when the server cannot transcribe (no key, gateway down, over budget) so the caller can
 * switch to the browser recogniser. `onLevel` (0..1) is called every frame without re-rendering.
 */
export function useRecorderInput(opts: { script?: "roman"; lang: VoiceLang; onFinal: (text: string) => void; onUnavailable: (why: string) => void; onLevel?: (v: number) => void; onTurnEnd?: (o: TurnOutcome) => void; onInterim?: (text: string) => void; onSilent?: () => boolean }): RecorderInput {
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const transcription = useRef<AbortController | null>(null);
  const finalPending = useRef(false);
  const handlers = useRef(opts);
  handlers.current = opts;
  // Session lifecycle: `busy` covers asking for the mic through to the end of transcription, so a second start cannot stack a
  // second stream. `epoch` changes on unmount or cancel; a session from an older epoch releases the mic and says nothing.
  const guard = useRef(createSessionGuard());
  const cancelled = useRef(false);

  useEffect(() => {
    cancelled.current = false;
    const g = guard.current;
    return () => {
      cancelled.current = true;
      g.cancel();
      stopRef.current?.();
      transcription.current?.abort();
    };
  }, []);

  const start = useCallback(async (o?: { hold?: boolean }) => {
    if (!recorderSupported()) return;
    const hold = !!o?.hold;
    const g = guard.current;
    const mine = g.begin();
    if (mine === null) return;
    const stale = () => cancelled.current || g.isStale(mine);
    const turnEnd = (o: TurnOutcome) => { if (!stale()) handlers.current.onTurnEnd?.(o); };
    stopSpeaking(); // never record our own voice
    setError(null);
    setPending(true);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) {
      guard.current.end();
      if (stale()) return;
      setPending(false);
      const name = (e as DOMException).name;
      setError(voiceErrorMessage(name === "NotFoundError" ? "audio-capture" : "not-allowed"));
      turnEnd("error");
      return;
    }
    if (stale()) {
      setPending(false);
      // The component went away (or the owner cancelled) while the browser was asking. Never leave the mic light on.
      stream.getTracks().forEach((tr) => tr.stop());
      guard.current.end();
      return;
    }
    // Everything between getting the stream and starting the recorder can throw (unsupported mime, AudioContext limit).
    // The stream must then be released and the session guard freed, or the mic light stays on and every later tap is ignored.
    let rec: MediaRecorder;
    let ac: AudioContext | undefined;
    let analyser: AnalyserNode;
    const chunks: Blob[] = [];
    try {
      const mime = pickMime();
      // 16 kbps Opus: speech stays clear and a 10 s turn is about 20 KB, so it uploads on a weak 2G/3G signal.
      rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 16_000 });
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      ac = new AudioContext();
      analyser = ac.createAnalyser();
      analyser.fftSize = 1024;
      ac.createMediaStreamSource(stream).connect(analyser);
    } catch {
      stream.getTracks().forEach((tr) => tr.stop());
      void ac?.close().catch(() => {});
      guard.current.end();
      setPending(false);
      if (!stale()) {
        setError(voiceErrorMessage("audio-capture"));
        turnEnd("error");
      }
      return;
    }
    const audioCtx = ac;
    const buf = new Uint8Array(analyser.fftSize);
    const t0 = performance.now();
    let heard = false;
    let lastVoice = t0;
    let raf = 0;
    let stopped = false;
    // The room decides the speech line: a quiet mic behind noise suppression never reached the old fixed 0.025, so the
    // clip was thrown away as "no speech" and nothing the owner said went in.
    let floorSum = 0;
    let floorN = 0;
    let speechLine = SPEECH_RMS;

    // Live captions while recording: the browser's recogniser runs beside the recorder, so the owner sees their words
    // as they speak and Scout can tell a finished sentence from a pause on "aur…". The server transcript still decides.
    let caption = "";
    let captionAt = 0;
    let shadow: RecognitionLike | null = null;
    const Shadow = recognitionSupported() ? ctor() : null; // Brave's recogniser only throws network errors
    let browserCaption = "";
    const startShadow = () => {
      if (!Shadow || stopped || stale()) return;
      try {
        shadow = new Shadow();
        shadow.lang = handlers.current.lang;
        shadow.continuous = true;
        shadow.interimResults = true;
        shadow.maxAlternatives = 1;
        shadow.onresult = (e) => {
          let text = "";
          for (let i = 0; i < e.results.length; i++) text += e.results[i]![0].transcript;
          browserCaption = caption = text.trim();
          captionAt = performance.now(); // new words count as voice for the end-of-turn timer
          if (!stale() && caption) handlers.current.onInterim?.(caption);
        };
        shadow.onerror = () => {};
        shadow.onend = () => {};
        shadow.start();
      } catch { shadow = null; }
    };
    const stopShadow = () => {
      const recognizer = shadow;
      shadow = null;
      try { recognizer?.abort(); } catch { /* already stopped */ }
    };
    startShadow();

    // The fallback caption layer. The browser's recogniser streams to its maker's servers: on a weak village signal,
    // in Firefox, or when Wispr Flow holds it, it can stay silent. Then Scout cuts the same 16 kbps audio into 4.5 s
    // clips (about 9 KB each, fine on 2G) and has Sarvam transcribe each one as the owner speaks, so words still appear
    // live. Only clips with speech in them are sent; the full clip at the end still decides.
    let rolling: MediaRecorder | null = null;
    let rollTimer = 0;
    const rollText: string[] = [];
    const rollAbort = new AbortController();
    const rollClip = (n: number) => {
      if (stopped || browserCaption) return;
      const parts: Blob[] = [];
      const started = performance.now();
      let r: MediaRecorder;
      try {
        r = new MediaRecorder(stream, { ...(rec.mimeType ? { mimeType: rec.mimeType } : {}), audioBitsPerSecond: 16_000 });
      } catch { return; }
      rolling = r;
      r.ondataavailable = (e) => e.data.size && parts.push(e.data);
      r.onstop = () => {
        // The turn is over (finished, cancelled, the tab hidden): this clip is never sent. Only the full clip of a turn
        // the owner let finish is transcribed after that.
        if (stopped) return;
        if (lastVoice < started || browserCaption) return; // silence, or the browser's own captions came back
        void aiApi.transcribe(new Blob(parts, { type: r.mimeType || "audio/webm" }), handlers.current.lang, rollAbort.signal, handlers.current.script)
          .then((x) => {
            if (!x.text || stopped || stale() || browserCaption || finalPending.current) return;
            rollText[n] = x.text;
            handlers.current.onInterim?.(rollText.filter(Boolean).join(" "));
          })
          .catch(() => { /* a dropped clip only loses a caption; the final transcript is separate */ });
      };
      r.start();
      rollTimer = window.setTimeout(() => {
        if (r.state !== "inactive") r.stop();
        rollClip(n + 1);
      }, 4500);
    };
    // Best ear first: Sarvam's realtime stream through our relay (live partials, server VAD that copes with a noisy shop).
    // Where the relay isn't deployed it answers null quickly; then roll clips (at once with no recogniser, otherwise
    // after giving the browser's recogniser 2.5 s to produce words).
    let live: LiveListen | null = null;
    let rollStart = 0;
    const heardLive = (t: string) => {
      if (stale() || stopped) return;
      caption = t;
      captionAt = performance.now();
      handlers.current.onInterim?.(t);
    };
    const startFallback = () => {
      if (stopped || stale()) return;
      rollStart = window.setTimeout(() => rollClip(0), shadow ? 2500 : 0);
    };
    const recover = () => {
      if (stopped || stale()) return;
      live = null;
      browserCaption = "";
      startShadow();
      startFallback();
    };
    void openLiveListen(stream, handlers.current.lang, { partial: heardLive, final: heardLive, failed: recover }).then((l) => {
      if (stopped) { l?.stop(); return; }
      live = l;
      if (l) { stopShadow(); return; }
      startFallback();
    });

    const finish = () => {
      if (stopped) return;
      stopped = true;
      clearTimeout(rollStart);
      (live as LiveListen | null)?.stop();
      clearTimeout(rollTimer);
      rollAbort.abort(); // however the turn ends, caption clips still on their way are dropped, not transcribed
      try { if (rolling && rolling.state !== "inactive") rolling.stop(); } catch { /* already stopped */ }
      cancelAnimationFrame(raf);
      handlers.current.onLevel?.(0);
      stopShadow();
      if (rec.state !== "inactive") rec.stop();
    };
    stopRef.current = finish;

    const tick = () => {
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += ((v - 128) / 128) ** 2;
      const rms = Math.sqrt(sum / buf.length);
      handlers.current.onLevel?.(Math.min(1, rms * 6));
      const t = performance.now();
      if (t - t0 < CALIBRATE_MS) {
        floorSum += rms;
        floorN++;
        speechLine = Math.min(SPEECH_RMS, Math.max(MIN_SPEECH_RMS, (floorSum / floorN) * 3));
      } else if (rms > speechLine) {
        heard = true;
        lastVoice = t;
      }
      if (caption) {
        heard = true; // the recogniser heard words even if the meter stayed low
        lastVoice = Math.max(lastVoice, captionAt);
      }
      const quiet = caption ? endOfTurnDelay(caption) : SILENCE_MS;
      if (hold ? t - t0 > HOLD_MAX_MS
        : (heard && t - lastVoice > quiet) || (!heard && t - t0 > NO_SPEECH_MS) || t - t0 > MAX_MS) return finish();
      raf = requestAnimationFrame(tick);
    };

    rec.onstop = async () => {
      stream.getTracks().forEach((tr) => tr.stop());
      void audioCtx.close();
      stopRef.current = null;
      if (stale()) { guard.current.end(); return; }
      setListening(false);
      if (hold && performance.now() - t0 > HELD_MIN_MS) heard = true; // the owner held Space and spoke: always send it
      if (!heard) {
        guard.current.end();
        // Wispr Flow can hold the Mac's microphone, so Scout's own meter hears silence while Wispr hears the owner.
        if (handlers.current.onSilent?.()) return;
        setError(voiceErrorMessage("no-speech"));
        return turnEnd("quiet");
      }
      setTranscribing(true);
      finalPending.current = true;
      const controller = new AbortController();
      transcription.current = controller;
      let outcome: TurnOutcome = "error";
      try {
        const r = await aiApi.transcribe(new Blob(chunks, { type: rec.mimeType || "audio/webm" }), handlers.current.lang, controller.signal, handlers.current.script);
        if (stale()) return;
        if (!r.text) { setError("I couldn't make that out. Tap the mic and try again."); outcome = "quiet"; }
        else { handlers.current.onFinal(r.text); outcome = "said"; }
      } catch (e) {
        if (stale()) return;
        const err = e as ScoutApiError;
        // no key, gateway down, or budget used up: the caller switches to browser speech
        if (err.status === 503 || err.status === 429 || err.status === 0) {
          if (err.status !== 0) markServerSttDown();
          handlers.current.onUnavailable(err.message);
        }
        else setError(err.message);
      } finally {
        transcription.current = null;
        finalPending.current = false;
        guard.current.end();
        if (!stale()) setTranscribing(false);
      }
      turnEnd(outcome);
    };
    try {
      rec.start();
    } catch {
      stopShadow();
      stream.getTracks().forEach((tr) => tr.stop());
      void audioCtx.close();
      guard.current.end();
      setPending(false);
      setError(voiceErrorMessage("audio-capture"));
      turnEnd("error");
      return;
    }
    setPending(false);
    setListening(true);
    raf = requestAnimationFrame(tick);
  }, []);

  // While the browser is still asking for the mic there is no recording to stop: cancel the pending session instead.
  const stop = useCallback(() => {
    if (stopRef.current) stopRef.current();
    else if (guard.current.busy) {
      guard.current.cancel();
      setPending(false);
    }
  }, []);
  const cancel = useCallback(() => {
    guard.current.cancel();
    stopRef.current?.();
    transcription.current?.abort();
    setPending(false);
    setListening(false);
    setTranscribing(false);
  }, []);
  const tryStart = (o?: { hold?: boolean }) => {
    if (!recorderSupported() || guard.current.busy) return false;
    void start(o);
    return true;
  };
  return { supported: recorderSupported(), listening, pending, transcribing, error, start: tryStart, stop, cancel };
}
