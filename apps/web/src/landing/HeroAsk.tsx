import { useEffect, useId, useRef, useState } from "react";
import { Bird } from "./Bird";
import { voskPossible } from "../lib/vosk-ear";
import { NO_EAR_MESSAGE, recognitionSupported, recorderSupported, speakSmart, stopSpeaking, useRecorderInput, useVoiceInput } from "../lib/voice";
import type { TurnOutcome } from "../lib/voice-session";
import { voiceSampleText, type VoiceLang } from "../lib/voice-text";
import { fixScoutWords } from "../lib/turn-taking";
import { GREETING, HERO_LANGS, heroLangOf, SEARCHING_SAID, TOO_SHORT_SAID, TRY_SHOPS, isMapsLink, readHeard, type HeroLang } from "./hero-talk";
import "../styles/hero-ask.css";
import { MapsGuide } from "./MapsGuide";
import { HerePicker } from "./HerePicker";
import { setShowLang } from "./street-viz";

type NearInfo = { city?: string | null; shops?: Array<{ name: string }> } | null;
const sessionNear = (): NearInfo => { try { return JSON.parse(sessionStorage.getItem("scout.near") ?? "null"); } catch { return null; } };
/** Real shops near the visitor, written the way an owner would type their own: "name, city". */
const localExamples = (n: NearInfo): string[] =>
  n?.city ? (n.shops ?? []).filter((x) => !x.name.endsWith("…")).slice(0, 5).map((x) => `${x.name}, ${n.city}`) : [];

type Phase = "idle" | "greeting" | "listening" | "thinking";

/**
 * The hero's one control, made for someone who has never used an AI tool. One wide field with a "Try: ..." example that
 * changes every few seconds, a Paste button for a Maps link, and Scout himself as the button: with words in the field
 * he looks them up; with an empty field he starts talking, and what the owner says is typed into the field as they say
 * it. "How do I get my Maps link?" is answered only when asked, in words and in three small pictures.
 */
