import { describe, expect, it } from "vitest";
import { isVoiceLang, pickVoiceIndex, prepareDeviceSpokenText, spokenAck, spokenSummary, voiceErrorMessage, voiceSampleText } from "../src/lib/voice-text";

const ev = (taskKind: string, applicability = "active") => ({ taskKind, applicability }) as never;
const view = (over: Record<string, unknown> = {}) =>
  ({
    investigation: { id: "i", title: "t", activeRevision: 2 },
    revision: { number: 2, summary: [] },
    evidence: [ev("comparable_ads"), ev("comparable_ads"), ev("consumer_discussions"), ev("price_check", "excluded")],
    run: { revisionNumber: 2, status: "completed", stats: { externalCalls: 1, cacheHits: 0, reusedEvidence: 3 } },
    ...over,
  }) as never;

describe("voiceErrorMessage", () => {
  it("is silent when we stopped the mic ourselves", () => expect(voiceErrorMessage("aborted")).toBeNull());
  it("explains a blocked microphone and offers typing", () => {
    expect(voiceErrorMessage("not-allowed")).toMatch(/blocked.*type/i);
    expect(voiceErrorMessage("service-not-allowed")).toMatch(/blocked/i);
  });
  it("covers the other engine errors with a next step", () => {
    for (const c of ["no-speech", "audio-capture", "network", "language-not-supported", "weird"]) expect(voiceErrorMessage(c)).toBeTruthy();
  });
});

describe("pickVoiceIndex", () => {
  const voices = [
    { lang: "en-US", name: "Alex" },
    { lang: "hi-IN", name: "Lekha" },
    { lang: "hi-IN", name: "Google हिन्दी" },
    { lang: "en-IN", name: "Rishi" },
  ];
  it("prefers exact locale, then a quality voice", () => {
    expect(pickVoiceIndex(voices, "hi-IN")).toBe(2);
    expect(pickVoiceIndex(voices, "en-IN")).toBe(3);
  });
  it("falls back to the same language, and to none", () => {
    expect(pickVoiceIndex([{ lang: "en-GB", name: "Daniel" }], "en-IN")).toBe(0);
    expect(pickVoiceIndex([{ lang: "fr-FR", name: "Thomas" }], "hi-IN")).toBe(-1);
    expect(pickVoiceIndex([], "hi-IN")).toBe(-1);
  });
});

