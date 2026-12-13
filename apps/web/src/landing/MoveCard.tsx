import { useEffect, useState, type ReactElement, type Ref } from "react";
import type { StreetReport, WeeklyMove as Move } from "@scout/contracts";
import { speakSmart, stopSpeaking } from "../lib/voice";
import { Bilingual } from "../lib/Bilingual";
import { AnswerBox } from "../lib/AnswerBox";
import { barWidth, median, reviewBars, shortCount } from "./street-viz";

/**
 * This week's move with its receipts: what to promote, why (each reason linked to where it came from), what not to lead with, and the
 * street it was read from. One card for both places it appears: the home page (signed out, by Maps link) and the workspace (signed in,
 * read from the move's Rewind revision), so the two can never show different answers for the same shop.
 *
 * `reelHref` is where "Make this reel" goes; leave it out and the button is not shown. `onClose` adds a quiet Close button.
 */
export function MoveCard({ report, move, reelHref, onClose, cardRef, onAnswer, answering }: { report: StreetReport; move: Move; reelHref?: string; onClose?: () => void; cardRef?: Ref<HTMLDivElement>; onAnswer?: (said: string) => void; answering?: boolean }) {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => stopSpeaking(), []);

  const hear = () => {
    if (speaking) {
      stopSpeaking();
      return setSpeaking(false);
    }
    setSpeaking(true);
    void speakSmart(move.spoken, "hi-IN", true, () => setSpeaking(false));
  };

  // Three numbers the owner can say back to a customer: their stars, how far ahead they are, how crowded the street is.
  const bars = reviewBars(report);
  const me = bars.find((b) => b.self);
  const mid = median(bars.filter((b) => !b.self).map((b) => b.count));
  const stats = [
    report.shop.rating && { big: `${report.shop.rating.value.toFixed(1)}★`, en: `from ${shortCount(report.shop.rating.count)} ratings`, hi: `${shortCount(report.shop.rating.count)} रेटिंग से` },
    me && mid ? (me.count >= mid
      ? { big: `${me.count / mid >= 10 ? Math.round(me.count / mid) : Math.round((me.count / mid) * 10) / 10}×`, en: "a typical nearby shop’s reviews", hi: "आस-पास की आम दुकान के रिव्यू" }
      : { big: shortCount(Math.round(mid - me.count)), en: "reviews behind a typical shop nearby", hi: "रिव्यू कम, आस-पास की आम दुकान से" }) : null,
    report.rivals.length > 0 && { big: String(report.rivals.length), en: "similar shops nearby", hi: "मिलती-जुलती दुकानें पास में" },
  ].filter(Boolean) as Array<{ big: string; en: string; hi: string }>;

  const shops = report.rivals.length;
  const peers = [report.shop, ...report.rivals].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
  const maxReviews = Math.max(1, ...peers.map((p) => p.rating?.count ?? 0));

  return (
    <div className="move-card" ref={cardRef} tabIndex={-1} aria-labelledby="move-answer">
      <p className="move-meta">
        <b>{report.shop.title}</b>
        <span>{report.search}</span>
        {report.mode === "replay" && <span className="move-label">Replay: invented shop</span>}
      </p>
      {report.shop.address && <p className="move-address">{report.shop.address}</p>}

      <div className="move-body">
        <div className="move-main">
          {move.confidence === "thin" ? (
            <h3 id="move-answer" className="move-answer">
              <span>Pehle ek sawaal.</span>
              <em>{move.askOwner}</em>
            </h3>
          ) : (
            <h3 id="move-answer" className="move-answer">
              <span>Iss hafte:</span>
              <em>{move.promote.what}</em>
            </h3>
          )}

          {/* Scout asked a question: the owner answers right here, typed or spoken, and their answer becomes the move. */}
          {move.askOwner && onAnswer && (
            <AnswerBox label="Your answer" placeholder="Kaju katli, namkeen… type or tap the mic" onAnswer={onAnswer} busy={answering} send="Use this" />
          )}

          {move.promote.basis === "customer_phrase" && move.promote.what !== move.promote.hook && (
            <p className="move-hook">
              Reel opens with your customers' words: <q>{move.promote.hook}</q>
            </p>
          )}

          {/* Why, in plain words as Scout would say them. Each reason says where it comes from (customers, the calendar,
              nearby shops, your reviews); the analyst's detail and the links wait behind "See the proof". */}
          <ul className="move-reasons" aria-label="Why Scout says this">
            {move.reasons.map((r) => (
              <li key={r.kind + r.text} className={`is-${r.kind}`}>
                <span className="move-reason-icon" aria-hidden="true">{REASON_ICON[r.kind]}</span>
                <div>
                  <span className="move-reason-kind">{REASON_LABEL[r.kind]}</span>
                  <p>{r.spoken || r.text}</p>
                  {(r.evidence.length > 0 || (r.spoken && r.spoken !== r.text)) && (
                    <details className="move-proof">
                      <summary>See the proof</summary>
                      {r.spoken && r.spoken !== r.text && <p className="move-proof-text">{r.text}</p>}
                      {r.evidence.length > 0 && (
                        <p className="move-ev">
                          {r.evidence.map((e, i) =>
                            e.url ? (
                              <a key={i} href={e.url} target="_blank" rel="noreferrer">
                                {e.label?.trim() || (() => { try { return new URL(e.url).hostname.replace(/^www\./, ""); } catch { return "Source"; } })()}
                              </a>
                            ) : (
                              <span key={i}>{e.label}</span>
                            ),
                          )}
                        </p>
                      )}
                    </details>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {move.avoid && /\p{L}{3}/u.test(move.avoid.spoken || move.avoid.text) && (
            <p className="move-avoid">
              <b>Don't lead with this.</b> {move.avoid.spoken || move.avoid.text}
            </p>
          )}

          {/* One button. Hearing it is a second, quieter action, so it is a link. */}
          <div className="move-actions">
            {move.confidence !== "thin" && reelHref && (
              <a className="btn btn-primary" href={reelHref}>
                Make this reel
              </a>
            )}
            <button type="button" className="text-link move-hear" onClick={hear} aria-pressed={speaking}>
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8v4h3l4 3V5L6 8H3z" />{speaking ? <path d="M13 7.5v5" /> : <path d="M13 7a4 4 0 0 1 0 6M15.5 5a7 7 0 0 1 0 10" />}</svg>
              {speaking ? "Stop" : "Hear Scout say it"}
            </button>
            {onClose && (
              <button type="button" className="text-link move-close" onClick={onClose}>
                Close
              </button>
            )}
          </div>
        </div>

        {/* Beside the answer: the numbers the owner can say back to a customer, and how sure Scout is, with why. */}
        <aside className="move-side">
          {stats.length > 0 && (
            <ul className="move-stats" aria-label="Your shop in numbers">
              {stats.map((x) => <li key={x.en}><b className="num">{x.big}</b><Bilingual en={x.en} hi={x.hi} as="small" /></li>)}
            </ul>
          )}
          <p className={`move-conf is-${move.confidence}`}>
            <span className="move-conf-bars" aria-hidden="true"><i /><i /><i /></span>
            <b>{move.confidence === "strong" ? "Strong evidence" : move.confidence === "fair" ? "Fair evidence" : "Too little evidence"}</b>
            <small>{move.confidenceWhy} {report.reviewsRead} reviews read.</small>
          </p>
        </aside>
      </div>

      {shops > 0 && (
        <details className="move-street">
          <summary>
            <span className="move-street-title">How you compare with {shops} similar {shops === 1 ? "shop" : "shops"} nearby</span>
            <span className="move-street-hint">Google Maps order, stars, reviews and ads</span>
          </summary>
          <table>
            <thead>
              <tr>
                <th scope="col" title="The order one Google Maps search returned them in">#</th>
                <th scope="col">Shop</th>
                <th scope="col">Stars</th>
                <th scope="col">Reviews</th>
                <th scope="col" title="Whether the Meta Ad Library has ads under this shop's name">Meta ads</th>
              </tr>
            </thead>
            <tbody>
              {peers.map((p) => {
                const you = p === report.shop;
                return (
                  <tr key={p.mapsUrl ?? p.title + (p.rank ?? "shop")} className={you ? "is-you" : ""}>
                    <td className="num">{p.rank ?? "–"}</td>
                    <td className="move-peer">
                      {p.mapsUrl ? <a href={p.mapsUrl} target="_blank" rel="noreferrer">{p.title}</a> : p.title}
                      {you && <span className="move-you">You</span>}
                    </td>
                    <td className="num">{p.rating ? `${p.rating.value.toFixed(1)}★` : "–"}</td>
                    <td className="move-peer-reviews">
                      {p.rating ? (
                        <span className="move-peer-count">
                          <span className="move-peer-bar" aria-hidden="true"><i style={{ transform: `scaleX(${barWidth(p.rating.count, maxReviews)})` }} /></span>
                          <span className="num">{p.rating.count.toLocaleString("en-IN")}</span>
                        </span>
                      ) : "–"}
                    </td>
                    <td>
                      {p.runsMetaAds === undefined
                        ? <span className="move-ads is-unknown">not checked</span>
                        : p.runsMetaAds ? <span className="move-ads is-yes">found</span> : <span className="move-ads is-no">none</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {report.notes.length > 0 && (
            <details className="move-notes">
              <summary>How Scout picked these shops</summary>
              <ul>
                {report.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </details>
          )}
        </details>
      )}
    </div>
  );
}

/** Where each reason comes from, said in the owner's terms. Customers' words are indigo throughout Scout. */
const REASON_LABEL: Record<Move["reasons"][number]["kind"], string> = {
  customers: "Your customers",
  occasion: "On the calendar",
  street: "Shops nearby",
  reviews: "Your reviews",
};
const REASON_ICON: Record<Move["reasons"][number]["kind"], ReactElement> = {
  customers: <svg viewBox="0 0 20 20"><path d="M4 4h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H9l-4 3v-3H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" /></svg>,
  occasion: <svg viewBox="0 0 20 20"><rect x="3" y="4.5" width="14" height="12" rx="1.5" /><path d="M3 8.5h14M7 3v3M13 3v3" /></svg>,
  street: <svg viewBox="0 0 20 20"><path d="M3 8l1.5-4h11L17 8M3 8h14M3 8a2.3 2.3 0 0 0 4.7 0 2.3 2.3 0 0 0 4.6 0A2.3 2.3 0 0 0 17 8M4.5 10.5V16h11v-5.5M8.5 16v-3.5h3V16" /></svg>,
  reviews: <svg viewBox="0 0 20 20"><path d="M10 3l2.1 4.4 4.8.6-3.5 3.3.9 4.7L10 13.7 5.7 16l.9-4.7L3.1 8l4.8-.6z" /></svg>,
};