/** `struggle`: how many lookups have failed in a row. The location finder and the Maps-link guide appear only then. */
export function HeroAsk({ text, setText, onAsk, busy, struggle = 0, example: fixedExample }: { text: string; setText: (t: string) => void; onAsk: (q: string, o?: { voice?: HeroLang }) => void; busy: boolean; struggle?: number; /** the one shop the examples may offer when this server can only answer that one (replay) */ example?: string }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [lang, setLang] = useState<HeroLang>("hinglish");
  const [phase, setPhase] = useState<Phase>("idle");
  const [help, setHelp] = useState(false);
  const [here, setHere] = useState(false);
  const [line, setLine] = useState("");
  const [focused, setFocused] = useState(false);
  const [pasteNote, setPasteNote] = useState("");
  // Hindi shows Devanagari; Hinglish and English show English (an owner who speaks Hinglish reads English).
  const show = lang === "hindi" ? "hi" : "en";
  useEffect(() => { setShowLang(show); }, [show]);

  // "Try: Haldiram's, Chandni Chowk, Delhi", then the next shop, typed out letter by letter.
  const [tryIdx, setTryIdx] = useState(0);
  const [typed, setTyped] = useState(0);
  // Examples from the visitor's own city when the backdrop found real shops around them ("Iyengar Bakery, Bengaluru").
  const [localTry, setLocalTry] = useState<string[]>(() => localExamples(sessionNear()));
  useEffect(() => {
    const on = (e: Event) => setLocalTry(localExamples((e as CustomEvent).detail));
    addEventListener("scout:near", on);
    return () => removeEventListener("scout:near", on);
  }, []);
  const tries = fixedExample ? [fixedExample] : localTry.length >= 2 ? localTry : TRY_SHOPS;
  const example = tries[tryIdx % tries.length]!;
  const showExample = !text && !focused && phase === "idle";
  useEffect(() => {
    if (!showExample || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setTyped(example.length); return; }
    if (typed < example.length) { const t = setTimeout(() => setTyped((n) => n + 1), 38); return () => clearTimeout(t); }
    const t = setTimeout(() => { setTryIdx((i) => i + 1); setTyped(0); }, 2600);
    return () => clearTimeout(t);
  }, [showExample, typed, example]);

  // "Hear Scout": one sample line in Hindi or English, in the same Sarvam voice a conversation uses. Tap again to stop.
  const [hearing, setHearing] = useState<VoiceLang | null>(null);
  const hear = (l: VoiceLang) => {
    if (hearing === l) { stopSpeaking(); setHearing(null); return; }
    const words = voiceSampleText(l);
    setLine(words);
    setHearing(l);
    void speakSmart(words, l, true, () => setHearing((h) => (h === l ? null : h))).catch(() => setHearing(null));
  };

  const say = (words: string, then?: () => void, language = lang) => {
    setLine(words);
    void speakSmart(words, HERO_LANGS.find(l => l.id === language)!.speak, true, () => then?.()).catch(() => then?.());
  };

  // Two ears. The browser's recogniser types live but streams to its maker's servers, so on a weak signal or in a
  // browser without it, the recorder takes over: 16 kbps audio to Sarvam, with rolling captions while the owner speaks.
  // Sarvam first: better at Hinglish and Indian names, and it works in Brave and Safari. The browser recogniser is the
  // fallback when the server has no speech key.
  const [useRec, setUseRec] = useState(() => recorderSupported());
  const ears = {
    lang: "hi-IN" as const, // Sarvam codemix hears Hindi, Hinglish and English in one turn: no switch needed
    onInterim: (t: string) => setText(fixScoutWords(t)),
    onFinal: (said: string) => {
      const language = heroLangOf(said, lang);
      setLang(language);
      const heard = readHeard(fixScoutWords(said));
      if (heard.kind === "help") {
        // The guide speaks each step itself; Scout stops listening until the owner comes back with a link.
        setText("");
        setLine("");
        setHelp(true);
        setPhase("idle");
        return;
      }
      if (heard.kind === "short" || heard.kind === "empty") {
        setPhase("greeting");
        return say(TOO_SHORT_SAID[language], listen, language);
      }
      setText(heard.query);
      setPhase("thinking");
      say(SEARCHING_SAID[language](heard.query), undefined, language);
      onAsk(heard.query, { voice: language });
    },
    onTurnEnd: (o: TurnOutcome) => { if (o !== "said") setPhase((p) => (p === "listening" ? "idle" : p)); },  };
  const browserEar = useVoiceInput(ears);
  // A shop name for a Maps search: ask Sarvam for Roman letters ("Asha Tiffins"), not "आशा टिफिन्स".
  const recorderEar = useRecorderInput({ ...ears, script: "roman", onFinal: (said: string) => ears.onFinal(said), onUnavailable: () => {
    // The server has no speech key. The shared ear picks the next one that works here: the browser's recogniser, or
    // Scout's offline ears (Vosk) in Brave and Firefox. With none, it says so.
    setUseRec(false);
    setPhase("idle");
    setLine(recognitionSupported() || voskPossible() ? "Ek baar phir Scout pe tap karke boliye." : NO_EAR_MESSAGE);
    if (!recognitionSupported() && !voskPossible()) input.current?.focus();
  } });
  const voice = useRec ? recorderEar : browserEar;
  // the browser's recogniser failed (no network to its servers, blocked, busy): switch ears and listen again once
  const switched = useRef(false);
  useEffect(() => {
    if (!useRec && browserEar.error && recorderSupported() && !switched.current) {
      switched.current = true;
      setUseRec(true);
    }
  }, [browserEar.error, useRec]);
  useEffect(() => {
    if (useRec && switched.current && phase === "idle") {
      setPhase("listening");
      if (!recorderEar.start()) setPhase("idle");
    }
    // only when the switch happens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useRec]);

  const listen = () => {
    setPhase("listening");
    if (!voice.start()) setPhase("idle");
  };
  const startTalk = () => {
    if (!voice.supported) {
      setLine("This browser can't listen. Type the shop's name, or open Scout in Chrome.");
      input.current?.focus();
      return;
    }
    setNeedsArea(false);
    setText("");
    setPhase("greeting");
    say(GREETING[lang], () => listen());
  };
  const stopTalk = () => {
    setLine("");
    voice.cancel();
    stopSpeaking();
    setPhase("idle");
  };
  useEffect(() => { if (!busy && phase === "thinking") { setLine(""); setPhase("idle"); } }, [busy, phase]);

  const [needsArea, setNeedsArea] = useState(false);
  const onBird = () => {
    if (busy) return;
    if (phase === "listening" || phase === "greeting") return stopTalk();
    const q = text.trim();
    if (q.length >= 3) { setLang((cur) => heroLangOf(q, cur)); onAsk(q); }
    else if (q) {
      setNeedsArea(true);
      input.current?.focus();
    } else startTalk();
  };

  // Space anywhere outside a field: start talking (the same as tapping Scout).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || busy || text.trim()) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, button, a, [contenteditable='true']")) return;
      // Only while the hero is on screen.
      const r = input.current?.getBoundingClientRect();
      if (!r || r.bottom < 0 || r.top > window.innerHeight) return;
      e.preventDefault();
      if (phase === "idle") startTalk();
      else stopTalk();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const paste = async () => {
    setPasteNote("");
    try {
      const got = (await navigator.clipboard.readText()).trim();
      if (!got) return setPasteNote("Nothing copied yet. Copy your shop's Maps link first.");
      setText(got.slice(0, 500));
      if (isMapsLink(got)) onAsk(got);
      else input.current?.focus();
    } catch {
      setPasteNote("Press and hold in the box, then tap Paste.");
      input.current?.focus();
    }
  };

  const talking = phase === "listening" || phase === "greeting";
  // Talking to Scout stops a sample, so its dot goes out too.
  useEffect(() => { if (talking) setHearing(null); }, [talking]);
  // Scout's circle lights up as the pointer comes near it: --near goes 0 → 1 within 260 px of its centre.
  const birdRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (window.matchMedia("(hover: none)").matches) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const b = birdRef.current;
        if (!b) return;
        const r = b.getBoundingClientRect();
        const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
        b.style.setProperty("--near", Math.max(0, Math.min(1, 1 - (d - 56) / 260)).toFixed(3));
      });
    };
    addEventListener("pointermove", onMove, { passive: true });
    return () => { removeEventListener("pointermove", onMove); cancelAnimationFrame(raf); };
  }, []);
  return (
    <div className={`hero-ask is-${phase}`}>
      <form className="ha-row" onSubmit={(e) => { e.preventDefault(); onBird(); }}>
        <label htmlFor={id} className="sr-only">Your shop's name and area, or its Google Maps link</label>
        <div className={`ha-field${phase === "listening" ? " is-live" : ""}`}>
          <input
            id={id}
            ref={input}
            className="move-input ha-input"
            value={text}
            onChange={(e) => { setNeedsArea(false); setText(e.target.value); }}
            aria-invalid={needsArea || undefined}
            aria-describedby={needsArea ? id + "-area" : undefined}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={phase === "listening" ? "Listening… bolte jaiye" : showExample ? "" : "Shop name and area, or Maps link"}
            autoComplete="off"
            enterKeyHint="go"
          />
          {showExample && (
            <button type="button" className="ha-try" onClick={() => { setText(example); onAsk(example); }} aria-label={`Try ${example}`}>
              <span className="ha-try-k">Try</span>
              <span className="ha-try-v">{example.slice(0, typed)}<i aria-hidden="true" /></span>
            </button>
          )}
          {!text && phase === "idle" && (
            <button type="button" className="ha-paste" onClick={() => void paste()}>
              <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="3" width="10" height="14" rx="2" /><path d="M8 3.5h4v2H8z" /></svg>
              Paste link
            </button>
          )}
        </div>
        <button ref={birdRef} type="submit" className={`ha-bird${talking ? " is-talking" : ""}`} disabled={busy}
          aria-label={talking ? "Stop talking to Scout" : text.trim() ? "Ask Scout" : "Talk to Scout"}>
          <Bird size={84} tile={false} pose={talking ? "stand" : "sit"} look={phase === "thinking" ? "scan" : undefined} />
          <span className="ha-bird-label">{talking ? "Stop" : text.trim() ? "Ask Scout" : "Talk"}</span>
        </button>
      </form>

      <div className="ha-under">
        <p className="ha-nudge">
          {talking ? (
            <span className="ha-live"><i aria-hidden="true" /> {phase === "greeting" ? "Scout is speaking…" : "Listening. Bolte jaiye, words appear above."}</span>
          ) : (
            <>Tap <b>Scout</b> to talk<span className="ha-desk"> or press <kbd>Space</kbd></span></>
          )}
        </p>
        {!talking && (
          <p className="ha-hear">
            <span className="ha-hear-k">Hear Scout</span>
            {(["hi-IN", "en-IN"] as const).map((l, i) => (
              <span key={l} className="ha-hear-item">
                {i > 0 && <span aria-hidden="true" className="ha-hear-sep">·</span>}
                <button type="button" className="ha-hear-link" lang={l === "hi-IN" ? "hi" : "en"} aria-pressed={hearing === l}
                  aria-label={hearing === l ? (l === "hi-IN" ? "Stop Scout's Hindi sample" : "Stop Scout's English sample") : l === "hi-IN" ? "Hear Scout speak Hindi" : "Hear Scout speak English"}
                  onClick={() => hear(l)}>
                  <i aria-hidden="true" />{l === "hi-IN" ? "हिन्दी" : "English"}
                </button>
              </span>
            ))}
          </p>
        )}
        {(struggle > 0 || here || help) && (<>
        <button type="button" className="ha-here" onClick={() => { setHelp(false); setHere((h) => !h); }} aria-expanded={here}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 18s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10z" /><circle cx="10" cy="8" r="2.2" /></svg>
          {show === "hi" ? "दुकान पे हैं? लोकेशन से ढूँढिए" : "At the shop? Use my location"}
        </button>
        <button type="button" className="ha-help-link" onClick={() => { setHere(false); setHelp((h) => !h); }} aria-expanded={help}>
          Maps link kaise milega?
        </button>
        </>)}
      </div>

      {needsArea && <p className="ha-line" id={id + "-area"} role="alert">
        {/[\u0900-\u097F]/.test(text) || show === "hi" ? "दुकान के नाम के साथ अपना इलाका भी लिखें।" : "Add your area after the shop name, for example RK, Bareilly."}
      </p>}
      {!needsArea && (line || pasteNote || voice.error) && <p className="ha-line" aria-live="polite">{pasteNote || voice.error || line}</p>}

      {here && (
        <HerePicker
          lang={show}
          onClose={() => setHere(false)}
          onPick={(q, title) => { setHere(false); setText(title); onAsk(q); }}
          onTypeName={(area) => {
            setHere(false);
            setText(area ? `, ${area}` : "");
            requestAnimationFrame(() => { input.current?.focus(); input.current?.setSelectionRange(0, 0); });
          }}
        />
      )}
      {help && <MapsGuide lang={show} onClose={() => { setHelp(false); input.current?.focus(); }} />}
    </div>
  );
}
