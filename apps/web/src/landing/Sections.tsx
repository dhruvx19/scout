import { useEffect, useRef, useState } from "react";
import { play } from "../lib/sound";

/* ------------------------------------------------------------------ things you could say */

const SAYINGS: Array<[lang: string, text: string]> = [
  ["Hinglish", "Yeh opening interesting hai, similar ads dhoondo"],
  ["हिन्दी", "ग्राहक हमारी फ़िल्टर कॉफ़ी के बारे में क्या कहते हैं?"],
  ["English", "Do buyers complain about white cast under ₹500?"],
  ["Hinglish", "Sirf Indian brands, aur Himalaya nahi"],
  ["English", "Go back to the first version"],
  ["हिन्दी", "असल में, सिर्फ़ ₹1,500 से कम वाले दिखाओ"],
  ["Hinglish", "Customer research rakhna, ads dobara dekho"],
  ["English", "What do people hate about sticky moisturisers?"],
  ["हिन्दी", "इस रील की पहली तीन सेकंड जैसे विज्ञापन ढूँढो"],
  ["Hinglish", "Diwali wale gifting ads kaise open karte hain?"],
];

const SAYINGS_COPIES = 3;
const SAYINGS_SPEED_PX = [42, 36] as const;
const SAYINGS_SCROLL_RESUME_MS = 1200;

/** Two horizontally scrollable rows auto-scrolling in opposite directions. Hover, focus, or manual scroll pauses; a click starts that question. */
export function Sayings() {
  const rows = [SAYINGS.slice(0, 5), SAYINGS.slice(5)];
  const sectionRef = useRef<HTMLElement | null>(null);
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const pausedUntilRef = useRef<number[]>([0, 0]);
  const interactingRef = useRef<boolean[]>([false, false]);
  const posRef = useRef<number[]>([0, 0]);
  const lastWrittenRef = useRef<number[]>([0, 0]);
  const initializedRef = useRef<boolean[]>([false, false]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const reducedMotionQuery = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
    let reducedMotion = reducedMotionQuery?.matches ?? false;
    let visible = true;
    let rafId = 0;
    let lastTime = 0;

    const getSegmentWidth = (el: HTMLDivElement) => el.scrollWidth / SAYINGS_COPIES;

    const syncInitialPositions = () => {
      rowRefs.current.forEach((el, idx) => {
        if (!el || initializedRef.current[idx]) return;
        const segment = getSegmentWidth(el);
        if (segment <= 0) return;
        const startPos = idx === 1 ? segment : 0;
        posRef.current[idx] = startPos;
        el.scrollLeft = startPos;
        lastWrittenRef.current[idx] = el.scrollLeft;
        initializedRef.current[idx] = true;
      });
    };

    const tick = (now: number) => {
      if (!visible || reducedMotion) {
        rafId = 0;
        return;
      }
      if (!lastTime) lastTime = now;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      syncInitialPositions();

      rowRefs.current.forEach((el, idx) => {
        if (!el) return;
        if (interactingRef.current[idx] || now < (pausedUntilRef.current[idx] ?? 0)) return;
        const segment = getSegmentWidth(el);
        if (segment <= 0 || el.scrollWidth <= el.clientWidth) return;

        const dir = idx === 1 ? -1 : 1;
        let next = posRef.current[idx]! + dir * SAYINGS_SPEED_PX[idx]! * dt;
        if (next >= segment) next -= segment;
        else if (next < 0) next += segment;

        posRef.current[idx] = next;
        el.scrollLeft = next;
        lastWrittenRef.current[idx] = el.scrollLeft;
      });

      rafId = requestAnimationFrame(tick);
    };

    const start = () => {
      if (rafId || !visible || reducedMotion) return;
      lastTime = 0;
      rafId = requestAnimationFrame(tick);
    };

    const stop = () => {
      if (!rafId) return;
      cancelAnimationFrame(rafId);
      rafId = 0;
    };

    const io =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(
            (entries) => {
              visible = entries.some((entry) => entry.isIntersecting);
              if (visible) start();
              else stop();
            },
            { rootMargin: "120px 0px" },
          )
        : null;

    io?.observe(section);

    const onReducedMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (reducedMotion) stop();
      else start();
    };
    reducedMotionQuery?.addEventListener("change", onReducedMotionChange);

    syncInitialPositions();
    start();

    return () => {
      stop();
      io?.disconnect();
      reducedMotionQuery?.removeEventListener("change", onReducedMotionChange);
    };
  }, []);

  const handleManualScroll = (idx: number, el: HTMLDivElement) => {
    // Ignore scroll events triggered by our own requestAnimationFrame updates.
    if (Math.abs(el.scrollLeft - lastWrittenRef.current[idx]!) <= 2) return;
    const segment = el.scrollWidth / SAYINGS_COPIES;
    let next = el.scrollLeft;
    if (segment > 0) {
      if (next >= segment) {
        next -= segment;
        el.scrollLeft = next;
      } else if (next <= 0) {
        next += segment;
        el.scrollLeft = next;
      }
    }
    posRef.current[idx] = next;
    lastWrittenRef.current[idx] = el.scrollLeft;
    pausedUntilRef.current[idx] = performance.now() + SAYINGS_SCROLL_RESUME_MS;
  };

  return (
    <section ref={sectionRef} className="say" aria-labelledby="say-h">
      <h2 id="say-h" className="say-h">
        No prompts. <em>Say it the way you'd tell a colleague.</em>
      </h2>
      {rows.map((row, r) => (
        <div
          key={r}
          ref={(el) => {
            rowRefs.current[r] = el;
          }}
          className={`say-row ${r ? "is-rev" : ""}`}
          onPointerEnter={(e) => {
            if (e.pointerType !== "touch") interactingRef.current[r] = true;
          }}
          onPointerLeave={(e) => {
            if (e.pointerType !== "touch") interactingRef.current[r] = false;
          }}
          onPointerDown={() => {
            interactingRef.current[r] = true;
          }}
          onPointerUp={() => {
            interactingRef.current[r] = false;
            pausedUntilRef.current[r] = performance.now() + SAYINGS_SCROLL_RESUME_MS;
          }}
          onPointerCancel={() => {
            interactingRef.current[r] = false;
          }}
          onFocus={() => {
            interactingRef.current[r] = true;
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) interactingRef.current[r] = false;
          }}
          onScroll={(e) => handleManualScroll(r, e.currentTarget)}
        >
          <ul>
            {Array.from({ length: SAYINGS_COPIES }, (_, copy) =>
              row.map(([lang, text], i) => (
                <li key={`${copy}-${i}`} aria-hidden={copy > 0}>
                  <a
                    href={`/app/sign-in?q=${encodeURIComponent(text)}`}
                    tabIndex={copy > 0 ? -1 : 0}
                    lang={lang === "हिन्दी" ? "hi" : lang === "Hinglish" ? "hi-Latn" : "en"}
                  >
                    <i>{lang}</i>
                    {text}
                  </a>
                </li>
              )),
            )}
          </ul>
        </div>
      ))}
    </section>
  );
}

