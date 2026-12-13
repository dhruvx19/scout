import { Fragment, useEffect, useRef, useState, type Ref } from "react";
import type { StreetReport } from "@scout/contracts";
import { prefetchSpeech, speakSmart, stopSpeaking, whenSpeechIdle } from "../lib/voice";
import { Bird } from "./Bird";
import { barWidth, customerView, distanceLabel, FEW_REVIEWS, median, offsetMetres, plotScale, reviewBars, reviewStanding, shortCount, showLang, type ShowLang } from "./street-viz";
import { SourceMark } from "./SourceMark";
import { sourceOf } from "./sources";
import "../styles/street-charts.css";

/**
 * The street report as pictures a shopkeeper reads at a glance, and as Scout's voice for one who would rather listen:
 * where the rivals are, who has more reviews, how the stars compare, and the words customers keep using.
 * Every mark is a listing or a review Scout read; hovering one names it.
 */
export function StreetCharts({ report }: { report: StreetReport }) {
  const lang = useShowLang();
  return (
    <section className="sc" aria-label="Your street, in pictures">
      <div className="sc-sheet">
        <StreetPlot report={report} />
        <ReviewBars report={report} />
        <CustomerSays report={report} lang={lang} />
        {!!report.web?.photos?.length && <Photos photos={report.web.photos} lang={lang} />}
        {report.nearby?.drivers?.length ? <Passersby nearby={report.nearby} lang={lang} /> : null}
        {report.nearby && report.nearby.total > 0 && <Nearby nearby={report.nearby} lang={lang} />}
        {report.web && <OnTheWeb web={report.web} />}
      </div>
    </section>
  );
}

/** Setup shows a few of these cards beside its steps, and only the ones with something in them. */
export function StreetCards({ report, show }: { report: StreetReport; show: "customers" | "place" }) {
  const lang = useShowLang();
  if (show === "place") {
    return <><StreetPlot report={report} />{!!report.web?.mentions.length && <OnTheWeb web={report.web} />}</>;
  }
  const said = customerView(report);
  return (
    <>
      {said.love.length + said.fix.length > 0 && <CustomerSays report={report} lang={lang} />}
      <ReviewBars report={report} />
    </>
  );
}

/** The first two sentences: what the owner needs at a glance. The rest waits until they ask. */
export function summaryOf(text: string): { short: string; rest: boolean } {
  const parts = text.replace(/\s+/g, " ").trim().split(/(?<=[.!?।])\s+/);
  return { short: parts.slice(0, 2).join(" "), rest: parts.length > 2 };
}

/** The first sentence, then the rest: a short first clip is ready in about a second, a whole story takes three. */
export function inTwoParts(text: string): string[] {
  const [first = "", ...rest] = text.split(/(?<=[.!?।])\s+/);
  return rest.length ? [first, rest.join(" ")] : [first];
}

/** Long enough to see the answer arrive, short enough that it feels like Scout telling you. */
export const AUTO_SPEAK_MS = 1200;

