import type { EvidenceView, Investigation, Revision } from "@scout/contracts";

export interface BriefInput {
  investigation: Investigation;
  revision: Revision;
  evidence: EvidenceView[];
  insights: Array<{ claimType: "inferred_pattern" | "hypothesis"; text: string; basis: string[] }>;
  generatedAt: string;
}

export interface ExportFile {
  path: string;
  content: string;
}

const VISIBLE = new Set(["active", "reused", "preserved"]);
const SOURCE_LABEL: Record<EvidenceView["taskKind"], string> = {
  comparable_ads: "Ad",
  consumer_discussions: "Customer discussion",
  price_check: "Price listing",
};
/**
 * A file and wikilink name from a title. Keeps letters, numbers and combining marks in any script, so a Hindi title stays
 * readable (and two different Hindi titles stay different) instead of collapsing to "untitled".
 */
const slug = (s: string) =>
  Array.from(
    s
      .toLowerCase()
      .normalize("NFKC")
      .replace(/[^\p{L}\p{N}\p{M}_\s-]/gu, "")
      .trim()
      .replace(/\s+/g, "-"),
  )
    .slice(0, 60)
    .join("") || "untitled";

function scopeLines(r: Revision): string[] {
  const s = r.scope;
  return [
    `- **Category:** ${s.category}`,
    `- **Market:** ${s.market}`,
    s.topics.length ? `- **Angle:** ${s.topics.join(", ")}` : "",
    s.brandOrigin === "indian" ? "- **Brands:** Indian only" : "",
    s.priceMax ? `- **Price cap:** ₹${s.priceMax}` : "",
    s.priceMin ? `- **Minimum price:** ₹${s.priceMin}` : "",
    s.exclude.length ? `- **Excluding:** ${s.exclude.join(", ")}` : "",
  ].filter(Boolean);
}

/** Footnote numbers for every visible source, in display order. */
function numberSources(evidence: EvidenceView[]) {
  const visible = evidence.filter((e) => VISIBLE.has(e.applicability));
  return { visible, n: new Map(visible.map((e, i) => [e.id, i + 1])) };
}

/** A creative brief built only from approved, source-linked evidence. Deterministic: no model call. */
export function briefMarkdown(b: BriefInput): string {
  const { visible, n } = numberSources(b.evidence);
  const cite = (ids: string[]) => ids.map((id) => n.get(id)).filter(Boolean).map((k) => `[${k}]`).join("");
  const replay = visible.some((e) => e.provenance.mode === "replay");
  const ads = visible.filter((e) => e.taskKind === "comparable_ads");
  const voice = visible.filter((e) => e.taskKind === "consumer_discussions");
  const patterns = b.insights.filter((i) => i.claimType === "inferred_pattern");
  const hyps = b.insights.filter((i) => i.claimType === "hypothesis");

  // Keep retrieved titles and copy on the evidence cards. The generated brief uses
  // deterministic findings and numbered links back to the original material.
  const out = [
    `# Creative brief: ${b.investigation.title}`,
    "",
    `> Scout investigation \`${b.investigation.id}\`, revision ${b.revision.number}. Generated ${b.generatedAt}.`,
    replay ? "> **Replay data:** some findings come from recorded or synthetic fixtures, not a live search." : "",
    "",
    "## What we looked at",
    "",
    ...scopeLines(b.revision),
    "",
    "## What the evidence shows",
    "",
    "_Inferred patterns are counts across the sources below, not market-wide facts._",
    "",
    ...(patterns.length ? patterns.map((p) => `- ${p.text} ${cite(p.basis)}`) : ["- Not enough evidence for a pattern yet."]),
    "",
    "## Comparable ads",
    "",
    "_An ad existing is an observation. It says nothing about how well it performed._",
    "",
    ...(ads.length ? ads.map((a) => `- Comparable ad ${cite([a.id])}`) : ["- None in scope."]),
    "",
    "## Customer voice",
    "",
    ...(voice.length ? voice.map((v) => `- Customer discussion ${cite([v.id])}`) : ["- None in scope."]),
    "",
    "## Experiments to try",
    "",
    "_Hypotheses to test, not recommendations backed by performance data._",
    "",
    ...(hyps.length ? hyps.map((h, i) => `${i + 1}. ${h.text} ${cite(h.basis)}`) : ["1. Add more evidence before proposing an experiment."]),
    "",
    "## Sources",
    "",
    ...visible.map(
      (e) => `${n.get(e.id)}. [${SOURCE_LABEL[e.taskKind]}](<${e.url.replace(/[<>\s]/g, encodeURIComponent)}>) · ${e.provenance.provider} · retrieved ${e.provenance.retrievedAt.slice(0, 10)}${e.provenance.mode === "replay" ? " · replay" : ""}`,
    ),
    "",
  ];
  return out.filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
}

