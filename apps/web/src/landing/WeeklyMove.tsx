import { useEffect, useId, useRef, useState } from "react";
import type { StreetReport, WeeklyMove as Move } from "@scout/contracts";
import { api, ScoutApiError, weeklyMoveLive } from "../lib/api";
import { MoveCard } from "./MoveCard";
import { Coach, coachSeen } from "../lib/coach";
import { tourFor } from "./tour";
import { Journey, journeyAt } from "./Journey";
import { CallMe } from "./CallMe";
import { speakSmart, whenSpeechIdle } from "../lib/voice";
import { createSpeechQueue } from "../lib/speech-queue";
import { FOUND_SAID, HEARD_CUSTOMERS_SAID, HERO_LANGS, streetOf, type HeroLang } from "./hero-talk";

import { LiveMap } from "./LiveMap";
import { moveReelEntry } from "../lib/move-reel";
import { ScoutThinking } from "./ScoutThinking";
import { HeroAsk } from "./HeroAsk";
import { AskScout } from "./AskScout";
import { MapsGuide } from "./MapsGuide";
import { showLang } from "./street-viz";
import { ScoutSays, StreetCharts } from "./StreetCharts";
import { applyStep, emptyProgress, type Progress } from "./street-viz";
import { lookupRecovery, retryMoveWhenOnline, savedMoveFor } from "./weekly-move-recovery";
import { ageOf, recall, remember } from "./shop-memory";

/** The invented sample shop in the replay fixture. Offered only when the API runs on replay, and labelled so. */
const SAMPLE = "Masala & Co. Café, Indiranagar";
/** The last answer, kept on this phone so a weak signal still shows something useful (it is public listing data). */
const LAST_KEY = "scout.lastMove";
type Saved = { query: string; at: number; report: StreetReport; move: Move };
const saveLast = (v: Saved) => { try { localStorage.setItem(LAST_KEY, JSON.stringify(v)); } catch { /* storage full or off */ } };
const loadLast = (): Saved | null => { try { const v = localStorage.getItem(LAST_KEY); return v ? (JSON.parse(v) as Saved) : null; } catch { return null; } };
/** One short line, said out loud in a shop: "What will sell this week? Ask Scout." */
const HERO_LINE = "Is hafte kya bechein? Scout se poochho.";

type State =
  | { kind: "idle" }
  | { kind: "loading"; query: string }
  | { kind: "error"; message: string }
  | { kind: "done"; report: StreetReport; move: Move; savedAt?: number; query?: string; rememberedAt?: number };


/**
 * "Is hafte dukaan mein kya chalega?" for anyone, signed out: one field (name and area, an address, or a Maps link), one
 * answer, every line linked to where it came from. It is the free taste of Scout's research that brings owners to sign up.
 * The answer is the decision (what to promote and why); making the reel is the next step, in the app.
 */