/* ------------------------------------------------------------------ who it's for */

type Person = {
  who: string; role: string; said: string; lang: string; langLabel: string;
  gets: Array<[string, string]>; tone: "rani" | "haldi" | "indigo"; art: "block" | "cafe" | "tube";
};
const PEOPLE: Person[] = [
  {
    who: "A block-print studio, Jaipur",
    role: "Seller on Instagram and Amazon.in",
    said: "Yeh opening interesting hai. Buyers kis baat pe shak karte hain?",
    lang: "hi-Latn",
    langLabel: "Said in Hinglish",
    gets: [["3", "rival ads that open on the block"], ["5 of 8", "buyer posts doubt it’s really hand block"], ["3 sec", "the brief: prove it in the first shot"]],
    tone: "rani",
    art: "block",
  },
  {
    who: "A café, Bengaluru",
    role: "Owner who runs the shop’s reels",
    said: "ग्राहक हमारी फ़िल्टर कॉफ़ी और ब्रेकफ़ास्ट के बारे में क्या कहते हैं?",
    lang: "hi",
    langLabel: "Said in हिन्दी",
    gets: [["1 link", "a Google Maps link becomes the shop’s profile"], ["Verbatim", "customer quotes, each tied to its review"], ["6 shots", "a storyboard with sourced lines"]],
    tone: "haldi",
    art: "cafe",
  },
  {
    who: "A skincare brand, Mumbai",
    role: "Performance marketer",
    said: "Find Indian sunscreen ads under ₹500 and check if people complain about white cast.",
    lang: "en",
    langLabel: "Said in English",
    gets: [["Indian", "brands’ comparable ads, nobody else’s"], ["Counted", "what customers actually say, with links"], ["₹ checked", "prices verified, or marked “needs a check”"]],
    tone: "indigo",
    art: "tube",
  },
];

