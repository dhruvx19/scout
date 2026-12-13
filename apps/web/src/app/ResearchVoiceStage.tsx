import { Bilingual } from "../lib/Bilingual";
import { useEffect, useRef, type DragEventHandler, type ReactNode, type RefObject } from "react";
import { VOICE_LANGS, isVoiceLang, type VoiceLang } from "../lib/voice-text";
import { chirp } from "../lib/feel";
import { ScoutMic } from "./ScoutMic";
import { ListeningScene } from "./ListeningScene";
import { GaliBackdrop } from "./GaliBackdrop";
import "../styles/voice-scene.css";

export default function ResearchVoiceStage({
  active, phase, heard = "", wispr, status, reply, error, available, busy, language, onLanguage, onTestVoice, testingVoice, onStart, onCaptureTalk, onEnd,
  onKeyboard, typing, orb, sourceMode, dropping, onDragOver, onDragLeave, onDrop,
}: {
  active?: boolean;
  phase?: "connecting" | "listening" | "thinking" | "speaking";
  /** What the owner has said so far this turn, live. */
  heard?: string;
  /** Wispr Flow beside Scout (desktop): the switch, and the inbox field Wispr types into. */
  wispr?: { on: boolean; waiting: boolean; onToggle: (on: boolean) => void; onText: (text: string) => void };
  status: string;
  reply?: string;
  error?: string | null;
  available: boolean;
  busy: boolean;
  language: VoiceLang;
  onLanguage: (languageIgnore: VoiceLang) => void;
  onTestVoice?: () => void;
  testingVoice?: boolean;
  onStart: () => void;
  /** Capture the reel being watched (a frame, its title and a copied link), then listen. */
  onCaptureTalk?: () => void;
  onEnd: () => void;
  /** Opens the text box under Scout, or closes it again. */
  onKeyboard: () => void;
  /** The text box is open: Scout makes room for it and the other ways in step aside. */
  typing?: boolean;
  orb: RefObject<HTMLDivElement | null>;
  sourceMode?: ReactNode;
  dropping?: boolean;
  onDragOver?: DragEventHandler<HTMLElement>;
  onDragLeave?: DragEventHandler<HTMLElement>;
  onDrop?: DragEventHandler<HTMLElement>;
}) {
  const endButton = useRef<HTMLButtonElement>(null);
  const inbox = useRef<HTMLTextAreaElement>(null);
  // While Scout listens with Wispr Flow, the cursor waits in the inbox so Wispr's text lands there; otherwise on End voice.
  useEffect(() => {
    if (!active) return;
    if (wispr?.on && inbox.current) {
      inbox.current.value = "";
      inbox.current.focus({ preventScroll: true });
    } else endButton.current?.focus({ preventScroll: true });
  }, [active, wispr?.on]);

  return (
    <section className={`voice-stage${dropping ? " is-drop" : ""}${typing ? " is-typing" : ""}`} aria-labelledby="voice-stage-title"
      onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
      {active ? <h1 id="voice-stage-title" className="sr-only">Research with Scout</h1> : (
        <div className="voice-stage-intro">
          <h1 id="voice-stage-title"><Bilingual en="Talk to Scout" hi="Scout से बात कीजिए" /></h1>
          <p id="voice-stage-direction" className="voice-direction">
            <Bilingual en="What to sell this week, or an ad you liked: just say it, in any language." hi="इस हफ़्ते क्या बेचना है, या कोई विज्ञापन जो पसंद आया: बस बता दीजिए, किसी भी भाषा में।" ms={5200} />
          </p>
        </div>
      )}
      <GaliBackdrop phase={active ? phase ?? "listening" : "idle"} />
      {active ? (
        <ListeningScene phase={phase ?? "listening"} heard={heard} stageRef={orb} />
      ) : (
        <ScoutMic listening={false} disabled={!available || busy} label="Start voice research" describedBy="voice-stage-direction"
          onToggle={(event) => { chirp(event.currentTarget); onStart(); }} />
      )}
      {!active && !typing && available && !busy && (
        <div className="voice-ways" role="group" aria-label="Two ways to talk to Scout">
          {/* two ways in, side by side: hold the long key and talk like a walkie-talkie, or tap and let Scout ask */}
          <button type="button" className="voice-way is-hold" onClick={onStart} data-space-ok>
            <span className="voice-spacebar" aria-hidden="true"><span>Space</span></span>
            <span className="voice-way-text">
              <Bilingual as="b" en="Hold Space and speak" hi="स्पेस दबाकर रखिए और बोलिए" />
              <Bilingual as="small" en="Let go, and Scout gets to work" hi="छोड़ते ही Scout काम पर लग जाती है" />
            </span>
          </button>
          <span className="voice-ways-or" aria-hidden="true">or</span>
          <button type="button" className="voice-way is-tap" onClick={onStart} data-space-ok>
            <span className="voice-tap" aria-hidden="true"><svg viewBox="0 0 32 32"><circle cx="16" cy="12" r="6" /><circle cx="16" cy="12" r="11" /><path d="M14 13v12l-3-3M14 25h7l3-6v-4a2 2 0 0 0-4 0" /></svg></span>
            <span className="voice-way-text">
              <Bilingual as="b" en="Tap Scout once" hi="Scout पर एक बार टैप कीजिए" />
              <Bilingual as="small" en="Scout asks, you just answer" hi="Scout पूछेगी, आप बस जवाब दीजिए" />
            </span>
          </button>
        </div>
      )}
      {!active && !typing && available && !busy && (
        <button type="button" className="voice-phone-talk" onClick={onStart}>
          <span aria-hidden="true" className="voice-phone-dot" /> <Bilingual en="Tap to talk" hi="बोलने के लिए टैप कीजिए" />
        </button>
      )}
      {!active && !typing && available && !busy && onCaptureTalk && (
        <button type="button" className="voice-capture" onClick={onCaptureTalk} data-space-ok>
          <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="4" width="16" height="11" rx="2" /><path d="M7 18h6M10 15v3" /></svg>
          <Bilingual en="Watching a reel? Show Scout your screen" hi="रील देख रहे हैं? Scout को स्क्रीन दिखाइए" />
        </button>
      )}
      <p className="voice-status" role="status">{status}</p>
      {active && phase === "listening" && !reply && !heard && (
        <p className="voice-direction">Say hi, or tell Scout what you want to sell this week.</p>
      )}
      {reply && <p className="voice-reply">{reply}</p>}
      {error && <p className="voice-note voice-note-error" role="alert">{error}</p>}
      <div className="voice-stage-actions">
        {active && <button className="btn btn-quiet" type="button" ref={endButton} data-space-ok onClick={onEnd}>End voice</button>}
        <button className="text-link" type="button" onClick={onKeyboard}>{typing ? "Hide the text box" : "Type instead"}</button>
        {!active && (
          <>
            <select aria-label="Speech language" value={language} disabled={busy}
              onChange={(event) => { if (isVoiceLang(event.target.value)) onLanguage(event.target.value); }}>
              {VOICE_LANGS.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
            </select>
            {onTestVoice && (
              <button className="text-link" type="button" disabled={busy} aria-pressed={!!testingVoice} onClick={onTestVoice}>
                {testingVoice ? "Stop test" : "Test voice"}
              </button>
            )}
          </>
        )}
      </div>
      {wispr && (
        <label className="wispr-switch">
          <input type="checkbox" checked={wispr.on} disabled={active} onChange={(e) => wispr.onToggle(e.target.checked)} />
          <span>Start Wispr Flow with Scout</span>
          {wispr.on && !active && <small className="wispr-tip">Browser asks once: tick “Always allow”, then click Open Wispr Flow.</small>}
        </label>
      )}
      {active && wispr?.on && (
        <textarea ref={inbox} className="wispr-inbox" data-space-ok aria-label="Wispr Flow types your words here"
          onInput={(e) => wispr.onText(e.currentTarget.value)}
          // A tap on Scout or a button moves focus; Wispr types into whatever is focused, so keep the cursor here.
          onBlur={(e) => { const box = e.currentTarget; setTimeout(() => { const a = document.activeElement; if (box.isConnected && !(a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement || a instanceof HTMLSelectElement)) box.focus({ preventScroll: true }); }, 0); }} />
      )}
      {sourceMode}
    </section>
  );
}
