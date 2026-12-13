import { describe, expect, it } from "vitest";
import { phoneReply, spokenFinding, spokenInsight } from "../src/spoken.js";

describe("spokenInsight", () => {
  it("speaks the known patterns in Hindi", () => {
    expect(spokenInsight('4 of 6 customer posts mention "white cast".', "hi-IN")).toBe('6 ग्राहक पोस्ट में से 4 में "white cast" की बात हुई है।');
    expect(spokenInsight('9 of 9 comparable ads address "white cast" in their copy.', "hi-IN")).toContain("9 ऐड में से 9");
    expect(spokenInsight("1 comparable ad has a verified price at or below ₹500.", "hi-IN")).toBe("1 ऐड से जुड़ी लिस्टिंग का दाम ₹500 या उससे कम है।");
    expect(spokenInsight("3 comparable ads have a verified price under ₹500.", "hi-IN")).toBe("3 ऐड से जुड़ी लिस्टिंग का दाम ₹500 से कम है।");
  });
  it("leaves English and unknown wording untouched", () => {
    const en = '4 of 6 customer posts mention "white cast".';
    expect(spokenInsight(en, "en-IN")).toBe(en);
    expect(spokenInsight("Customers raise it more often than ads answer it.", "hi-IN")).toBe("Customers raise it more often than ads answer it.");
  });
});

describe("phoneReply", () => {
  const view = (insights: Array<{ text: string }>) =>
    ({
      investigation: { id: "i", title: "t", activeRevision: 1 },
      revision: { number: 1, summary: [] },
      evidence: [{ taskKind: "comparable_ads", applicability: "active" }],
      run: { revisionNumber: 1, status: "completed", stats: { externalCalls: 2, cacheHits: 0, reusedEvidence: 0 } },
      insights,
    }) as never;
  it("adds the strongest pattern after the summary, in the caller's language", () => {
    expect(phoneReply(view([{ text: '4 of 6 customer posts mention "white cast".' }]), "hi-IN", { replay: false })).toMatch(/सबसे काम की बात: 6 ग्राहक पोस्ट में से 4/);
    expect(phoneReply(view([{ text: "x" }]), "en-IN", { replay: false })).toMatch(/The main thing: x$/);
  });
  it("is just the summary when there are no insights", () => {
    expect(phoneReply(view([]), "en-IN", { replay: false })).not.toMatch(/main thing/);
  });
  // SCOUT-004: on a call the settle window can run out while research is still going. The caller must not hear "ready",
  // "nothing came back" or a pattern counted over evidence that is not all in yet.
  const at = (status: string, revision = 1, ranFor = revision) =>
    ({
      investigation: { id: "i", title: "t", activeRevision: revision },
      revision: { number: revision, summary: [] },
      evidence: [{ taskKind: "comparable_ads", applicability: "active" }],
      run: { revisionNumber: ranFor, status, stats: { externalCalls: 2, cacheHits: 0, reusedEvidence: 0 } },
      insights: [{ text: '4 of 6 customer posts mention "white cast".' }],
    }) as never;
  for (const status of ["queued", "running", "cancelled", "failed"]) {
    it(`does not call a ${status} run ready, empty or settled`, () => {
      for (const lang of ["en-IN", "hi-IN"] as const) {
        const said = phoneReply(at(status), lang, { replay: true });
        expect(said).not.toMatch(/\bready\b|तैयार|Nothing came back|कुछ नहीं मिला|main thing|सबसे काम की बात|white cast/i);
        expect(said).toMatch(lang === "hi-IN" ? /सैंपल डेटा/ : /recorded sample data/);
        expect(spokenFinding(at(status), lang)).toBeUndefined();
      }
    });
  }
  it("says which state the run is in", () => {
    expect(phoneReply(at("running"), "en-IN", { replay: false })).toBe("I'm still working on revision 1. The search has not finished yet.");
    expect(phoneReply(at("queued"), "hi-IN", { replay: false })).toBe("वर्ज़न 1 पर अभी काम चल रहा है, खोज पूरी नहीं हुई है।");
    expect(phoneReply(at("cancelled"), "en-IN", { replay: false })).toBe("Revision 1 was stopped before it finished.");
    expect(phoneReply(at("failed"), "en-IN", { replay: false })).toBe("Revision 1 could not finish. So far I have 1 comparable ad.");
  });
  it("still reads the pattern for a completed, partial or restored revision", () => {
    for (const status of ["completed", "partial"]) {
      expect(phoneReply(at(status), "en-IN", { replay: false })).toMatch(/^Revision 1 is ready\..*The main thing: 4 of 6 customer posts/);
      expect(spokenFinding(at(status), "hi-IN")).toBe('6 ग्राहक पोस्ट में से 4 में "white cast" की बात हुई है।');
    }
    // revision 3 restored an earlier one: the view carries revision 2's run, which says nothing about revision 3
    expect(phoneReply(at("cancelled", 3, 2), "en-IN", { replay: false })).toMatch(/^Revision 3 is ready\..*No new searches needed.*The main thing:/);
  });
});