/** Scout tells the answer out loud by itself, after a beat. Stop, replay: the button or Space. */
export function ScoutSays({ text, replay, cardRef }: { text: string; replay?: boolean; cardRef?: Ref<HTMLDivElement> }) {
  const [speaking, setSpeaking] = useState(false);
  const [open, setOpen] = useState(false);
  const { short, rest } = summaryOf(text);
  const said = useRef(false);
  const parts = inTwoParts(text);
  const sayFrom = (i: number) => {
    void speakSmart(parts[i]!, "hi-IN", true, (playedToEnd) => {
      if (playedToEnd && i + 1 < parts.length) sayFrom(i + 1);
      else setSpeaking(false);
    }).catch(() => setSpeaking(false));
  };
  const play = () => {
    said.current = true;
    setSpeaking(true);
    sayFrom(0);
  };
  const toggle = () => {
    if (speaking) {
      stopSpeaking();
      return setSpeaking(false);
    }
    play();
  };
  useEffect(() => {
    if (!text) return;
    for (const part of parts) prefetchSpeech(part, "hi-IN");
    return speakAfterABeat(play);
  }, [text]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.closest("input, textarea, select, [contenteditable='true']") || t.closest("button, a"))) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => () => stopSpeaking(), []);
  return (
    <div className={`sc-says${speaking ? " is-speaking" : said.current ? "" : " is-nudge"}`} ref={cardRef} tabIndex={-1}>
      <Bird size={52} tile={false} pose={speaking ? "stand" : "sit"} />
      <p className="sc-says-text" lang="hi">
        {replay && <span className="sc-says-mode" lang="en">Sample shop, replay</span>}
        {open ? text : short}
        {rest && (
          <button type="button" className="sc-says-more" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            {open ? "Kam dikhaiye" : "Aur bataiye"}
          </button>
        )}
      </p>
      <button type="button" className="btn btn-primary sc-says-btn" onClick={toggle} aria-pressed={speaking}>
        {speaking ? "Stop" : "Hear Scout"} <kbd>Space</kbd>
      </button>
    </div>
  );
}

/**
 * Run `play` shortly, once any line Scout is still saying has ended. A click or a key press first means the owner is
 * doing something else (typing, talking to Scout), so it stays quiet. Returns a cancel function.
 */
export function speakAfterABeat(play: () => void): () => void {
  let cancelIdle = () => {};
  const cancel = () => {
    clearTimeout(timer);
    cancelIdle();
    window.removeEventListener("click", cancel, true);
    window.removeEventListener("keydown", cancel, true);
  };
  const timer = setTimeout(() => { cancelIdle = whenSpeechIdle(() => { cancel(); play(); }); }, AUTO_SPEAK_MS);
  window.addEventListener("click", cancel, true);
  window.addEventListener("keydown", cancel, true);
  return cancel;
}

/**
 * The street from above: the shop at the centre, each rival at its real distance and direction, on round rings. A stray
 * listing far beyond the rest sits on the edge with its distance written beside it. Tap or focus a dot to name it.
 */