/** An Obsidian-compatible vault: notes with frontmatter + a JSON Canvas research map. */
export function obsidianVault(b: BriefInput): ExportFile[] {
  const { visible } = numberSources(b.evidence);
  const invSlug = slug(b.investigation.title);
  const files: ExportFile[] = [];
  const fm = (o: Record<string, unknown>) =>
    ["---", ...Object.entries(o).map(([k, v]) => `${k}: ${Array.isArray(v) ? `[${v.map((x) => JSON.stringify(x)).join(", ")}]` : JSON.stringify(v)}`), "---", ""].join("\n");

  for (const e of visible) {
    files.push({
      path: `Scout-Vault/Evidence/${slug(e.title)}-${e.id.slice(3, 11)}.md`,
      content:
        fm({
          scout_id: e.id,
          kind: e.taskKind,
          claim_type: e.claimType,
          source: e.url,
          provider: e.provenance.provider,
          mode: e.provenance.mode,
          retrieved: e.provenance.retrievedAt,
          brand: e.attributes.brand ?? "",
          price_inr: e.attributes.priceInr ?? "",
          investigation: b.investigation.id,
          revision: b.revision.number,
        }) + `# ${e.title}\n\n${e.snippet}\n\n[Open source](${e.url})\n\nPart of [[${invSlug}]].\n`,
    });
  }
  files.push({
    path: `Scout-Vault/Investigations/${invSlug}.md`,
    content:
      fm({ scout_id: b.investigation.id, revision: b.revision.number, category: b.revision.scope.category, topics: b.revision.scope.topics }) +
      `# ${b.investigation.title}\n\n${scopeLines(b.revision).join("\n")}\n\n## Revision notes\n\n${b.revision.summary.map((s) => `- ${s}`).join("\n")}\n\n## Evidence\n\n${visible
        .map((e) => `- [[${slug(e.title)}-${e.id.slice(3, 11)}]]`)
        .join("\n")}\n\nBrief: [[${invSlug}-brief]]\n`,
  });
  files.push({ path: `Scout-Vault/Briefs/${invSlug}-brief.md`, content: briefMarkdown(b) });
  files.push({ path: "Scout-Vault/Research Map.canvas", content: JSON.stringify(researchCanvas(b), null, 2) });
  return files;
}

/** JSON Canvas 1.0 (jsoncanvas.org): investigation in the centre, evidence in columns by task. */
export function researchCanvas(b: BriefInput) {
  const { visible } = numberSources(b.evidence);
  const cols = ["comparable_ads", "consumer_discussions", "price_check"] as const;
  const colour = { comparable_ads: "4", consumer_discussions: "6", price_check: "3" } as const;
  const nodes: Array<Record<string, unknown>> = [
    { id: "inv", type: "text", x: -200, y: -340, width: 400, height: 160, color: "4", text: `# ${b.investigation.title}\nRevision ${b.revision.number}` },
  ];
  const edges: Array<Record<string, unknown>> = [];
  cols.forEach((kind, ci) => {
    visible
      .filter((e) => e.taskKind === kind)
      .forEach((e, ri) => {
        const id = e.id;
        nodes.push({ id, type: "link", url: e.url, x: -760 + ci * 520, y: ri * 140, width: 440, height: 110, color: colour[kind] });
        edges.push({ id: `e-${id}`, fromNode: "inv", fromSide: "bottom", toNode: id, toSide: "top" });
      });
  });
  return { nodes, edges };
}

export * from "./spoken.js";
export * from "./spoken-register.js";
export * from "./user-memory.js";
