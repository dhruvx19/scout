import type { StreetReport } from "@scout/contracts";
import { median, offsetMetres } from "./street-viz";

/**
 * "What is this?" about anything on the answer screen, answered from the report itself (no model, so it cannot make
 * up a number). The owner selects words or taps a card; Scout says what it is and which marks on screen it means.
 */
export type CardId = "plot" | "bars" | "stars" | "words" | "web" | "move" | "drivers";
export interface Answer {
  /** Said out loud and shown, in Hinglish. */
  say: string;
  /** Names of the marks to highlight on screen (a rival's bar and dot, a phrase chip). */
  keys: string[];
}

const fmt = (n: number) => n.toLocaleString("en-IN");
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9ऀ-ॿ ]/g, " ").replace(/\s+/g, " ").trim();

/** The answer for a selection (any words) inside a card. A rival or a phrase named in the words wins over the card. */
export function answerFor(report: StreetReport, card: CardId | undefined, selected: string, moveSpoken?: string): Answer {
  const sel = norm(selected);
  if (sel.length >= 3) {
    const rival = [...report.rivals, report.shop].find((r) => { const t = norm(r.title); return t.includes(sel) || (sel.includes(t) && t.length >= 4); });
    if (rival) return rivalAnswer(report, rival);
    const phrase = report.phrases.find((p) => norm(p.phrase) === sel || sel.includes(norm(p.phrase)));
    if (phrase) {
      return {
        say: phrase.tone === "complaint"
          ? `"${phrase.phrase}" ki shikayat ${phrase.reviews} reviews mein hai. Ek graahak ne likha: "${phrase.example}". Ad se pehle isko theek kariye.`
          : `${report.reviewsRead} reviews mein se ${phrase.reviews} mein graahak "${phrase.phrase}" bolte hain. Ek ne likha: "${phrase.example}". Reel isi baat se shuru kar sakte hain.`,
        keys: [phrase.phrase],
      };
    }
    const site = report.web?.mentions.find((m) => sel.includes(norm(m.site)) || norm(m.site).includes(sel));
    if (site) return { say: `${site.site} pe aapki dukaan ka page hai${site.stat ? `: ${site.stat}` : ""}. Graahak wahan bhi dhoondhte hain.`, keys: [site.site] };
  }
  return cardAnswer(report, card, moveSpoken);
}

function rivalAnswer(report: StreetReport, r: StreetReport["shop"]): Answer {
  const self = r.title === report.shop.title;
  const parts = [self ? "Ye aapki dukaan hai." : `${r.title}.`];
  if (r.rating) parts.push(`${r.rating.value.toFixed(1)} star, ${fmt(r.rating.count)} Google reviews.`);
  if (!self && r.lat !== undefined && r.lng !== undefined && report.shop.lat !== undefined && report.shop.lng !== undefined) {
    const o = offsetMetres({ lat: report.shop.lat, lng: report.shop.lng }, { lat: r.lat, lng: r.lng });
    parts.push(`Aapse lagbhag ${Math.round(Math.hypot(o.dx, o.dy) / 10) * 10} meter door.`);
  }
  if (r.runsMetaAds === true) parts.push("Inke naam se Meta pe ads chal rahe hain.");
  else if (r.runsMetaAds === false) parts.push("Inke naam se koi Meta ad nahi mila.");
  if (!self && r.rating && report.shop.rating) parts.push(r.rating.count > report.shop.rating.count ? "Inke reviews aapse zyada hain." : "Aapke reviews inse zyada hain.");
  return { say: parts.join(" "), keys: [r.title] };
}

function cardAnswer(report: StreetReport, card: CardId | undefined, moveSpoken?: string): Answer {
  const rated = report.rivals.filter((r) => r.rating);
  switch (card) {
    case "plot": {
      const ads = report.rivals.filter((r) => r.runsMetaAds).map((r) => r.title);
      return { say: `Beech mein peela dot aapki dukaan hai. Baaki ${report.rivals.length} milti-julti dukaanein apni asli doori pe hain. Bada dot matlab zyada reviews.${ads.length ? ` Laal ghere wali, ${ads.join(", ")}, Meta pe ads chalati hai.` : " Kisi ke naam se Meta ad nahi mila."}`, keys: ads };
    }
    case "bars": {
      const m = median(rated.map((r) => r.rating!.count));
      const mine = report.shop.rating?.count;
      // the ranking shows stars beside the counts, so the answer gives both
      const stars = median(rated.map((r) => r.rating!.value));
      const starLine = report.shop.rating && stars !== undefined ? ` Aapki rating ${report.shop.rating.value.toFixed(1)}, beech wali dukaan ki ${stars.toFixed(1)}.` : "";
      return { say: mine !== undefined && m !== undefined ? `Aapke ${fmt(mine)} Google reviews hain, beech wali dukaan ke ${fmt(Math.round(m))}.${starLine} Zyada reviews se Maps pe upar dikhte hain.` : "Ye Google reviews ki ginti hai, aapki aur aas-paas ki dukaanon ki.", keys: [report.shop.title] };
    }
    case "stars": {
      const m = median(rated.map((r) => r.rating!.value));
      return { say: report.shop.rating && m !== undefined ? `Aapki rating ${report.shop.rating.value.toFixed(1)} hai. Beech wali dukaan ki ${m.toFixed(1)}. Peela dot aap ho.` : "Ye star rating hai, aas-paas ki dukaanon ki.", keys: [report.shop.title] };
    }
    case "words": {
      const top = report.phrases[0];
      return { say: top ? `Graahak sabse zyada "${top.phrase}" bolte hain, ${top.reviews} reviews mein. Baayein taareef hai, daayein shikayat; lambi line matlab zyada reviews mein.` : "Abhi likhe hue reviews kam hain. Khush graahakon se Google pe ek line likhne ko kahiye.", keys: top ? [top.phrase] : [] };
    }
    case "web": {
      const w = report.web;
      // No web block means the web was not read for this report (no key, or the service did not answer). That is not
      // the same as "the internet has nothing about you", which would be a claim about the shop that nothing supports.
      if (!w) return { say: "Is report mein internet ki jaanch ka koi nateeja nahi hai.", keys: [] };
      if (!w.mentions.length) return { say: "Internet pe is dukaan ka naam kahin nahi mila.", keys: [] };
      const missing = ["zomato.com", "swiggy.com", "justdial.com", "instagram.com"].filter((s) => !w.mentions.some((m) => m.site === s));
      return { say: `Internet pe ${w.mentions.length} jagah aapka naam hai: ${w.mentions.map((m) => m.site).slice(0, 4).join(", ")}.${missing.length ? ` ${missing.join(", ")} pe nahi mile.` : ""}`, keys: w.mentions.map((m) => m.site) };
    }
    case "drivers": {
      const d = report.nearby?.drivers ?? [];
      if (!d.length) return { say: "Aas-paas ke school, mandir ya bus stop map pe nahi mile.", keys: [] };
      const top = d[0]!;
      return { say: `Aapke 500 meter mein ${d.map((x) => `${x.count} ${x.label.hi}`).slice(0, 3).join(", ")} hain. Sabse zyada ${top.label.hi}: ${top.hint.hi}`, keys: d.slice(0, 3).map((x) => x.label.en) };
    }
    case "move":
      return { say: moveSpoken ?? report.spoken, keys: [] };
    default:
      return { say: report.spoken, keys: [] };
  }
}