function StreetPlot({ report }: { report: StreetReport }) {
  const { shop } = report;
  const [picked, setPicked] = useState<number | null>(null);
  if (shop.lat === undefined || shop.lng === undefined) return null;
  const pts = report.rivals
    .filter((r) => r.lat !== undefined && r.lng !== undefined)
    .map((r) => {
      const o = offsetMetres({ lat: shop.lat!, lng: shop.lng! }, { lat: r.lat!, lng: r.lng! });
      return { r, ...o, d: Math.hypot(o.dx, o.dy) };
    });
  if (!pts.length) return null;
  const { reach, rings, outlier } = plotScale(pts.map((p) => p.d));
  const S = 150 / reach; // svg units per metre, plot radius 150
  const ads = pts.filter((p) => p.r.runsMetaAds).length;
  const strays = pts.filter((p) => outlier(p.d)).length;
  const near = pts.length - strays;
  const nearest = pts.reduce((a, b) => (b.d < a.d ? b : a));
  const sel = picked !== null ? pts[picked] : undefined;
  const lbl = (m: number) => (m >= 1000 ? `${m / 1000} km` : `${m} m`);
  return (
    <figure className="sc-card sc-plot" data-ask-card="plot">
      <figcaption>
        <b>Who is around you</b>
        <span className="sc-take">{near} similar {near === 1 ? "shop" : "shops"} within {lbl(reach)}{strays ? ` (${strays} farther out)` : ""}. Nearest: {nearest.r.title}, {distanceLabel(nearest.d)}.</span>
      </figcaption>
      <svg viewBox="-170 -170 340 340" role="group" aria-label={`${shop.title} at the centre with ${pts.length} similar ${pts.length === 1 ? "shop" : "shops"} around it`}>
        {rings.map((m, i) => (
          <g key={m}>
            <circle r={m * S} className={`sc-ring${i === rings.length - 1 ? " is-edge" : ""}`} />
            <text y={-m * S - 4} className="sc-ring-label">{lbl(m)}</text>
          </g>
        ))}
        {pts.map(({ r, dx, dy, d }, i) => {
          const away = outlier(d);
          const k = ((away ? reach : d) * S) / Math.max(d, 1);
          const x = dx * k, y = -dy * k;
          return (
            <Fragment key={r.title + i}>
              {/* beside the button, not inside it: the dot alone is the tap target */}
              {away && <text className="sc-away" x={x + (x > 0 ? -10 : 10)} y={y + (y > 0 ? -12 : 18)} textAnchor={x > 0 ? "end" : "start"} aria-hidden="true">{distanceLabel(d)}</text>}
              <g data-ask-key={r.title} tabIndex={0} role="button" aria-label={`${r.title}, ${distanceLabel(d)} away`}
                className={`sc-dot${r.runsMetaAds ? " is-ads" : ""}${away ? " is-away" : ""}${picked === i ? " is-picked" : ""}`}
                transform={`translate(${x} ${y})`} style={{ animationDelay: `${i * 60}ms` }}
                onClick={() => setPicked(i)} onFocus={() => setPicked(i)}>
                <title>{`${r.title}${r.rating ? ` · ★ ${r.rating.value.toFixed(1)} (${r.rating.count.toLocaleString("en-IN")})` : ""} · ${distanceLabel(d)}${r.runsMetaAds ? " · runs Meta ads" : ""}`}</title>
                <circle r={14} className="sc-hit" />
                <circle r={r.rating ? 4 + Math.min(6, Math.log10(r.rating.count + 1) * 1.6) : 4} />
              </g>
            </Fragment>
          );
        })}
        <g className="sc-self" data-ask-key={shop.title}>
          <circle r={9} />
          <text y={24}>You</text>
        </g>
      </svg>
      {/* The key and a tapped shop share one line, so tapping never moves the card below. */}
      <div className="sc-plot-foot" aria-live="polite">
        {sel ? (
          <p className="sc-picked">
            <b>{sel.r.title}</b>
            <span>{distanceLabel(sel.d)} away</span>
            {sel.r.rating && <span>★ {sel.r.rating.value.toFixed(1)} · {sel.r.rating.count.toLocaleString("en-IN")} reviews</span>}
            {sel.r.runsMetaAds && <span className="is-ads">runs Meta ads</span>}
          </p>
        ) : (
          <ul className="sc-legend" aria-label="Key">
            <li><i className="is-you" />You</li>
            <li><i />Similar shop, bigger = more reviews</li>
            {ads > 0 ? <li><i className="is-ads" />Runs Meta ads ({ads})</li> : <li>No Meta ads found nearby</li>}
          </ul>
        )}
      </div>
    </figure>
  );
}

/**
 * Google, in one list: every shop's review count as a bar to scale and its star rating beside it, the owner's row
 * marked. The line above says where they stand, so the list is the proof, not the puzzle.
 */