export function WeeklyMove({ primary = false, inApp = false }: { primary?: boolean; inApp?: boolean }) {
  const Heading = primary ? "h1" : "h2";
  const id = useId();
  const [text, setText] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  // Failed lookups in a row. Scout offers the location finder after one and opens the Maps-link guide after two:
  // help appears when the owner is struggling, not before.
  const [struggle, setStruggle] = useState(0);
  // Nudge only after a quiet moment, so the page doesn't talk over someone already reading or typing.
  const [idleNudge, setIdleNudge] = useState(false);
  useEffect(() => {
    // Once per browser, like the first-answer coach: a returning owner is not rung again.
    if (!primary || inApp || coachSeen("hero-start")) return;
    // Only someone who has done nothing at all for 20 s gets the hint; scrolling, typing or moving the pointer means
    // they are finding their own way, so the wait starts over.
    let t = setTimeout(() => setIdleNudge(true), 20_000);
    const busy = () => { clearTimeout(t); t = setTimeout(() => setIdleNudge(true), 20_000); };
    const evs = ["pointermove", "scroll", "keydown", "touchstart"] as const;
    evs.forEach((e) => addEventListener(e, busy, { passive: true }));
    return () => { clearTimeout(t); evs.forEach((e) => removeEventListener(e, busy)); };
  }, [primary, inApp]);
  const [replay, setReplay] = useState(false);
  const [callOn, setCallOn] = useState(false);
  const [progress, setProgress] = useState<Progress>(emptyProgress);
  const result = useRef<HTMLDivElement>(null);
  const live = useRef<HTMLDivElement>(null);
  const failure = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (state.kind === "loading") {
      live.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
    } else if (state.kind === "error") {
      failure.current?.focus({ preventScroll: true });
      failure.current?.scrollIntoView({ behavior: "instant", block: "center" });
    }
  }, [state.kind]);
  const answerRoot = useRef<HTMLDivElement>(null);
  const run = useRef<AbortController | null>(null);

  useEffect(() => {
    const ctl = new AbortController();
    api.health(ctl.signal).then((h) => { setReplay(h.mode === "replay"); setCallOn(h.moveCall === "on"); }).catch(() => undefined);
    return () => ctl.abort();
  }, []);

  const announcements = useRef(createSpeechQueue(whenSpeechIdle));
  useEffect(() => {
    const queue = announcements.current;
    return () => { run.current?.abort(); queue.clear(); };
  }, []);

  // Scout speaks up mid-lookup only after a spoken question: once when the shop is found, once when customers' words are in
  const voiceLang = useRef<HeroLang | null>(null);
  const spoke = useRef({ shop: false, words: false });
  useEffect(() => {
    const L = voiceLang.current;
    if (!L || state.kind !== "loading") return;
    const speakIn = HERO_LANGS.find((x) => x.id === L)!.speak;
    if (progress.shop && !spoke.current.shop) {
      spoke.current.shop = true;
      announcements.current.add(() => void speakSmart(FOUND_SAID[L](progress.shop!.title, streetOf(progress.shop!.address)), speakIn, true).catch(() => {}));
    }
    if (progress.phrases[0] && spoke.current.shop && !spoke.current.words) {
      spoke.current.words = true;
      announcements.current.add(() => void speakSmart(HEARD_CUSTOMERS_SAID[L](progress.phrases[0]!), speakIn, true).catch(() => {}));
    }
  }, [progress, state.kind]);

  // The owner answered Scout's question: the same street (cached on the server, no new provider calls) with their pick.
  const [answering, setAnswering] = useState(false);
  const answerOwner = async (said: string) => {
    if (state.kind !== "done") return;
    const query = state.query ?? state.report.shop.title;
    setAnswering(true);
    try {
      const { report, move } = await api.weeklyMove(query, undefined, said);
      remember({ query, at: Date.now(), report, move });
      setState({ kind: "done", report, move, query });
      void speakSmart(move.spoken, "hi-IN", true).catch(() => {});
    } catch {
      setAnswering(false);
      return;
    }
    setAnswering(false);
  };

  const ask = async (q: string, o?: { voice?: HeroLang; fresh?: boolean }) => {
    const query = q.trim();
    if (query.length < 3) return;
    // The same shop asked again within a day: answer at once from this device, no wait and no provider spend.
    const known = o?.fresh ? null : recall<StreetReport, Move>(query);
    if (known) {
      run.current?.abort();
      setState({ kind: "done", report: known.report, move: known.move, query, rememberedAt: known.at });
      setStruggle(0);
      requestAnimationFrame(() => result.current?.scrollIntoView({ block: "start" }));
      return;
    }
    announcements.current.clear();
    voiceLang.current = o?.voice ?? null;
    spoke.current = { shop: false, words: false };
    run.current?.abort();
    const ctl = new AbortController();
    run.current = ctl;
    setProgress(emptyProgress());
    setState({ kind: "loading", query });
    try {
      // Each real step arrives as it happens (the shop, the street, the reviews, the ad checks).
      const { report, move } = await weeklyMoveLive(query, (e) => setProgress((p) => applyStep(p, e)), ctl.signal);
      if (ctl.signal.aborted) return;
      announcements.current.clear(); // a "still looking" line has no place once the answer is in
      saveLast({ query, at: Date.now(), report, move });
      remember({ query, at: Date.now(), report, move });
      setState({ kind: "done", report, move, query });
      setStruggle(0);
      // Land on what Scout is about to say, with its Stop button. Focus without scrolling, then scroll deliberately:
      // focus() ignores scroll-margin, so on a phone the card ended up under the sticky header.
      requestAnimationFrame(() => {
        result.current?.focus({ preventScroll: true });
        result.current?.scrollIntoView({ block: "start" });
      });
    } catch (e) {
      if (ctl.signal.aborted || (e as Error).name === "AbortError") return;
      // No signal: show the last answer from this phone, and ask again by itself when the signal is back.
      const offline = !navigator.onLine || (e instanceof ScoutApiError && e.status === 0);
      const last = offline ? savedMoveFor(loadLast(), query) : null;
      if (offline) retryMoveWhenOnline(window, ctl.signal, () => void ask(query, o));
      if (last) return setState({ kind: "done", report: last.report, move: last.move, savedAt: last.at });
      setState({ kind: "error", message: e instanceof ScoutApiError && e.message ? e.message : "Something went wrong. Try again in a moment." });
      announcements.current.clear();
      const language = voiceLang.current;
      const recovery = lookupRecovery(e instanceof ScoutApiError ? e.code : undefined, language, struggle);
      setStruggle(recovery.attempts);
      if (recovery.speech) {
        void speakSmart(recovery.speech, language === "english" ? "en-IN" : "hi-IN", true).catch(() => {});
      }
    }
  };

  const done = state.kind === "done" ? state : null;
  // the first answer in this browser: once Scout has finished saying it, walk the owner to the next step
  const [coachOn, setCoachOn] = useState(false);
  const [tourRun, setTourRun] = useState(0);
  const replayTour = () => { setTourRun((n) => n + 1); setCoachOn(true); };
  // The walkthrough is offered, never pushed: once Scout has finished speaking, the "walk me through it" button glows.
  // It opens only when the owner taps it, so Scout steps in when someone wants help, not before.
  const [offerTour, setOfferTour] = useState(false);
  useEffect(() => {
    if (!done) return;
    setOfferTour(false);
    let cancel = () => {};
    // after Scout has started on the answer (ScoutSays), so the glow waits for it to finish
    const t = setTimeout(() => { cancel = whenSpeechIdle(() => setOfferTour(!coachSeen("first-answer"))); }, 2500);
    return () => { clearTimeout(t); cancel(); };
  }, [done]);

  return (
    <section className={`band move${primary ? " move-primary" : ""}${inApp ? " move-in-app" : ""}`} id="this-week" aria-labelledby="move-h">
      <header className="move-head">
        {inApp ? (
          // In the workspace the bird above already asks; this is the same lookup as the home page, for any shop.
          <Heading id="move-h">
            <span>Look up any shop, ask Scout</span>
            <em>{replay ? "Sample mode: an invented shop, not a live lookup." : "Explore the street, customer reviews and nearby ads."}</em>
          </Heading>
        ) : (
          <Heading id="move-h" className="move-one-line" aria-label={HERO_LINE}>Is hafte kya bechein? <em className="accent">Scout se poochho.</em></Heading>
        )}
        {!inApp && <p className="sec-lede">Type your shop’s name, or paste its Google Maps link.</p>}
      </header>

      {primary && !inApp ? (
        <HeroAsk text={text} setText={setText} onAsk={(q, o) => void ask(q, o)} busy={state.kind === "loading"} struggle={struggle} example={replay ? SAMPLE : undefined} />
      ) : (
      <form
        className="move-form"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(text);
        }}
      >
        <label htmlFor={id} className="sr-only">
          Your shop's name and area, its address, or its Google Maps link
        </label>
        <input
          id={id}
          className="move-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={inApp ? "Shop name and area, address, or Google Maps link" : "Your shop’s name and area, or its Google Maps link"}
          autoComplete="off"
          enterKeyHint="go"
        />
        <button className={`btn ${done ? "btn-quiet" : "btn-primary"}`} disabled={state.kind === "loading" || text.trim().length < 3}>
          Ask Scout
        </button>
        {replay && (
          <p className="move-try">
            Try the sample:{" "}
            <button
              type="button"
              className="move-chip"
              onClick={() => {
                setText(SAMPLE);
                void ask(SAMPLE);
              }}
            >
              {SAMPLE}
            </button>{" "}
            <span className="move-label">invented shop, replay</span>
          </p>
        )}
      </form>
      )}


      <div className="move-status" aria-live="polite">
        {state.kind === "error" && <p ref={failure} tabIndex={-1} className="move-error">{state.message}</p>}
        {done?.rememberedAt && done.query && (
          <p className="move-remembered">
            {showLang() === "hi" ? `यह जवाब ${ageOf(done.rememberedAt).hi} की खोज से है।` : `From your search ${ageOf(done.rememberedAt).en}.`}{" "}
            <button type="button" className="link-btn" onClick={() => void ask(done.query!, { fresh: true })}>
              {showLang() === "hi" ? "फिर से देखिए" : "Look again"}
            </button>
          </p>
        )}
        {done?.savedAt && (
          <p className="move-offline" role="status">
            Internet kamzor hai. Pichli baar ka jawab dikha raha hoon ({new Date(done.savedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}). Signal aate hi Scout khud dobara poochhega.
          </p>
        )}
        {/* Maps could not find it: perhaps it is not on Google yet. Show how to add it, or how to get its link. */}
        {state.kind === "error" && struggle >= 2 && /google maps|maps link/i.test(state.message) && <MapsGuide lang={showLang()} start="add" speak={false} onClose={() => setState({ kind: "idle" })} />}
      </div>

      {state.kind !== "idle" && !inApp && (
        <Journey
          at={journeyAt({ kind: state.kind, foundShop: !!progress.shop })}
          lang={showLang()}
          next={state.kind === "done"
            ? { label: showLang() === "hi" ? "Is par reel banwaiye" : "Make the reel for this", href: moveReelEntry() }
            : state.kind === "error"
              ? { label: showLang() === "hi" ? "Dobara likhiye" : "Try again", onClick: () => { setState({ kind: "idle" }); document.querySelector<HTMLInputElement>(".ha-row input, .move-input")?.focus(); } }
              : undefined}
        />
      )}
      {/* A first-time visitor who hasn't started after a few seconds: Scout rings the box and the location button, once. */}
      {idleNudge && state.kind === "idle" && !text.trim() && primary && !inApp && (
        <Coach id="hero-start" voice={false} lang={showLang()} onDone={() => setIdleNudge(false)} steps={[
          { sel: ".ha-row input", say: { hi: "Yahan dukaan ka naam aur area likhiye. Ya Scout pe tap karke bol dijiye.", en: "Type your shop's name and area here, or tap me and just say it." } },
          { sel: ".ha-here", say: { hi: "Abhi dukaan pe hain? Yeh dabaiye, main location se dhoondh leta hoon.", en: "At the shop right now? Tap this and I'll find it from your location." } },
        ]} />
      )}
      {/* The answer comes first; the street, the charts and the map below are its proof. */}
      {done && (
        <div className="move-answer-root">
          <div data-ask-card="move"><MoveCard report={done.report} move={done.move} reelHref={moveReelEntry()} cardRef={result} answering={answering} onAnswer={(said) => void answerOwner(said)} /></div>
          {callOn && <CallMe report={done.report} move={done.move} />}
          <AskScout root={answerRoot} report={done.report} moveSpoken={done.move.spoken} />
          {coachOn && <Coach key={tourRun} id="first-answer" lang={showLang()} steps={tourFor(done.report, done.move.promote.what)} onDone={() => setCoachOn(false)} />}
        </div>
      )}
      <div ref={(n) => { live.current = n; answerRoot.current = n?.parentElement as HTMLDivElement | null; }} className="move-live">
        {state.kind === "loading" && (
          <div className="move-stage">
            <ScoutThinking progress={progress} query={state.query} />
            <LiveMap
              query={progress.shop ? progress.shop.title : state.query}
              step={progress.steps.find((s) => s.state === "running")?.title}
              found={progress.shop ? { title: progress.shop.title, address: progress.shop.address, mapsUrl: progress.shop.mapsUrl, rivals: progress.places.map((r) => r.title).filter((t) => t !== progress.shop?.title) } : undefined}
            />
          </div>
        )}
        {done && (
          <div className="move-stage is-done">
            {/* The street below is the answer's proof. Its heading carries the walk-through, so the offer reads as "show me
                this", not a stray button. */}
            <header className="move-stage-head">
              <div>
                <h3>{showLang() === "hi" ? "आपकी गली, तस्वीरों में" : "Your street, in pictures"}</h3>
                <p>{showLang() === "hi" ? "हर बिंदु एक असली दुकान या रिव्यू है। किसी पर टैप करके Scout से पूछिए।" : "Every dot and bar is a real listing or review. Tap one to ask Scout about it."}</p>
              </div>
              <button type="button" className={`tour-replay${offerTour && !coachOn ? " is-offer" : ""}`} onClick={() => { setOfferTour(false); replayTour(); }}>
                <span aria-hidden="true" className="tour-play"><svg viewBox="0 0 12 12"><path d="M3 1.8v8.4L10 6z" /></svg></span>
                <span>{showLang() === "hi" ? "Scout से समझिए" : "Let Scout walk you through it"}</span>
                <span className="tour-len">{showLang() === "hi" ? "30 सेकंड" : "30 s"}</span>
              </button>
            </header>
            <ScoutSays text={done.report.spoken} replay={done.report.mode === "replay"} />
            <LiveMap query={done.report.shop.title} found={{ title: done.report.shop.title, address: done.report.shop.address, mapsUrl: done.report.shop.mapsUrl, rivals: done.report.rivals.map((r) => r.title) }} />
            <StreetCharts report={done.report} />
          </div>
        )}
      </div>
    </section>
  );
}
