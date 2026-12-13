import { useEffect, useRef, useState, type ReactNode } from "react";
import type { StreetReport } from "@scout/contracts";
import { Bird } from "../landing/Bird";
import { api } from "../lib/api";
import { isMapsLink } from "../lib/onboarding-intent";
import { speakSmart, stopSpeaking, useVoiceInput } from "../lib/voice";
import { chirp } from "../lib/feel";
import { bindSpaceHold } from "../lib/space-shortcut";
import { ScoutMic } from "./ScoutMic";
import { quickReply } from "../lib/turn-taking";
import { LiveMap } from "../landing/LiveMap";
import "../styles/voice-first.css";

type Language = "hi-IN" | "en-IN";
type Step = "shop" | "confirm";
type CreateInput = { name: string; sourceLink: string; language: Language; goal: string };
const prompts = {
  "hi-IN": { role: "नमस्ते! ये आपकी अपनी दुकान है, या आप किसी और के लिए काम करते हैं?", shop: "अपनी दुकान का नाम और इलाका बताइए।", confirm: "यही आपकी दुकान है न?", next: "आगे", yes: "हाँ, यही दुकान है" },
  "en-IN": { role: "Hello! Is this your own shop, or do you work for another business?", shop: "Tell me your shop’s name and area.", confirm: "Is this your shop?", next: "Continue", yes: "Yes, this is my shop" },
} as const;