function ReviewBars({ report }: { report: StreetReport }) {
  const bars = reviewBars(report, 6);
  if (bars.length < 2) return null;
  const max = Math.max(...bars.map((b) => b.count));
  const st = reviewStanding(bars);
  const me = bars.find((b) => b.self);
  const midStars = median(report.rivals.filter((r) => r.rating && r.rating.count >= FEW_REVIEWS).map((r) => r.rating!.value));
  const take = st.kind === "lead" ? `You have the most reviews nearby, ${st.times}× the next shop.` : st.kind === "behind" ? `${st.leader} has ${st.times}× your reviews.` : "Shops nearby, by Google reviews.";
  const stars = me?.rating !== undefined && midStars !== undefined ? ` Your ${me.rating.toFixed(1)} stars ${me.rating > midStars ? "beat" : me.rating < midStars ? "trail" : "match"} the usual ${midStars.toFixed(1)} here.` : "";
  return (
    <figure className="sc-card sc-bars" data-ask-card="bars">
      <figcaption>
        <b><SourceMark of="maps" />Google reviews and stars</b>
        <span className="sc-take">{take}{stars}</span>
      </figcaption>
      <ol className="sc-rank">
        {bars.map((b, i) => (
          <li key={b.title + i} data-ask-key={b.title} className={b.self ? "is-self" : ""} title={`${b.title}: ${b.count.toLocaleString("en-IN")} reviews${b.rating !== undefined ? `, ★ ${b.rating.toFixed(1)}` : ""}`}>
            <span className="sc-bar-name">{b.self ? "You" : b.title}</span>
            <span className={`sc-rank-star${b.count < FEW_REVIEWS ? " is-few" : ""}`}>{b.rating !== undefined ? `★ ${b.rating.toFixed(1)}` : ""}</span>
            <span className="sc-bar-track"><i style={{ transform: `scaleX(${barWidth(b.count, max)})`, animationDelay: `${i * 50}ms` }} /></span>
            <span className="sc-bar-val">{shortCount(b.count)}<small> reviews</small></span>
          </li>
        ))}
      </ol>
      {bars.some((b) => b.count < FEW_REVIEWS) && <p className="sc-note">Faded stars come from fewer than {FEW_REVIEWS} reviews.</p>}
    </figure>
  );
}

const KIND_LABEL = { own: "Your site", listing: "Listing", social: "Social", news: "News", other: "Mention" } as const;

/** Where the shop is found beyond Google Maps (Firecrawl): delivery and listing apps, social, news, its own site. */
function OnTheWeb({ web }: { web: NonNullable<StreetReport["web"]> }) {
  const missing = ["zomato.com", "swiggy.com", "justdial.com", "instagram.com"].filter((s) => !web.mentions.some((m) => m.site === s));
  return (
    <figure className="sc-card sc-web" data-ask-card="web">
      <figcaption><b>On the web</b><span>{web.mentions.length} pages name you · via Firecrawl</span></figcaption>
      {web.site?.description && <p className="sc-web-own">Your site says: “{web.site.description}”</p>}
      <ul>
        {web.mentions.map((m) => (
          <li key={m.url} data-ask-key={m.site} className={`is-${m.kind}`}>
            <a href={m.url} target="_blank" rel="noreferrer">
              <span className="sc-web-mark"><SourceMark of={sourceOf(m.url)} /></span>
              <b>{m.site}</b>
              <span className="sc-web-kind">{KIND_LABEL[m.kind]}</span>
              {m.stat && <span className="sc-web-stat">{m.stat}</span>}
            </a>
          </li>
        ))}
      </ul>
      {missing.length > 0 && <p className="sc-note">Not found on: {missing.join(", ")}. Customers search there too.</p>}
    </figure>
  );
}

/** The page's language follows the owner's (set when they speak): Hindi shows Devanagari, otherwise English. */
function useShowLang(): ShowLang {
  const [lang, setLang] = useState<ShowLang>(() => showLang());
  useEffect(() => {
    const on = (e: Event) => setLang((e as CustomEvent<ShowLang>).detail);
    window.addEventListener("scout:lang", on);
    return () => window.removeEventListener("scout:lang", on);
  }, []);
  return lang;
}