describe("spokenSummary", () => {
  it("counts only evidence that is in scope and labels replay data in English", () => {
    const s = spokenSummary(view(), "en-IN", { replay: true });
    expect(s).toContain("Revision 2 is ready");
    expect(s).toContain("2 comparable ads");
    expect(s).toContain("1 customer post");
    expect(s).not.toContain("price listing"); // excluded
    expect(s).toContain("1 new search");
    expect(s).toContain("recorded sample data");
  });
  it("says nothing about reuse on the first revision, and nothing about replay when live", () => {
    const s = spokenSummary(view({ revision: { number: 1, summary: [] } }), "en-IN", { replay: false });
    expect(s).not.toMatch(/search/);
    expect(s).not.toMatch(/recorded/);
  });
  it("reads a zero-search revision as reuse", () => {
    const s = spokenSummary(view({ run: { revisionNumber: 2, status: "completed", stats: { externalCalls: 0, cacheHits: 0, reusedEvidence: 4 } } }), "en-IN", { replay: false });
    expect(s).toContain("kept your earlier work");
  });
  it("a restore starts no run: it says no new searches were needed, even though the view carries the previous run", () => {
    const restored = view({ revision: { number: 3, summary: [] }, run: { revisionNumber: 2, status: "partial", stats: { externalCalls: 2, cacheHits: 0, reusedEvidence: 1 } } });
    const en = spokenSummary(restored, "en-IN", { replay: false });
    expect(en).toContain("No new searches needed");
    expect(en).not.toContain("could not finish");
    expect(spokenSummary(restored, "hi-IN", { replay: false })).toContain("नई खोज की ज़रूरत नहीं पड़ी");
  });
  it("is honest when part of the run failed", () => {
    expect(spokenSummary(view({ run: { revisionNumber: 2, status: "partial", stats: { externalCalls: 1, cacheHits: 0, reusedEvidence: 0 } } }), "en-IN", { replay: false })).toContain("could not finish");
  });
  // SCOUT-004: only a finished run is called ready, and an unfinished one never claims that nothing was found.
  const run = (status: string, revisionNumber = 2) => ({ revisionNumber, status, stats: { externalCalls: 3, cacheHits: 0, reusedEvidence: 0 } });
  const READY = /\bready\b|तैयार/i;
  const NOTHING = /Nothing came back|कुछ नहीं मिला/;
  const matrix: Array<[status: string, en: RegExp, hi: RegExp]> = [
    ["queued", /still working on revision 2/, /वर्ज़न 2 पर अभी काम चल रहा है/],
    ["running", /still working on revision 2/, /वर्ज़न 2 पर अभी काम चल रहा है/],
    ["cancelled", /Revision 2 was stopped before it finished/, /वर्ज़न 2 पूरा होने से पहले ही रोक दिया गया/],
    ["failed", /Revision 2 could not finish/, /वर्ज़न 2 पूरा नहीं हो पाया/],
  ];
  for (const [status, en, hi] of matrix) {
    it(`never calls a ${status} run ready or empty, in English or Hindi`, () => {
      for (const evidence of [[], [ev("comparable_ads"), ev("consumer_discussions")]]) {
        for (const replay of [false, true]) {
          const english = spokenSummary(view({ run: run(status), evidence }), "en-IN", { replay });
          const hindi = spokenSummary(view({ run: run(status), evidence }), "hi-IN", { replay });
          expect(english).toMatch(en);
          expect(hindi).toMatch(hi);
          for (const said of [english, hindi]) {
            expect(said).not.toMatch(READY);
            expect(said).not.toMatch(NOTHING);
            expect(said).not.toMatch(/search(es)?, the rest was reused|No new searches|नई खोज/);
          }
          // a recording is still labelled as one, whatever the run did
          expect(english.includes("recorded sample data")).toBe(replay);
          expect(hindi.includes("रिकॉर्ड किया हुआ सैंपल डेटा")).toBe(replay);
        }
      }
    });
  }
  it("counts are only read for a run that is not going any further", () => {
    const evidence = [ev("comparable_ads"), ev("comparable_ads")];
    for (const status of ["queued", "running", "cancelled"]) expect(spokenSummary(view({ run: run(status), evidence }), "en-IN", { replay: false })).not.toMatch(/comparable ad/);
    expect(spokenSummary(view({ run: run("failed"), evidence }), "en-IN", { replay: false })).toBe("Revision 2 could not finish. So far I have 2 comparable ads.");
    expect(spokenSummary(view({ run: run("failed"), evidence }), "hi-IN", { replay: false })).toBe("वर्ज़न 2 पूरा नहीं हो पाया। अब तक 2 मिलते-जुलते ऐड मिले हैं।");
  });
  it("keeps the finished wording: completed and partial are ready, and a restore ignores the earlier revision's run", () => {
    for (const status of ["completed", "partial"]) {
      expect(spokenSummary(view({ run: run(status) }), "en-IN", { replay: false })).toMatch(/^Revision 2 is ready\. Found 2 comparable ads, 1 customer post\. 3 new searches, the rest was reused\./);
      expect(spokenSummary(view({ run: run(status) }), "hi-IN", { replay: false })).toMatch(/^वर्ज़न 2 तैयार है। 2 मिलते-जुलते ऐड, 1 ग्राहक की पोस्ट मिले हैं। 3 नई खोज की/);
      expect(spokenSummary(view({ run: run(status), evidence: [] }), "en-IN", { replay: false })).toMatch(NOTHING);
    }
    expect(spokenSummary(view({ run: run("partial") }), "en-IN", { replay: false })).toMatch(/Some parts could not finish\.$/);
    expect(spokenSummary(view({ run: run("completed") }), "en-IN", { replay: false })).not.toMatch(/could not finish/);
    // revision 3 is a restore: the view still carries revision 2's run, whatever state that run was left in
    for (const status of ["queued", "running", "cancelled", "failed", "partial", "completed"]) {
      const restored = view({ revision: { number: 3, summary: [] }, run: run(status, 2) });
      expect(spokenSummary(restored, "en-IN", { replay: false })).toBe("Revision 3 is ready. Found 2 comparable ads, 1 customer post. No new searches needed; I kept your earlier work.");
      expect(spokenSummary(restored, "hi-IN", { replay: false })).toMatch(/^वर्ज़न 3 तैयार है।.*नई खोज की ज़रूरत नहीं पड़ी/);
    }
  });
  it("speaks Hindi in Devanagari, including the replay label", () => {
    const s = spokenSummary(view(), "hi-IN", { replay: true });
    expect(s).toContain("वर्ज़न 2 तैयार है");
    expect(s).toContain("2 मिलते-जुलते ऐड");
    expect(s).toContain("रिकॉर्ड किया हुआ सैंपल डेटा");
  });
});

describe("misc", () => {
  it("acknowledges export and restore in both languages", () => {
    expect(spokenAck("export", "en-IN")).toMatch(/brief/i);
    expect(spokenAck("restore", "hi-IN")).toMatch(/वर्ज़न/);
  });
  it("validates stored language prefs", () => {
    expect(isVoiceLang("hi-IN")).toBe(true);
    expect(isVoiceLang("fr-FR")).toBe(false);
  });
  it("normalizes symbols, currency, units, and acronyms for browser speech fallback", () => {
    expect(prepareDeviceSpokenText("Found it: Masala & Co. — ₹500 for AI, 120 m away…", "en-IN")).toBe(
      "Found it, Masala and Co., 500 rupees for A I, 120 metres away.",
    );
    expect(prepareDeviceSpokenText("यह ₹500 offer — 40% छूट", "hi-IN")).toBe("ये 500 रुपये offer, 40 percent छूट");
    expect(prepareDeviceSpokenText("Namaste, main Scout hoon.", "hi-IN")).toBe("नमस्ते, मैं स्काउट हूँ.");
    expect(prepareDeviceSpokenText("Dukaan 12th Main, Indiranagar mein hai.", "hi-IN")).toBe("दुकान 12th Main, Indiranagar में है.");
  });
  it("provides bilingual sample lines for the Test voice button", () => {
    expect(voiceSampleText("hi-IN")).toContain("Scout");
    expect(voiceSampleText("hi-IN")).toContain("₹500");
    expect(voiceSampleText("en-IN")).toContain("Scout");
    expect(voiceSampleText("en-IN")).toContain("₹500");
  });
});
