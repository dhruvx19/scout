import { moveAnswer, moveStreet } from "../lib/move-answer";
import { MoveCard } from "../landing/MoveCard";
import { MOVE_QUESTION, readMoveIntent, withoutMoveIntent } from "../lib/move-reel";
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useScoutHotkey } from "../lib/hotkey";
import { bindSpaceHold } from "../lib/space-shortcut";
import { WeeklyMove as ShopLookup } from "../landing/WeeklyMove";

import {
  TASK_LABEL,
  type EvidenceView,
  type InvestigationView,
  type StreetReport,
  type TaskKind,
  type WeeklyMove,
} from "@scout/contracts";
import {
  aiApi,
  api,
  subscribe,
  ScoutApiError,
  type AiCapabilities,
  type ExportResult,
  type Health,
} from "../lib/api";
import { download, zip } from "../lib/zip";
import { Markdown } from "./Markdown";
import { grabScreen, imageFrom, linkSnapshot, type Capt, grabWatching } from "./capture";
import { scopeChips } from "../lib/scope-chips";
import { answerWith } from "../lib/clarify-option";
import { askForReel, lastResearch, readResearchLocation, rememberResearch, RESEARCH_CALL_BUDGET, voiceStoryboardHref, weeklyMoveStoryboardHref, workflowHref } from "../lib/workflow";
import ResearchVoiceStage from "./ResearchVoiceStage";
import { keepsListening, quickIntent, quickReply, fixScoutWords } from "../lib/turn-taking";
import { openAppLink, pickTranscript, setWisprPreferred, WISPR_START, WISPR_STOP, WISPR_WAIT_MS, wisprPossible, wisprPreferred } from "../lib/wispr";
import { WorkspaceNav } from "./WorkspaceNav";
import { CallsInvite } from "./CallsInvite";
import "../styles/workflow.css";
import { currentWorkspace } from "../lib/accounts";
import { AccountControls, AppBrand, inDemo } from "./AccountGate";
import { SoundToggle } from "../landing/SoundToggle";
import { chirp, useCue } from "../lib/feel";
import { play } from "../lib/sound";
import "../styles/app.css";
import {
  recorderSupported,
  speakSmart,
  whenSpeechIdle,
  stopSpeaking,
  synthesisSupported,
  useRecorderInput,
  useVoiceInput,
} from "../lib/voice";
import {
  isVoiceLang,
  spokenAck,
  spokenSummary,
  spokenFinding,
  VOICE_LANGS,
  voiceSampleText,
  type VoiceLang,
} from "../lib/voice-text";
import { afterTurn, endNotice, mayReopen, startConversation, type Conversation, type TurnOutcome } from "../lib/voice-session";


const pref = <T,>(key: string, fallback: T, ok: (v: unknown) => v is T): T => {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const v = JSON.parse(raw) as unknown;
    return ok(v) ? v : fallback;
  } catch {
    return fallback;
  }
};
const savePref = (key: string, v: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* private mode: preferences just won't persist */
  }
};
const isBool = (v: unknown): v is boolean => typeof v === "boolean";

const DEMO = {
  capture: {
    url: "https://fixtures.scout.invalid/ads/kesari-skin",
    title: "Kesari Skin sunscreen ad (sample)",
    selectedText: "Tired of the white cast? Invisible in 10 seconds.",
    playbackSeconds: 3,
    interval: [0, 4] as [number, number],
    source: "sample" as const,
  } as Capt,
  first:
    "Yeh opening interesting hai. Find similar Indian sunscreen ads and check whether customers actually complain about white cast.",
  next: [
    "Actually, focus on products below ₹500, but keep the earlier customer research.",
    "Make it Indian brands only",
  ],
  // only worth suggesting once there is an earlier revision to return to
  undo: "Go back to the original",
};

const APPLICABILITY: Record<
  EvidenceView["applicability"],
  { label: string; tone: string }
> = {
  active: { label: "New", tone: "new" },
  reused: { label: "Retained", tone: "kept" },
  preserved: { label: "Kept as you asked", tone: "kept" },
  needs_check: { label: "Needs a check", tone: "check" },
  excluded: { label: "Set aside", tone: "out" },
};
const CLAIM: Record<EvidenceView["claimType"], string> = {
  observation: "Observation",
  anecdote: "Customer said",
  inferred_pattern: "Inferred",
  hypothesis: "Hypothesis",
};
const COLUMNS: TaskKind[] = [
  "comparable_ads",
  "consumer_discussions",
  "price_check",
];

const host = (u?: string) => {
  if (!u) return "";
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return u;
  }
};
const fmtTime = (s?: number) =>
  s === undefined
    ? ""
    : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const SPOKEN_TRIES: Array<{ label: string; text: string; sample?: boolean }> = [
  { label: "The sample sunscreen ad", text: DEMO.first, sample: true },
  { label: "What to promote this week", text: MOVE_QUESTION },
  {
    label: "Block-print kurtas under ₹1,500",
    text: "What do buyers complain about in block-print kurtas under ₹1,500?",
  },
  {
    label: "Kesar kaju katli ke ads",
    text: "Kesar kaju katli ke ads dikhao, aur log kya shikayat karte hain",
  },
];

/** A spoken yes or no to "Research shuru karoon?", in Hindi, Hinglish or English. */
const YES = /^(haan|haa|han|ha|ji|ji haan|haan ji|yes|yeah|yep|ok|okay|theek hai|thik hai|shuru karo|shuru kariye|kar do|karo|start|go|chalo|bilkul|हाँ|हां|जी|ठीक है|शुरू करो)[\s.!,ji]*$/i;
const NO = /^(nahi|nahin|na|no|nope|ruko|rehne do|cancel|stop|नहीं|रुको)[\s.!,ji]*$/i;

