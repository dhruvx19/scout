import type { StreetReport } from "@scout/contracts";
import type { CoachStep } from "../lib/coach";

/**
 * Scout walks the owner through their own answer: one line per card, built from this shop's numbers, while the card it
 * talks about is ringed (narration linked to the exact chart element, as in WonderFlow and VizTA). Pure, so tested.
 * A card that isn't on the page is skipped by the coach.
 */
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2) : undefined;
};

export function tourFor(r: StreetReport, moveHeadline?: string): CoachStep[] {
  const steps: CoachStep[] = [];
  // Praise means praise: the "They love" column shows only tone "praise", so the coach must read the same field. A
  // neutral phrase (mentioned, neither praised nor complained about) used to be announced as "Customers praise ...".
  const love = r.phrases.find((p) => p.tone === "praise");
  const gripe = r.phrases.find((p) => p.tone === "complaint");
  if (love || gripe) {
    steps.push({
      sel: '[data-ask-card="words"]',
      say: {
        en: [love && `Customers praise "${love.phrase}" in ${love.reviews} reviews: show that in your reel.`, gripe && `"${gripe.phrase}" is the complaint to fix first.`].filter(Boolean).join(" "),
        hi: [love && `${love.reviews} रिव्यू में ग्राहक "${love.phrase}" की तारीफ़ करते हैं: रील में यही दिखाइए।`, gripe && `"${gripe.phrase}" की शिकायत पहले ठीक कीजिए।`].filter(Boolean).join(" "),
      },
    });
  }
  const rated = r.rivals.filter((x) => x.rating).map((x) => x.rating!.value);
  const mid = median(rated);
  if (r.shop.rating && mid !== undefined) {
    const up = r.shop.rating.value >= mid;
    steps.push({
      sel: '[data-ask-card="bars"]', // stars sit beside the review counts in one ranking
      say: {
        en: `You're at ${r.shop.rating.value.toFixed(1)} stars; the middle shop nearby is ${mid.toFixed(1)}. ${up ? "That's an edge: say it out loud." : "Ask happy customers for a review this week."}`,
        hi: `आपकी रेटिंग ${r.shop.rating.value.toFixed(1)} है, आसपास की बीच वाली दुकान की ${mid.toFixed(1)}। ${up ? "ये आपकी ताक़त है, इसे बताइए।" : "इस हफ़्ते खुश ग्राहकों से रिव्यू माँगिए।"}`,
      },
    });
  }
  const d = r.nearby?.drivers?.[0];
  if (d) steps.push({ sel: '[data-ask-card="drivers"]', say: { en: `${d.count} ${d.label.en.toLowerCase()} near you. ${d.hint.en}`, hi: `आपके पास ${d.count} ${d.label.hi} हैं। ${d.hint.hi}` } });
  const w = r.web;
  if (w?.mentions.length) {
    const missing = ["swiggy.com", "zomato.com", "justdial.com", "instagram.com"].filter((s) => !w.mentions.some((m) => m.site === s));
    steps.push({
      sel: '[data-ask-card="web"]',
      say: {
        en: `New customers find you on ${w.mentions.length} sites.${missing.length ? ` You're missing from ${missing.slice(0, 2).join(" and ")}.` : ""}`,
        hi: `नए ग्राहक आपको ${w.mentions.length} जगह ढूँढ सकते हैं।${missing.length ? ` ${missing.slice(0, 2).join(" और ")} पर आप नहीं हैं।` : ""}`,
      },
    });
  }
  steps.push({
    sel: ".move-actions .btn-primary",
    say: {
      en: `${moveHeadline ? `This week: ${moveHeadline}. ` : ""}Tap here and I'll turn it into a reel. Signing in is one tap.`,
      hi: `${moveHeadline ? `इस हफ़्ते: ${moveHeadline}। ` : ""}यहाँ दबाइए, मैं इसकी रील बना दूँगा। साइन-इन एक टैप का है।`,
    },
  });
  return steps;
}
