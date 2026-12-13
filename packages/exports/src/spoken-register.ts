/**
 * Spoken North Indian Hindi for anything Scout says out loud. Two things give a synthetic voice away to a Hindi listener
 * faster than its timbre:
 *
 * 1. Bookish forms. Written "यह" / "वह" are spoken "ये" / "वो" from Delhi to Lucknow; a TTS model reads the written
 *    spelling literally ("yah", "vah"), which sounds like a news bulletin.
 * 2. The wrong gender. Scout's voice (Kavya) is a woman's, so every first-person verb must be feminine: "देख रही हूँ",
 *    "बताऊँगी", "नहीं कर पाई". A woman's voice saying "देख रहा हूँ" is the clearest tell that nobody is really there.
 *
 * Pure string work, shared by the server (Sarvam TTS) and the browser fallback (speechSynthesis).
 */

/** Devanagari letters and marks, without the danda "।" / "॥" (U+0964-5), which end a sentence. */
const L = "\\u0900-\\u0963\\u0966-\\u097F";
/** A Devanagari word boundary: JavaScript's \b only knows ASCII letters. */
const word = (w: string) => new RegExp(`(?<![${L}])${w}(?![${L}])`, "g");

/** Written-only forms and how they are actually said. Only words with no other meaning are listed. */
const SPOKEN_FORMS: ReadonlyArray<[RegExp, string]> = [
  [word("यह"), "ये"],
  [word("वह"), "वो"],
];

/** Masculine first-person participles and their feminine forms; words ending in -ता are handled by rule. */
const FEMININE: Readonly<Record<string, string>> = {
  रहा: "रही",
  सकता: "सकती",
  सका: "सकी",
  चुका: "चुकी",
  गया: "गई",
  पाया: "पाई",
  आया: "आई",
  लगा: "लगी",
  बैठा: "बैठी",
  था: "थी",
};

const feminine = (w: string) => FEMININE[w] ?? (w.endsWith("ता") ? `${w.slice(0, -1)}ी` : w);
const PARTICIPLE = `(?:रहा|सकता|सका|चुका|गया|पाया|आया|लगा|बैठा|[${L}]+ता)`;

/**
 * Feminine first person. "-ऊँगा" and "<participle> हूँ" are first person whatever the clause says. A bare past participle
 * ("नहीं कर पाया", "रहा था") only is when the clause's subject is "मैं", so those change inside a "मैं" clause only.
 */
function feminineFirstPerson(text: string): string {
  let out = text
    // बताऊँगा, देखूँगा, करूंगा -> बताऊँगी ...
    .replace(new RegExp(`([ूऊ][ँं])गा(?![${L}])`, "g"), "$1गी")
    // देख रहा हूँ, कर सकता हूँ, समझ गया हूँ, करता हूँ -> feminine.
    .replace(new RegExp(`(?<![${L}])(${PARTICIPLE})(\\s+)(हूँ|हूं)(?![${L}])`, "g"), (_, p: string, sp: string, aux: string) => `${feminine(p)}${sp}${aux}`);

  // Inside a clause whose subject is "मैं" (not "मैंने"): "मैं नहीं कर पाया", "मैं देख रहा था".
  return out.replace(/[^।.?!,]+/g, (clause) => {
    if (!word("मैं").test(clause)) return clause;
    // A "कि" starts a new clause with its own subject: "मैं देखती हूँ कि वो क्या कर रहा था".
    const [head, ...rest] = clause.split(word("कि"));
    // Only the clause's closing verb ("... कर पाया", "... रहा था"), so "पता" or "सस्ता" mid-clause are left alone.
    const fixed = head!.replace(
      new RegExp(`(?<![${L}])(${PARTICIPLE})(?:(\\s+)(था))?(\\s*)$`),
      (_, p: string, sp = "", aux = "", tail: string) => `${feminine(p)}${sp}${aux ? feminine(aux) : ""}${tail}`,
    );
    return [fixed, ...rest].join("कि");
  });
}

/** Spoken register for Hindi Scout lines. `female` (Kavya, and Scout's device voice) also fixes first-person gender. */
export function spokenHindi(text: string, opts: { female?: boolean } = {}): string {
  let out = text;
  for (const [re, said] of SPOKEN_FORMS) out = out.replace(re, said);
  return opts.female ? feminineFirstPerson(out) : out;
}