export function Workspace() {
  const workspace = currentWorkspace();
  const account = useContext(AccountControls);
  const params = new URLSearchParams(location.search);
  const entry = readResearchLocation(params);
  const [health, setHealth] = useState<Health | null>(null);
  const [healthErr, setHealthErr] = useState<string | null>(null);
  const [list, setList] = useState<
    Array<{ id: string; title: string; activeRevision: number }>
  >([]);
  const [view, setView] = useState<InvestigationView | null>(null);
  const [viewing, setViewing] = useState<number | null>(null); // a past revision, read-only
  const [text, setText] = useState(params.get("q") ?? "");
  // A question in the address is one to read and send, so the text box opens under Scout. "Make this reel" (`move=1`) is
  // asked for the owner, so there is nothing to show them.
  const [keyboard, setKeyboard] = useState(() => params.has("q") && !readMoveIntent());
  const [voiceMode, setVoiceMode] = useState(false);
  const [voiceSpeaking, setVoiceSpeaking] = useState(false);
  const voiceSession = useRef<number | null>(null);
  const sessionCount = useRef(0);
  const voiceClarification = useRef("");
  // A spoken request Scout has read back and is waiting to hear "haan" for. The approval belongs to one voice session and to
  // the exact words read back: leaving the session, the next turn, an edit or any submit takes it off the table.
  const confirmAsk = useRef<{ text: string; session: number } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const revokeConfirm = () => {
    confirmAsk.current = null;
    setConfirming(false);
  };
  const cancelReplyWait = useRef<() => void>(() => {});
  const orbRef = useRef<HTMLDivElement>(null);
  const [capture, setCapture] = useState<Capt | null>(null);
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(Boolean(entry));
  const [notice, setNotice] = useState<{
    tone: "ask" | "error" | "info";
    text: string;
    options?: string[];
    storyboardHref?: string;
  } | null>(null);
  /** This week's move with its street report, shown as the same card as the home page (kept on the move's revision). */
  const [moveCard, setMoveCard] = useState<{ move: WeeklyMove; report: StreetReport; reelHref?: string } | null>(null);
  const moveCardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (moveCard) moveCardRef.current?.focus({ preventScroll: false });
  }, [moveCard]);
  const [selected, setSelected] = useState<EvidenceView | null>(null);
  const [exported, setExported] = useState<ExportResult | null>(null);
  const [showOut, setShowOut] = useState(false);
  const [linkDraft, setLinkDraft] = useState("");
  const [expanded, setExpanded] = useState<Set<TaskKind>>(new Set());
  const [optsOpen, setOptsOpen] = useState(false);
  const [dropping, setDropping] = useState(false);
  const askRef = useRef<HTMLTextAreaElement>(null);
  const inspectorRef = useRef<HTMLElement>(null);
  // the panel scrolls by itself, so each new finding starts at its heading
  useEffect(() => {
    if (inspectorRef.current) inspectorRef.current.scrollTop = 0;
  }, [selected, showOut]);
  // and sits right under the sticky bar, which wraps to two lines when the account controls don't fit
  const topRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const bar = topRef.current;
    if (!bar) return;
    const watch = new ResizeObserver(() => bar.parentElement?.style.setProperty("--ws-top-h", `${bar.offsetHeight}px`));
    watch.observe(bar);
    return () => watch.disconnect();
  }, []);
  const listening = useScoutHotkey(askRef, () => handleKeyboard());
  const [voiceLang, setVoiceLang] = useState<VoiceLang>(() =>
    pref("scout.voiceLang", workspace?.language ?? "hi-IN", isVoiceLang),
  );
  const [autoSend, setAutoSend] = useState(() =>
    pref("scout.autoSend", true, isBool),
  );
  const [readAloud, setReadAloud] = useState(() =>
    pref("scout.readAloud", true, isBool),
  );
  // The revision a voice request produced. Armed only once that revision exists, and spoken only for exactly that one,
  // so a re-render with the previous (already finished) view can never read out the wrong result.
  const speakNext = useRef<{ id: string; rev: number; session: number | null } | null>(null);
  // Continuous turns: opt-in, started only by the owner's own mic tap. `convRef` holds the live conversation (null = mic closed).
  const [keepTalking, setKeepTalking] = useState(false);
  const convRef = useRef<Conversation | null>(null);
  const [reopenWanted, setReopenWanted] = useState(false);
  /** Wispr Flow runs beside Scout: started from the owner's tap or Space, its text wins when it arrives in time. */
  const [wisprOn, setWisprOn] = useState(() => wisprPreferred());
  const [awaitingWispr, setAwaitingWispr] = useState(false);
  const wisprLive = useRef(false);
  const wisprInbox = useRef("");
  /** Scout's instant answer to small talk, shown on the voice screen while it is spoken. */
  const [quickLine, setQuickLine] = useState("");
  const [heard, setHeard] = useState<{
    id: string;
    rev: number;
    text: string;
  } | null>(null); // what the user said, shown beside what Scout understood
  const [caps, setCaps] = useState<AiCapabilities | null>(null); // which AI tier serves speech and understanding
  const [serverFailed, setServerFailed] = useState(false); // server speech failed once: stay on browser speech this session
  const micRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    api.health().then(setHealth, (e: Error) => setHealthErr(e.message));
    void aiApi.capabilities().then(setCaps);
    api.list().then(
      (r) => {
        setList(r.investigations);
        // The demo opens on its research, not on an empty "New investigation"
        const latest = r.investigations[0];
        if (!entry && inDemo() && latest) {
          history.replaceState(null, "", workflowHref("/app", { id: latest.id }));
          setOpening(true);
          setAutoId(latest.id);
        }
      },
      () => undefined,
    );
    // entry is read once, from the URL the page opened with
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [autoId, setAutoId] = useState<string>();
  const entryId = entry?.id ?? autoId;
  const entryRevision = entry?.revision;
  useEffect(() => {
    if (!entryId) return;
    const controller = new AbortController();
    api.get(entryId, entryRevision, controller.signal).then(
      (saved) => {
        if (controller.signal.aborted) return;
        setView(saved);
        setViewing(
          saved.revision.number === saved.investigation.activeRevision
            ? null
            : saved.revision.number,
        );
        setOpening(false);
      },
      (e: Error) => {
        if (controller.signal.aborted) return;
        setNotice({ tone: "error", text: e.message });
        setOpening(false);
      },
    );
    return () => controller.abort();
  }, [entryId, entryRevision]);

  const id = view?.investigation.id;
  const research = view
    ? { id: view.investigation.id, revision: view.revision.number }
    : undefined;
  // the Storyboard step stays reachable from the other pages
  useEffect(() => rememberResearch(research), [research?.id, research?.revision]); // eslint-disable-line react-hooks/exhaustive-deps
  const running = view?.run?.status === "running" || view?.run?.status === "queued";
  // Results landing is the moment the landing page celebrates: a chime and the receipt printer, once per run.
  useCue(view?.run?.status, { completed: ["done", "print"], partial: ["done", "print"], failed: "land" }, view?.run?.id);
  const shownId = useRef<string | undefined>(undefined);
  shownId.current = id;

  // `background` refreshes (polling, events) must never undo the user's navigation: if they clicked
  // "New investigation" or opened another one while the request was in flight, drop the answer.
  const refresh = useCallback(
    async (invId: string, rev?: number, background = false) => {
      const v = await api.get(invId, rev);
      if (background && shownId.current !== invId) return v;
      setView(v);
      return v;
    },
    [],
  );

  // live progress: events are hints, state comes from GET; polling is the fallback
  useEffect(() => {
    if (!id || !running) return;
    const off = subscribe(
      id,
      () => void refresh(id, undefined, true).catch(() => undefined),
    );
    const poll = setInterval(
      () => void refresh(id, undefined, true).catch(() => undefined),
      900,
    );
    return () => {
      off();
      clearInterval(poll);
    };
  }, [id, running, refresh]);

  const ensureCapture = async (): Promise<string | undefined> => {
    if (!capture) return undefined;
    if (capture.id) return capture.id;
    if (!capture.url && !capture.title && !capture.selectedText)
      return undefined; // a bare screenshot: nothing to send
    const { image: _local, id: _id, ...sent } = capture; // the screenshot never leaves this tab
    const c = await api.capture(sent);
    setCapture({ ...capture, id: c.id });
    return c.id;
  };

  const setShot = useCallback((blob: Blob, how: string) => {
    setCapture((prev) => {
      if (prev?.image) URL.revokeObjectURL(prev.image);
      return {
        ...(prev?.source === "web" ? prev : {}),
        id: undefined,
        source: "web",
        image: URL.createObjectURL(blob),
        title: prev?.source === "web" && prev.title ? prev.title : how,
      };
    });
  }, []);
  const addLink = (raw = linkDraft) => {
    const snap = linkSnapshot(raw);
    if (!snap)
      return setNotice({
        tone: "error",
        text: "That doesn't look like a link. Paste the full address, for example instagram.com/reel/…",
      });
    setCapture((prev) => ({
      ...snap,
      image: prev?.image,
      selectedText: prev?.selectedText,
    }));
    setLinkDraft("");
    setNotice(null);
    askRef.current?.focus();
  };
  const shootScreen = async () => {
    try {
      const b = await grabScreen();
      if (b) setShot(b, "Screen snapshot");
    } catch (e) {
      setNotice({ tone: "error", text: (e as Error).message });
    }
  };
  /**
   * Watching a reel? One tap: Scout captures the tab the owner picks (a frame and its title), takes the reel's link if
   * one is copied, and starts listening, so "is reel jaisa banao" has the reel attached.
   */
  const captureAndTalk = async () => {
    try {
      const got = await grabWatching();
      if (got) setShot(got.blob, got.title ? `Screen: ${got.title}` : "Screen snapshot");
      try {
        const copied = (await navigator.clipboard.readText()).trim();
        if (copied && linkSnapshot(copied)) addLink(copied);
      } catch { /* clipboard not allowed: the frame alone is enough */ }
      if (got) setNotice({ tone: "info", text: "Scout has your screen. Now say what you want from it." });
    } catch (e) {
      setNotice({ tone: "error", text: (e as Error).message });
    }
    startVoiceMode();
  };
  // Paste a screenshot anywhere on the page.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const f = imageFrom(e.clipboardData?.items);
      if (f) {
        e.preventDefault();
        setShot(f, "Pasted screenshot");
        setKeyboard(true);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [setShot]);

  const serverSpeech =
    !!caps && caps.transcribe !== "off" && recorderSupported() && !serverFailed;
  const serverVoiceOut = !!caps && caps.speak !== "off" && !serverFailed;
  const tell = (line: string) => {
    if (readAloud) void speakSmart(line, voiceLang, serverVoiceOut);
  };

  const speakInSession = (reply: string, session: number, next?: string) => {
    if (voiceSession.current !== session) return;
    const cue = voiceLang === "hi-IN" ? "अब स्टोरीबोर्ड खोल रही हूँ।" : "I’ll open the storyboard now.";
    let playedToEnd = false;
    setVoiceSpeaking(true);
    cancelReplyWait.current();
    void speakSmart(next ? `${reply} ${cue}` : reply, voiceLang, serverVoiceOut, (played) => { playedToEnd = played; })
      .catch(() => { if (voiceSession.current === session) stopSpeaking(); });
    cancelReplyWait.current = whenSpeechIdle(() => {
      if (voiceSession.current !== session) return;
      setVoiceSpeaking(false);
      if (!next) {
        if (!convRef.current) leaveVoiceMode();
        return;
      }
      leaveVoiceMode();
      if (playedToEnd && !document.hidden) {
        const asked = readResearchLocation(new URL(next, location.origin).searchParams);
        if (asked) askForReel(asked.id);
        location.assign(next);
      }
      else setNotice({ tone: "info", text: voiceLang === "hi-IN" ? "रिसर्च तैयार है।" : "Research is ready." });
    });
  };

  /** A weekly-move answer: the full card when its street report was kept, otherwise the spoken line with a link to the storyboard. */
  const showMove = (reply: InvestigationView, move: WeeklyMove, viaVoice: boolean, session: number | null) => {
    const report = moveStreet(reply);
    const reelHref = weeklyMoveStoryboardHref(reply);
    if (report) {
      setNotice(null);
      setMoveCard({ move, report, reelHref });
    } else {
      setMoveCard(null);
      setNotice({ tone: "info", text: move.spoken, storyboardHref: reelHref });
    }
    if (session !== null) {
      if (reelHref && voiceSession.current === session) {
        setView(reply);
        setViewing(null);
      }
      speakInSession(move.spoken, session, reelHref);
    } else if (viaVoice) tell(move.spoken);
  };

  const submit = async (said = text, viaVoice = false) => {
    const words = said.trim();
    revokeConfirm();
    if (!words || busy || opening) return;
    const session = viaVoice ? voiceSession.current : null;
    const canReply = () => viaVoice && (session === null ? readAloud : voiceSession.current === session);
    const reply = (line: string) => {
      if (!canReply()) return;
      if (session === null) tell(line);
      else speakInSession(line, session);
    };
    stopSpeaking();
    setBusy(true);
    setNotice(null);
    play("whoosh", 0.6);
    speakNext.current = null;
    try {
      const captureId = await ensureCapture();
      if (!view || viewing) {
        const v = await api.create(words, captureId, RESEARCH_CALL_BUDGET);
        const spokenMove = moveAnswer(v);
        if (spokenMove) {
          showMove(v, spokenMove, viaVoice, session);
          setText("");
          return;
        }
        if (canReply())
          speakNext.current = {
            id: v.investigation.id,
            rev: v.revision.number,
            session,
          };
        setView(v);
        setViewing(null);
        setHeard({
          id: v.investigation.id,
          rev: v.revision.number,
          text: words,
        });
        setList((l) => [
          {
            id: v.investigation.id,
            title: v.investigation.title,
            activeRevision: 1,
          },
          ...l.filter((x) => x.id !== v.investigation.id),
        ]);
      } else {
        const r = await api.revise(
          view.investigation.id,
          words,
          view.investigation.activeRevision,
          captureId,
          RESEARCH_CALL_BUDGET,
        );
        const spokenMove = moveAnswer(r);
        if (spokenMove && "investigation" in r) {
          showMove(r, spokenMove, viaVoice, session);
        } else if ("export" in r) {
          setExported(r.export);
          setShowOut(true);
          reply(spokenAck("export", voiceLang));
        } else {
          if (canReply())
            speakNext.current = {
              id: r.investigation.id,
              rev: r.revision.number,
              session,
            };
          setView(r);
          setHeard({
            id: r.investigation.id,
            rev: r.revision.number,
            text: words,
          });
        }
      }
      voiceClarification.current = "";
      setText("");
    } catch (e) {
      const err = e as ScoutApiError;
      if (err.code === "clarification_needed") {
        const d = err.details as { options?: string[] } | undefined;
        setNotice({ tone: "ask", text: err.message, options: d?.options });
        if (session !== null && voiceSession.current === session) voiceClarification.current = words;
        reply([
          err.message,
          d?.options?.length
            ? voiceLang === "hi-IN"
              ? `विकल्प: ${d.options.join(", ")}।`
              : `For example: ${d.options.join(", ")}.`
            : "",
        ].filter(Boolean).join(" "));
      } else if (err.code === "revision_conflict" && view) {
        await refresh(view.investigation.id);
        setNotice({
          tone: "info",
          text: "This investigation changed while you were speaking. You're on the latest revision now; say it again if it still applies.",
        });
      } else {
        setNotice({ tone: "error", text: err.message });
        if (session !== null) reply(err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  // The landing page's "Make this reel" brings the owner here (through sign-in and the profile if needed) to ask this week's move
  // once. The one-time words leave the address first, so a reload or a back-tap doesn't ask, and pay for, the street again.
  const askMove = useRef(readMoveIntent() && !entry);
  useEffect(() => {
    if (!askMove.current || !health) return;
    askMove.current = false;
    history.replaceState(null, "", withoutMoveIntent(location.href));
    void submit(MOVE_QUESTION);
    // runs once, when the server has answered; submit reads the state of that first render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [health]);

  const endConversation = (reason?: Parameters<typeof endNotice>[0]) => {
    convRef.current = null;
    setReopenWanted(false);
    if (reason && reason !== "error") setNotice({ tone: "info", text: endNotice(reason) });
  };
  const handleTurnEnd = (outcome: TurnOutcome) => {
    const c = convRef.current;
    if (!c) return;
    // Without send-on-stop the owner edits each turn by hand, so there is nothing to continue into.
    if (outcome === "said" && !autoSend && voiceSession.current === null) return endConversation();
    const step = afterTurn(c, outcome);
    convRef.current = step.conversation;
    if (!step.conversation) {
      if (voiceSession.current !== null && outcome !== "said") leaveVoiceMode();
      return endConversation(step.reason);
    }
    setReopenWanted(true);
  };
  // Small talk ("hi", "namaste, aap mere liye kya kar sakte ho?") gets an instant spoken answer, with no research run,
  // and the conversation stays open so the owner can go straight on to what they want to sell.
  const answerInstantly = (said: string, line: string) => {
    const keep = keepsListening(quickIntent(said));
    setText("");
    setQuickLine(line);
    setVoiceSpeaking(true);
    cancelReplyWait.current();
    void speakSmart(line, voiceLang, serverVoiceOut).catch(() => stopSpeaking());
    cancelReplyWait.current = whenSpeechIdle(() => {
      setVoiceSpeaking(false);
      if (keep) return;
      endConversation();
      if (voiceSession.current !== null) leaveVoiceMode();
    });
  };
  // Shop memory: what the owner states (a price, timings, a plan, what not to show) is filed for this workspace only,
  // and Scout says so in one line, so remembering is never silent.
  const [remembered, setRemembered] = useState<string[]>([]);
  const remember = (said: string) => {
    if (said.trim().length < 6) return;
    api.rememberSaid(said).then((r) => {
      if (!r.added.length) return;
      setRemembered(r.added.map((f) => f.text));
      setTimeout(() => setRemembered([]), 6000);
    }, () => undefined);
  };
  const onSaid = (said: string) => {
    const words = said.trim();
    // Confirming a request Scout read back: "haan" starts it, "nahi" drops it, anything else becomes the new request.
    // The readback is answered by the next thing the owner says in the same voice session, or not at all: it is taken off
    // the table before these words are read, so a later "ok" can never start a request the owner has moved on from.
    const asked = confirmAsk.current;
    revokeConfirm();
    const pending = asked && asked.session === voiceSession.current ? asked.text : null;
    if (pending) {
      if (YES.test(words)) return void submit(pending, true);
      if (NO.test(words)) {
        setText("");
        return void speakSmart(voiceLang === "en-IN" ? "Okay. Tell me again whenever you're ready." : "Theek hai. Jab chahein dobara boliye.", voiceLang, serverVoiceOut).catch(() => {});
      }
    }
    // A yes with no current readback is not a new research request. Keep genuine answers to Scout's clarification.
    if (!pending && !voiceClarification.current && (voiceSession.current !== null || autoSend) && YES.test(words)) {
      const line = voiceLang === "en-IN" ? "No request is waiting for a yes. Tell me what you want to research." : "अभी कोई अनुरोध आपकी हाँ का इंतज़ार नहीं कर रहा। बताइए क्या खोजना है।";
      setQuickLine(line);
      setNotice({ tone: "info", text: line });
      return void speakSmart(line, voiceLang, serverVoiceOut).catch(() => {});
    }
    remember(said);
    const instant = quickReply(said, voiceLang);
    if (instant && (voiceSession.current !== null || autoSend)) return answerInstantly(said, instant);
    setQuickLine("");
    setText(said);
    const session = voiceSession.current;
    if (session !== null) {
      const previous = voiceClarification.current;
      if (previous) return void submit(answerWith(previous, said), true); // answering Scout's own question: carry on
      // A new request is read back before spending a research run. Only "haan" in this session approves it.
      // Leaving voice keeps an ordinary editable draft, not an outstanding approval.
      confirmAsk.current = { text: said, session };
      setConfirming(true);
      const line = voiceLang === "en-IN" ? `I heard: ${said}. Shall I start the research?` : `Maine suna: ${said}. Research shuru karoon?`;
      void speakSmart(line, voiceLang, serverVoiceOut).catch(() => {});
    } else if (autoSend) void submit(said, true);
  };
  const startWispr = () => {
    if (!wisprOn || !wisprPossible()) return;
    wisprInbox.current = "";
    wisprLive.current = true;
    openAppLink(WISPR_START);
  };
  const stopWispr = () => {
    if (wisprLive.current) openAppLink(WISPR_STOP);
  };
  // The turn ended: ask Wispr to stop (it then pastes into the inbox), wait briefly for its text, otherwise use Scout's own.
  const onHeard = (rawSaid: string, ifNothing?: () => void) => {
    const said = fixScoutWords(rawSaid);
    if (!wisprLive.current) return onSaid(said);
    stopWispr();
    setAwaitingWispr(true);
    const t0 = performance.now();
    let seenAt = 0;
    const check = () => {
      const got = wisprInbox.current.trim();
      if (got && !seenAt) seenAt = performance.now();
      const settled = seenAt && performance.now() - seenAt > 200; // let a paste finish
      if (settled || performance.now() - t0 > WISPR_WAIT_MS) {
        const pick = pickTranscript(fixScoutWords(wisprInbox.current), said);
        wisprLive.current = false;
        wisprInbox.current = "";
        setAwaitingWispr(false);
        if (pick.text) {
          onSaid(pick.text);
          if (ifNothing) handleTurnEnd("said"); // a silent turn: the recorder did not report this one itself
        } else ifNothing?.();
        return;
      }
      setTimeout(check, 100);
    };
    check();
  };
  /** Scout's own mic heard silence. With Wispr Flow running, its text is the turn: wait for it before calling the turn quiet. */
  const onSilent = () => {
    if (!wisprLive.current) return false;
    onHeard("", () => {
      setNotice({ tone: "info", text: "Neither Scout nor Wispr Flow heard anything. Check that Wispr Flow is running and its mic is on, then tap Scout." });
      handleTurnEnd("quiet");
    });
    return true;
  };
  const browserVoice = useVoiceInput({
    lang: voiceLang,
    onInterim: setText,
    onFinal: (t) => onHeard(t),
    onTurnEnd: handleTurnEnd,
    onSilent,
  });
  const recorder = useRecorderInput({
    lang: voiceLang,
    onFinal: (t) => onHeard(t),
    onSilent,
    onInterim: (live) => { if (voiceSession.current !== null) setText(live); },
    onTurnEnd: handleTurnEnd,
    onUnavailable: () => {
      setServerFailed(true);
      setNotice({
        tone: "info",
        text: "Cloud speech isn't available right now, so I'm using your browser's speech recognition. Tap the mic again.",
      });
    },
    onLevel: (v) => (orbRef.current ?? micRef.current)?.style.setProperty("--level", String(v)),
  });
  // Server speech (Sarvam Saaras) when the ladder offers it, otherwise the browser's recogniser.
  const useServer = serverSpeech;
  const voice = useServer ? recorder : browserVoice;
  const micOk = useServer || browserVoice.supported;
  const busyListening = voice.listening || (useServer && recorder.transcribing);
  const toggleMic = (event?: { currentTarget: Element }) => {
    if (voice.listening || voice.pending) {
      endConversation(); // the owner stopped it (or cancelled while the browser asks for the mic): no automatic reopening
      return voice.stop();
    }
    setNotice(null);
    setText("");
    // Scout answers the tap the way the logo does: a chirp and an open beak, then it stands up to listen.
    if (event) chirp(event.currentTarget);
    else play("pop", 0.5);
    convRef.current = keepTalking && autoSend ? startConversation() : null;
    voice.start();
  };
  const startVoiceMode = (o?: { hold?: boolean }) => {
    if (!caps || !micOk || busy || opening || voice.pending || busyListening || voiceSession.current !== null) return;
    if (testingVoice) {
      stopSpeaking();
      setTestingVoice(false);
    }
    voiceSession.current = ++sessionCount.current;
    voiceClarification.current = "";
    convRef.current = startConversation();
    setNotice(null);
    setText("");
    setVoiceMode(true);
    setQuickLine("");
    startWispr(); // from the owner's own tap or Space, so the browser lets Scout open Wispr Flow
    if (!voice.start(o)) leaveVoiceMode();
  };

  function leaveVoiceMode() {
    const session = voiceSession.current;
    if (session === null) return;
    voiceSession.current = null;
    voiceClarification.current = "";
    revokeConfirm(); // "Type instead", End voice, Escape or a hidden tab: the readback is no longer waiting for a yes
    if (speakNext.current?.session === session) speakNext.current = null;
    cancelReplyWait.current();
    endConversation();
    browserVoice.cancel();
    recorder.cancel();
    stopSpeaking();
    stopWispr();
    wisprLive.current = false;
    setAwaitingWispr(false);
    setVoiceMode(false);
    setVoiceSpeaking(false);
  }

  function handleKeyboard() {
    leaveVoiceMode();
    setKeyboard(true);
  }

  // Hold Space to talk (like Wispr Flow's key): Scout listens through every pause and finishes when Space is let go.
  // On the first screen that opens the voice session; beside a result it fills the composer.
  const startHeld = () => {
    if (voiceMode || voice.listening || voice.pending || !micOk || busy || (useServer && recorder.transcribing)) return;
    play("pop", 0.5);
    if (!view && !keyboard) return startVoiceMode({ hold: true });
    setNotice(null);
    setText("");
    convRef.current = null; // a held turn is one deliberate sentence: no automatic follow-up turn
    voice.start({ hold: true });
  };
  const finishHeld = () => { stopWispr(); if (voice.listening || voice.pending) voice.stop(); }; // a key release may open the stop link
  // A quick press toggles Scout's voice session or mic. Two quick presses also put the cursor in the composer,
  // so Wispr Flow dictates into it while Scout listens. Holding Space is push-to-talk.
  const lastTap = useRef<number | undefined>(undefined);
  const spaceHandlers = useRef({ onHoldStart: startHeld, onHoldEnd: finishHeld, onTap: (_now: number) => {} });
  spaceHandlers.current = {
    onHoldStart: startHeld,
    onHoldEnd: finishHeld,
    onTap: (now: number) => {
      const canListen = micOk && !busy && !(useServer && recorder.transcribing);
      if (lastTap.current !== undefined && now - lastTap.current <= 350) {
        // Double Space: Scout listens (if it is not already) and the composer takes focus for Wispr Flow.
        lastTap.current = undefined;
        if (canListen && !voiceMode && !voice.listening && !voice.pending) {
          if (!view && !keyboard) handleKeyboard();
          toggleMic();
        }
        requestAnimationFrame(() => askRef.current?.focus());
        return;
      }
      lastTap.current = now;
      if (!canListen) return;
      if (voiceMode) leaveVoiceMode();
      else if (!view && !keyboard) startVoiceMode();
      else toggleMic();
    },
  };
  useEffect(() => bindSpaceHold(spaceHandlers), []);

  const pickLang = (l: VoiceLang) => {
    setVoiceLang(l);
    savePref("scout.voiceLang", l);
    if (testingVoice) {
      stopSpeaking();
      setTestingVoice(false);
    }
    if (voice.listening) {
      endConversation();
      voice.stop();
    }
  };
  const [testingVoice, setTestingVoice] = useState(false);
  const testVoice = () => {
    if (testingVoice) {
      stopSpeaking();
      setTestingVoice(false);
      return;
    }
    setTestingVoice(true);
    void speakSmart(voiceSampleText(voiceLang), voiceLang, serverVoiceOut, () => setTestingVoice(false)).catch(() =>
      setTestingVoice(false),
    );
  };

  const openRevision = async (n: number) => {
    if (!view) return;
    const v = await refresh(view.investigation.id, n);
    setViewing(n === v.investigation.activeRevision ? null : n);
    setSelected(null);
  };

  const bringBack = async (n: number) => {
    if (!view) return;
    setBusy(true);
    try {
      const v = await api.restore(
        view.investigation.id,
        view.investigation.activeRevision,
        n,
      );
      setView(v);
      setViewing(null);
    } catch (e) {
      setNotice({ tone: "error", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const doExport = async (format: ExportResult["format"]) => {
    if (!view) return;
    const r = await api.exportBrief(
      view.investigation.id,
      view.revision.number,
      format,
    );
    setExported(r.export);
    setShowOut(true);
    play("print");
    if (r.export.format === "obsidian")
      download("Scout-Vault.zip", zip(r.export.files));
  };

  const grouped = useMemo(() => {
    const g = new Map<TaskKind, EvidenceView[]>();
    for (const k of COLUMNS) g.set(k, []);
    for (const e of view?.evidence ?? []) g.get(e.taskKind)!.push(e);
    return g;
  }, [view]);

  const plan = view?.revision.plan ?? [];
  const taskState = (k: TaskKind) => {
    const d = plan.find((p) => p.kind === k);
    if (!d) return null;
    const failed = view?.run?.errors.find((e) => e.task === k);
    if (failed)
      return { label: "Couldn't finish", tone: "out", why: failed.message };
    if (d.action === "reuse") return { label: "Reused", tone: "kept" };
    if (d.action === "preserve")
      return { label: "Kept as you asked", tone: "kept" };
    if (view?.revision.summary.includes(`${TASK_LABEL[k]} added.`) && !running)
      return { label: "Added", tone: "new" };
    if (
      running &&
      (grouped.get(k)?.filter((e) => e.applicability === "active").length ??
        0) === 0
    )
      return { label: "Searching", tone: "run" };
    return {
      label: d.changedDependencies.length ? "Refreshed" : "Searched",
      tone: "new",
    };
  };

  const replay =
    view?.evidence.some((e) => e.provenance.mode === "replay") ||
    health?.mode === "replay";

  // Read the result out once the run that voice started has finished.
  useEffect(() => {
    const target = speakNext.current;
    if (!view || !target) return;
    if (
      view.investigation.id !== target.id ||
      view.revision.number !== target.rev
    )
      return; // not the revision we asked for
    const st = view.run?.status;
    if (st === "running" || st === "queued") return;
    speakNext.current = null;
    const summary = spokenSummary(view, voiceLang, { replay: !!replay });
    if (target.session === null) {
      void speakSmart(summary, voiceLang, serverVoiceOut);
      return;
    }
    const next = voiceStoryboardHref(view);
    // spokenFinding is silent for a stopped or failed run, so an unfinished pattern is never read out as the result
    const line = [summary, spokenFinding(view, voiceLang)].filter(Boolean).join(" ");
    speakInSession(line, target.session, next);
    // target pins this reply to the result of the voice request, independent of later UI changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, voiceLang, replay, serverVoiceOut]);
  useEffect(() => () => {
    voiceSession.current = null;
    cancelReplyWait.current();
    stopSpeaking();
  }, []);

  // Reopen the mic for the next turn: only after Scout's reply has finished and been quiet for a moment, only while the tab is
  // visible and nothing else is using the mic, and only inside the conversation the owner started.
  useEffect(() => {
    if (!reopenWanted) return;
    if (!convRef.current) return setReopenWanted(false);
    if (busy || opening || awaitingWispr || voice.listening || recorder.transcribing || voiceSpeaking || speakNext.current) return;
    return whenSpeechIdle(() => {
      if (!convRef.current) return setReopenWanted(false);
      if (!mayReopen({ visible: document.visibilityState === "visible", busy: false, listening: false, transcribing: false, replyPending: !!speakNext.current })) return;
      setReopenWanted(false);
      voice.start();
    });
    // voice.start is stable per hook instance; the listed values are what decide whether it is safe to reopen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reopenWanted, busy, opening, awaitingWispr, view, voice.listening, recorder.transcribing, voiceSpeaking]);
  // Leaving the tab or the screen closes the mic and ends the conversation.
  const micStops = useRef<() => void>(() => {});
  micStops.current = () => {
    if (voiceSession.current !== null) return leaveVoiceMode();
    endConversation();
    browserVoice.cancel();
    recorder.cancel();
  };
  useEffect(() => {
    const hide = () => {
      if (document.hidden && (convRef.current || voiceSession.current !== null)) micStops.current();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && voiceSession.current !== null) micStops.current();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("keydown", escape);
      convRef.current = null;
    };
  }, []);

  const micStatus = voice.listening
    ? "Listening. Tap when done"
    : useServer && recorder.transcribing
      ? "Understanding…"
      : busy
        ? "Working"
        : "Tap Scout, press Space, or press Space twice to dictate with Wispr Flow too";
  const micDisabled = !micOk || busy || (useServer && recorder.transcribing);
  const micControl = (
    <button
      type="button"
      ref={micRef}
      className={`mic mic-icon${voice.listening ? " is-live" : ""}`}
      onClick={toggleMic}
      disabled={micDisabled}
      aria-pressed={voice.listening}
      aria-label={voice.listening || voice.pending ? "Stop listening" : "Start speaking"}
    >
      <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden>
        <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
        <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      {useServer && <i className="meter" aria-hidden />}
    </button>
  );
  const voiceOptions = (
    <>
      <span
        className={`ai-badge ai-${serverFailed || !caps ? "off" : caps.transcribe === "off" && caps.speak === "off" ? "off" : "on"}`}
        title={
          serverFailed
            ? "Cloud speech failed; using browser speech and rules"
            : caps
              ? `Speech and understanding: ${caps.label}`
              : "Checking AI…"
        }
      >
        {serverFailed || !caps
          ? "Offline mode"
          : caps.transcribe === "off" && caps.speak === "off"
            ? "Offline mode"
            : `AI · ${caps.label}`}
      </span>
      <div className="seg" role="group" aria-label="Speech language">
        {VOICE_LANGS.map((l) => (
          <button
            key={l.code}
            type="button"
            className={voiceLang === l.code ? "is-on" : ""}
            aria-pressed={voiceLang === l.code}
            title={l.hint}
            onClick={() => pickLang(l.code)}
          >
            {l.label}
          </button>
        ))}
      </div>
      <button type="button" className="text-link" disabled={busy} aria-pressed={testingVoice} onClick={testVoice}>
        {testingVoice ? "Stop test" : "Test voice"}
      </button>
      <label className="chk">
        <input
          type="checkbox"
          checked={autoSend}
          onChange={(e) => {
            setAutoSend(e.target.checked);
            savePref("scout.autoSend", e.target.checked);
          }}
        />
        Send when I stop
      </label>
      {micOk && (
        <label className="chk" title="After Scout answers, the mic opens again by itself. Stops when you go quiet or tap the mic.">
          <input
            type="checkbox"
            checked={keepTalking}
            onChange={(e) => {
              setKeepTalking(e.target.checked);
              if (!e.target.checked) endConversation();
            }}
          />
          Keep talking
        </label>
      )}
      {synthesisSupported() && (
        <label className="chk">
          <input
            type="checkbox"
            checked={readAloud}
            onChange={(e) => {
              setReadAloud(e.target.checked);
              savePref("scout.readAloud", e.target.checked);
              if (!e.target.checked) stopSpeaking();
            }}
          />
          Read results aloud
        </label>
      )}
    </>
  );

  const researchMode = health && (
    <span className={`mode mode-${health.mode}`} title={`${health.provider} · ${health.store}`}>
      {health.mode === "live"
        ? "Live research"
        : `Replay${health.provider.includes("synthetic") ? ": sample data" : health.provider.includes("captured") ? ": recorded live data" : ""}`}
    </span>
  );

  return (
    <div className={`ws${voiceMode ? " is-voice-session" : ""}`}>
      <a className="skip" href="#main">Skip to content</a>
      <header ref={topRef} className="ws-top workspace-header">
        <AppBrand className="ws-brand" />
        <div className="ws-actions">
          <CallsInvite />
          <SoundToggle />
          {view && <details className="research-export account-menu">
            <summary>Export</summary>
            <div className="account-menu-panel">
              <button type="button" className="account-text-action" disabled={running} onClick={() => void doExport(health?.googleDocs ? "google_docs" : "markdown")}>
                {health?.googleDocs ? "Send brief to Google Docs" : "Make the brief"}
              </button>
              <button type="button" className="account-text-action" disabled={running} onClick={() => void doExport("obsidian")}>
                Download Obsidian vault
              </button>
            </div>
          </details>}
          {account}
        </div>
      </header>

      <WorkspaceNav page="research" research={research ?? lastResearch()} />

      <div className={!voiceMode && (view || list.length) ? "ws-body has-rail" : "ws-body"}>
        {healthErr && (
          <div className="banner banner-error" role="alert">
            {healthErr}
          </div>
        )}
        {(view || list.length > 0) && <aside className="rail" aria-label="Investigations and history">
          <button
            className="rail-new"
            disabled={opening}
            onClick={() => {
              setView(null);
              setViewing(null);
              setSelected(null);
              setText("");
              setKeyboard(false);
              setNotice(null);
            }}
          >
            New investigation
          </button>
          {list.length > 0 && (
            <nav className="rail-list" aria-label="Your investigations">
              {list.map((i) => (
                <button
                  key={i.id}
                  disabled={opening}
                  className={`rail-item ${i.id === id ? "is-on" : ""}`}
                  onClick={() =>
                    void refresh(i.id).then(() => setViewing(null))
                  }
                >
                  {i.title}
                </button>
              ))}
            </nav>
          )}
          {view && (
            <section className="history" aria-label="Revision history">
              <h2>History</h2>
              <ol>
                {[...view.revisions].reverse().map((r) => {
                  const active = r.number === view.investigation.activeRevision;
                  const shown = r.number === view.revision.number;
                  return (
                    <li
                      key={r.number}
                      className={`hist ${active ? "is-active" : ""} ${shown ? "is-shown" : ""}`}
                    >
                      <button
                        onClick={() => void openRevision(r.number)}
                        aria-current={shown ? "true" : undefined}
                      >
                        <span className="hist-node" aria-hidden />
                        <span className="hist-body">
                          <b>
                            Revision {r.number}
                            {active ? <em>current</em> : null}
                          </b>
                          {r.summary.slice(0, 3).map((s) => (
                            <span key={s}>{s}</span>
                          ))}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}
        </aside>}

        <main className={`desk ${!view && !opening ? "is-fresh" : "has-thread"}`} id="main" tabIndex={-1}>
          {remembered.length > 0 && (
            <p className="memory-toast" role="status">
              <b>Scout yaad rakhega</b> {remembered.join(" · ")}
            </p>
          )}
          {voiceMode && <ResearchVoiceStage active
            phase={voiceSpeaking ? "speaking" : voice.listening ? "listening" : voice.pending ? "connecting" : "thinking"}
            status={voiceSpeaking ? "Scout is speaking" : awaitingWispr ? "Getting your words from Wispr Flow…" : voice.listening ? (wisprLive.current ? "Listening, with Wispr Flow" : "Listening") : voice.pending ? "Waiting for the microphone…" : busy || running ? "Researching…" : "Getting ready…"}
            heard={voice.listening ? text : ""}
            wispr={wisprPossible() ? { on: wisprOn, waiting: awaitingWispr, onToggle: (on) => { setWisprOn(on); setWisprPreferred(on); }, onText: (t) => { if (wisprLive.current) wisprInbox.current = t; } } : undefined}
            reply={notice?.tone === "ask" || notice?.tone === "error" ? notice.text : quickLine || undefined}
            available={micOk} busy={busy} language={voiceLang} onLanguage={pickLang}
            onStart={() => startVoiceMode()} onEnd={leaveVoiceMode} orb={orbRef} sourceMode={researchMode}
            onKeyboard={() => { handleKeyboard(); requestAnimationFrame(() => askRef.current?.focus()); }} />}
          <div className="desk-scroll" hidden={voiceMode}>
          {opening && <p role="status">Opening investigation…</p>}
          {view && <header className="research-heading">
            <div>
              <h1>{view.investigation.title}</h1>
              <p className="research-meta"><span>Revision {view.revision.number}</span>{researchMode}</p>
            </div>
            {research && !running && (
              <a className={workspace ? "btn btn-primary" : "btn btn-quiet"} href={workflowHref("/app/storyboard", research)}>
                Continue to storyboard <span aria-hidden="true">→</span>
              </a>
            )}
          </header>}
          {capture && (
            <section className="context" aria-label="What you were looking at">
              {capture.image ? (
                <a
                  className="context-shot"
                  href={capture.image}
                  target="_blank"
                  rel="noreferrer"
                  title="Open the screenshot"
                >
                  <img src={capture.image} alt="Your screenshot" width={56} height={56} />
                </a>
              ) : (
                <div className="context-thumb" aria-hidden>
                  <span className="num">
                    {fmtTime(capture.playbackSeconds)}
                  </span>
                </div>
              )}
              <div className="context-body">
                <b>{capture.title ?? "What you saw"}</b>
                {capture.source === "sample" ? (
                  <span>
                    {capture.selectedText} · {host(capture.url)}
                  </span>
                ) : (
                  <input
                    className="context-note"
                    value={capture.selectedText ?? ""}
                    maxLength={4000}
                    placeholder={
                      capture.image
                        ? "What's on it? A line of copy, a brand, a price (in any language)"
                        : "A line you noticed (optional)"
                    }
                    onChange={(e) =>
                      setCapture({
                        ...capture,
                        id: undefined,
                        selectedText: e.target.value,
                      })
                    }
                    aria-label="What's on the screenshot or page"
                  />
                )}
                {capture.source !== "sample" && (
                  <span className="context-meta">
                    {capture.url ? host(capture.url) : "No link yet"}
                    {capture.image
                      ? " · the picture stays in this browser"
                      : ""}
                  </span>
                )}
              </div>
              {capture.playbackSeconds !== undefined && (
                <label className="context-interval">
                  <span>Moment</span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(15, Math.ceil(capture.playbackSeconds + 5))}
                    step={0.5}
                    value={capture.playbackSeconds}
                    onChange={(e) =>
                      setCapture({
                        ...capture,
                        id: undefined,
                        playbackSeconds: Number(e.target.value),
                        interval: [
                          Math.max(0, Number(e.target.value) - 2),
                          Number(e.target.value) + 1,
                        ],
                      })
                    }
                    aria-label="Adjust the moment you're referring to, in seconds"
                  />
                  <span className="num">
                    {fmtTime(capture.playbackSeconds)}
                  </span>
                </label>
              )}
              <button
                className="context-x"
                onClick={() => {
                  if (capture.image) URL.revokeObjectURL(capture.image);
                  setCapture(null);
                }}
                aria-label="Remove captured context"
              >
                ×
              </button>
            </section>
          )}


          {notice && (
            <div
              className={`banner banner-${notice.tone}`}
              role={notice.tone === "error" ? "alert" : "status"}
            >
              <p>{notice.text}</p>
              {notice.storyboardHref && (
                <a className="btn btn-primary" href={notice.storyboardHref}>Make this reel</a>
              )}
              {notice.options?.length ? (
                <div className="banner-options">
                  {notice.options.map((o) => (
                    <button
                      key={o}
                      className="btn btn-quiet"
                      onClick={() => void submit(answerWith(text, o))}
                    >
                      {o}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          )}

          {moveCard && <MoveCard report={moveCard.report} move={moveCard.move} reelHref={moveCard.reelHref} onClose={() => setMoveCard(null)} cardRef={moveCardRef} />}

          {viewing && view && (
            <div className="banner banner-info" role="status">
              <p>
                You're looking at revision {viewing}. Your current work is still
                revision {view.investigation.activeRevision}.
              </p>
              <div className="banner-options">
                <button
                  className="btn btn-primary"
                  onClick={() => void bringBack(viewing)}
                  disabled={busy}
                >
                  Bring back revision {viewing}
                </button>
                <button
                  className="btn btn-quiet"
                  onClick={() =>
                    void openRevision(view.investigation.activeRevision)
                  }
                >
                  Back to current
                </button>
              </div>
            </div>
          )}

          {!view && !opening && !voiceMode && (
            <ResearchVoiceStage
              typing={keyboard}
              status={busy ? "Researching…" : !caps ? "Checking microphone support…" : micOk ? "" : "Voice input is unavailable in this browser."}
              error={keyboard ? null : voice.error /* the text box shows it */} available={micOk && !!caps} busy={busy} language={voiceLang} onLanguage={pickLang}
              onTestVoice={testVoice} testingVoice={testingVoice}
              onStart={() => { setTestingVoice(false); startVoiceMode(); }} onCaptureTalk={() => void captureAndTalk()} onEnd={leaveVoiceMode} orb={orbRef} sourceMode={researchMode}
              onKeyboard={() => {
                if (keyboard) {
                  endConversation();
                  voice.cancel();
                  setKeyboard(false);
                  return;
                }
                handleKeyboard();
                requestAnimationFrame(() => askRef.current?.focus());
              }}
              dropping={dropping}
              onDragOver={(e) => { e.preventDefault(); setDropping(true); }}
              onDragLeave={() => setDropping(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDropping(false);
                const file = imageFrom(e.dataTransfer.files);
                if (file) setShot(file, "Dropped screenshot");
                else {
                  const link = e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain");
                  if (link) addLink(link);
                }
                handleKeyboard();
              }}
            />
          )}

          {view && (
            <>
              <section className="heard" aria-label="What I understood">
                {heard &&
                  heard.id === view.investigation.id &&
                  heard.rev === view.revision.number && (
                    <p className="heard-said">
                      <span>I heard</span> “{heard.text}”
                    </p>
                  )}
                <ul
                  className="scope-chips"
                  aria-label="What I am searching for"
                >
                  <li className="lead">Searching for</li>
                  {scopeChips(view.revision.scope).map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </section>

              {view.revision.number > 1 && (
                <section
                  className="diff"
                  aria-label="What changed in this revision"
                >
                  {view.revision.summary.map((s) => (
                    <span
                      key={s}
                      className={
                        /retained|kept|Restored/i.test(s)
                          ? "is-kept"
                          : /refresh|will run/i.test(s)
                            ? "is-run"
                            : ""
                      }
                    >
                      {s}
                    </span>
                  ))}
                </section>
              )}

              {view.run && (
                <p className="receipt-line num" aria-label="Run receipt">
                  <b>Receipt</b>
                  <span>
                    {running
                      ? "Searching"
                      : view.run.status === "partial"
                        ? "Partly finished"
                        : view.run.status === "failed"
                          ? "Couldn't finish"
                          : "Done"}
                  </span>
                  <span>
                    {view.run.stats.externalCalls}
                    {view.run.stats.maxCalls
                      ? ` of ${view.run.stats.maxCalls}`
                      : ""}{" "}
                    searches
                  </span>
                  {view.run.stats.cacheHits > 0 && (
                    <span>{view.run.stats.cacheHits} from cache</span>
                  )}
                  <span>{view.run.stats.reusedEvidence} reused</span>
                  <span>
                    ${(view.run.stats.costMicroUsd / 1e6).toFixed(4)} spent
                  </span>
                  {view.run.status !== "running" && (
                    <span>
                      {(view.run.stats.durationMs / 1000).toFixed(1)} s
                    </span>
                  )}
                  <span>
                    {view.run.mode === "live" ? "live" : "replay"} ·{" "}
                    {health?.provider ?? ""}
                  </span>
                </p>
              )}


              {view.insights.length > 0 && (
                <section
                  className="insights"
                  aria-label="What the evidence suggests"
                >
                  {view.insights.map((i) => (
                    <article
                      key={i.text}
                      className={`insight insight-${i.claimType}`}
                    >
                      <p>{i.text}</p>
                      <button
                        className="insight-basis"
                        onClick={() => {
                          play("flip", 0.7);
                          setSelected(view.evidence.find((e) => e.id === i.basis[0]) ?? null);
                        }}
                        aria-label={`Show the ${i.basis.length} sources behind this`}
                      >
                        {i.claimType === "hypothesis" ? "Hypothesis" : "Inferred"}
                        {" · "}
                        {i.basis.length} source{i.basis.length === 1 ? "" : "s"}
                      </button>
                    </article>
                  ))}
                </section>
              )}

              <div className="board">
                {COLUMNS.filter(
                  (k) =>
                    plan.some((p) => p.kind === k) ||
                    (grouped.get(k)?.length ?? 0) > 0,
                ).map((k) => {
                  const st = taskState(k);
                  const all = grouped.get(k) ?? [];
                  const open = expanded.has(k);
                  const items = open ? all : all.slice(0, 6);
                  return (
                    <section key={k} className="col" aria-label={TASK_LABEL[k]}>
                      <header className="col-head">
                        <h2>{TASK_LABEL[k]}</h2>
                        {all.length > 0 && (
                          <span className="col-count num">{all.length}</span>
                        )}
                        {st && (
                          <span
                            className={`state state-${st.tone}`}
                            title={st.why}
                          >
                            {st.label}
                          </span>
                        )}
                      </header>
                      {st?.tone === "run" && (
                        <div className="skeletons" aria-hidden>
                          <i />
                          <i />
                        </div>
                      )}
                      {st?.tone === "out" && (
                        <p className="col-fail">
                          {st.why}. Other research is unaffected.
                        </p>
                      )}
                      {all.length === 0 && st?.tone === "new" && !running && (
                        <p className="col-empty">
                          Nothing matched this search. Try a wider one, such
                          as a looser price or fewer topics.
                        </p>
                      )}
                      <ul className="cards" data-open={open}>
                        {items.map((e, idx) => {
                          const a = APPLICABILITY[e.applicability];
                          return (
                            <li
                              key={e.id}
                              style={{
                                animationDelay: `${Math.min(idx, 8) * 45}ms`,
                              }}
                            >
                              <button
                                className={`card card-${e.claimType} tone-${a.tone} ${selected?.id === e.id ? "is-sel" : ""}`}
                                onClick={() => { play("flip", 0.7); setSelected(e); }}
                              >
                                <span className="card-top">
                                  <span>{CLAIM[e.claimType]}</span>
                                  {(view.revision.number > 1 ||
                                    e.applicability !== "active") && (
                                    <span className={`badge badge-${a.tone}`}>
                                      {a.label}
                                    </span>
                                  )}
                                </span>
                                <span className="card-title">{e.title}</span>
                                {e.snippet && (
                                  <span className="card-snip">{e.snippet}</span>
                                )}
                                <span className="card-meta">
                                  {e.attributes.priceInr ? (
                                    <b className="num">
                                      ₹
                                      {e.attributes.priceInr.toLocaleString(
                                        "en-IN",
                                      )}
                                    </b>
                                  ) : null}
                                  {e.attributes.platform && (
                                    <span>{e.attributes.platform}</span>
                                  )}
                                  {e.attributes.variants ? (
                                    <span className="variants">
                                      +{e.attributes.variants - 1} similar ad
                                      {e.attributes.variants - 1 === 1
                                        ? ""
                                        : "s"}
                                    </span>
                                  ) : null}
                                  <span>{host(e.url)}</span>
                                </span>
                                {e.note && (
                                  <span className="card-note">{e.note}</span>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                      {all.length > 3 && (
                        <button
                          className={`col-more ${all.length <= 6 ? "is-mobile-only" : ""}`}
                          aria-expanded={open}
                          onClick={() =>
                            setExpanded((s) => {
                              const n = new Set(s);
                              if (open) n.delete(k);
                              else n.add(k);
                              return n;
                            })
                          }
                        >
                          {open ? "Show fewer" : `Show all ${all.length}`}
                        </button>
                      )}
                    </section>
                  );
                })}
              </div>
              {replay && (
                <p className="fine">
                  Replay mode: these findings come from recorded data
                  {health?.provider.includes("synthetic")
                    ? " with invented brands"
                    : ""}
                  , not a live search. Same engine, same rules.
                </p>
              )}
            </>
          )}
          </div>
          <form
            hidden={voiceMode || (!view && !keyboard)}
            className={`ask is-dock ${busy ? "is-busy" : ""} ${view && !optsOpen ? "is-compact" : ""}`}
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            {listening && (
              <p className="ask-live" role="status">
                <i aria-hidden /> Scout is listening. Bolte rahiye.
              </p>
            )}
            <div className="sr-only" aria-live="polite">
              {voice.listening ? "Listening" : useServer && recorder.transcribing ? "Understanding" : ""}
            </div>
            {view && !micOk && (
              <p className="voice-note" role="status">
                This browser can't record audio. You can still type here, or dictate with Wispr Flow.
              </p>
            )}
            {voice.error && (
              <p className="voice-note voice-note-error" role="alert">
                {voice.error}
              </p>
            )}
            <div className="ask-shell">
              <label htmlFor="ask" className="sr-only">
                {view && !viewing ? "Change this investigation" : "What caught your attention?"}
              </label>
              <textarea
                id="ask"
                ref={askRef}
                rows={1}
                value={text}
                placeholder={
                  voice.listening
                    ? "Listening…"
                    : view && !viewing
                      ? "Change your mind out loud, or type it"
                      : "Describe your research idea…"
                }
                onChange={(e) => {
                  revokeConfirm(); // edited words are a new draft, not the request that was read back
                  setText(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    void submit();
                  }
                }}
              />
              <div className="ask-row">
                {micControl}
                {!view && busyListening && <span className="voice-status" role="status">{micStatus}</span>}
                {view && (
                  <button
                    type="button"
                    className="opts-toggle"
                    aria-expanded={optsOpen}
                    onClick={() => setOptsOpen((o) => !o)}
                  >
                    {optsOpen
                      ? "Fewer options"
                      : `${VOICE_LANGS.find((l) => l.code === voiceLang)?.label ?? ""} · options`}
                  </button>
                )}
                <button
                  className={`btn btn-primary${confirming ? " is-confirm" : ""}`}
                  disabled={busy || opening || !text.trim()}
                >
                  {busy ? "Working" : confirming ? "Yes, start research" : view && !viewing ? "Update" : "Investigate"}
                </button>
              </div>
              {view && optsOpen && <div className="voice-opts">{voiceOptions}</div>}
            </div>
            {!view && !opening && !busy && (
              <div className="voice-tries" role="group" aria-label="Example investigations">
                {SPOKEN_TRIES.map((q) => (
                  <button key={q.label} type="button" disabled={busy || voice.listening} onClick={() => {
                    if (q.sample) setCapture(DEMO.capture);
                    setText(q.text);
                    askRef.current?.focus({ preventScroll: true });
                  }}>{q.label}</button>
                ))}
              </div>
            )}
            {!view && (
              <details className="ask-more">
                <summary>Voice options</summary>
                <div className="voice-opts">{voiceOptions}</div>
                <p className="ask-hint">
                  Press <kbd>/</kbd> to focus this box, then hold your Wispr Flow key and speak. <kbd>⌘</kbd>{" "}
                  <kbd>Enter</kbd> sends.
                </p>
              </details>
            )}
            {!view && !capture && (
              <details className="ask-more">
                <summary>Add a link or a picture</summary>
                <div className="tray" aria-label="Show Scout what you saw">
                  <div className="tray-link">
                    <label htmlFor="link">Paste a link</label>
                    <div>
                      <input
                        id="link"
                        inputMode="url"
                        placeholder="instagram.com/reel/… or an Amazon page"
                        value={linkDraft}
                        onChange={(e) => setLinkDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addLink();
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-quiet"
                        disabled={!linkDraft.trim()}
                        onClick={() => addLink()}
                      >
                        Add
                      </button>
                    </div>
                  </div>
                  <div className="tray-shot">
                    <span>Or a screenshot</span>
                    <div>
                      <button type="button" className="btn btn-quiet" onClick={() => void shootScreen()}>
                        Snap a screen
                      </button>
                      <label className="text-link">
                        Choose image
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={(e) => {
                            const f = imageFrom(e.target.files);
                            if (f) setShot(f, "Uploaded screenshot");
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                    <small>Paste with ⌘V or choose an image above. It stays in this browser.</small>
                  </div>
                </div>
              </details>
            )}
            {view && !viewing && !running && (
              <ul className="suggest" aria-label="Try saying">
                {(view.investigation.activeRevision > 1 ? [...DEMO.next, DEMO.undo] : DEMO.next).map((s) => (
                  <li key={s}>
                    <button type="button" onClick={() => setText(s)}>
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </form>
          {/* The free shop lookup from the home page, under the composer on the first screen after sign-in (owner decision, 10 Dec). */}
          {!view && !busy && !opening && !voiceMode && <ShopLookup inApp />}
        </main>

        <aside
          ref={inspectorRef}
          className={`inspector ${selected || showOut ? "is-open" : ""}`}
          aria-label="Details"
        >
          {showOut && exported ? (
            <div className="out">
              <header>
                <h2>
                  {exported.format === "obsidian"
                    ? "Obsidian vault"
                    : "Creative brief"}
                </h2>
                <button
                  className="x"
                  onClick={() => setShowOut(false)}
                  aria-label="Close"
                >
                  ×
                </button>
              </header>
              {exported.fallbackFrom && (
                <p className="banner banner-info">
                  {exported.reason} Here's the brief as Markdown instead.
                </p>
              )}
              {exported.url && (
                <a
                  className="btn btn-primary"
                  href={exported.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open in Google Docs
                </a>
              )}
              {exported.format === "obsidian" ? (
                <>
                  <p>
                    Downloaded Scout-Vault.zip with {exported.files.length}{" "}
                    files. Unzip it into your vault.
                  </p>
                  <ul className="files">
                    {exported.files.map((f) => (
                      <li key={f.path}>{f.path.replace("Scout-Vault/", "")}</li>
                    ))}
                  </ul>
                </>
              ) : (
                <>
                  <button
                    className="btn btn-quiet"
                    onClick={() =>
                      download(
                        "scout-brief.md",
                        new Blob([exported.files[0]!.content], {
                          type: "text/markdown",
                        }),
                      )
                    }
                  >
                    Download brief.md
                  </button>
                  <div className="brief">
                    <Markdown source={exported.files[0]?.content ?? ""} />
                  </div>
                </>
              )}
            </div>
          ) : selected ? (
            <div className="insp">
              <header>
                <span
                  className={`badge badge-${APPLICABILITY[selected.applicability].tone}`}
                >
                  {APPLICABILITY[selected.applicability].label}
                </span>
                <button
                  className="x"
                  onClick={() => setSelected(null)}
                  aria-label="Close"
                >
                  ×
                </button>
              </header>
              <h2>{selected.title}</h2>
              {selected.snippet && (
                <p className="insp-snip">{selected.snippet}</p>
              )}
              {selected.note && <p className="card-note">{selected.note}</p>}
              <dl>
                <dt>Kind</dt>
                <dd>{CLAIM[selected.claimType]}</dd>
                {selected.attributes.brand && (
                  <>
                    <dt>Brand</dt>
                    <dd>
                      {selected.attributes.brand}
                      {selected.attributes.brandOrigin &&
                      selected.attributes.brandOrigin !== "unknown"
                        ? `, ${selected.attributes.brandOrigin}`
                        : ""}
                    </dd>
                  </>
                )}
                {selected.attributes.priceInr && (
                  <>
                    <dt>Price</dt>
                    <dd className="num">
                      ₹{selected.attributes.priceInr.toLocaleString("en-IN")}
                    </dd>
                  </>
                )}
                {selected.attributes.matchedTopics?.length ? (
                  <>
                    <dt>Mentions</dt>
                    <dd>{selected.attributes.matchedTopics.join(", ")}</dd>
                  </>
                ) : null}
                {selected.attributes.variants ? (
                  <>
                    <dt>Variants</dt>
                    <dd>
                      The same creative runs as {selected.attributes.variants}{" "}
                      ads from this advertiser; shown once.
                    </dd>
                  </>
                ) : null}
                <dt>Source</dt>
                <dd>{host(selected.url)}</dd>
                <dt>Found by</dt>
                <dd>
                  {selected.provenance.provider} using{" "}
                  {selected.provenance.endpoint}
                </dd>
                <dt>Retrieved</dt>
                <dd className="num">
                  {new Date(selected.provenance.retrievedAt).toLocaleString(
                    "en-IN",
                  )}
                </dd>
                <dt>Mode</dt>
                <dd>
                  {selected.provenance.mode === "live"
                    ? "Live search"
                    : "Recorded replay"}
                </dd>
              </dl>
              <a
                className="btn btn-quiet"
                href={selected.url}
                target="_blank"
                rel="noreferrer"
              >
                Open the source
              </a>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