export function VoiceWelcome({ controls, onCreate }: {
  controls: ReactNode; onCreate: (input: CreateInput, requestId: string) => Promise<void>;
}) {
  const [lang, setLang] = useState<Language>("hi-IN");
  const [step, setStep] = useState<Step>("shop");
  const [draft, setDraft] = useState("");
  const [report, setReport] = useState<Pick<StreetReport, "mode" | "shop">>();
  const [busy, setBusy] = useState(false);
  const [searching, setSearching] = useState("");
  const [error, setError] = useState("");
  const [talking, setTalking] = useState(false);
  const request = useRef<{ key: string; id: string }>(undefined);
  const pending = useRef(false);
  const lookup = useRef<AbortController>(undefined);
  useEffect(() => () => lookup.current?.abort(), []);
  const p = prompts[lang];
  const voice = useVoiceInput({ lang, onInterim: setDraft, onFinal: (text, isFinal) => {
    setDraft(text);
    if (!isFinal) return; // interim-only speech is editable, never an automatic action
    const instant = quickReply(text, lang);
    if (step === "shop" && instant) {
      // "Namaste" or "aap kya kar sakte ho?" is not a shop name: answer it, then ask for the shop again.
      setDraft("");
      say(`${instant} ${p.shop}`);
      return;
    }
    if (step === "shop") void submit(text, true);
    else if (/^(yes|yes this is my shop|haan|han|हाँ|हां|जी|हाँ यही दुकान है|हां यही दुकान है)[.!।]?$/i.test(text.trim())) void confirm();
    else if (/^(no|not my shop|nahi|नहीं|नही)[.!।]?$/i.test(text.trim())) retryShop();
  } });
  useEffect(() => () => stopSpeaking(), []);
  function say(text: string) {
    setTalking(true);
    void speakSmart(text, lang, false, () => setTalking(false));
  }
  function activate(from?: Element, hold = false) {
    if (busy) return;
    if (voice.listening) { voice.stop(); return; }
    stopSpeaking();
    setTalking(false);
    setError("");
    if (from) chirp(from);
    if (voice.supported) voice.start({ hold });
    else document.getElementById("welcome-answer")?.focus();
  }
  // The same keys as the workspace: hold Space to talk (finishes on release), tap Space to start or stop.
  const spaceHandlers = useRef({ onHoldStart: () => {}, onHoldEnd: () => {}, onTap: (_now: number) => {} });
  spaceHandlers.current = {
    onHoldStart: () => { if (!voice.listening) activate(undefined, true); },
    onHoldEnd: () => { if (voice.listening || voice.pending) voice.stop(); },
    onTap: () => activate(),
  };
  useEffect(() => bindSpaceHold(spaceHandlers), []);
  async function submit(text = draft, fromVoice = false) {
    if (pending.current || (!fromVoice && voice.listening)) return;
    const answer = text.trim();
    if (!answer) return;
    setError("");
    if (step !== "shop" || answer.length < 3) return;
    pending.current = true; setBusy(true); setSearching(answer);
    try {
      const controller = new AbortController();
      lookup.current = controller;
      const timer = window.setTimeout(() => controller.abort(), 12_000);
      let found: Pick<StreetReport, "mode" | "shop">;
      try { found = await api.shopLookup(answer, controller.signal); }
      finally { window.clearTimeout(timer); }
      if (controller.signal.aborted) return;
      if (found.mode !== "live") {
        setError("This server returned replay data, not a real shop. Use the demo or enter a link in manual setup.");
        return;
      }
      if (!found.shop.mapsUrl || !isMapsLink(found.shop.mapsUrl)) {
        setError("Scout couldn’t verify a Maps listing. Try the shop name and area again, or use manual setup.");
        return;
      }
      setReport(found); setStep("confirm"); setDraft("");
      say(found.shop.title + ". " + p.confirm);
    } catch (e) { setError(e instanceof Error && e.name === "AbortError" ? "The lookup took too long. Try again or use manual setup." : e instanceof Error ? e.message : "Scout couldn’t find your shop. Try again."); }
    finally { pending.current = false; setBusy(false); setSearching(""); }
  }
  function retryShop() { setStep("shop"); setReport(undefined); setDraft(""); setError(""); say(p.shop); }
  async function confirm() {
    if (pending.current || !report || report.mode !== "live" || !report.shop.mapsUrl || !isMapsLink(report.shop.mapsUrl)) return;
    const input = { name: report.shop.title.slice(0, 100), sourceLink: report.shop.mapsUrl, language: lang, goal: "Find the next profitable growth action for this shop." };
    const key = JSON.stringify(input);
    if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };
    pending.current = true; setBusy(true); setError("");
    try { await onCreate(input, request.current.id); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not create the workspace."); }
    finally { pending.current = false; setBusy(false); }
  }
  return <div className="account-screen voice-welcome">
    <header className="creative-header"><a href="/" className="creative-brand" aria-label="Scout home"><Bird size={28} />Scout</a>{controls}</header>
    <main className="welcome-main" aria-labelledby="welcome-title">
      <div className="welcome-stage">
      <h1 id="welcome-title">{p[step]}</h1>
      <div className="welcome-lang" role="group" aria-label="Conversation language">
        {(["hi-IN", "en-IN"] as const).map(l => <button type="button" key={l} className="btn btn-quiet" aria-pressed={lang === l} disabled={busy || voice.listening} onClick={() => { stopSpeaking(); setTalking(false); setLang(l); }}>{l === "hi-IN" ? "हिन्दी" : "English"}</button>)}
      </div>
      <p className="welcome-status" role="status">{busy ? step === "confirm" ? "Setting up your workspace…" : "Finding your business…" : voice.listening ? "Listening…" : talking ? "Scout is speaking…" : ""}</p>
      {step === "confirm" && report ? <div className="welcome-match">
        <strong>{report.shop.title}</strong><p>{report.shop.address ?? "Check the listing before continuing."}</p>
        <a href={report.shop.mapsUrl} target="_blank" rel="noreferrer">Check Google Maps</a>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void confirm()}>{p.yes}</button>
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={retryShop}>Not my shop</button>
        {voice.supported && <button type="button" className="btn btn-quiet" disabled={busy} aria-pressed={voice.listening} onClick={() => activate()}>{voice.listening ? "Stop listening" : "Say yes or no"}</button>}
        {draft && <p role="status">{draft}</p>}
      </div> : <>
        <ScoutMic listening={voice.listening} pending={voice.pending} disabled={busy || !voice.supported} onToggle={(e) => activate(e.currentTarget)} />
        <p className="welcome-hint">{voice.supported ? (lang === "hi-IN" ? "स्काउट को टैप करें, या स्पेस दबाकर रखें और बोलें।" : "Tap Scout, or hold Space and talk.") : "Type below, or dictate with Wispr Flow."}</p>
        <button className="text-link welcome-hear" type="button" disabled={busy || voice.listening} onClick={() => say(p[step])}>Hear the question</button>
      </>}
      {step === "shop" && searching && <LiveMap query={searching} step="Finding your shop on Google Maps" />}
      {step === "confirm" && report && <LiveMap query={report.shop.title} found={{ title: report.shop.title, address: report.shop.address }} />}
      {(error || voice.error) && <p className="creative-error" role="alert">{error || voice.error}</p>}
      <a className="welcome-manual" href={"/app/account" + location.search}>Other business, agency or manual setup</a>
      </div>
      {step !== "confirm" && (
        <form className="welcome-form" onSubmit={e => { e.preventDefault(); void submit(); }}>
          <label htmlFor="welcome-answer" className="sr-only">Your answer</label>
          <input id="welcome-answer" value={draft} maxLength={500} disabled={busy} onChange={e => setDraft(e.target.value)} placeholder="Or type the shop name and area" />
          <button className="btn btn-quiet" disabled={busy || voice.listening || !draft.trim()}>{p.next}</button>
        </form>
      )}
    </main>
  </div>;
}