/** Small original drawings for each case: a carved print block, a filter-coffee tumbler, a sunscreen tube. */
function CaseArt({ art }: { art: Person["art"] }) {
  const ink = "#141414";
  if (art === "block") return <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
    <rect x="9" y="20" width="30" height="16" rx="3" fill="#fff6ea" stroke={ink} strokeWidth="1.5" />
    <rect x="19" y="9" width="10" height="12" rx="3" fill="#f4c9a0" stroke={ink} strokeWidth="1.5" />
    <path d="M15 28c2-3 4-3 6 0s4 3 6 0 4-3 6 0" stroke="#d6195f" strokeWidth="2" fill="none" strokeLinecap="round" />
    <circle cx="14" cy="40.5" r="1.6" fill="#d6195f" /><circle cx="24" cy="40.5" r="1.6" fill="#d6195f" /><circle cx="34" cy="40.5" r="1.6" fill="#d6195f" />
  </svg>;
  if (art === "cafe") return <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
    <path d="M10 33h28l-3 6H13z" fill="#e7c38f" stroke={ink} strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M16 15h16l-2 18H18z" fill="#fff6ea" stroke={ink} strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M17 20h14" stroke="#9a6b12" strokeWidth="3" />
    <path d="M21 6c-1.5 2 1.5 3 0 5M26 6c-1.5 2 1.5 3 0 5" stroke={ink} strokeWidth="1.3" fill="none" strokeLinecap="round" />
  </svg>;
  return <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
    <path d="M14 10h20l-3 28H17z" fill="#fff6ea" stroke={ink} strokeWidth="1.5" strokeLinejoin="round" transform="rotate(-12 24 24)" />
    <rect x="17" y="36" width="12" height="6" rx="1.5" fill="#3c5bd8" stroke={ink} strokeWidth="1.5" transform="rotate(-12 24 24)" />
    <text x="20" y="27" fontSize="7" fontWeight="700" fill="#3c5bd8" transform="rotate(-12 24 24)" fontFamily="sans-serif">SPF</text>
    <circle cx="37" cy="12" r="4" fill="#ffc233" stroke={ink} strokeWidth="1.3" />
  </svg>;
}

