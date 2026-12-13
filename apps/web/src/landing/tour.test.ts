import { describe, expect, it } from "vitest";
import { tourFor } from "./tour";
import { customerView } from "./street-viz";

const baseReport = {
  shop: { title: "Ajanta Sweets", rating: { value: 4.3, count: 2869 } },
  rivals: [{ title: "A", rating: { value: 4.1, count: 10 } }, { title: "B", rating: { value: 4.5, count: 20 } }, { title: "C", rating: { value: 3.9, count: 5 } }],
  phrases: [{ phrase: "kaju katli", reviews: 3, tone: "praise" }, { phrase: "quality", reviews: 4, tone: "complaint" }],
  web: { mentions: [{ site: "swiggy.com" }, { site: "justdial.com" }] },
  nearby: { drivers: [{ kind: "school", count: 3, label: { en: "Schools", hi: "स्कूल" }, hint: { en: "Kids at 1 pm.", hi: "दोपहर बच्चे।" } }] },
};
const report = baseReport as never;

describe("Scout's walk through an answer", () => {
  it("says this shop's numbers, card by card, and ends on the reel", () => {
    const t = tourFor(report, "gift boxes for New Year");
    expect(t.map((s) => s.sel)).toEqual(['[data-ask-card="words"]', '[data-ask-card="bars"]', '[data-ask-card="drivers"]', '[data-ask-card="web"]', ".move-actions .btn-primary"]);
    expect(t[0]!.say.en).toContain('"kaju katli" in 3 reviews');
    expect(t[1]!.say.en).toContain("4.3 stars; the middle shop nearby is 4.1");
    expect(t[3]!.say.en).toContain("missing from zomato.com and instagram.com");
    expect(t[4]!.say.hi).toContain("gift boxes for New Year");
  });

  it("does not call a neutral phrase praise, and agrees with the They love column", () => {
    const neutral = {
      ...baseReport,
      phrases: [
        { phrase: "experience", reviews: 3, tone: "neutral" },
        { phrase: "service", reviews: 4, tone: "complaint" },
      ],
    } as never;
    const t = tourFor(neutral);
    expect(t[0]!.say.en).not.toContain("praise");
    expect(t[0]!.say.en).toContain('"service" is the complaint to fix first');
    // the column the coach is talking about shows no praise for the same report
    expect(customerView(neutral).love).toEqual([]);
  });

  it("still names a real praise phrase, the same one the column shows", () => {
    const t = tourFor(report);
    expect(customerView(report).love[0]!.phrase).toBe("kaju katli");
    expect(t[0]!.say.en).toContain('Customers praise "kaju katli" in 3 reviews');
  });
});