const T = {
  en: { title: "What your customers are telling you", sub: (n: number) => `from ${n} recent Google reviews`, love: "Praised", loveDo: "Put these in your reel", fix: "Complaints", fixDo: "Fix these before you pay for ads", noLove: "No clear praise in recent reviews yet. Ask happy customers to write a line.", noFix: "No complaint comes up more than once in recent reviews.", also: "Also mentioned", stock: "Listed online, check before promoting:", none: "Not enough written reviews yet. Invite customers to leave honest feedback.", of: (n: number, all: number) => `${n} of ${all}`, photos: "Real photos of your shop", photosSub: "Posted online by customers and listings. Not made by AI." },
  hi: { title: "आपके ग्राहक क्या कह रहे हैं", sub: (n: number) => `${n} नए Google रिव्यू से`, love: "तारीफ़", loveDo: "रील में यही दिखाइए", fix: "शिकायतें", fixDo: "विज्ञापन से पहले ठीक कीजिए", noLove: "हाल के रिव्यू में साफ़ तारीफ़ नहीं मिली। खुश ग्राहकों से एक लाइन लिखने को कहिए।", noFix: "हाल के रिव्यू में कोई शिकायत बार-बार नहीं आई।", also: "और ज़िक्र", stock: "ऑनलाइन लिस्ट में दिखे, प्रचार से पहले जाँचिए:", none: "अभी लिखे हुए रिव्यू कम हैं। ग्राहकों से अपनी सच्ची राय लिखने को कहें।", of: (n: number, all: number) => `${all} में ${n}`, photos: "आपकी दुकान की असली तस्वीरें", photosSub: "ग्राहकों और लिस्टिंग ने ऑनलाइन डालीं। AI से नहीं बनीं।" },
} as const;

/** A review's first sentence, enough to hear the customer without reading the whole review. */
const firstLine = (s?: string) => s?.replace(/^[\s"“\u200b]+|["”]+$/g, "").split(/(?<=[.!?।])\s/)[0]?.trim();

/** One theme: what customers say, a bar for how many of the reviews say it, and one of them in their words. */
function Said({ phrase, reviews, example, all, of }: { phrase: string; reviews: number; example?: string; all: number; of: string }) {
  const line = firstLine(example);
  return (
    <li data-ask-key={phrase} title={example}>
      <b className="sc-phrase">{phrase}</b>
      <span className="sc-share"><i style={{ transform: `scaleX(${Math.min(1, reviews / Math.max(1, all))})` }} /></span>
      <small>{of}</small>
      {line && <q>{line}</q>}
    </li>
  );
}

/** What reviews say: praise beside complaints, always both, so the owner reads the balance in one look. */
function CustomerSays({ report, lang }: { report: StreetReport; lang: ShowLang }) {
  const t = T[lang];
  const v = customerView(report);
  const all = Math.max(report.reviewsRead, ...report.phrases.map((p) => p.reviews));
  const empty = !v.love.length && !v.fix.length;
  const side = (kind: "love" | "fix") => {
    const list = v[kind];
    return (
      <section className={`is-${kind}`}>
        <h4>{kind === "love" ? t.love : t.fix}</h4>
        <p className="sc-cust-do">{kind === "love" ? t.loveDo : t.fixDo}</p>
        {list.length
          ? <ul>{list.map((p) => <Said key={p.phrase} {...p} all={all} of={t.of(p.reviews, all)} />)}</ul>
          : <p className="sc-cust-none">{kind === "love" ? t.noLove : t.noFix}</p>}
      </section>
    );
  };
  return (
    <figure className="sc-card sc-cust" data-ask-card="words" lang={lang === "hi" ? "hi" : "en"}>
      <figcaption><b>{t.title}</b><span>{t.sub(report.reviewsRead)}</span></figcaption>
      {empty ? <p className="sc-empty">{t.none}</p> : <div className="sc-cust-cols">{side("love")}{side("fix")}</div>}
      {(v.mentioned.length > 0 || v.catalogue.length > 0) && (
        <dl className="sc-cust-more">
          {v.mentioned.length > 0 && <div><dt>{t.also}</dt><dd>{v.mentioned.map((m) => <span key={m} data-ask-key={m}>{m}</span>)}</dd></div>}
          {v.catalogue.length > 0 && <div><dt>{t.stock}</dt><dd>{v.catalogue.map((x) => <span key={x.item} data-ask-key={x.item}>{x.item}{x.price ? ` ${x.price}` : ""}</span>)}</dd></div>}
        </dl>
      )}
    </figure>
  );
}