export function WhoFor() {
  return (
    <section className="who" id="impact" aria-labelledby="who-h">
      <header className="sec-head">
        <h2 id="who-h">Built for the people who make India's ads on a phone.</h2>
        <p className="sec-lede">
          Sellers, café owners and small-brand marketers notice what works while they scroll, and lose it to screenshots and tabs. Scout turns that moment
          into research they can act on before the next shoot. The three cases below are illustrations, built from Scout's own sample data.
        </p>
      </header>
      <div className="who-grid">
        {PEOPLE.map((p, i) => (
          <article key={p.who} className={`who-card t-${p.tone}`} style={{ ["--i" as string]: i }}>
            <header>
              <span className="who-av" aria-hidden><CaseArt art={p.art} /></span>
              <div>
                <h3>{p.who}</h3>
                <p>{p.role}</p>
              </div>
            </header>
            <figure className="who-said">
              <figcaption><span className="who-mic" aria-hidden />{p.langLabel}</figcaption>
              <blockquote lang={p.lang} className={p.lang === "hi" ? "is-deva" : ""}>
                “{p.said}”
              </blockquote>
            </figure>
            <div className="who-receipt">
              <p className="who-gets">Scout brings back</p>
              <ul>
                {p.gets.map(([big, line]) => (
                  <li key={line}><b>{big}</b><span>{line}</span></li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
      <div className="who-shift">
        {[
          ["Before", "9 tabs", "Screenshots, Ad Library, Reddit, two chats, Amazon, notes, two drafts of a brief."],
          ["With Scout", "1 sentence", "Said once, in your language. Every finding comes back with its source."],
          ["When plans change", "2 of 3", "searches re-run on a spoken change in our recorded walkthrough. Going back costs 0."],
        ].map(([k, big, line]) => (
          <div key={k}>
            <small>{k}</small>
            <b>{big}</b>
            <p>{line}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ roadmap */

const ROAD: Array<{ when: string; state: string; items: Array<[string, string]> }> = [
  {
    when: "Working today",
    state: "live",
    items: [
      ["Voice in three languages", "English, Hindi and Hinglish, spoken back to you. Sarvam speech with a browser fallback."],
      ["Live research", "Ad libraries, Reddit and Amazon.in through Treg, inside a daily spend cap."],
      ["Rewind", "Change your mind out loud. Only what changed runs again; every revision is kept."],
      ["Receipts out", "Brief as Markdown, an Obsidian vault, or a Google Doc. Business profile from one link."],
      ["Reels, photos and storyboards", "Research becomes a storyboard, AI product stills and a captioned 9:16 reel, every claim traced to a review or post."],
    ],
  },
  {
    when: "Building now",
    state: "next",
    items: [
      ["Your brand in every frame", "Scout gathers your business context, logo and photos from your website, Google Maps and Instagram, and uses them in every image and reel it makes."],
      ["Music and motion", "A generated track sets the cut points; video models fill the shots. Wired, waiting on credits."],
      ["Capture from any page", "A browser side panel that freezes the second you noticed."],
      ["Call Scout", "A phone line through Bolna for sellers without a laptop. Built and tested; first call pending."],
    ],
  },
  {
    when: "Where it goes",
    state: "later",
    items: [
      ["GitHub for what you said", "Branch an idea for Diwali, compare two angles, see which sentence produced each line."],
      ["Speak yours, they hear theirs", "Live interpreting between a Hindi-speaking seller and a Tamil or Japanese buyer."],
      ["A team memory", "Everything your shop has noticed, searchable, with its proof."],
    ],
  },
];

export function Roadmap() {
  return (
    <section className="road" id="roadmap" aria-labelledby="road-h">
      <header className="sec-head">
        <h2 id="road-h">From a sentence to a shoot-ready reel.</h2>
      </header>
      <ol className="road-cols">
        {ROAD.map((c) => (
          <li key={c.when} className={`road-col is-${c.state}`}>
            <h3>
              <span className="road-dot" aria-hidden />
              {c.when}
            </h3>
            <ul>
              {c.items.map(([t, d]) => (
                <li key={t}>
                  <b>{t}</b>
                  <p>{d}</p>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ------------------------------------------------------------------ team */

const TEAM: Array<{ name: string; handle?: string; note: string }> = [
  { name: "Charan Rathore", handle: "charan-rathore", note: "Product and build" },
  { name: "Harsh Sinha", handle: "harshsinha-12", note: "Build and deploy" },
  { name: "Dhruv", note: "Team member" },
];

function Avatar({ handle, name }: { handle?: string; name: string }) {
  const [ok, setOk] = useState(Boolean(handle));
  const initials = name.split(" ").map((w) => w[0]).join("").slice(0, 2);
  return ok && handle ? (
    <img src={`https://github.com/${handle}.png?size=160`} alt="" width="72" height="72" loading="lazy" onError={() => setOk(false)} />
  ) : (
    <span className="team-init" aria-hidden>
      {initials}
    </span>
  );
}

export function Team() {
  return (
    <section className="team" id="team" aria-labelledby="team-h">
      <header className="sec-head">
        <h2 id="team-h">Three builders, one open repo.</h2>
        <p className="sec-lede">
          Scout is MIT-licensed and built in the open. Every claim on this page traces to code, a test or a run log in the repository.
        </p>
        <a className="btn btn-quiet" href="https://github.com/charan-rathore/scout">
          <GitHubMark /> charan-rathore/scout
        </a>
      </header>
      <ul className="team-grid">
        {TEAM.map((m) => (
          <li key={m.name}>
            <a className="team-card" href={m.handle ? `https://github.com/${m.handle}` : "https://github.com/charan-rathore/scout"} onPointerEnter={() => play("tick", 0.5)}>
              <Avatar handle={m.handle} name={m.name} />
              <span>
                <b>{m.name}</b>
                <small>{m.note}</small>
                <em>
                  <GitHubMark /> {m.handle ? `@${m.handle}` : "GitHub link coming"}
                </em>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function GitHubMark() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

/* ------------------------------------------------------------------ hackathon badge */

/**
 * The official marks go in /public/brand/ (scaler.svg, wispr-flow.svg) from each company's press kit.
 * Until a file is there, the name is set in plain type instead of an imitation of the logo.
 */
function Mark({ src, name, width }: { src: string; name: string; width: number }) {
  const [ok, setOk] = useState(true);
  // Explicit width and height reserve the mark's box before it loads, so the pill never grows when the file arrives.
  return ok ? <img src={src} alt={name} width={width} height={22} onError={() => setOk(false)} /> : <b>{name}</b>;
}

export function MadeFor({ compact = false }: { compact?: boolean }) {
  return (
    <a className={`madefor ${compact ? "is-compact" : ""}`} href="https://www.scaler.com/" aria-label="Made for Build for Bharat, the Scaler and Wispr Flow hackathon">
      <span className="madefor-k">{compact ? "Built for Bharat" : "Made for Build for Bharat"}</span>
      <span className="madefor-marks">
        <Mark src="/brand/scaler.png" name="Scaler" width={128} />
        <i aria-hidden>×</i>
        <span className="madefor-wf">
          <Mark src="/brand/wispr-flow.png" name="" width={22} />
          <b>Wispr Flow</b>
        </span>
      </span>
    </a>
  );
}