/** Real photos of the shop found on the web (Tavily), each credited to where it was posted. */
function Photos({ photos, lang }: { photos: NonNullable<NonNullable<StreetReport["web"]>["photos"]>; lang: ShowLang }) {
  const t = T[lang];
  return (
    <figure className="sc-card sc-photos" data-ask-card="web">
      <figcaption><b>{t.photos}</b><span>{t.photosSub}</span></figcaption>
      <ul>
        {photos.map((p) => (
          <li key={p.url}>
            <img src={p.url} alt={p.caption ?? "Photo of the shop"} width={320} height={240} loading="lazy" referrerPolicy="no-referrer" onError={(e) => { (e.currentTarget.closest("li") as HTMLElement | null)?.remove(); }} />
            <span>{p.source}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** Every shop mapped within 500 m by kind (OpenStreetMap): who else the street sells to, and how crowded each trade is. */
/** What brings people past the shop, from OpenStreetMap, and what each means for the owner's day. */
function Passersby({ nearby, lang }: { nearby: NonNullable<StreetReport["nearby"]>; lang: ShowLang }) {
  const drivers = nearby.drivers ?? [];
  return (
    <figure className="sc-card sc-pass" data-ask-card="drivers">
      <figcaption>
        <b>{lang === "hi" ? "आपके आगे से कौन गुज़रता है" : "Who walks past your shop"}</b>
        <span>{lang === "hi" ? `${nearby.radiusM} मीटर में, OpenStreetMap से` : `within ${nearby.radiusM} m, from OpenStreetMap`}</span>
      </figcaption>
      <ul className="sc-pass-list">
        {drivers.slice(0, 4).map((d) => (
          <li key={d.kind} data-ask-key={d.label.en}>
            <span className="sc-pass-n num">{d.count}</span>
            <div>
              <b lang={lang}>{d.label[lang]}</b>
              <p lang={lang}>{d.hint[lang]}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="sc-note">{lang === "hi" ? "ये मैप पर दर्ज जगहें हैं; भीड़ का पैटर्न है, गिनती नहीं।" : "Mapped places only: a pattern of who passes, not a count of people."} <a href={nearby.url} target="_blank" rel="noreferrer">OpenStreetMap</a></p>
    </figure>
  );
}

function Nearby({ nearby, lang }: { nearby: NonNullable<StreetReport["nearby"]>; lang: ShowLang }) {
  const max = Math.max(...nearby.counts.map((c) => c.count));
  return (
    <figure className="sc-card sc-bars sc-nearby">
      <figcaption>
        <b>{lang === "hi" ? `${nearby.radiusM} मीटर में सारी दुकानें` : `The whole street, ${nearby.radiusM} m around you`}</b>
        <span>{nearby.total} {lang === "hi" ? "दुकानें, OpenStreetMap से" : "mapped on OpenStreetMap"}</span>
      </figcaption>
      <ol>
        {nearby.counts.slice(0, 8).map((c, i) => (
          <li key={c.kind}>
            <span className="sc-bar-name">{c.label}</span>
            <span className="sc-bar-track"><i style={{ transform: `scaleX(${c.count / max})`, animationDelay: `${i * 50}ms` }} /></span>
            <span className="sc-bar-val">{c.count}</span>
          </li>
        ))}
      </ol>
      <p className="sc-note">{lang === "hi" ? "कम दिखें तो इसका मतलब है कम मैप हुईं, कम दुकानें नहीं।" : "Mapped by volunteers: a low count means few mapped, not few shops."} <a href={nearby.url} target="_blank" rel="noreferrer">OpenStreetMap</a></p>
    </figure>
  );
}
