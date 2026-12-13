# Scout: implementation plan (living document)

> The [backlog](#8-backlog) records ownership and status. The [run log](#16-run-log) records verification and follow-ups, newest first.

**Product:** Scout: turn what you notice into what you know.
**Event:** Scaler × Wispr Flow, Build for Bharat. Round 1 closes 29 Nov 2026, 23:59 IST · Round 2 build due 30 Nov · shortlist 2 Dec · on-campus finale 13 Dec *(dates as shown on our dashboard; re-check before relying on them).*
**Backend plan v2 (onboarding, media, reels, jobs, costs, phone): [docs/architecture/backend-plan.md](docs/architecture/backend-plan.md). Handoff (state, blockers, what is left, how the repo works): [docs/archive/handoff.md](docs/archive/handoff.md).**
**Start here (every agent, every tool): [docs/direction.md](docs/direction.md)**: decisions, the problem as we now understand it, how we differ from Scalio, the WhatsApp + voice entry point, demo rules (made by hand), backend plan, open bugs and the ordered pick-up list. Update it with every discussion.
**Finale plan (due 11 Dec, plain words):** [docs/product/finale-plan.md](docs/product/finale-plan.md): what each piece is, day by day, and what is simulated.
**Proposed Scout 2.0 roadmap:** [docs/archive/scout-v2-plan.md](docs/archive/scout-v2-plan.md) covers the voice-first growth platform, admin discovery/CRM, eligible outreach, site/social delivery and Halo training/evals. Its proposed IDs are reconciled into [§8 Scout 2.0](#scout-20-reconciled-2026-12-05-from-docsscout-v2-planmd); claim the ID listed there. The Halo track is not being pursued (owner decision 2026-12-05). This living plan remains the status authority.
**Repo:** https://github.com/charan-rathore/scout (public, MIT) · **Owner:** Charan Rathore · **Collaborator:** Harsh Sinha (`harshsinha-12`, write access)

---

## 0. How to use this file

1. Pick a ready backlog item and read the run-log entries relevant to it. Claim it with **Owner** and `doing` in the first commit.
2. Use the [verification guide](docs/operations/verification.md) and the item's acceptance criteria. Update its status and log the result, including evidence still needed.

Status values: `todo` · `doing` · `review` (PR open) · `done` (merged and verified) · `blocked` (say why).

---

## 1. Status at a glance

| Area | State | Verified by |
|---|---|---|
| Contracts (Zod) | **done** v0.15.0 (adds `BusinessProfile` for onboarding in 0.4.0, `Storyboard` in 0.5.0, optional `ProfileLinkInput.mapsLink` in 0.6.0, `Revision.said` and `InstructionInput.channel` in 0.7.0, `StreetReport` in 0.8.0, B2B outreach in 0.9.0, `WeeklyMove` in 0.10.0, `WeeklyMoveOp` in 0.11.0, `SalesAnswers` in 0.12.0, `Revision.move` in 0.13.0, `StoryboardInput.fromMove` in 0.14.0, `Revision.street` in 0.15.0; all additive) | typecheck; every API body parsed at the boundary |
| Rewind engine (revisions, reuse, restore, idempotency, CAS, cancellation, stale-result guard, tenant isolation) | **done** | 20 invariant tests run on **both** MemoryStore and SqlStore (real Postgres via PGlite) |
| Intent compiler (EN / HI / Hinglish rules + model guard) | **done** for demo grammar | Benchmark A: 12/12 cases in `evals/intent/cases.json` |
| Research executor (budgets, timeouts, retries, dedupe, cache, partial results) | **done** | executor tests incl. cancellation and budget exhaustion |
| Treg adapter | **verified live on all 3 endpoints** | Ads $0.0011, Reddit $0.00188, Amazon $0.0135 per call. Real rows are India-relevant: 30 ads from 11 advertisers (Dot & Key, Foxtale, Minimalist, Purplle), 25 posts from Indian subreddits, 20 Amazon.in listings in ₹. A live API journey (create, then revise) takes about 3 s a run with 0 errors. |
| Replay mode | **done** | two fixtures, both labelled `replay` end to end: the invented sample (tests, keyless local runs) and **real Treg responses recorded 2026-11-30** (`evals/fixtures/captured-sunscreen.json`, trimmed, no usernames or avatars), which the hosted site now replays as "Replay: recorded live data" |
| Synthesis (patterns + hypotheses, deterministic) | **done** | tests assert every insight cites ≥1 source |
| Exports: brief Markdown, Obsidian vault, JSON Canvas | **done** | tests; vault zips in the browser |
| Google Docs via Composio | **verified live** | Session-based (`composio.create(userId)`, not the legacy REST call). Read-only `GOOGLEDOCS_SEARCH_DOCUMENTS` (log `log_Ue3iwz7mN-Ki`), then one real brief export through Scout's own route created a Google Doc in 3 s: title, replay label and labelled hypotheses present, **12 hyperlinks in the doc = 12 in the Markdown brief**. If Google is not connected, the error carries a fresh Connect Link and the app falls back to Markdown. 9 tests with a fake session. |
| API (Fastify) + SSE progress | **done** | end-to-end journey test over HTTP; manual smoke on PGlite |
| Supabase schema + RLS | **applied** to a real Supabase project (12 tables, RLS on all, 9 select policies) | applied transactionally via the Session pooler (direct host is IPv6-only). The hosted API runs against it (`/v1/health` says `store: postgres`). Not yet verified: user A cannot read user B (DB-02 test); the RLS policies are inert until Supabase Auth writes `project_members` |
| Media Fingerprint worker | **segmentation + CLI done; WhisperX path untested on real media** | 5 pytest cases; needs an authorised sample + FFmpeg run (MF-02) |
| Web: landing v2 (Paper & Ink hero + rani "Set" camera story, jelly icon tiles, live board with globe, receipts, FAQ) | **done** (merged in #2) | screenshots at 1440 and 390 px, zero console errors; motion math unit-tested |
| Live board (`GET /v1/stats`, content-free totals) | **done** | API + store tests assert counts only, no text/ids/URLs |
| Provider response cache in Postgres (`research_cache`) | **done** | test: survives a new executor, project-scoped, expires |
| User search budget + per-run receipts | **done** | API test: user can lower, never raise, the cap; run records limits |
| `pnpm db:migrate` (Supabase / Postgres) | **done** | applied twice against a Postgres socket: applies once, then skips; RLS only where `auth` exists |
| PR process: CODEOWNERS, pr-hygiene (plan.md updated, PR size, contract bump, dependency review), automated review | **done**, branch protection **owner action** | workflows in `.github/`; see §15 |
| Web: workspace (capture context, ask, progressive evidence, history + restore, inspector, brief, vault download) | **done** against the real API (replay) | Playwright-driven run of the full journey, zero console errors |
| **Voice in/out (Round 2 core)**: mic (hi-IN / en-IN), live transcript, send-on-silence, spoken replies, spoken clarifications, replay label out loud, fallbacks | **done, scripted-speech verified** | `apps/web/test/voice.test.ts` (12) + 22-check Chrome run with a scripted SpeechRecognition (dev server and Docker). **Not yet tried with a human voice on a real mic (VOICE-02).** |
| Hindi / Devanagari understanding (`normalizeSpeech`) | **done** | Benchmark A 23 cases (11 new Hindi/regression), unit tests incl. number words and the verb "दो". Brand names in Devanagari not transliterated. |
| `docker compose up` with no .env / keys | **done** | built from scratch, healthy, 22/22 browser checks against http://localhost:8080, data survives API restart |
| **AI ladder**: own Sarvam key → hosted Scout cloud → offline (STT Saaras v4, TTS Bulbul, understanding Sarvam-105B) | **done, verified on the real APIs** | 13 API tests (faked SDK, in-process gateway) + real calls: Hindi and Hinglish audio in 3 STT modes (220 to 500 ms), Bulbul round trip, 5 spoken requests understood (200 to 440 ms). Hosted gateway deployed (AI-05): https://scout-cloud.vercel.app. |
| AI-native understanding (model proposes, rules verify) | **done** | 17 new compiler tests; Benchmark A unchanged; real-model run found and fixed over-preserve and dropped exclusions |
| Amount parsing fix | **done** | A live revise read "only under ₹500, keep…" as ₹5,00,000 (the comma plus the "k" of "keep"); the model-first guard then enforced the wrong number. Fixed (Indian grouping works), 5 Benchmark A cases + 2 tests. |
| "I heard" line + searching-for chips | **done** | `scopeChips` (4 tests); real-AI browser test 11/11 reads back *sunscreen · white cast · Indian brands only · under ₹500* |
| Phone channel (Bolna voice agent calls `/v1/phone/ask`) | **built and tested; ask-by-phone agent not created** | 14 tests with a fake fetch; HMAC-signed per-call sessions; verified over HTTP with the real model (Hinglish create, Hindi revise, restore, Hindi clarifying question). Dry-run scripts; refuses 22:00 to 08:00 IST. The ask-by-phone agent (`BOLNA_AGENT_ID`, PHONE-01) is not created yet. Scout's outbound Bolna calls are real: onboarding interviews (PHONE-02) and B2B test calls (V2-B2B-01), see the rows below and `docs/voice/phone.md`. |
| Onboarding interview and B2B caller on Bolna (PHONE-02, V2-B2B-01, voice calls v2) | **done; real calls placed** | Onboarding calls on Bolna's records 30 Nov to 5 Dec; a B2B test call to a team phone on 5 Dec. Part A turn-taking (endpointing 1100 / 900 ms, interruption after 2 words, noise cancellation 70) is on both live agents; part C's prompt (`business_brief`, `approved_answers`) on the outreach agent since 5 Dec, 18:23 IST, read back from Bolna. **Not yet: a real call of either kind after these updates.** |
| Gali Report and this week's move (STREET-01, STREET-02, MOVE-01, MOVE-02) | **done in replay** | Package and API tests; landing tool at 1440 and 390 px; on the API the spoken "iss hafte kya promote karu?" runs, Rewind keeps the move, and the reel opens with its hook (#134); the workspace shows the spoken answer, but nothing in the app sends `fromMove` yet. **Not run live on Treg for a real shop.** |
| Web server-speech path + AI badge + level meter | **done** | `scripts/e2e-ai-voice.py`: 9 checks with Chrome's fake mic playing a Hinglish sentence through real Sarvam, incl. fallback to browser speech; offline regression 22/22 |
| Talk to Scout live call (VOICE-RT) | **built; live model verified with a scripted mic** | Chrome's fake mic playing Sarvam-spoken Hindi and English through the real `gpt-realtime-2.1` (replay research): reply ~0.6 to 1.0 s after the owner stops, one tool call per request, lands on the research. **Not yet: a human voice on a real mic, live research mode, production.** |
| Round 2 pitch deck (PDF) | **done, 18 pages** | text extracts with pdftotext; in the session artifacts, not the repo |
| **Hosted site on live Treg research (LIVE-01)** | **done** | `/v1/health`: `mode: live`; one real run cost 2,980 µ$; $0.50/day cap priced per call kind and settled to Treg's reported cost (about 30 full journeys a day) |
| **Any subject, not just beauty (SUBJ-01, SUBJ-02) and a no-angle board (INS-01)** | **done** | the user's words name the subject (any product, service or topic); an attached capture only answers "this"; the subject drops the word "ad"; with no angle the board counts advertisers. Verified live on the Cred sentence (see run log) |
| **Backend hardening (HARD-01)**: cancel scoped by project, orphaned runs closed, per-visitor limits on starting research, daily live-spend cap, event stream honours `ALLOWED_ORIGINS`, request/error logging on Vercel | **done** | 11 new tests (cancel on both stores, stale runs, 429 on the third start, SSE origin, spend guard incl. shared Postgres counter and fail-closed); the built Vercel bundle boots and logs to stdout |
| Guided setup → spoken reel request → photo trail → reel on a phone, and redesigned business calls (UI-03) | **done** | `pnpm check` (999 tests) and browser runs at 1440 and 390 px; picture and video generation and the setup call were faked |
| Browser extension (side panel capture) | **todo** | EXT-01 |
| Deployment | **done** (live Treg research on) except the timed rehearsal | DEP-01, DEP-02 done (Vercel, Postgres); DEP-03 todo |
| Usability study | **todo** | EVAL-05 |

**Benchmark D (replay, synthetic fixture) from `pnpm demo:replay`:** a spoken revision made **2** provider calls where the same scope from scratch makes **3**, and restoring revision 1 makes **0**. This is a recorded-data result, not a live measurement. **On the captured real fixture** (`pnpm demo:replay evals/fixtures/captured-sunscreen.json`) the call counts are the same (**2** vs **3**, restore **0**), over 19 ads (after collapsing repeats), 25 posts and 20 listings; "21 of 25 customer posts mention white cast". Still recorded data: a live-measured run through the browser is not done.

---

## 2. The product and the one journey we must nail

Indian small-business owners, creators and freelance marketers notice something while browsing (a hook, an objection, a competitor's angle) and lose it in the friction of screenshots, tabs and prompt-writing. Scout binds a spoken observation to what's on screen, researches it with bounded, source-linked calls, and lets the user change their mind without starting over.

**Demo journey (P0):** capture an ad → say *"Yeh opening interesting hai. Find similar Indian sunscreen ads and check whether customers actually complain about white cast."* → evidence arrives progressively → say *"Actually, focus on products below ₹500, but keep the earlier customer research."* → Scout shows the new scope, what was retained, what refreshed, what was set aside, and keeps revision 1 → export a source-linked brief.

The emotional beat: **the user changes their mind naturally and nothing restarts.**

---

## 3. Critical review of the original brief

### Cut or deferred (complexity that doesn't earn its place yet)
- **Separate packages for compiler / rewind / research / evidence / integrations**: kept as 5 small packages (`contracts`, `rewind`, `compiler`, `research`, `exports`) because they map to owners; "evidence" lives in `research/normalize.ts` and `rewind/applicability.ts`; integrations live with their callers. No empty packages.
- **LLM in the critical path** (now accepted, with guards): Sarvam-105B proposes the operation first; `guardModelOp` and the rules put back every explicit constraint, own restore/export/conflicts, and take over entirely if the model is slow, down or wrong. Synthesis stays deterministic counting, so no model can invent a number or a link. Latency measured at 200 to 440 ms on real calls.
- **Event sourcing / CRDTs / Redis / vector DB / queues**: none. Revisions are immutable rows, evidence applicability is *derived* at read time from the plan + task results, so nothing ever needs rewriting. In-process response cache + Postgres `research_cache` table (ready, unused) are enough.
- **Bidirectional Obsidian sync, multiplayer, branching/merging**: P2.

### Contracts the brief was missing (now defined in `packages/contracts`)
- `TaskDecision` (run / reuse / preserve / skip + `changedDependencies`): the thing that makes revisions explainable.
- `Applicability` separate from `Evidence` (active / reused / preserved / excluded / needs_check), as the brief required.
- `ClaimType` (observation / anecdote / inferred_pattern / hypothesis) carried to UI and exports.
- `ExecutionMode` (live / replay) on every evidence record's provenance.
- Error envelope with `clarification_needed` (422) and `revision_conflict` (409).
- `ScoutEvent` with per-run `sequence` for SSE; client refetches authoritative state.

### Risks, ranked
1. **Treg data reality.** Meta's official Ad Library API only returns commercial ads delivered in the UK/EU (Treg's catalogue notes say so). India-only commercial ads need a scraping provider (AnyAPI / ScrapeCreators via Treg), which can break when Meta changes its page. *Mitigation:* endpoints are env-configurable; capture a real fixture early (PROV-02); replay mode is honest and labelled.
2. **Price data.** Ads don't carry prices. Scout joins ad brand → marketplace listing price (`reconcilePrices`) and marks anything unverified `needs_check`. Brand matching is by name; expect misses, never guesses.
3. **Wispr Flow integration.** The dictation app types into any focused text field, so our `<textarea>` works with zero code. Wispr also has a developer API (REST/WebSocket, 16 kHz PCM WAV), **access by approval only**. We don't depend on it (PROV-05).
4. **Brand-origin table** is small and hand-maintained. Unknown → `needs_check`.
5. **Media rights.** Fingerprint only owned, licensed or consented media. The sample is hand-written timings.
6. **Deploy shape.** Fastify needs a long-running host; SSE must survive the proxy. Polling fallback already exists.

### Most important demo blockers (in order)
PROV-01 Treg token → PROV-02 captured fixture → DEP-01..03 hosted URL → EXT-01 capture from a real page.

---

## 4. Architecture

Full diagram, trust boundaries and component responsibilities: **[docs/architecture/architecture.md](docs/architecture/architecture.md)**.

```
 Wispr Flow dictation ─┐                          (types into any text field)
 Browser / side panel ─┤ capture: URL, title, selection, playback second (frozen)
                       ▼
              ┌──────────────────── apps/api (Fastify) ─────────────────────┐
              │ auth + project scope → Zod validation                        │
              │ AI understanding (model → rules verify → rules) → ResearchOp │
              │ Rewind: plan tasks, CAS-commit immutable revision            │
              │ executor: bounded provider calls ──► Treg (live) │ Replay    │
              │ publish evidence (refused if run cancelled)                  │
              │ view = plan + task results + applicability + price join      │
              │ synthesis (deterministic) · exports (MD / Obsidian / Docs)   │
              └───────────────┬──────────────────────────┬──────────────────┘
                              ▼                          ▼
                 Postgres (Supabase / PGlite)      SSE progress hints
                                                         ▼
                                     apps/web: landing + workspace (React/Vite)
 workers/media (Python, offline): FFmpeg → WhisperX → segments → fingerprint JSON
```

**Trust boundaries:** user input and every retrieved page/post/ad are untrusted data. Nothing retrieved is ever passed to a tool-calling model; the only model use is intent compilation of the *user's own words*, and its output is schema-validated and guarded. External writes (Google Docs) happen only on an explicit user action.

---

## 5. Repository map

```
apps/api            Fastify API: routes, SSE, Composio delivery, config      (owner: Claude)
apps/web            Vite + React: landing (/) and workspace (/app)           (owner: Charan + Claude)
packages/contracts  Zod schemas + types: the shared language                 (owner: Charan; changes need review)
packages/rewind     Revisions, planning, applicability, stores (memory, SQL) (owner: Claude)
packages/compiler   Intent rules, model guard                                (owner: Codex)
packages/research   Providers (Treg, Replay), executor, normalisers, synthesis (owner: Claude)
packages/exports    Brief Markdown, Obsidian vault, JSON Canvas              (owner: Codex)
workers/media       Python: FFmpeg + WhisperX + segmentation + CLI           (owner: Harsh, proposed)
supabase/migrations 0001_core.sql (portable) · 0002_supabase_rls.sql         (owner: Claude)
evals/intent        Benchmark A cases (JSON), run by vitest                  (anyone may add cases)
scripts/            demo-replay (Benchmark D), capture-fixtures (live → replay)
packages/creative   Storyboards, reel plans, image/video prompts
packages/onboarding Business profile, street report, weekly move
docs/               direction.md + README.md at the top; product/, architecture/, voice/, operations/, design/, research/, archive/, assets/, deck/
```
Ownership is a proposal until Charan confirms it (§15).

---

## 6. Provider integrations: verified status

| Provider | What we use | What's verified | What isn't | Next |
|---|---|---|---|---|
| **Wispr Flow** | Native dictation into Scout's text fields (no SDK needed) | Dictation apps type into any focused field; our inputs are plain `<textarea>` | Dev API (`platform.wisprflow.ai`, REST/WebSocket, base64 16 kHz PCM WAV) is **approval-gated**; we have no access | PROV-05: apply; never use reverse-engineered SDKs |
| **Treg** (treg.to, Apache-2.0) | `GET/POST https://treg.to/call/<endpoint-id>` with `X-Treg-Token`; reads `X-Treg-Cost-Micro`, `X-Treg-Call-Id` | Read from Treg's source (`routers/call.py`, `USAGE.md`) and catalogue YAML. Endpoints: `anyapi.facebook.ads_search` (ads), `scrapecreators.reddit.search.posts` (discussions), `crawl4ai.amazon.search.products` (prices), `serpapi.x.google-trends` (search trends, `RELATED_QUERIES`, $0.015; 7 live calls through Treg's relay on 2026-12-12/13, response shape in `captured-sunscreen.json`) | No live call yet; India coverage per endpoint unknown; price per call shown by `treg catalog get <id>` | PROV-01/02 |
| **WhisperX** | `workers/media` ASR + forced alignment | Licence BSD-2-Clause (checked in repo). Default Hindi aligner: `theainerd/Wav2Vec2-large-xlsr-hindi` | Hindi aligner licence; CPU latency on our machines | MF-02, LIC-01 |
| **Composio** | `GOOGLEDOCS_CREATE_DOCUMENT_MARKDOWN` (`title`, `markdown_text`) via v3 tool execute | Tool slug and params from Composio docs | Live call; exact v3 response shape for the doc id | PROV-04 |
| **Supabase** | Postgres via `DATABASE_URL`; RLS in 0002 | Core schema runs on PGlite (real Postgres) in tests | Applied to a real project; pooled connection under load | DB-01/02 |
| **Obsidian** | Files only: Markdown + frontmatter + JSON Canvas 1.0 | Generated vault opens as files; canvas JSON validated in tests | Opened in Obsidian by a human | EXP-03 |

---

## 7. Data model and API (summary)

**Tables** (`supabase/migrations/0001_core.sql`): `projects`, `project_members`, `captures`, `investigations` (active_revision pointer), `revisions` (immutable, PK investigation+number), `idempotency_keys`, `runs`, `evidence` (unique per project+content hash), `task_results` (append-only: run → cache key → evidence ids), `research_cache`, `media_assets`, `exports`.

**Why `task_results` instead of a `revision_evidence` table:** a revision's evidence is derived from its plan's cache keys + task results + an applicability check against its scope. Late results attach to their own run; nothing is ever rewritten; restore is free.

**API** (all under `/v1`, header `x-scout-project`, optional `Authorization: Bearer $SCOUT_API_KEY`):

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/health` | | mode, provider, store, googleDocs |
| POST | `/captures` | `CaptureInput` | freezes context, returns `Capture` |
| GET | `/investigations` | | list for project |
| POST | `/investigations` | `{text, captureId?, idempotencyKey}` | 201 + `InvestigationView`; 422 `clarification_needed` with options |
| GET | `/investigations/:id?revision=n` | | authoritative state |
| GET | `/investigations/:id/revisions` | | history |
| POST | `/investigations/:id/revise` | `{text, baseRevision, captureId?, idempotencyKey}` | compiles to revise / restore / export; 409 on stale base |
| POST | `/investigations/:id/restore` | `{baseRevision, targetRevision, idempotencyKey}` | new revision, no new research |
| POST | `/investigations/:id/export` | `{revision, format}` | `markdown` / `obsidian` / `google_docs` (falls back to Markdown with `reason`) |
| POST | `/runs/:id/cancel` | | late results are refused |
| GET | `/investigations/:id/events` | | SSE `ScoutEvent`s; hints only |
| POST | `/media/:id/index` | | 501 until MF-03 |

---

## 8. Backlog

### Signed-in screens and onboarding (owner review, 12 Dec 2026 night)
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| UI-APP-01 | P0 | First screen after sign-in: Scout alone on one screen that never scrolls, one talk control (the bird), no sound switch. The shop search is off this screen (Harsh, 12 Dec night; it was "first and big" in #284) | Claude | | review | Screenshots at 1440/390; no page or desk scroll; Space only starts the voice stage |
| UI-SETUP-01 | P0 | Setup uses the full column with "What Scout knows so far"; header aligned with content | Claude | | review | Logo and title share an edge at 1440 and 390 |
| UP-01 | P0 | Uploads take any image or video, refuse PDFs/documents/SVG | Claude | | review | `photo-data.test.ts` (types and names), API test for PDF/Word/zip/text bytes |
| UP-02 | P1 | Keep whole videos, not just a still: compress in the browser (WebCodecs, or ffmpeg.wasm as fallback), store in R2, use clips in the reel | | UP-01 | todo | A 60 MB phone MP4 uploads under 10 MB; a PDF renamed .mp4 is refused by bytes |
| ONB-CALL | P1 | Build the profile from the call: Bolna **web call** in the browser (no phone number), Scout fills "What Scout knows" live, the owner only checks photos and details | | UI-SETUP-01 | todo | A call transcript fills ≥4 of 6 rows; photos from the confirmed listing only |
| ONB-SYL | P2 | Ask Bolna sales to turn on Syl (short-reply ASR: haan/nahi/theek hai) for the move agent | owner | | todo | Fewer repeats on the yes/no confirm |
| GEN-01 | P1 | Poster and image generation for real (reuse storyboard scene images; the move's words on the strongest one) | | | todo | Poster PNG at 1080×1350 and 1080×1920, downloadable and shareable |
| DATA-01 | P0 | Profile name and photos from different shops (live: "Asha Tiffins" with Ajanta Sweets photos) | | | todo | Reproduce on live; photos come from the profile's own website/Maps link only |
| PROFILE-01 | P1 | Profile page: two columns like setup; the pink "Tap Scout" panel and photo grid use the width | | UI-SETUP-01 | todo | Screenshots at 1440/390 |
| RES-UI | P0 | Research results page built like Profile: 1120 px column, findings left, side column with the next-step card, a "Change this research" card (text box, mic, suggestion chips) and "What Scout searched"; white surface cards, no eyebrow, no floating dock over findings (owner, 13 Dec, screen recording) | Claude | | review | Screenshots at 1440/390 after a research and a revision; overflow 0; `e2e-voice.py` 25/25; taste-lint 0 |
| RES-TABS | P0 | Research findings as one card with a tab per kind of search (Comparable ads, Customer research, Price checks, Search trends), each tab showing its sources' marks and a count; rows split by dashed rules and led by the source's mark and name ("Reddit · r/jaipur"); the first tab with findings opens first (owner, 13 Dec: the columns "feel very messy", add the sources' logos) | Claude | RES-UI | review | `finding-source.test.ts`; screenshots at 1440/390 of the demo workspace and of every source kind; arrow keys move between tabs |
| REEL-LANG | P0 | The storyboard and the reel speak the language the owner asked in, not the account's (owner, 13 Dec: spoke Hindi, got an English storyboard and video) | Claude | | review | `language.test.ts` (Devanagari, Hinglish, English, restore keeps the language); API: a call's English words with `lang: hi-IN` give a Hindi storyboard; browser: Hinglish and Devanagari asks give "· Hindi", English stays English |
| AUTH-PICK | P1 | "Continue with Google" always shows Google's account chooser, also after an earlier sign-in (owner, 13 Dec) | Claude | | review | `accounts.test.ts` and `google-direct-auth.test.ts` assert `prompt=select_account` on both sign-in paths |
| STREET-PIC | P0 | "Your street, in pictures" reads in one glance: Who is around you and one Google ranking (stars beside review counts, to scale) side by side, each card led by a plain sentence of what it found; customers' praise beside complaints with a share-of-reviews bar and one real line each, no giant serif words or tallies; scraped banner text ("ITEMS AT ₹109") never shown as an item (owner, 13 Dec: "looks full AI slop") | Claude | | review | `street-viz.test.ts` (plot scale, standing, promo filter, neutral mentions), `tour.test.ts`; screenshots at 1440 and 390 on the live Ajanta Sweets report, replayed locally |

### Voice-first reliability audit (Harsh request, 12 Dec 2026)
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| VF-AUDIT | P1 | Audit engineering, product and voice; verify research; deliver bounded reliability fixes and a measured roadmap | Vorflux | canonical a4f01a7 | in progress | Shared findings with reproduction and coverage boundaries; no provider spend, merge or deployment; independent review and replay/browser regressions before delivery |

Priorities: **P0** = demo path · **P1** = after the vertical slice works · **P2** = deferred.
Every P0 item lists acceptance criteria (AC) and the tests that prove them.

### Voice reliability audit
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| VF-VOICE | P1 | Report research status truthfully and revoke discarded voice approvals and caption uploads | Vorflux | canonical a4f01a7 | in progress | English/Hindi status matrix; stale-confirmation and recorder cancellation regressions; independent review and isolated replay browser checks |
| VOICE-CONFIRM | P0 | Any natural go-ahead ("Start the research.", "haan shuru karo") starts the research Scout asked about; replies in the language spoken; no sentence echo; Wispr Flow never opened (owner report 2026-12-13) | Claude | | done | `voice-confirm.test.ts`; `scripts/e2e-voice.py` 44/44 in replay; see the 2026-12-13 run log |
| RES-BIZ | P0 | A reel request that names another brand ("Cadbury ki ad reels") researches the owner's own shop, in plain English search words, with all three searches (owner report 2026-12-13: "संशोधन 1 तैयार, कुछ नहीं मिला") | Claude | | done | `compiler.test.ts` and `move-intent.test.ts` (RES-BIZ); see the 2026-12-13 run log |
| VOICE-LAND | P0 | After a voice research Scout lands on the research page, never jumps to the storyboard; one card under the title offers "Create storyboard" (writing starts on the next page); nothing found says why and what to try; revision 1 is spoken as "the research" (owner request 2026-12-13) | Claude | RES-BIZ | done | `spoken.test.ts` (VOICE-LAND), `research-next.test.ts`, `scripts/e2e-voice.py` 44/44; replay browser check at 1440/390 |
| VOICE-RT | P0 | Talk to Scout is one live speech-to-speech call (OpenAI `gpt-realtime-2.1` over WebRTC, short-lived key from `POST /v1/ai/realtime`): answers in about a second in the language the owner just used, can be interrupted, starts research itself through a tool (no readback, no "yes" step), says the result and closes on the research with the storyboard card focused. Replaces the research screen's turn-by-turn voice session; the ask-box mic stays as dictation (owner request 2026-12-13: "it is not at all smooth") | Claude | VOICE-LAND | review | `apps/api/test/realtime.test.ts`, `apps/web/test/realtime-call.test.ts`; live calls with Chrome's fake mic and the real model, see the 2026-12-13 run log |
| VOICE-ONB | P0 | Scout guides the role and business-setup screens by voice in Hindi: taps the spoken role, fills a clearly heard shop name or asks to type, asks for a website else highlights the Maps box with the steps to copy the link; Hindi by default; the browser-import checkbox is removed (owner request 2026-12-13) | Claude | VOICE-RT | review | `apps/web/test/guide.test.ts`, `apps/api/test/realtime.test.ts`, `accounts.test.ts`; live calls with a scripted mic, see the 2026-12-13 run log |

### User memory (owner request 2026-12-12)
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| MEM-01 | P1 | Remember what the owner says, does and gets made, as linked markdown the AI reads | Claude (Harsh) | VMEM | review | Asks, voice lines, onboarding call transcript and ad work land in one log; pages link to each other; compiled on read (no cron); the owner can read, download and forget; the ad writer gets a digest. Contracts, route and compiler tests |

### Demo reliability review
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| FN-05 | P0 | Change a recommended product without another search | Codex | FN-04 | done | Synthetic voice, undo, stable cache |
| FN-08 | P0 | Tell the truth about microphone state | Codex | FN-06 | done | Pending, denied, real analyser, Stop, Escape |
| FN-06 | P1 | Connect shop discovery to a real retail decision | Codex | FN-04 | done | Editable center tap and 4 widths |
| FN-10 | P0 | Run typed replay with configured Chromium | Codex | FN-06 | done | Both widths passed |
| FN-04 | P0 | Cancel stale shop research and owner answers | Codex | FN-03 | done | Switch shop or cancel in Chromium |
| FN-07 | P0 | Distinguish forgotten prices from generated IDs | Codex | | done | Real deletion, pages and positive control |
| FN-03 | P0 | Recover from outages in the current language | Codex | FN-02 | done | Four simulated browser turns |
| FN-02 | P1 | Separate search, example and speech | Codex | FN-01 | done | Center tap focuses field |
| FN-09 | P0 | Accuracy-aware nearby lookup | Codex | | done | Caller isolation, denied, coarse and precise |
| FN-11 | P1 | Continue the street through shop examples | Codex | FN-06 | done | Five viewport checks and keyboard |
| FN-14 | P1 | Street, navigation and Rewind interaction | Codex | FN-11 | done | See finale ledger |
| FN-12 | P1 | Reliable discovery and Maps feedback | Codex | FN-11 | done | See finale ledger |
| FN-13 | P1 | Voice Rewind and execution safety | Codex | FN-11 | done | See finale ledger |
| FN-01 | P0 | Keep short shop names out of voice mode | Codex | | done | Browser regression for RK and श |
| DEMO-REL | P0 | Publication ownership, safe brief links, response-loss retry identity | Instinct | | done | Both-store ownership controls; safe HTTP(S) Markdown rendering; retry key/input boundaries; 260 tests pass locally. Merged in #34 (30 Nov); DEMO-MIT below later removed its client retry. |

### Selective client retry mitigation
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| DEMO-MIT | P0 | Remove retained-key client retry pending server startup recovery | Instinct | | done | Merged as PR38 (9e3615a) by another account: five files (four client files reversed plus plan.md); publication/brief/contracts unchanged. Main 9e3615a private check: 329 tests, typecheck and build pass. Old duplicate/conflict risks restored, not a recovery fix; startup recovery still unselected. |

### Repository documentation
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| QUAL-01 | P1 | Enforce workspace import boundaries and remove unused dependencies | Codex | HARNESS-01 | review | CI rejects undeclared workspace imports and imports that bypass package exports; frozen install and replay checks pass after dependency cleanup. |
| QUAL-02 | P1 | Verify outreach eligibility regardless of when CI starts | Codex | HARNESS-01 | review | Test call eligibility uses a fixed clock and asserts both sides of the India time window. |
| HARNESS-01 | P1 | Evidence-based Scout agent context and a reusable `high-agency` skill | Codex | | done | Merged in PR #118. Audited tracked text, enforced checkable PR policy, and ran the registered blind context ablation. Domain-only selected. [Harness](evals/agent-context/README.md) and [scorecard](evals/agent-context/results.json). |
| DOCS-13 | P0 | Scout 2.0 product roadmap and Halo intelligence workstream | ChatGPT | | done | Merged in PR #104 (landed via #113). Spec linked from the living plan header and `docs/README.md`; backlog reconciled in §8 Scout 2.0 (PR #119). The Halo workstream is not pursued (owner decision 2026-12-05). Implementation and external verification are tracked per V2 row. |
| DOC-01 | P0 | Judge-first README, repository map and verification guide | ChatGPT | | done | Merged in #5. Links and commands checked against main |
| DOC-02 | P0 | README navigation, shared deployment migration and voice research roadmap | ChatGPT | | done | Merged in #56. Verify docs links and owner setup blocker |
| DOC-03 | P0 | Product-first README and navigable documentation index (Kaam Ki Baat reference) | ChatGPT | | done | Merged in #71. Existing keyless setup and credential manifest retained; every relative link checked |
| DOC-04 | P1 | Root hierarchy: colocate container recipe and document module boundaries | ChatGPT | | done | Merged in #100. Compose path unchanged; packaged and Compose CI; retain submission and agent paths |
| PROV-07 | P0 | respect discussion research market | ChatGPT | | done | Merged in #105. Regression tests included |
| ONB-10 | P0 | reject invented price bounds | ChatGPT | | done | Merged in #106. Regression tests included |

### Finale: the street, the reel, the hand-off (owner request 2026-12-05; review and plan in the team doc "Scout finale: product review, moat and the plan to win")
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| STREET-01 | **P0** | Gali Report backend: one shop against its street (rank for its category search, nearest rivals, review gap, rating vs median, who runs Meta ads, customers' own phrases), fixed rules only, open without sign-in | Claude | | done | Merged in #117. Contracts 0.8.0 (additive, own commit); `buildStreetReport` in `packages/onboarding`; `POST /v1/street-report` public, per-visitor limited, 30-minute cache, spend guard on every paid call; replay street in the sample fixture; 12 package tests + 4 API tests. **Not verified live** (no Treg token in the session): run one Bengaluru shop live before demo work depends on it |
| STREET-02 | **P0** | "Iss hafte kya promote karein?" on the landing page: one field, the weekly move, sources, the street table | Claude | MOVE-01 | done | Merged in #125. Signed out; sample shop only on replay and labelled; spoken text is `move.spoken`; screenshots at 1440 and 390 px in `docs/assets/screenshots/weekly-move-*.png`; taste-lint 0 new findings |
| MOVE-01 | **P0** | This week's move: one thing to promote, the hook in customers' words, reasons with sources, what to avoid, confidence; thin evidence asks the owner | Claude | STREET-01 | done | Merged in #125 (contracts #126). Contracts 0.10.0 (additive; numbered after #123's 0.9.0); branch `claude/GROW-01-weekly-move`, renamed MOVE-01 to avoid V2-GROW-01; `buildWeeklyMove` + dated occasion calendar Dec 2026 to Apr 2027 with a source per entry and a test that fails when under 60 days remain; `POST /v1/weekly-move` shares the street cache; 8 package + 2 API tests |
| MOVE-03 | P0 | Keep a single weekly-move timeline across concurrent first requests | Codex | MOVE-01 | review | Concurrent identical requests replay one revision, and distinct requests stay on one timeline in memory and Postgres. |
| MOVE-02 | P0 | Route "iss hafte kya promote karu?" spoken in the app (intent) to the weekly move, then straight into the storyboard | Codex | MOVE-01 | review (PR #153: landing to reel wired; replay only, not on a phone or live) | Merged in #127, #133 and #134 (contracts 0.11.0, 0.13.0, 0.14.0: `StoryboardInput.fromMove`). The workspace now shows the move's spoken line instead of opening its record. The workspace action opens the saved move revision and sends `fromMove`. The landing "Make this reel" now goes through sign-in and the profile step; the workspace asks the move once (`move=1`, removed from the address so a reload doesn't ask again) and the storyboard page writes the reel by itself; run in Chrome at 390 and 1440 px on replay, not on a phone or live. Compiler intent with a rules fallback; the storyboard's first line is `move.promote.hook`; Rewind keeps the move as a revision |
| LOOP-01 | P1 | "On you" list from the shop's WhatsApp: order, question, complaint; "N people asked for X → tell them when it arrives" | | | todo (not for the finale; its WhatsApp source, WA-02, was dropped 6 Dec) | Only if WhatsApp comes back (evidence doc §5) |
| FLOW-01 | P1 | Owner dictation through the Wispr Flow API: warm up when the app opens, client token, `dictionary_context` = shop items + customer names, `conversation` = the open thread; falls back to Sarvam STT, then the browser | | DIR-01 | todo | Only with a Flow API key by 9 Dec; "Kamla ji ko wahi bhej do" transcribed and resolved in 5 of 5 tries (deep research §7.1) |
| PERF-01 | P0 | Enforce shared 10-second provider deadline for shop lookup; retryable timeout, no failed cache | ChatGPT | ENTRY-01 | done (PR #165) | Cancellation test and full CI; live p95 target under 3 seconds, unmeasured. See docs/architecture/lookup-latency.md. |
| ENTRY-01 | P0 | Center public shop search; voice-first signed-in owner entry, confirm Maps match, reuse consented Bolna interview | ChatGPT | STREET-01 | done | Merged #162; CI passed; needs mobile/desktop screenshots, real mic and live Maps/Bolna test. See docs/product/voice-first-finale.md. |
| ENTRY-02 | P1 | Remove the signed-out lookup form, trial sentence and voice sign-in link from the landing hero | Codex | ENTRY-01 | review | Replay browser smoke confirms the hero copy and removal of the controls at 1440 and 390 px. |
| PRICE-01 | P0 | Price card: owner speaks 3 prices → WhatsApp card for opted-in regulars with "price checked today", credit and exchange lines; never compares against an app price the owner didn't check | | WA-02 | done (merged #163; manual WhatsApp handoff, no live send; CI passed) | Card renders in Hindi and English; refuses a comparison with no owner-checked price (deep research §6 B) |
| KIRANA-01 | P0 (needs owner OK) | `kirana` vertical + "aaj kya aaya" voice list (what came in, price, until when) feeding the weekly move; picks people + message (asked for it, overdue regulars), not only a reel hook | | MOVE-02 | todo | "Paneer aa gaya, 420 kilo" becomes a list item and a pick of everyone who asked for paneer in the last 14 days (codebase-competition doc §6) |
| MEAS-01 | P0 | Optional source-coded campaign on existing offer; anonymous inquiry and fulfilled-order record, first/last/linear revenue credit | ChatGPT | PRICE-01 | done (PR #174) | Session-only manual evidence; no automated WA dependency; deterministic tests and CI; live pilot pending. See docs/architecture/measurement.md. |
| GEO-01 | P0 | Scoped local peer sample, median/index and honest coverage; keep customer catchment distinct | ChatGPT | STREET-01 | done (PR #175) | Deterministic edge tests; no new provider calls or contracts; live sample pending. See docs/architecture/local-benchmark.md. |
| ORD-01 | P0 (needs owner OK) | Orders with attribution: a customer's reply to a Scout message becomes an order card the owner confirms; evening total; 20% holdout | | WA-02 | todo | Reply "do kilo bhej dena" → order card in under 3 s on the test number; totals labelled demo until a real shop runs it |
| DIR-01 | P0 | Shared direction doc for all agents (`docs/direction.md`): decisions, problem evidence, differentiation, WhatsApp entry, demo rules, backend plan, bugs, pick-up list | Claude | | review | Linked from plan.md and AGENTS.md; every claim tagged fact / inference / open with a source |
| STREET-03 | **P0** | "Iska reel banao" from a Gali Report: the storyboard's hook is the top praise phrase, rivals' ads are context only | Claude | STREET-01 | review | The hook's words are in a real review (quoteIndex); no rival named in the script; Rewind reuses the street research on a revision. Contracts 0.15.0 (#136). Builds on MOVE-02's `fromMove` reel: the hook shot carries the review it came from, rivals are named to the model only as names to avoid, a shot naming one is rewritten once then dropped, and a move asked again within 24 h reuses the kept street report. Spoken "iska reel banao" in the app waits on MOVE-02's app wiring. |
| WA-03 | P0 | Serve byte ranges for reels shared through the API | Codex | WA-01 | review | Non-signing storage serves single ranges for seeking; signed object links keep their redirect. |
| WA-01 | P0 | Hand the reel to the owner on WhatsApp (click-to-chat link with the reel URL; the owner taps send) | Claude | | review | No WhatsApp Business API sends without approval; link opens on Android and iOS. "Send on WhatsApp" on a finished reel opens `wa.me/?text=` (WhatsApp's chat picker) with a signed 7-day link that opens without signing in (`GET /v1/reels?t=`, redirects to a fresh 10-minute R2 link). Not yet tried on a real Android or iOS phone. |
| SHARE-01 | **P0** | Share a finished reel from a share menu: WhatsApp, X, Telegram, Facebook, LinkedIn, email, copy link, and the phone's own share sheet | Claude | WA-01 | review (PR #155; checked in Chrome on replay, not on a phone) | Reuses WA-01's signed 7-day link; one primary action per view; Scout sends nothing itself, the owner taps the app they want |
| FEED-01 | **P0** | Contracts for the Scout feed: a business's public page (handle, name, bio, logo) and its published reels | Claude | | review (PR #156; contracts 0.16.0) | Own contracts PR (AGENTS.md). The handle is the business's ID (`/b/<handle>`), made from its name on the first post and never changed; a reel appears only after the owner taps post and leaves when they take it down; every post says whether it was made on replay data |
| FEED-02 | **P0** | Feed API: post a reel, read the feed, read a business's page, take a post down, set the bio and logo | Claude | FEED-01, WA-01 | review (PR #157; PGlite only, not Postgres or R2) | Reading needs no sign-in and every public route is a GET; writes sit under `/v1/business/` and are scoped to the owner's workspace; playback goes through the API so the R2 bucket stays private; the logo is a small PNG/JPEG/WebP kept in Postgres; page sizes capped at 30 |
| FEED-03 | **P0** | Feed screen: full-height reels you swipe or scroll through, and a business page with its logo, name and reels | Claude | FEED-02 | review (PR #158; checked in Chrome at 390 and 1440 px on replay, not on a phone) | Checked at 390 and 1440 px; keyboard and reduced-motion paths; replay and illustration labelled |
| VOY-01 | P1 | Voyager (voyager.so) as a switchable media provider for storyboard stills and AI clips, to A/B test against Gemini | Claude | | review | `SCOUT_MEDIA_PROVIDER=voyager` + `VOYAGER_API_KEY`; `apps/api/src/voyager.ts`; 6 tests with a fake fetch; `pnpm voyager:smoke` lists models, reads the image field and prices a clip before any spend. **Not verified live** (no key yet). Video list prices are 2 to 3x Gemini Omni's, so it stays opt-in |
| BENCH-01 | P0 | ScoutBench-lite: 40 real Hinglish owner requests (consenting speakers), scored end to end: intent, state after the turn, latency | | | todo | Numbers with sample size in the README and deck; failures listed |

### Phase 1: contracts and demo scenario
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| CON-01 | P0 | Zod contracts for scope, IR ops, evidence, applicability, revisions, runs, events, errors | Claude | | done | typecheck; API parses every body |
| CON-02 | P0 | Demo script + intent eval set | Claude | | done | `evals/intent/cases.json` 12 cases pass |

### Phase 2: Rewind
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| RW-01 | P0 | Dependency table → cache keys; plan run/reuse/preserve | Claude | CON-01 | done | `rewind.test.ts` "plans reuse…" |
| RW-02 | P0 | Immutable revisions, CAS commit, idempotency, restore-as-new-revision | Claude | RW-01 | done | duplicate + concurrent + restore tests on both stores |
| RW-03 | P0 | Run lifecycle; cancelled runs can't publish; stale results can't change newer scope | Claude | RW-02 | done | cancellation + delayed-result tests |
| RW-04 | P0 | Applicability: price, currency, country, brand origin, negation; unknown → needs_check | Claude | CON-01 | done | applicability tests |
| RW-06 | P0 | Keep historical evidence tied to the revision that produced it | Codex | RW-03 | done | AC: reruns cannot rewrite old receipts |
| RW-07 | P0 | Isolate storage of evidence returned in multiple projects | Codex | RW-04 | done | AC: both projects retain their own receipts when a provider returns the same evidence |
| RW-08 | P0 | Serialize terminal run transitions in both stores | Codex | RW-03 | done | AC: concurrent terminal transitions cannot overwrite the winner |
| RW-05 | P1 | Branching (two children of one revision) + compare view | | RW-02 | todo | AC: two revisions with same parent coexist; UI shows diff |

### Phase 3: providers and executor
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| PROV-01 | **P0** | Get Treg token; `treg catalog get` the 3 endpoints; confirm India results + price | **Charan** | | done | All 3 endpoints live and India-relevant (see status). Costs: $0.0011 / $0.00188 / $0.0135. |
| PROV-02 | **P0** | `pnpm capture:fixtures` → commit reviewed captured fixture; demo runs on it | Claude | PROV-01 | done | Captured 2026-11-30, trimmed on capture. `pnpm demo:replay evals/fixtures/captured-sunscreen.json` (the fixture is the first argument) shows real URLs and `origin: captured`; the hosted site replays it. `apps/api/test/captured.test.ts` |
| HARD-01 | **P0** | Backend hardening for the public deployment (see §1) | Claude | | done | `apps/api/test/hardening.test.ts`, rewind store-matrix tests |
| SUBJ-01 | **P0** | Any subject, not just beauty: the user's words name it; an attached capture only answers "this" | Claude | | done | Reported bug: a CRED-style ad searched for sunscreen and white cast because the demo sample was attached. `packages/compiler/test` (14 new), `apps/api/test/subject.test.ts` (provider asked for `credit`, never `sunscreen`). Checked live after the deploy (PR #32): with the sunscreen sample attached, the Cred sentence searched for `credit`, 12 live Meta ads, 0 of 12 mention sunscreen or white cast, 1,100 µ$ |
| SUBJ-02 | P1 | The subject drops the word "ad" ("credit card ad" becomes "credit card") | Claude | SUBJ-01 | done | `tidySubject` on every operation `compile()` returns (rules and model, new investigation and subject change): title reads "Credit card ads", the search is for "credit card" |
| INS-01 | P1 | With no angle named, say who is advertising | Claude | | done | A count over the visible ads: how many advertisers and who repeats, citing every ad counted; stays quiet under 3 named ads and whenever an angle was named. `packages/research/test` (3), `apps/api/test/subject.test.ts` |
| ONB-01 | **P0** | `BusinessProfile` contract (v0.4.0): typed, every field's source recorded, rating from the listing, customer-voice quotes verbatim | Claude | | done | `packages/contracts`; own commit |
| ONB-02 | **P0** | Build a profile from a website or Google Maps link (Treg web + Maps + reviews, model for the soft fields, quotes verified) and `POST/GET/PUT /v1/business/profile` | Claude | ONB-01 | done (model step not yet run on the live gateway) | `packages/onboarding` (28 tests), `apps/api/test/business.test.ts` (9, incl. PGlite), migration 0003. Live Treg run on a real public business from both link types: Maps link 14 s before parallelising, website 5 s, about 2,400 µ$ each. **Not run:** the model step against the real Sarvam gateway (needs the deploy of `/v1/ai/structure`) |
| ONB-03 | P1 | Voice interview in the browser (Sarvam STT/TTS) that fills and confirms the profile | | ONB-02 | todo (the Bolna browser call in PHONE-02 covers the need; a Scout-native one is not built) | AC: 6 spoken questions, answers extracted into profile fields marked `interview`, confirm screen |
| STORY-01 | **P0** | Grounded storyboard: profile + liked ad + customer voice -> shot-by-shot script; a machine check that every factual claim quotes real evidence | Claude | ONB-02 | done | `packages/creative`, storyboard API and migration 0004. Source-backed claims link to a visible evidence card or verified review quote. The owner created a storyboard on the live site. Media is tracked under IMG-01 and REEL-01. |
| STORY-02 | P1 | Use GPT-6.2 Sol with high reasoning for storyboard, still and motion writing | Codex | STORY-01, VIDEO-01 | verified locally | Existing OpenAI key selects the writer. All three live text requests passed through the local routes and media stubs received the written prompts. |
| STORY-03 | P0 | Creative, hook-driven storyboards: the owner's idea or Scout's own concept, business photos for the writer and the stills, and frames that carry across shots | Claude | STORY-02 | verified with stubs | No live writer or image call yet. |
| STORY-05 | **P0** | Reels that advertise the business: expressive demand-led hook, real product by shot 2, the shop named, sign-off with name and area; 4 to 6 continuous takes that join (owner request 2026-12-12) | Claude | STORY-03, REEL-04 | verified with stubs | `craft.ts`, `reel-plan.ts` (`sceneLink`, `MOTION_REALISM`), `checks.ts` (`flow`, `brand`). No live writer or video call yet. |
| TREND-01 | P1 | Search-trend research for hooks: a `search_trends` task on Google Trends rising queries (Treg `serpapi.x.google-trends`, `RELATED_QUERIES`; the routed `google.keywords.trends` returns only time series), national or state geo, never city; noise (jobs, meme sentences, excluded terms) filtered; shown as evidence cards the hook can quote | Claude (scout-6) | STORY-05 | review | Contract 0.25.0 (#296), then the provider PR: request, `normaliseTrends`, replay fixtures, default task set, a Search trends column, and up to six trend cards kept in what the storyboard writer sees. Not yet run through `TregProvider` with a live token. A paid spike (6 calls, $0.09, 2026-12-13) found festival peaks and product-level rising queries useful at national level, broad seeds and niche crafts at state level noisy or empty. The festival calendar (time series for posting dates) is TREND-02. |
| TREND-02 | P2 | Festival calendar: a 12-month Google Trends series per category (routed `google.keywords.trends`, about $0.001 a call) so the weekly move names the week to post before Raksha Bandhan, Diwali or the category's own peak | | TREND-01 | todo | The spike showed mithai at about 3x and kaju katli at 6 to 7x their usual interest in festival weeks; café terms at Karnataka level peak at New Year and Christmas. Feed it to the weekly move, not to every storyboard. |
| MCP-01 | P1 | [Scout MCP server for Claude and ChatGPT](docs/archive/scout-v2-plan.md#64-scout-mcp-server-for-claude-and-chatgpt) (create / revise / read an investigation, read the profile, export the brief) | | | todo | AC: local stdio and authenticated remote HTTP; both clients can run the replay journey with workspace-scoped access |
| OBS-01 | P1 | Langfuse tracing for every model call, plus Benchmark A as a tracked eval | | | todo (needs Langfuse keys from the owner) | AC: a trace per compile / understand / profile call with cost, latency and prompt version |
| PHONE-02 | P2 | Bolna onboarding interview (3 minutes, `call_terminate: 180`), by phone or in the browser, that fills the profile | Claude | ONB-02, AUTH-01 | done | Agent config, call and browser-session routes, post-call extraction marked `interview`, webhook, consent, quiet hours, daily caps. See `docs/voice/phone.md`. Real onboarding calls placed 30 Nov to 5 Dec (Bolna call records); turn-taking retuned in voice calls v2 part A (#130) |
| PHONE-03 | P1 | Give callers room to finish, preserve answers after disconnect, and remove the default workspace interview cap | Codex | PHONE-02 | done | Merged in #75. Live agent thresholds verified and a completed browser interview recovered. Tests cover transcript finalization, recovery, and a third call in one workspace. |
| REEL-01 | **P0** | Narration-first storyboard export and local reel assembly | Codex | UI-01 | done (locally verified) | On main (`pnpm reel:render`). `pnpm reel:render` assembles a captioned 30–44 s vertical MP4 from stills and measured voice-over. Replay verified at 30 s. The owner runs real providers. |
| REEL-02 | **P0** | Reels that hold attention: hook picker from verified claims, beat-synced cuts, Lyria 3 music bed ducked under the voice, Gemini Omni Flash motion for the hook and proof shots | Claude | RENDER-01 | done in replay (not yet run against a funded key) | Merged in #67. `packages/creative/src/reel-plan.ts`, `media.ts`; opt-in via `SCOUT_REEL_MUSIC=on`, `SCOUT_REEL_MOTION_SHOTS=2`. Research and demo-video script: `docs/architecture/reel-playbook.md`. AC: one real reel with Lyria music and two Omni shots, cuts on the beat, verified with ffprobe |
| WEB-14 | **P0** | Landing, profile and workspace redesign for judges | Claude | | done | Merged in #67, #72 and #74. New type (Newsreader, Schibsted Grotesk, Plex Mono, Tiro Devanagari); interactive hero demo; line-art skater on a printing receipt tape; live architecture board; impact, roadmap, team; phone story |
| RENDER-01 | **P0** | Approve a storyboard, then render it to a captioned vertical video: a background job with progress, voice-over, ffmpeg assembly and the reel stored in R2 | Codex | REEL-01, STORE-01 | in review (narration reliability) | `apps/api/src/render.ts`, `render-routes.ts`, `renders.ts`; owner setup in `docs/architecture/render.md`. A real 30 s reel renders in about 5 s locally from synthetic stills and voice. Not yet run on Vercel or with real Sarvam voice and real photos |
| RENDER-02 | P0 | Admit renders atomically against the workspace and site-wide rolling quotas | Codex | RENDER-01 | done | Merged in #102. AC: simultaneous starts cannot overbook either cap, and a duplicate returns its render without consuming another slot. |
| REEL-LIB-01 | P1 | Private Generated reels library under Profile | Codex | RENDER-01 | verified locally | All finished reels from the account’s accessible workspaces are listed newest first. Chromium verified playback, downloads, pagination and the empty state. Memory and PGlite tests assert account isolation and membership revocation. |
| RENDER-07 | P0 | Serialize renderer polls and release media when leaving a reel | Codex | RENDER-01 | review | Slow requests never overlap; terminal state stops the loop; unmount aborts polling and releases downloaded media. |
| RENDER-03 | P0 | Make render timeout and completion terminal transitions race-safe | Codex | RENDER-01 | done | Merged in #103. AC: a stale render cannot publish after a retry, and a new heartbeat wins over an older poll. |
| VIDEO-01 | **P0** | AI motion: each shot animated by a Gemini Omni clip (image to video, 9:16), cached in R2, capped, opt-in | Claude | RENDER-01 | done locally; hosted run not verified | Off unless `SCOUT_VIDEO_CLIPS=on`; setup in `docs/architecture/render.md`. One real 3 s clip verified; composition verified with that real clip |
| REDIS-01 | P1 | Redis (Upstash, provided and verified) for the job queue (BullMQ) and progress pub/sub; ONE worker container with ffmpeg (no lanes) for video clips and concurrency | | JOBS-01 | todo (Redis verified; needs a worker host, 2 vCPU / 4 GB is enough) | AC: a render survives a worker restart; progress events reach every web instance |
| UI-01 | **P0** | Screens: onboarding (link, profile card, edit and confirm) and storyboard (shots, visual direction, voice-over text, claim sources) | Codex | ONB-02, STORY-01 | done | PR #52 deployed. Desktop and mobile replay passed, including old storyboard revisions. The owner created a live storyboard. |
| UI-02 | **P0** | Unify workspace design and streamline profile, research, business calls, storyboard and offers | Codex, Claude | UI-01 | follow-up verified locally | The profile starts research from an editable brief and embeds the call workflow. A bottom bar shows the reel steps and gives calls and offers a Tools menu. The storyboard opens on the research-backed brief and places picture generation below its shot list. See the 10 Dec run log. |
| UI-03 | **P0** | Guided setup (photos, call, details check), reel asked for by voice, storyboard as a photo trail, reel on a phone with a snake game while it renders, business calls invitation and redesign (owner request 2026-12-11) | Claude | UI-02, REEL-02 | done | Replay and faked media verified at 1440 and 390 px; see the 2026-12-11 run log |
| IMG-01 | **P0** | Storyboard images through a provider-neutral `ImageProvider` | Codex | UI-01 | done (paid smoke test not logged) | On main (`SCOUT_STORYBOARD_IMAGES`). Implemented and verified locally with a stub. Opt-in Gemini vertical stills, per-shot persistence, bounded spend and ZIP export. The owner runs the paid smoke test. |
| COST-01 | **P0** | No credits: per-provider daily spend caps (Treg, image, video, call minutes), a usage ledger for every paid call, a per-provider kill switch | | | todo | AC: a public visitor cannot exceed the caps; the ledger gives the real cost of a profile, a storyboard and a reel |
| JOBS-01 | **P0** | A durable job runner (Postgres `jobs` table, `FOR UPDATE SKIP LOCKED`, retries, idempotency, progress, cancel) for image batches, voice-over, reel assembly and call post-processing | | | todo | AC: a job survives a function or worker restart; a stuck job is reaped; progress reaches the UI |
| STORE-01 | P1 | Private media storage (Cloudflare R2, bucket `scout-media`) for images, audio, reels, thumbnails | Claude | JOBS-01 (stills slice needs no job runner) | doing | **Stills done** (merged in #58, #59): new stills go to R2, older Postgres stills move on first read, `/v1/health` reports `media`. Audio, reels and thumbnails follow. AC: generated media outlives the provider's expiring URLs |
| AUTH-01 | P1 | Google sign-in, business/freelancer/agency onboarding, project memberships and legacy draft transfer | Codex | ONB-02 | done | Merged in #57. Verified with mocked OAuth and replay. Google provider setup and cutover are in [the accounts runbook](docs/operations/accounts.md). |
| AUTH-02 | P0 | Complete Scout sign-in after Supabase email confirmation and route older links to password sign-in | Codex | AUTH-01 | review | API tests cover browser-bound confirmation, session creation and code replay. Chromium replay verifies the older-link redirect. |
| AUTH-03 | P1 | Distinguish the email sign-in and account creation screens | Codex | AUTH-01 | review | Chromium replay verifies the headings, email form, and switch at 1440 and 390 px. |
| ONB-04 | **P0** | Two-path onboarding after Google sign-in: a marketer starts with nothing to fill in and goes straight to ad inspiration (the brand is asked for when they write a storyboard); a business gives a website or Google Maps link first | Claude | AUTH-01 | done | Verified with simulated Google sign-in, desktop and mobile. See `docs/operations/accounts.md`. Phone interview is PHONE-02 |
| ONB-05 | **P0** | Connect Google sign-in, role-specific setup, website and Bolna profile, voice research, and business-grounded video | Codex | ONB-04, PHONE-02, STORY-01, VIDEO-01 | done | Merged in #73. Simulated Google sign-in, role pages, business setup, saved interview, research revision and storyboard image/approval path checked in the browser. Production OAuth and live provider validation pending. |
| CAP-01 | **P0** | Capture by dropping a screenshot or pasting an ad link, read with a vision model | | | todo | AC: a real ad, not the pinned sample |
| CAP-02 | P0 | Safe URL parsing and explicit video timestamp capture | ChatGPT | | done | Merged in #96. malformed slugs do not throw; non-web schemes and userinfo rejected; YouTube time formats preserved |
| SIM-01 | **P0** | "Similar" means similar: seed the search from the captured ad, re-rank by similarity, show why | | CAP-01 | todo | AC: the Cred-style query returns CRED-like fintech ads first |
| LIVE-01 | P1 | Turn the hosted site to live Treg research with the daily cap on | **Charan / Harsh** | HARD-01, PROV-02 | done | On since 2026-11-30 ~08:30 IST: `SCOUT_MODE=live`, `RUN_LIMITS=on`, `LIVE_DAILY_COST_MICRO_USD=500000`. `/v1/health` says `mode: live, provider: treg, store: postgres`. One real run on the public site: +2 calls, 2,980 µ$ (ads 1,100 + discussions 1,880, matching Treg's prices), +24 evidence cards, counted from `/v1/stats`. A cap hit shows a plain reason; nothing silently falls back. **Not verified:** the card-level provenance on the live site, a 429 or a cap hit on it, a price-capped revise on live data |
| PROV-03 | P0 | Live mode end to end (`SCOUT_MODE=live`) | Claude | PROV-01 | done | Live journey via the API: create + revise ≈ 3 s each, 0 errors, budget respected; one advertiser's repeats collapsed. (Not run through the browser yet.) |
| EXEC-01 | P0 | Bounded executor | Claude | RW-03 | done | budget, retry, cache, cancellation tests |
| EXEC-02 | P0 | Report evidence publication failures instead of false completion | ChatGPT | EXEC-01 | done | Merged in #70. Fault injection on MemoryStore and PGlite; failure/partial run, unaffected evidence and no repeat paid call |
| EXEC-03 | P0 | Preserve only successfully completed evidence sources | ChatGPT | EXEC-02 | done | Merged in #107. Regression cases for failed previous call and repeatedly preserved key |
| EXEC-04 | P0 | Isolate research cache and cancellation per project/run | ChatGPT | EXEC-02 | done | Merged in #108. Cache isolation and concurrent cancellation regressions |
| PROV-04 | P1 | Composio Google Docs live | Charan + Claude | | done | Verified live (see status): doc opens with links intact; on failure Markdown + reason (with a Connect Link when Google is not connected). |
| PROV-05 | P2 | Wispr developer API access request (server-side transcription of in-app recordings) | Charan | | todo | AC: approval received or documented "no" |
| PROV-06 | P1 | Persist provider responses in `research_cache` (TTL) | Claude | EXEC-01 | done | test in research.test.ts |
| RES-01 | P1 | Document Rewind dependency traces, provenance and a scale benchmark | Codex | | done | Merged in #16. AC: primary sources, mapped to code and measurable follow-ups |
| RES-03 | P1 | Market signal and provenance research field notes | ChatGPT | | done | Merged in #109. Source links, actual catalog metadata, experiment proposals; no paid calls |
| RES-CANON | P1 | Align canonical cache keys with provider query inputs | Codex | EXEC-01 | done | AC: equivalent input reuses prices; a changed angle refreshes prices |
| RES-TTL | P1 | Apply different response-cache freshness windows to ads, topics, and prices | Codex | EXEC-01 | done | AC: memory and SQL use the same defaults; price responses expire first |
| RES-02 | P0 | Keep successful research independent of cache availability | Codex | EXEC-01 | done | AC: cache failures neither lose evidence nor repeat a paid request |
| CTRL-01 | P0 | User search budget per instruction; runs record their limits; workspace receipt line | Claude | | done | API test |

### Phase 4: evidence and backend investigation
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| EV-01 | P0 | Normalisers (ads, posts, listings), no-URL → dropped, never mint URLs | Claude | | done | normaliser tests incl. synthetic-permalink regression |
| EV-02 | P0 | Price join ad ↔ listing; deterministic synthesis | Claude | EV-01 | done | Benchmark D test |
| EV-03 | P1 | Expand brand-origin table with a cited source per brand | Harsh | | todo | AC: each entry has a source link in docs/architecture/decisions.md |
| EVD-WHY | P1 | Make generated counts and verified prices auditable from their receipts | Codex | EV-02 | done | Merged in #18. AC: counts cite the measured corpus and derived prices cite the selected listing |
| EV-04 | P1 | Prompt-injection hygiene test: retrieved text cannot change ops or enter generated brief prose | Codex | | done | AC: planted ad copy and discussion title exercise create, revise and export; source links retained |

### Phase 5: Media Fingerprint
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| MF-01 | P1 | Segmentation + retrieval + CLI | Claude | | done | `pytest` 5 cases |
| MF-02 | P1 | Run WhisperX on one authorised 15–30 s ad (owned/consented); commit fingerprint (not the media) | Harsh | | todo | AC: word timestamps within ±0.3 s on 5 hand-checked words; record CPU time |
| MF-03 | P1 | `POST /v1/media/:id/index` → job; store fingerprint in `media_assets` | Claude | MF-02 | todo | AC: API returns fingerprint; second request is a cache hit |
| MF-04 | P1 | Workspace timeline: click segment → seek + use as capture interval | Charan | MF-03 | todo | AC: keyboard accessible; selected interval appears in capture |
| MF-05 | P2 | OCR on frames; visual labels | | MF-02 | todo | |
| MF-06 | P1 | Preserve silence and duration boundaries in media fingerprint segments | ChatGPT | MF-01 | done | Merged in #101. Synthetic temporal regressions; no unrelated gap or oversized merged interval |

### Phase 6: frontend + Wispr interaction
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| WEB-01 | P0 | Landing page v1 (superseded by WEB-06) | Claude | | done | |
| WEB-06 | P0 | Landing v2: Paper & Ink hero (one input, jelly tiles, rising product window), odometer metrics, rani Set camera story with koi + ticker ribbon, live board + globe, receipts, FAQ, closing | Claude | | done | Merged in #2. AC: owner approves the look; 1440/390 screenshots; no number without a source; reduced-motion path |
| WEB-10 | P0 | Original jointed Rive skater with product-linked choreography | Codex | WEB-06 | doing | AC: real art and rig, content anchors, reduced motion, Android frame rate, 1440/390 recordings |
| WEB-12 | P0 | 3D skater drawn as an outline-only mask; realistic phone; Scout-active menu bar; one-key listening; koi tips | Claude | WEB-11 | done (PR #51 merged; skater removed, koi kept) | AC: 1440/390 screenshots, reduced motion static, no WebGL → 2D fallback |
| WEB-13 | P0 | Research workspace: show what you saw (link snapshot, screen snapshot, pasted/dropped screenshot) and a denser results board | Claude | WEB-12 | done | Merged in #55. AC: 1440/390 screenshots of capture + two revisions, zero console errors, screenshot never uploaded |
| LANG-01 | P1 | Live interpreting for sellers: `POST /v1/translate-speech` (Sarvam STT → translate → Bulbul TTS), audio in memory only | Codex | | todo | spec: docs/archive/next-tracks.md §1 |
| LANG-02 | P1 | Web talk mode: hold a key, speak, other side hears their language; both captions | Codex | LANG-01 | todo | |
| LANG-03 | P2 | Bolna phone bridge for sellers without a laptop; consent prompt every call | Codex | LANG-01 | todo | |
| LANG-04 | P2 | Desktop helper spike (Tauri): menu-bar "Scout is listening", global push-to-talk, virtual mic | Codex | | todo | study Cicada (Apache-2.0) |
| RW-GIT-01 | P1 | Blame: each brief sentence shows the spoken line and revision that produced it | Codex | EVD-WHY | todo | spec: docs/archive/next-tracks.md §2 |
| RW-GIT-02 | P1 | Revision timeline in the app (the landing tape, made real) | Codex | | todo | |
| RW-GIT-03 | P1 | Branch and merge by voice; merge re-runs nothing whose cache key is unchanged | Codex | | todo | tests on MemoryStore and SqlStore |
| RW-GIT-04 | P2 | Compare two revisions side by side | Codex | | todo | |
| RW-GIT-05 | P2 | Tags and read-only share links | Codex | | todo | |
| WEB-07 | P1 | Live board: show searches saved from observed `/v1/stats` snapshots | Codex | WEB-06 | done | Merged in #19 and #90. AC: 0, 1 and 50 real points; offline and reduced motion |
| WEB-02 | P0 | Workspace: ask, capture context, progressive evidence, history/restore, inspector, brief, vault | Claude | | done | Playwright journey, no console errors |
| WEB-03 | P0 | Wispr Flow check on a real Mac/Windows machine: dictate into `/app` ask box in Hinglish | **Charan** | | todo | AC: text lands in field; ⌘/Ctrl+Enter sends; record a 20 s clip |
| CI-01 (WEB-04) | P1 | Playwright smoke test for the replay journey against Vercel Build Output | Codex | OPS-02 | review | AC: landing, workspace, completed replay, 1440/390 screenshots as CI artifacts |
| CI-02 | P1 | Run scripted voice investigation, revision, restore and fallback against keyless Compose | ChatGPT | SUB-02 | done | Merged in #115; compose-smoke green on main since #121's fix. Draft gate reuses e2e-voice.py; not physical speech accuracy |
| WEB-05 | P1 | Accessibility pass (axe), focus order in workspace | Harsh | | todo | AC: no serious axe violations |
| VOICE-01 | **P0** | In-app voice: mic, hi-IN/en-IN, live transcript, send-on-silence, spoken replies and clarifications | Claude | | done | voice.test.ts; Chrome e2e with scripted speech |
| VOICE-ORB-01 | **P0** | Voice-first research orb and spoken handoff to Storyboard | Codex | VOICE-01, UI-02 | verified locally | The pink mic opens an animated orb and asks for creative direction. Reopen after clarification, hand off after successful playback, and keep view or typing available when the user stops. |
| VOICE-HERO-01 | P1 | Shorten Scout’s landing narration and attribute review phrases | ChatGPT | VOICE-01 | in draft review | #236; exact-copy tests across Hinglish, Hindi and English; no provider, playback or production changes |
| VOICE-02 | **P0** | Real-microphone test in Chrome: 20 recorded Hinglish/Hindi utterances, measure word-error rate, add misparses to Benchmark A | Codex (harness); Charan / Harsh (consented samples and labels) | VOICE-01 | in review (harness); blocked (recordings) | AC: WER and misparse list recorded in docs/architecture/decisions.md |
| VOICE-03 | P1 | Transliterate Devanagari brand names so "लैक्मे नहीं" excludes Lakmé | | VOICE-01 | todo | AC: Benchmark A case |
| VOICE-04 | P2 | Server-side STT option for non-Chrome browsers (Wispr dev API if approved, else another provider; price it first) | | PROV-05 | todo | |
| AI-01 | **P0** | AI ladder in the API (direct / gateway / off) + `/v1/ai/*` routes | Claude | | done | tests + real Sarvam calls |
| AI-02 | **P0** | Model-first understanding with rules guard | Claude | AI-01 | done | compiler tests; real model on 5 utterances |
| AI-03 | **P0** | Web: server STT, Bulbul replies, badge, fallback | Claude | AI-01 | done | e2e-ai-voice 9/9; offline 22/22 |
| AI-04 | P1 | Hindi brief + translated evidence (Sarvam-105B, Mayura), Devanagari brand transliteration (closes VOICE-03) | | AI-01 | todo | |
| AI-05 | **P0** | Deploy the hosted Scout cloud (keys server-side, limits on) and set it as the Docker default | Charan + Claude | AI-01 | done | https://scout-cloud.vercel.app (Vercel, account harshsinha-12). Verified: Hindi audio transcribed and Bulbul audio returned over the public internet; per-IP cap 12/min and daily cap 400 enforced across instances via Postgres; a keyless local app shows "AI · Scout cloud" and the real-AI browser test passes 11/11 through it. See docs/operations/hosted-cloud.md. |
| AI-06 | P1 | "Here's what I understood" card | Claude | AI-02 | done | Heard line + chips; real-AI e2e 11/11. (Not a blocking confirm: correcting is saying the change.) |
| PHONE-01 | P2 | Bolna phone agent on Sarvam voices that calls the Scout API mid-call | Claude | AI-05 | **doing** | Built and tested (docs/voice/phone.md). **Waiting on the user (morning):** a Bolna phone number, a public API URL, then agent creation and the one demo call to the user's own phone. |
| VOICE-05 | **P0** | Score 20 recorded utterances across Sarvam, the browser and OpenAI | Codex (scoring); Charan / Harsh (consented samples and labels) | AI-01 | in review (harness); blocked (recordings) | AC: error on category / amounts / keep / go back, in docs |
| VOICE-06 | P0 | Prevent late speech playback after cancellation or a newer reply | ChatGPT | VOICE-01 | done | Merged in #53. Deferred speech response ordering, cancellation and fallback regression tests |
| VOICE-07 | P1 | Scout speaks with a young girl's voice (owner request 2026-12-12: the mascot is a small bird) | Claude | | in review | `bulbul:v4-flash` `ritu_hi_kids` for Scout, reel narrator unchanged; device fallback prefers a woman's voice, pitched up. The owner listened to the samples and chose Ritu. AC: heard on production |
| VOICE-08 | P1 | Scout tells the street report as a story and starts by itself (owner request 2026-12-12) | Claude | VOICE-07 | in review | Starts about 1.2 s after the answer, about 1.7 s to first sound on a cold start; Stop on screen; a click or key press first keeps it quiet. Story built only from findings, under the 400-character speech limit. AC: the owner hears it on production, and on an iPhone |
| DOCKER-01 | **P0** | `docker compose up` works with no .env and no keys | Claude | | done | built + run + browser e2e against :8080 |
| SUB-01 | **P0** | Round 2 submission: public repo, YouTube demo (≤ 3:00), deck PDF, optional live link; submit by 30 Nov 23:59 IST | **Charan** | | todo | AC: links verified signed-out; submission accepted |
| SUB-02 | P0 | Judge-facing credential manifest and keyless Compose CI | ChatGPT | DOCKER-01 | done | Merged in #65. All feature-level env names documented; existing packaged browser smoke also runs against Docker Compose with gateway disabled |
| EXT-01 | **P0** | Chrome MV3 side panel: capture URL, title, selection, `<video>.currentTime` with explicit activeTab permission; opens `/app` with capture | Codex | | todo | AC: on a page with a video, capture shows correct second ±1 s; no host permissions beyond activeTab |

### Phase 7: export
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| EXP-01 | P0 | Brief Markdown (cites only in-scope sources, labels hypotheses) | Claude | | done | exports tests |
| EXP-02 | P0 | Obsidian vault zip + JSON Canvas | Claude | | done | exports tests; zip writer |
| EXP-03 | P1 | Open the vault in Obsidian, fix anything odd; screenshot for README | Harsh | | todo | AC: canvas renders, links resolve |

### Onboarding redesign, voice memory and Scout acting on its own app (owner request 2026-12-01; design in [docs/architecture/voice-memory-and-agency.md](docs/architecture/voice-memory-and-agency.md))
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| ONB-07 | P0 | Website **and** Google Maps link at onboarding; the Maps link pins the exact listing and its reviews | Claude | | done | Merged in #93. `buildProfile({ link, mapsLink })`; 3 new onboarding tests (pins a listing whose site differs, refuses a non-Maps link and a wrong place id, ignores the field when the main link is Maps). Profile page offers "Add your Google Maps listing" when a draft has no reviews and keeps the owner's/call's fields. Not run against live Treg. |
| ONB-08 | P0 | Onboarding with Scout on stage: illustrated role cards, speech bubble, role by voice, two-link form, language toggle | Claude | | done | Merged in #93. Screens at 1440 and 390 px, zero page errors; `roleFromSpeech` / `linksFromText` unit tests (EN, Hinglish, Hindi). Real-mic run not done. |
| ONB-09 | P0 | Scout waits with you: the bird glances left and right with step-by-step lines on every loading screen | Claude | | done | Merged in #93. `ScoutLoader` in the account gate, workspace setup and profile build; honours reduced motion |
| WEB-18 | P0 | Landing: case cards with drawn tiles and receipt-style results; readable Try chips on the pink band | Claude | | done | Merged in #93. Screens at 1440 and 390 px; receipts aligned across cards with subgrid |
| WEB-15 | **P0** | Taste pass: hero tells the talk-to-reel story, technical board on `/how`, tokens consolidated, `DESIGN.md` | Claude | | done | Hero has one primary action (Talk to Scout); demo ends on the reel; phone order is headline, demo, paragraph; `/how` route in vite and the Vercel build; `scripts/css-audit.py` numbers before/after in the run log |
| WEB-16 | P1 | Taste hooks and lint: Claude loads `DESIGN.md` on UI prompts and lints every edited stylesheet or component against `HEAD`; floor findings fixed; landing drops the AI-template eyebrows | Claude | | done | Merged in PR #114. `.claude/settings.json` hooks run `scripts/taste-hook.mjs`; `node scripts/taste-lint.mjs apps/web/src` reports 0 floor; rendered eyebrows on the landing 8 → 0; `pnpm check` passes |
| VMEM-01 | P1 | `voice_events` log (set / choose / supersede / revert / tag) with exact words; projection + stale marks | | | todo | Both stores; RLS; replay test rebuilds the profile from events |
| VMEM-02 | P1 | Spoken timeline with "go back here"; closed revert phrases (undo / wapas / pehle wala / go back to "…") | | VMEM-01 | todo | Anything outside the list must show the restore and wait for yes; no silent reverts |
| VMEM-03 | P2 | Facts resurface on a schedule (still true / not sure / changed), memoRABLE-style | | VMEM-01 | todo | |
| AGENT-01 | P1 | Action registry per screen; model proposes, rules validate, UI performs through the click path | | | todo | Every action writes a VMEM event; undo by voice |
| AGENT-02 | P1 | Visible hands (Scout cursor + highlight) and verify-by-reading-back before saying done | | AGENT-01 | todo | Paid or outward actions confirm once |
| AGENT-03 | P1 | Screen capture from any page (tab capture → frozen frame → vision → capture context) | | EXT-01 | todo | Per-action, visible, never continuous |
| PHONE-04 | P1 | Bolna call tuned: five one-word questions, read-backs, 1/2/3 answers, answers as VMEM events | | VMEM-01 | todo | Check the live agent config before changing it |
| REEL-02 | P1 | Storyboard realism: shop photos as references, no generated faces, camera language, emotion word drives hook/BPM/grade | | | todo | |
| REEL-04 | P0 | Smooth reels: shots blend into each other, stills keep moving, and the preview shows the same | Claude | RENDER-01 | verified locally | Real ffmpeg with synthetic stills; not rendered from real pictures or clips, or on Vercel. |
| REEL-05 | P0 | GPT-6.2 writes every image and video prompt from the whole brief: the full script, the business and casting direction, the owner's photos and the stills already made (owner request 2026-12-13) | Claude | REEL-04 | done | `openai-creative.test.ts`, `storyboard-images.test.ts`, `render-motion.test.ts`; see the 2026-12-13 run log |
| REEL-03 | P1 | Trending music: `/ig_audio` trending list filtered by emotion and BPM; Lyria bed in preview, `audio_id` at publish | | Instagram connect | todo | Needs a Business/Creator account via Facebook Login; no download of trending audio |

### GitHub for what you said (owner request 2026-12-01; design in [docs/architecture/voice-git.md](docs/architecture/voice-git.md))
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| VGIT-01 | P0 | Every revision keeps the exact words (text, language, channel) that made it; exposed on the investigation view | Claude | | done | Merged in #94 and #111. Contracts 0.7.0 (additive); migration 0010 plus add-on-first-use in SqlStore, falls back if the role cannot alter; tests on both stores (create, revise, restore, button restore has no words, replay keeps original words) and the API journey |
| VGIT-02 | P1 | Spoken timeline: words as headlines, diff chips, "go back here" | | VGIT-01 | todo | |
| VGIT-03 | P1 | Blame on brief lines and storyboard shots | | EVD-WHY | todo | |
| VGIT-04 | P1 | Branch and merge (RW-GIT-03) | | | todo | Duplicate of RW-GIT-03; claim and track it there |
| VGIT-05 | P1 | Tags and releases ("this is final", posted reel = release) | | | todo | |
| VGIT-06 | P1 | Repo view: README = profile, research, storyboards, reels, calls, decisions.md | | VGIT-01 | todo | |
| VGIT-07 | P1 | Profile and storyboard edits as commits too | | VMEM-01 | todo | |
| VGIT-08 | P2 | Export as a real Git repo / Obsidian vault, one commit per spoken change | | | todo | |
| FILM-02 | P0 | Demo scripts/film v2: warmer, clearer voice; beat-aligned dead-air cuts; directed camera and highlights on news and Reddit; warm whooshes and chirp; 3D dock scene with furry Scout | Claude | | done | On main (`scripts/film/`). Build scripts in `scripts/film/` |

### Phase 8: deploy, evaluate, rehearse
| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| DB-01 | P0 | Create Supabase project; run migrations (`DATABASE_URL=… pnpm db:migrate`); set `DATABASE_URL` (pooled) on API host | Charan | | done | Project exists; 0001 + 0002 applied. **Use the Session pooler URL** (direct host is IPv6-only). API must still be run against it and `/v1/health` show `store: postgres`; the API pool needs TLS config (no `ssl` option today) |
| DB-02 | P1 | Apply 0002 RLS; Supabase Auth → replace shared API key (SEC-01) | | DB-01 | **doing** | 0002 applied. Still to do: Supabase Auth and the "user A can't read user B" test |
| DB-03 | P1 | Exercise the actual database migration runner twice in CI | Codex | | done | AC: transactional ordered files, repeat-safe and portable with no Supabase auth |
| OPS-02 | P0 | Restore Vercel Build Output from the merged landing PR head | Codex | | done | AC: static landing and workspace plus a working Node /v1 handler |
| DEP-01 | P0 | Web on Vercel (static Vite build, `VITE_SCOUT_API`) | Charan | | done | Deployed with the API as a Node function on the same origin (https://scout-cloud.vercel.app). AC "loads < 2 s on 4G" **not measured**. |
| DEP-02 | P0 | API on a long-running host (Render / Railway / Fly; pick by current free tier) | Charan + Claude | DB-01 | done (serverless) | Runs as a Vercel Node function with `store: postgres`; runs use waitUntil and the web app polls (SSE falls back to polling), verified by the real-AI browser test on the live URL. A long-running host was not needed. |
| DEP-03 | P0 | Demo rehearsal checklist ([docs/archive/demo.md](docs/archive/demo.md)) run twice, live + replay | All | DEP-02 | todo | AC: both runs under 3 min, no restarts |
| EVAL-01 | P0 | Benchmark A in CI | Claude | | done | vitest |
| EVAL-02 | P0 | Benchmark B (Rewind invariants) in CI | Claude | | done | vitest |
| EVAL-03 | P1 | Benchmark C (fingerprint recall@K, timestamp error) on 3 labelled clips | Harsh | MF-02 | todo | |
| EVAL-04 | P0 | Benchmark D on captured fixture; put numbers in README | Claude | PROV-02 | doing | Captured numbers are in §1 (2 / 3 / 0). Still to do: the README line |
| EVAL-05 | P1 | Usability study: 5 → 20 Indian SMB owners/creators vs their current workflow | Charan | DEP-02 | todo | AC: consent form; time, interactions, app switches, accuracy, repeat use recorded |
| SEC-01 | P1 | Replace shared API key with Supabase Auth JWT | | DB-02 | todo | |
| LIC-01 | P1 | Confirm Hindi aligner model licence; record in docs/licensing.md | Harsh | | todo | |

### Scout 2.0 (reconciled 2026-12-05 from docs/archive/scout-v2-plan.md)

Source: [Scout 2.0 roadmap §8](docs/archive/scout-v2-plan.md#8-execution-backlog-and-acceptance-criteria). The 13 Dec finale comes first. Every finale P0 above ranks ahead of this section. The priorities below rank items within the Scout 2.0 product sprints. Where the roadmap repeated an existing item, claim the existing ID. The roadmap's ID is recorded only in the disposition table.

**Disposition of the 29 roadmap IDs:** 20 new rows below, 4 folded into existing items, and 5 Halo items not pursued.

| Roadmap ID | Tracked as | Note |
|---|---|---|
| V2-OPS-01 | JOBS-01 + COST-01 | Same durable jobs, reserved budget and spend ledger. The roadmap's extra AC (audit trail, concurrency limits, crash recovery, secret isolation) attach to JOBS-01. |
| V2-MEM-01 | VMEM-01, VMEM-02, AGENT-01 | The roadmap names these designs as its basis. Dependency invalidation and stale-result rejection stay in VMEM-01's AC. |
| V2-LANG-01 | LANG-01 to LANG-04 | Existing interpreting backlog. |
| MCP-01 | MCP-01 (Phase 3) | Already in this plan. Unchanged. |
| V2-VOICE-01 | V2-VOICE-01 | New row. Extends VOICE-01 (done) to the full conversation. |
| V2-CALL-01 | V2-CALL-01 | New row. A separate sales agent built on the Bolna work in PHONE-01 to PHONE-04. |
| V2-EVAL-02 | V2-EVALOPS-01 | Renamed: the short form clashed with EVAL-02 (Benchmark B). Builds on EVAL-01 and the VOICE-02 / VOICE-05 scoring harness. |
| V2-GYM-01, V2-EVAL-01, V2-TRAIN-01, V2-TRAIN-02, V2-TRAIN-03 | Not pursued | Halo competition track (Dec 3–10). Owner decision 2026-12-05: focus on the finale. The finale benchmark is BENCH-01 (STREET PR #117). Reopen only by a new owner decision. |
| All other V2-* IDs | Same ID | New rows below. |

Branch, compare, tag and merge (roadmap §6.1) are already RW-GIT-03 to RW-GIT-05 and VGIT-04 / VGIT-05; VGIT-04 duplicates RW-GIT-03, so claim RW-GIT-03.

| ID | Pri | Item | Owner | Deps | Status | AC / tests |
|---|---|---|---|---|---|---|
| V2-ADMIN-01 | **P0** | Admin shell with server-side RBAC (separate route group, not hidden UI) | | AUTH-01, DB-02 | todo | A non-admin cannot reach admin routes, API or data; tenant boundaries tested on both stores. Needs real auth, so it depends on AUTH-01 / DB-02 (not in the roadmap). |
| V2-LEAD-01 | **P0** | Treg local-business discovery spike | | V2-ADMIN-01 | todo | Verified endpoint contract and cost; one low-budget HSR Layout query; raw provenance; labelled replay fixture. Reuse the onboarding listing lookup (`findListing`, extracted in STREET-01). Mostly covered by V2-B2B-01: `treg.google.serp.maps` verified live (100 HSR Layout bakeries with phones and coordinates, $0.0014) with a labelled replay sample. Left: the admin route and raw provenance. |
| V2-LEAD-02 | **P0** | Lead search jobs and lead table | | V2-LEAD-01, JOBS-01 | todo | Cursor pagination, dedupe by place ID then name/address/phone, budget preview, filters, cancellation, CSV export escaped against formula injection |
| V2-LEAD-03 | **P0** | Digital presence audit and opportunity scoring | | V2-LEAD-02 | todo | `unverified` / `not_listed` / `not_found_after_checks` stay distinct from `verified_present`; manually checked pilot sample; source and score explanations; versioned weights |
| V2-CRM-01 | **P0** | Lead lifecycle and contact eligibility | | V2-ADMIN-01 | todo | Lifecycle and eligibility are independent fields; opt-in source, suppression list and expiry recorded; a high score never grants contact permission |
| V2-VOICE-01 | **P0** | Customer chat and voice on the web | | VOICE-01 | todo | Complete the conversation on mobile web with transcript, result preview, typed fallback and undo; existing flows unchanged |
| V2-SITE-01 | P1 | Website draft renderer from a typed `SiteSpec` | | | todo (not for the finale; dropped 6 Dec) | Validated `SiteSpec` from a verified `BusinessProfile`; 3–5 curated templates; accessible private preview; no generated scripts |
| V2-CALL-01 | **P0** | Simulated voice sales agent (internal call simulator) | | V2-CRM-01, PHONE-01 | todo | AI disclosure, immediate stop/opt-out, human handoff, no false promises, typed dispositions; no real calls. Partly covered by V2-B2B-01's simulated outreach calls (AI disclosure, stop at the first no, typed outcomes); left: human handoff and an internal simulator view |
| V2-UI-01 | P1 | Customer UI refinement on small screens | | V2-VOICE-01 | todo | Keyboard, screen reader and reduced-motion review of the conversation; fixes prioritised from observed tasks; device coverage added with V2-MOBILE-01 |
| V2-MOBILE-01 | P1 | iOS and Android chat-and-voice app pilot | | V2-VOICE-01, VMEM-01, AGENT-01 | todo | Repeatable cable install on one physical iPhone and one Android phone; voice reply, interruption, typed fallback, reconnect without duplicate turns, conversation resume |
| V2-DEMO-01 | P1 | Private demo and owner-authorised onboarding conversion | | V2-LEAD-03, V2-CRM-01, V2-SITE-01 | todo | Shared only with authorised recipients; owner verifies facts; no public launch; capped spend |
| V2-SITE-02 | P1 | Website publishing | | V2-SITE-01 | todo | Domain ownership and owner approval; HTTPS; immutable versions with rollback; export |
| V2-SOC-01 | P1 | Content calendar and Instagram publishing | | VMEM-01, AGENT-01 | todo | Official OAuth (Meta app review), approvals, verified publish receipts, reconnect and revoke. Provides the Instagram connection REEL-03 needs. |
| V2-GROW-01 | P1 | Inbound inquiries and AI reception | | V2-SITE-02 | todo | Verified opt-in, source attribution, human escalation, no booking confirmed without a calendar write and read-back |
| V2-B2B-01 | **P0** (finale) | Customer prospecting and simulated outreach: onboarding asks B2C / B2B / both (Scout pre-selects, owner confirms); B2B owners search Google Maps via Treg for nearby businesses, tick a shortlist, approve a pitch, and Scout's Bolna sales caller calls them (simulated; real calls only to team test numbers) | Claude | | done | Contracts 0.9.0; `packages/onboarding` market + outreach engine (tests); `/v1/business/market`, `/v1/outreach/*` (API tests: confirmation gate, workspace isolation, allow-list, quiet hours); Bolna agent `90ab28d4-…` created (no call placed); `/app/outreach` and the profile's market choice checked at 1440 / 390 px. Live Treg search verified once (100 bakeries in HSR Layout, $0.0014, phones + coordinates). Merged in #121 to #123 and #129 to #132 (voice calls v2 parts A to C, `docs/voice/voice-calls-v2.md`). A real call to a team phone went through on 5 Dec; both live agents run part A's turn-taking and the outreach agent got part C's prompt on 5 Dec, 18:23 IST. Not verified: a real call after part C; opt-outs kept across sessions (V2-CRM-01); editing approved answers from the profile screen; a "Scout couldn't answer X" list after each call. |
| V2-EVALOPS-01 | P1 | Continuous evals (was V2-EVAL-02) | | EVAL-01, VOICE-02, VOICE-05 | todo | Versioned prompts and model configs; paired model comparison; creative, voice and sales regression gates; paid judge runs budgeted separately |
| V2-CALL-02 | P1 | Real telephony adapter | | V2-CALL-01 | blocked | Gated on TRAI A2P pre-declaration, DLT/number series and counsel review, plus a provider route verified as compliant. Then: eligibility recheck before dispatch, suppression, signed webhooks, idempotent dialing |
| V2-B2B-02 | P1 | Live customer voice outreach | | V2-B2B-01, V2-CALL-02 | blocked | Gated by V2-CALL-02. Then: approved routing per customer, eligibility rechecks, pause/cancel, deduplicated dialing, human follow-up |
| V2-MOBILE-02 | P2 | Google Play distribution | | V2-MOBILE-01 | todo | Android App Bundle installs through internal testing; public release only after account requirements and owner approval |
| V2-GROW-02 | P2 | Reviews, local SEO and monthly digests | | | todo | Real measured metrics only, owner controls, no fabricated attribution |

---

## 9. Enhancement plans (after the vertical slice)

- **Round 2 polish (by 30 Nov):** captured fixture, hosted URL, extension capture, Wispr dictation clip, README numbers.
- **Finale (13 Dec):** live mode on stage with replay as a labelled fallback; Media Fingerprint on a consented ad; Benchmark C/D tables; 5+ user sessions with honest findings; branching (RW-05).
- **Later product:** scheduled competitor monitoring (cron over saved scopes, reusing Rewind's cache keys), shared brand workspaces, Slack/Notion delivery via Composio, research-to-campaign feedback (user marks which hypothesis they ran and what happened).
- **Paid-value hypothesis (unvalidated):** less recurring research effort and reusable brand intelligence. Not "more ad revenue".

---

## 10. Live demo path and fallbacks

Step-by-step script and rehearsal checklist: **[docs/archive/demo.md](docs/archive/demo.md)**.

| Failure | What the user sees | How |
|---|---|---|
| Treg down / slow | partial results with a per-column reason; other columns unaffected | executor marks task failed, run `partial` |
| No Treg token | labelled replay ("Replay: sample data" badge, card hosts `fixtures.scout.invalid`) | `SCOUT_MODE=replay` |
| Composio not connected | brief shown as Markdown + "Google Docs isn't connected yet" | export fallback |
| Network drop mid-run | state restored from GET on reconnect | SSE is a hint; polling every 900 ms |
| Ambiguous speech | one question with tappable options | 422 `clarification_needed` |
| Two tabs edit at once | "This investigation changed…" and latest revision loads | 409 + refetch |
| WhisperX unavailable | pre-indexed sample fingerprint | committed JSON |

Never present replay as live. The badge and every card's provenance say which it is.

---

## 11. Evaluation

| Benchmark | Where | Current |
|---|---|---|
| A. Intent fidelity | `evals/intent/cases.json` via `packages/compiler/test` | 12/12 (rules). Add every misparse you see. |
| B. Rewind correctness | `packages/rewind/test` | all invariants pass on memory + Postgres |
| C. Media Fingerprint | `workers/media/tests` | segmentation only; recall@K needs labelled clips (EVAL-03) |
| D. Incremental research | `pnpm demo:replay`, `packages/research/test` | 2 vs 3 calls; restore 0 (synthetic replay) |
| E. Product usefulness | EVAL-05 | not started. Round 1 targets (−50% active time, −40% interactions, −30% calls on revisions) are **hypotheses** |

---

## 12. Collaboration protocol

- **Source of truth:** this file + `packages/contracts` + `docs/`. Not chat history.
- **Lock by editing the table:** claim an item by setting Owner + `doing` in your first commit. Don't touch an item someone else holds without asking in the PR or chat.
- **Branches + PRs:** `<owner>/<ID>-slug`. No direct pushes to `main` once branch protection is on (§15). Small PRs (< ~400 lines changed where possible).
- **Contracts change first:** a change to `packages/contracts` gets its own PR, bumps `CONTRACTS_VERSION`, and is noted in the run log. Then the code.
- **Tests are part of done.** `pnpm check` green. Python: `pytest`.
- **Decisions:** anything a newcomer would ask "why?" about goes in [docs/architecture/decisions.md](docs/architecture/decisions.md) as a dated entry.
- **Honesty:** report what you verified and how. Fixtures are labelled. Never fabricate evidence, numbers or integrations.
- **Agents:** read [AGENTS.md](AGENTS.md). Claude also reads [CLAUDE.md](CLAUDE.md) (which only points back here).

---

## 13. Environment, accounts, credentials

Copy `.env.example` → `.env` (never commit `.env`). The API reads:

| Variable | Needed for | Who gets it |
|---|---|---|
| `SCOUT_MODE` | `replay` (default) or `live` | |
| `TREG_TOKEN` | live research | Charan: treg.to account (GitHub sign-in), `$1` free credit to start |
| `TREG_BASE_URL`, `TREG_*_ENDPOINT` | overrides if the catalogue changes | |
| `DATABASE_URL` | Supabase Postgres (pooled URI). Unset → local PGlite in `.data/` | Charan: Supabase project |
| `SCOUT_API_KEY` | optional shared secret until Supabase Auth | generate locally |
| `ALLOWED_ORIGINS` | CORS for the web app's URL | |
| `COMPOSIO_API_KEY`, `COMPOSIO_USER_ID` | Google Docs export | Charan: Composio account, link Google |
| `BUDGET_MAX_CALLS`, `BUDGET_MAX_COST_MICRO_USD` | per-run limits | |
| `VITE_SCOUT_API` (web) | API base URL when not same-origin | |

Accounts: GitHub (done), Treg, Supabase, Composio, Vercel, an API host, optionally Wispr developer platform (approval). Never paste keys into chat, issues, or fixtures.

---

## 14. Deployment

1. **Database:** Supabase project → run `supabase/migrations/0001_core.sql` (SQL editor) → later `0002_supabase_rls.sql`.
2. **API:** any long-running Node 20+ host. Command `pnpm install && pnpm --filter @scout/api start`. Env from §13. Health check `/v1/health`. (Vercel serverless is a poor fit: runs execute after the response and SSE needs a live connection.)
3. **Web:** Vercel, root `apps/web`, build `pnpm --filter @scout/web build`, output `apps/web/dist`, env `VITE_SCOUT_API=<api url>`. Add a rewrite of `/app` → `/index.html`.
4. **Media worker:** runs locally or in Colab on authorised files; commit fingerprint JSON, never the media.
Check each host's current free tier before choosing; record the choice in docs/architecture/decisions.md.

---

## 15. Open decisions and owner actions

- [x] **Invite `harshsinha-12`** as a collaborator: done (write access, checked 5 Dec).
- [ ] **Branch protection for `main`** (the proxy blocked the API, so set it by hand): Settings → Branches → Add rule `main` → require a pull request (1 approval, code owners, dismiss stale approvals) → require status checks `node`, `python`, `rules`, `dependencies` (strict) → block force pushes and deletion. Leave "Do not allow bypassing" off so you can merge your own PRs as admin until Harsh can review.
- [ ] Enable **Dependency graph** (Settings → Code security → Dependency graph). The `pr-hygiene / dependencies` check fails until it is on; it is deliberately left blocking.
- [ ] Add repo secret `ANTHROPIC_API_KEY` to switch on the automated PR review (`claude-review` workflow).
- [x] Review and merge PR for `claude/WEB-06-landing-v2`: merged in #2 (29 Nov).
- [ ] Confirm module ownership in §5.
- [x] Treg account + token (PROV-01): live on the hosted site (LIVE-01).
- [x] Supabase project (DB-01); API host choice (DEP-02): Supabase Postgres and Vercel, see §1.
- [ ] Decide whether to apply for Wispr's developer API (PROV-05).
- [ ] Confirm Round 2 requirements on the dashboard (format, video length, repo visibility).

---

## 16. Run log
- 2026-12-13 · STREET-PIC (Claude, Opus 5.5): owner said "Your street, in pictures" was not readable at a glance, its alignment was off, the reviews section "looks like AI slop" and Google reviews gave no idea of the data; asked for Who is around you and Google reviews side by side. Seen on live (Ajanta Sweets, Civil Lines, Bareilly) at 1440: the plot spanned two rows leaving an empty block under it; the review bars used a square-root scale, so 2,869 against 189 looked about four to one; the star strip was a separate card of unlabeled dots; the customers card set each phrase in a 2xl serif with tally strokes, dropped the empty praise column, and listed Swiggy banner text ("ITEMS AT", "OFF UPTO") as items. Now: the plot (stray listings pinned to the edge with their distance, a key, tap a dot to name it; ported from the unmerged `claude/weekly-move-polish`) and one "Google reviews and stars" ranking sit side by side with aligned tops; each card opens with a sentence of what it found ("You have the most reviews nearby, 15× the next shop. Your 4.3 stars beat the usual 4.1 here."); bars are to scale; stars from fewer than 10 reviews are faded. Customers: Praised and Complaints always both shown (an honest line when one is empty), each theme with a bar for its share of the reviews read, "4 of 14", and one line from a review; neutral themes go to one "Also mentioned" line; promo banners are filtered from listed items. The star strip card is gone; the walk-through and Ask Scout point at the ranking and say the stars there. Verified: the live report's stream captured once and replayed into the local build, screenshots at 1440 and 390 inspected, typecheck, 1,389 tests, build, taste-lint 0 new. Adversarial walk on live before the change: 288 findings (1440 report 63, 390 report 103), none inside the street cards; almost all are the sticky nav over content in full-page shots and zero-size source links in the move card (`a` under `.move-source`, `.move-actions`). Not fixed here; follow-up. After-count not taken on live: this branch is not deployed.
- 2026-12-13 · RES-TABS (Claude, Opus 5.5): owner said the results' "Comparable ads" and "Customer research" area "feels very messy" and asked for the sources' logos. Seen live on the demo workspace (Ajanta Sweets) at 1440 and 390 px: an empty "Comparable ads" column took half the width beside 12 posts, column titles were set as large as the page title with "Searched" in tiny mono at the far edge, every row repeated "Customer said" under a "Customer research" heading, and the source was bare text ("reddit.com"). Now the findings are one surface card (`app/ResearchFindings.tsx`, `styles/research-findings.css`) with a tab per kind of search: the sources' marks, the name and a count; the first tab with findings opens first; arrow keys, Home and End move between tabs. The panel says what happened ("Searched · from Reddit and YouTube · 13 found") and lists findings as rows split by dashed rules, each led by its source's mark, name and place ("Reddit · r/jaipur", "Meta Ad Library · Instagram"); the claim chip shows only when it differs from the tab ("Inferred" among ads). The inspector's Source row carries the mark too. `landing/sources.ts` learns Google Trends (Google's mark, named "Google Trends"), Quora, X and shops (a drawn bag with the shop's own name, since Simple Icons has no Amazon or Flipkart mark). Verified: typecheck, 1375 tests pass, taste-lint 0 new findings, screenshots at 1440/390 of the live demo data and of injected rows of every source kind (in-browser only, never shipped). Session-start audit (`ui-audit.py` against the live site, Playwright in a scratch venv with the system Chrome): 291 findings, nearly all on `/` and the lookup report, untouched here; a probe of the demo research view counts the same before and after (live 11/9, branch 11/12 at 1440/390), all from the fixed Profile → Research → Storyboard bar passing over rows while scrolling and the closed Export menu's hidden buttons, none from the findings card. Follow-up: those two pre-existing kinds of finding on the research view.
- 2026-12-13 · AUTH-PICK (Claude, Opus 5.5): owner: after signing in once, "Continue with Google" signed straight back in without asking which account. Cause: production signs in through Supabase (the live `/v1/auth/google` redirects to the project's `/auth/v1/authorize`), and that URL carried no `prompt`, so Google reused the account it remembered; only Scout's own Google client path asked `prompt=select_account`. Now the Supabase path asks for it too. Checked against the project's Supabase authorize endpoint with a dummy PKCE challenge: it forwards `prompt=select_account` to `accounts.google.com`. Tests assert it on both paths; typecheck, lint and the API suite (380) pass. Not verified: a real sign-in click after deploy.
- 2026-12-13 · REEL-LANG (Claude, Opus 5.5), contracts 0.26.0: owner's two recordings of the storyboard page read "5 shots · 26 s · English" with English lines and an English video, after asking in Hindi. Cause: "Create storyboard" auto-wrote with the account's language (sign-up defaults to English), and in a live call the request Scout's voice model passes to `start_research` is its own English words, so even the revision's `said` could not tell. Now: `InstructionInput.lang` carries the language the owner spoke (the call sends the language of the owner's own caption; typed words are read by the server), kept as `said.lang` on every revision; `ownerLanguage` (`packages/creative/src/language.ts`) reads Devanagari or Roman Hinglish as Hindi; `StoryboardInput.language` no longer defaults to English, and with none given `buildStoryboard` uses `requestLanguage(view)` (the revision's own words, else the nearest ancestor's, so a restore keeps it). The storyboard page auto-writes in that language and its language picker starts on it; the render already voices `board.language`, so the reel follows. Checks: typecheck and lint clean; vitest 1360 passed (the 2 Node-22 render-poll tests fail on this Node 20 machine as before); `e2e-voice.py` 25/25; local replay build in Chrome: "Kesar kaju katli ke ads" and "सनस्क्रीन के ads दिखाओ" each gave "4 shots · 20 s · Hindi" with Devanagari lines, an English ask stayed English. Not verified: a live voice call end to end (needs the OpenAI key and a real mic); that path is the caption-language line in `Workspace.tsx` plus the API test for `lang`. Review fix (Codex P2): a button restore is committed with the revision it was restored from as its parent, so restoring a Hindi revision 1 from an English revision 2 picked English; the view's history rows now carry `restoredFrom` (0.26.0) and `requestLanguage` follows a restore's target, tested on Rewind's real shape through the API (fails on the old code).
- 2026-12-13 · SHARE-LINK (Claude, Sonnet 5.5; Harsh's screen recording of the setup form): a Google app Share link (`share.google/…`) pasted into the Google Maps box jumped to the website box, because it was not a known Maps link. The Maps box now keeps whatever is pasted there; only a recognised Maps link still moves out of the website box. `share.google` counts as a listing link, and `resolveMapsShortLink` follows it (only Google is fetched): a shared business becomes a Maps search by its name, a shared web page is read as a website, and anything else (including search shares that carry no business name) gets a plain error. A name-only match has the same branch ambiguity as a desktop `?q=` link. Verified: typecheck, lint, 1367 tests, public share links through the resolver, and pasting on the local form at 1440 and 390 px with a stubbed session. Not verified: the owner's own link (unreadable in the recording) and a full paid profile build from a share link. Live site before this change: live-check 12/14 (a nonsense lookup `fetch failed`, voice round trip 14 s against 9 s); ui-audit 278 findings on `/`, `/how` and the report, none on the setup screens, not triaged.
- 2026-12-13 · RES-UI (Claude, Opus 5.5): owner's screen recording of the live results page said it "looks shit and even the text box is shit" and asked for the UI of the other screens, especially the one before (Profile). Seen in the recording: a two-line title, a "Next step" eyebrow, loose "I heard / Searching for / Receipt" lines, a floating "Change your mind out loud, or type it" box covering the findings and suggestions as underlined links. Now: `research-page.css` (scoped under `.rp`) lays the page out like Profile, with the title over two columns in the 1120 px column; the findings on the left as white cards with the claim type as a chip on top; on the right the next-step card (the "Next step" eyebrow is gone), the ask box moved into a "Change this research" card (tall paper text box with an ink focus ring, 44 px mic, "Options" as a text link, a quiet send so "Create storyboard" stays the one primary, suggestions as chips) and "What Scout searched" as dashed rows: you said, searched for (chips), this revision, receipt. Before a research the ask box is unchanged under Scout. On phones the column folds: title, next step, change card, findings, what was searched. Checks: typecheck and lint clean; vitest 1348 passed, the 2 render-poll tests that need Node 22 fail on this Node 20 machine as before; `e2e-voice.py` 25/25 against a local replay build; taste-lint 0 new; screenshots at 1440/390 after a research and a revision show overflow 0 and no console errors. ui-audit was run locally (no new site deployed yet) and its counts match the baseline: the landing/how overlaps, the bird's bob flagged dead, the Profile step-bar overlaps and the report crash from a keyless local lookup. It does not reach the results page, so the same checker was run there after a revision: no offscreen controls and no errors; what it flags is content passing under the fixed bottom step bar while scrolling (the same as Profile) and two export buttons inside a closed `<details>`.
- 2026-12-13 · VOICE-RT (Claude, Opus 5.5): Harsh's screen recording of Talk to Scout: he asked for a Diwali reel like Cadbury's, Scout asked "रिसर्च शुरू करूँ?", he said "हाँ research शुरू करो" and Scout asked again, several times, with ~9 s of "Getting ready…" and "Waiting for the microphone…" between turns. Cause of the loop: the full-clip transcription (language auto-detect) wrote his yes in Gujarati script ("હા, research શરૂ કરો."), so the yes word list never matched. Cause of the slowness: client turn-taking (silence timer, clip upload, TTS, reopening the mic), not the models (Sarvam STT ~0.2 s, TTS ~0.9 s measured). His direction: remove it and use one multilingual model that understands and runs the research, like the voice agent on his portfolio. Now the research screen's voice is one OpenAI Realtime call over WebRTC: `apps/api/src/ai/realtime.ts` mints a 120 s key (`POST /v1/ai/realtime`, rate-limited, briefed with the shop profile and the research on screen; capabilities report `realtime: on/off`), and the session carries semantic turn-taking with interruption, a caption hint (Hindi in Devanagari, English in English letters) and three tools: `start_research`, `change_research`, `end_conversation`. `apps/web/src/lib/realtime.ts` dials the call, meters the mic and Scout's voice into the bird, and `realtime-call.ts` (no browser APIs, tested) runs the tools through the same request path as the ask box, waits up to 8 s for a quick research to finish (a longer one gets a "started" line, then its result as a message), hands back `researchFacts` (the same plain summary the spoken read-out used, built from counts, whether the storyboard button is on screen, the replay label; no insight, ad or post text, because provider content stays out of the tool-calling model, per review) with `say_in` from the owner's last caption, and ends the call once the result has played, landing on the research with the card focused. "I heard" shows the owner's own sentence. Removed: `voice-confirm.ts` and its test, the readback and "Yes, start research", the mic-reopen conversation loop and "Keep talking", the small-talk quick replies on this screen, the session branch of the spoken summary, the SCOUT-005 e2e section and `scripts/e2e-voice-continuous.py` (already broken). The ask-box mic is plain dictation in the picked language (no auto-detect). With no live voice on the server, Talk to Scout opens the chat box. Verified: typecheck, lint, 1345 tests (the 2 render-poll failures are the known Node 20 gap); taste-lint 0; live calls against a local API with the real OpenAI key and replay research, Chrome's fake mic playing Sarvam-spoken audio: the Hindi request was captioned correctly, Scout said "ठीक है, देखती हूँ" 0.6 to 1.0 s after the owner stopped, called `start_research` once with English search words, said the result in Hindi with the sample-data label and the storyboard pointer, and closed on `/app` with the card focused (1440 and 390 px, no console errors); an English small-talk call was answered in English and hung up after "Bye, all the best!". Prompt fixes from those runs: English replies to English (the start language is now only a fallback), English captions in English letters, no narrating tools, results in `say_in`. Not verified: a human voice on a real mic, live research mode (replay only), production (needs `OPENAI_API_KEY` on the API host; capabilities says `realtime: off` without it, and the button then opens the chat box). The setup, profile and onboarding mics still use the old recorder (scope: research screen first). Voice: OpenAI offers no Indian voice (the model accepts alloy, ash, ballad, coral, echo, sage, shimmer, verse, marin, cedar), so Scout keeps `marin` and the instructions ask for a North Indian accent (Hindi as spoken in Delhi or Lucknow, English with an Indian accent and rhythm); samples of marin, coral, shimmer and sage with that direction were recorded through the realtime API for Harsh to compare. UI walk (`ui-audit.py`, local keyless replay build of this branch, stock script): 146 flags, about the 145 the stock script gave on the last run (most are content scrolled under the floating nav on `/` and `/how`); the research screen's only flag is the "Tap me and speak" bubble, which bobs on a loop so the scripted click never sees it settle (pre-existing; the bird itself is the button).
- 2026-12-13 · RES-BIZ + VOICE-LAND (Claude, Opus 5.5): Harsh asked by voice for "Cadbury की ad reels ads and रक्षाबंधन और दिवाली पर family और girlfriend को gifts देना"; Scout said "संशोधन 1 तैयार। इस बार कुछ नहीं मिला।" Why nothing: the intent model got no business, so it took "cadbury की ad reels" as the category, put the Hindi sentence in topics and asked for comparable ads only; one ad-library search in Hindi came back empty ("1 of 4 searches"). Fix: the API passes the owner's latest profile (name, category, offerings, city) into every compile (`businessCtx` in `app.ts`, `intentInput` for all intent providers); the prompt says another brand's ad is not the subject and search words are plain English; the rules and the model guard map an occasion to English topics ("Diwali gifting", "Raksha Bandhan gifting"), replace a Devanagari category with the shop's, drop Devanagari topics and ask for all three searches when a reel is asked for. Landing: the voice session no longer opens the storyboard by itself. After the summary it closes on the research page and brings a new card into view (`ResearchNext.tsx`, under the title): "Turn this research into a reel", what it is built from ("6 comparable ads, 4 customer posts and 3 search trends") and the page's only primary button, "Create storyboard", which opens the storyboard already writing. The header's "Continue to storyboard" is gone (one primary per view). With nothing found the card says so, suggests asking again with what the shop sells (a quiet "Ask again" link that focuses the box) and still offers a storyboard from the profile. Spoken: revision 1 is "रिसर्च तैयार है" / "Your research is ready", nothing found says what to try, and the summary ends by pointing at the button. DESIGN.md Research rule updated to match. Verified: typecheck, lint, check:health, 1336 tests (2 render-poll failures are the known Node 20 `Promise.withResolvers` gap; CI runs Node 22); `scripts/e2e-voice.py` 44/44 in replay; a voice landing check at 1440 and 390 (20/20: plain summary with the offer, stays on /app, card on screen, one primary button, Create storyboard opens the storyboard writing, no console errors) and screenshots of the found and nothing-found cards; taste-lint 0 new; css-audit unchanged (no new colour, size or radius literals). Not verified: the live intent model with a real profile (no OpenRouter, OpenAI or Sarvam key on this machine); worth repeating Harsh's sentence on the deployed site. `scripts/e2e-voice-continuous.py` stops before the changed steps because it still waits for `.scout-voice-orb`, which the bird replaced in 2e34dc1 (pre-existing); its storyboard steps were updated but not run. The adversarial UI walk was not run this session. Review follow-up (Codex P2): "find more like this ad" or "make a reel like this" with nothing captured still asks which ad, even with a profile; the shop fallback skips an unseen reference, and a model may word that question but not replace it with a search (tested with and without a model).
- 2026-12-13 · REEL-05 (Claude, Opus 5.5): GPT-6.2 (`gpt-6.2-sol`, high reasoning, whenever `OPENAI_API_KEY` is set) already wrote the storyboard while looking at the owner's photos, but the per-shot image and video prompts it wrote saw one line: the shot's `visual` (plus the neighbours' visuals for video). It never saw the script, the spoken lines, the business, the casting direction, the owner's photos or the stills already made; only the image and video models got pictures. Now `writeShot` takes a `ShotContext` (`apps/api/src/shot-context.ts` builds it from the board and the latest profile): the whole reel (title, idea, every shot's visual, line, on-screen text and seconds), the business and `direction()`, and labelled pictures. The image route loads the owner's photos and the earlier stills first, so the writer sees the same pictures as the image model (Gemini Nano Banana or Voyager). The video route shows the writer this shot's still (the clip's first frame, `detail: high`), the next shot's still and the owner's photos; the clip model still gets the opening still, the owner's photos and one prompt for one shot (not the whole script, which would invite text or a montage). At most six owner photos go to the writer; its timeout is 60 s (image) and up to 60 s per clip (video), within the 300 s function limit. Without a key nothing changes (the template prompts and the visual line are used as before). Review follow-up: the writer names a photographed product plainly and never redescribes its colours, shape, packaging or count (craft.ts rule; the model gets the real photos); the still lease is 180 s so it outlasts the 60 s prompt plus the 75 s image call (tested); the business brief is the storyboard's own profile, or none when the latest profile is a different business. Verified: typecheck, lint, 458 API and creative tests (new: the request carries the brief and labelled pictures with the opening still at high detail and owner photos capped at six; the image route gives the writer the script, business, direction, owner photo and earlier still, and the image model the same pictures; the video writer gets the opening and next stills). Not verified: a live GPT-6.2 call with pictures or a live reel (no OpenAI or Gemini key on this machine); worth one paid storyboard-to-reel run on the deployed site.
- 2026-12-13 · VOICE-CONFIRM (Claude, Opus 5.5): from an owner's screen recording of Talk to Scout (picker on English, request spoken in Hinglish), Scout read the whole sentence back, asked "Shall I start the research?" in English, and answered "Start the research." with the same question forever. Causes: (1) the go-ahead was an anchored one-word whitelist, so "Start the research." counted as a new request and was read back again; (2) replies used the picker's language, and the recorder told Sarvam Saaras the picker's language too; (3) every voice start opened the Wispr Flow app through its `wispr-flow://` link. Now `apps/web/src/lib/voice-confirm.ts` reads yes, no, unclear or new in English, Hinglish and Devanagari (complete go-ahead/rejection phrases rather than keyword substrings, so requests/corrections like "Please research Ajanta Sweets in Jaipur" or "Yes but use Mumbai instead" route as `new`; the tail of Scout's own question leaking from a speaker is ignored); unclear words ask once more, small talk still withdraws. Scout no longer reads the sentence aloud: it says "Got it. Shall I start the research?" (or "समझ गई। रिसर्च शुरू करूँ?") and shows "I heard: …" on screen. The recorder sends `lang=auto` (Saaras detects; the detected language and the words decide the reply language, and a new request moves the picker), while a short English "Start the research" approving a Hindi request keeps Scout in Hindi. Replies read the language through a ref so a switch in the same tick applies. Wispr Flow is never opened: the bridge (`lib/wispr.ts`, its test, the stage switch, the hidden inbox and their CSS) is deleted; the passive "dictate with Wispr Flow" typing hint stays. Verified: unit tests (`voice-confirm.test.ts`), `scripts/e2e-voice.py` 44/44 in local replay (new checks: "Start the research.", unclear then "haan shuru karo", "nahi, ruko", Hinglish request asked in Hindi and kept in Hindi after an English yes, no outside app link; the clarify check now waits for the whole spoken reply instead of its first sentence); screenshots of the confirm state at 1440 and 390 px with no overflow or console errors; taste-lint 0. Not verified: live Sarvam transcription with `auto` (local API ran with AI off; `scripts/e2e-ai-voice.py` needs a key and spends credits). `scripts/e2e-voice-continuous.py` fails on main too: it waits for `.scout-voice-orb`, which the voice stage no longer renders.
- 2026-12-13 · UI-FEEDBACK (Claude, Sonnet 5.5; Harsh's screen recording of the live site): `/` and `/how` share one navbar (now with a small icon on each tab) and one footer (`landing/SiteChrome.tsx`). The two collapsed panels at the bottom are gone: "How it works" is a section before "Who it's for", framed like the hero panel and closing (page column, rounded, same dotted rani and glow), its camera now measures the stage instead of the window; the "Nine tabs" panel is removed and its point is one line on the "9 tabs" card. FAQ, "Built with" and the Inside Scout link share one card on the landing page (FAQ and the strip stay on `/how` too). The `/how` pipeline diagram picks columns from its own width: it clipped text at 1280 and 1440 px. Verified on a local replay build: `pnpm test` 1309/1309, lint, typecheck, taste-lint, `check:health`, `e2e-vercel.py`, `e2e-typed-lookup.py`, the three landing checks, screenshots at 1440 and 390 px, first-screen layout shift unchanged (0.0011 / 0.0021). UI walk: live baseline 226 flags; local 74 before and 145 after with the stock script, which counts anything scrolled under the floating nav. A temporary copy that skips that and closed disclosures gives 21 on main and 25 here (3 phone story cards in a swipe row, 2 footer badge links `/` already had). `live-check.mjs` 10/14 on production before this change: the street-address, two Maps-link and nonsense lookups returned 502. **Not verified:** `e2e-voice.py` (left to CI), a real phone, production.
- 2026-12-13 · TREND-01 provider (Claude, Opus 5.5): `search_trends` asks Google Trends (Treg `serpapi.x.google-trends`, `RELATED_QUERIES`) for the category word alone, country-wide (`geo` = market), over `today 3-m`. `normaliseTrends` turns up to six rising and four most-searched queries into observation cards ("Rising search in India: …", snippet quoting Google's number, link to the same Trends chart). It drops job searches, sentence-long queries, excluded terms and the seed, tags known brands (`knownBrandIn`), and leaves brands out of the most-searched list. The rules and the Sarvam prompt run it by default, and also when someone asks about trends, what people search for, "log kya dhoond rahe" or demand; an ask for prices alone stays prices alone. The workspace board gets a Search trends column (grouping no longer throws on an unknown kind). The storyboard input keeps up to six trend cards among its 24, and the prompt treats them as quotable demand without naming their brands. Replay fixtures: captured sunscreen gets one real capture (call 01a26ba16ac77493b86eb2cd31f3c73a, $0.015; its rising list is all brands, its most-searched list has the buyers' words); the synthetic sunscreen and café fixtures get invented trends, labelled. Verified: typecheck, lint, the full suite (1311 pass; 2 local Node-20-only failures in the untouched `render-poll.test.ts`), new `trends.test.ts` (10) and a storyboard test, and a local replay run whose screenshots at 1440 and 390 px show the column with 8 cards and no console errors. **Not verified:** no live run through `TregProvider` (no token on this machine; the same request went through Treg's relay by hand), and no live storyboard written from trend cards. Live cost per default investigation rises by about $0.015 (the daily cap still applies). The `/how` architecture board still lists three sources; adding Google Trends there is a layout change for later.
- 2026-12-13 · Setup photos overflow (Claude, Opus 5.5): from an owner's screen recording of /app/onboarding (a sweet shop with 8+ photos, ~1512 px window), the photo card, the step bar and Next ran about 115 px under the "What Scout knows" panel, hiding its labels and step 3. Cause: `.su-main` is a grid with an implicit `auto` column, which grows to its widest child's minimum, and the photo grid's `auto-fill` (capped at 860 px) asks for seven 104 px tiles (800 px) when measured. Fix: `grid-template-columns: minmax(0, 1fr)` on `.su-main`. Verified locally in replay with 8 uploaded photos: the card goes from 866 px to the column's 748 px, the grid wraps to 5 columns, nothing is wider than the column or the page at 1440, 1512 and 390 px, and Next still moves to the call step; screenshots checked. The recording also showed a Next click that seemed not to advance; Next advanced in every local run (with and without the overflow), so that is not reproduced.
- 2026-12-13 · TREND-01 contract (Claude, Opus 5.5): contracts 0.25.0 adds `search_trends` to `TaskKind` (label "Search trends"). Inert on its own: every per-kind table gets an entry (24 h response cache; reruns on market, category, topics or exclude; live reservation 25,000 micro-USD against SerpApi's 15,000; export label "Search trend"; endpoint `serpapi.x.google-trends`, overridable by `TREG_TRENDS_ENDPOINT`), and the live and replay providers refuse the kind until the provider PR lands. No compiler path requests it yet. Verified: typecheck, lint and the contracts, research, rewind, exports and API tests.
- 2026-12-12 · ChatGPT · Reviewer README and Ashwin voice comparison (docs only): shortened the public entry point, preserved root paths and linked detailed runbooks; checked README relative link targets against the baseline Git tree. Source-only audio comparison; no runtime tests, paid calls, deployment or code changes. Voice follow-up coordinates with VF-AUDIT; no implementation claimed.
- 2026-12-12 · STORY-05 (Claude, Opus 5.5): a reel downloaded from Scout (a sweet shop, 28 s) opened on the open box while its hook said "guess before you open", never showed the shop or named a product, and jumped between disconnected clips. Cause of the first: `shotPrompt` put `pickHook`'s generic "show the result first" first-frame rule on shot 1, overriding the storyboard's hook. Now the craft asks for 4 to 6 shots (each after the hook a 4 to 8 s take written "starts on ..., ends on ..."), the order hook, real product by shot 2, the shop named, proof, offer only from data, sign-off with name and area; a hook performed by a person mid-feeling and drawn from research demand (what buyers search, ask, compare or doubt); photographed products named, not re-described. Every clip prompt and the prompt writer get the previous scene's end and the next scene's start (`sceneLink`) and ask for handheld phone footage at real speed (`MOTION_REALISM`); the closing band always carries the business name (`withBusinessName`). New `flow` and `brand` checks. Verified: creative 97 and render/storyboard API tests pass, full suite 1284 pass with 2 failures in `apps/web/test/render-poll.test.ts` caused by local Node 20 lacking `Promise.withResolvers` (CI uses 22; the file is untouched), typecheck, lint and build clean. **Not verified:** no live writer, image or video call (no keys cleared for this session), so hook delivery, clip continuity and real-photo fidelity are untested on real output. Search-trend data is TREND-01. The duplicated caption bands in the downloaded reel (top band and bottom subtitle saying nearly the same) are not changed here.
- 2026-12-12 · Codex verified #288 at 9ccdc80. Restoring the signed-in mic name “Start voice research” resolves the failure at scripts/e2e-vercel.py line 59 on #286 and #287. Combined local replay with both patches passed e2e-vercel.py and e2e-typed-lookup.py at 390 and 1440, contract 0.24.0. Fixture auth, no live audio.
- 2026-12-12 · Remove extra voice options (Antigravity): removed the comparison presets (`kavya_hi`, `ritu_influencer`, `simran_influencer`, `ishita_expressive`, `simran_companion`, `simran_enhi`, `ritu_kids`, `chhavi_kids`, `nupur_en_kids`, `shubh_enhi`, `v3_simran`), `Voice model` dropdown, and `Test voice` UI control across `apps/api/src/ai/` (`types.ts`, `routes.ts`, `sarvam.ts`, `gateway.ts`) and `apps/web/src/` (`lib/api.ts`, `lib/voice-text.ts`, `lib/voice.ts`, `app/ResearchVoiceStage.tsx`, `app/Workspace.tsx`, `styles/app.css`), keeping Kavya's warm influencer profile (`kavya_hi_conversational`) as Scout's sole conversational `"scout"` voice alongside `"narrator"` (`bulbul:v3`). Updated unit tests (`ai.test.ts`, `voice.test.ts`, `voice-device.test.ts`) and docs (`docs/direction.md`, `docs/voice/voice-and-integrations.md`).
- 2026-12-12 · Warm influencer voice tuning (Antigravity): refined `kavya_hi` / `scout` (`kavya_hi_conversational`) to a warmer, persuasive creator profile (`loudness: 1.1`, `speech_sample_rate: 24000`, `enable_preprocessing: true`; `hi-IN`: `pitch: 0.05, pace: 1.0, temperature: 0.82`; `en-IN`: `pitch: 0.04, pace: 0.98, temperature: 0.78`), added `ritu_influencer` (`ritu_hi_social_lively`) and `simran_influencer` (`simran_hi_social_energetic`) to the dropdown, and updated `voiceSampleText`. Verified live against Sarvam `bulbul:v4-flash`, plus `pnpm lint`, `pnpm typecheck`, `check-unused-web-exports.mjs`, `vitest run` (5 suites), and `pnpm build`.
- 2026-12-12 · Expressive conversational voice presets (Antigravity): added `ishita_expressive` (`ishita_enhi_customer_expressive`) and `simran_companion` (`simran_enhi_companion`) on `bulbul:v4-flash` (brisk conversational cadence, 24 kHz, `enable_preprocessing: true`) to `AI_VOICE_IDS` and the UI dropdown so the user can compare them directly against `kavya_hi` (`kavya_hi_conversational`).
- 2026-12-12 · Mobile responsiveness pass (Antigravity): centered and stacked the Build for Bharat badge (`.madefor`) cleanly on mobile (`<= 560px`) without splitting `Scaler × Wispr Flow` or distorting pill padding, centered `.foot-base`, unwrapped `.hero h1 span` on narrow phones, added `overflow-x: auto` to `.move-street`, stacked `.ha-help` below `600px`, `.welcome-form` below `480px`, `.biz-head` below `520px`, `.bp-prev-card dl div` below `560px`, tightened `.sc-bars` + `.call-me-row` below `480px`, `.onb-role` below `480px`, and guarded `.board` / `.sc-web ul` grid tracks with `min(100%, ...)`. Verified: `taste-lint --ratchet HEAD`, `pnpm lint`, `pnpm typecheck`, and `pnpm build` clean. Not verified visually in a headless browser (`playwright`/Chromium absent in CLI).
- 2026-12-12 · Kavya birdish voice finalized (Antigravity): set `kavya_hi_conversational` (`kavya_hi` / `scout`) as Scout's final default voice with a birdish lift (`loudness: 1.05`, `speech_sample_rate: 24000`, `enable_preprocessing: true`; `hi-IN`: `pitch: 0.18, pace: 1.08, temperature: 0.72`; `en-IN`: `pitch: 0.14, pace: 1.03, temperature: 0.65`), updated `DEFAULT_VOICE_MODEL` to `kavya_hi`, added mobile-responsive `.voice-model-select` styles, and added a gentle `chirp` cue on `Test voice`. Verified live against Sarvam `bulbul:v4-flash` in `hi-IN` (88,704 bytes) and `en-IN` (97,920 bytes), plus `taste-lint`, `pnpm lint`, `pnpm typecheck`, `check-unused-web-exports.mjs`, `vitest run` (5 suites), and `pnpm build`.
- 2026-12-12 · Voice model switcher (Antigravity): expanded `/v1/ai/speak` (`AI_VOICE_IDS` in `apps/api/src/ai/types.ts`, `sarvam.ts`, `routes.ts`, `gateway.ts`) and added a Voice model dropdown + Test voice button in `ResearchVoiceStage.tsx` and `Workspace.tsx` (`voice-text.ts`, `voice.ts`, `api.ts`, `app.css`), recommending `simran_enhi` (`bulbul:v4-flash` `simran_enhi_customer`) for Hinglish shopkeeper conversations alongside `scout` (`ritu_hi_kids`), `chhavi_kids`, `nupur_en_kids`, `kavya_hi`, `shubh_enhi`, `v3_simran`, and `narrator`. Added unit tests in `apps/api/test/ai.test.ts`, `apps/web/test/voice.test.ts`, and `apps/web/src/lib/voice-device.test.ts`. Verified: `pnpm install`, `pnpm lint`, `pnpm typecheck`, `node scripts/check-unused-web-exports.mjs`, `node scripts/taste-lint.mjs --ratchet HEAD ...`, and `vitest run` on all 5 AI/voice suites (55/55 passed). Not verified: live Sarvam API playback (requires `SARVAM_API_KEY` or `SCOUT_AI_GATEWAY_URL`) and visual screenshots.
- 2026-12-12 · VF-VOICE / review follow-up (Vorflux): independent review found no blocking source bug, but found a duplicate-approval browser assertion that could not fail and missing replacement-turn coverage. The regression script now requires an active new recognition turn, checks replacement speech with Hindi approval and checks small talk. An approval word with no pending readback no longer starts research; answers to a current clarification remain valid. Verified: 43 focused tests, root/web typecheck and taste-lint pass; browser execution remains pending. GitHub reports cursor[bot] merged initial PR273 during review, not this session. This follow-up stays draft; no production sync or deployment.
- 2026-12-12 · VF-VOICE (Vorflux): pending, cancelled and failed research no longer says ready or reads an unfinished insight. Voice approvals belong to the session and readback; exit, edits, replacement speech and submit revoke them. Recorder cleanup aborts rolling captions before stopping the recorder. A synthetic Chrome reproduction on canonical submitted the discarded request after Type instead and a later ok; the request was intercepted. The combined development tree passed 145 files / 1242 tests, lint, typecheck and taste-lint. This independent voice branch excludes the separate call-admission fix (https://github.com/charan-rathore/scout/pull/272). Browser verification of these fixes and independent review remain pending. No provider calls, production writes, merge or deployment.
- 2026-12-12 · VF-AUDIT / admission review (Vorflux): independent review found no blocking race but requested privacy and database-wait mitigations. Admission now stores domain-separated HMAC identifiers keyed with the existing server Bolna key, not guessable plain hashes. Transactions bound lock and statement waits; rejected requests do no cleanup writes. Added key-rotation/daily-cap and mandatory lock-order tests. Verified: 21 focused tests, root/web typecheck and lint pass. PGlite serializes transactions; the tests assert lock ordering but do not establish live multi-connection Postgres behavior. Identifier cleanup is opportunistic, not a guaranteed two-day expiry. No provider call or production change.
- 2026-12-12 · VF-AUDIT / call admission (Vorflux): ten concurrent synthetic move-call requests bypassed a daily cap of one on canonical a4f01a7. Admission now reserves before dispatch in the existing private SQL usage table, with exact sliding number/IP windows and a shared UTC daily attempt cap. Database failure stops dispatch; uncertain provider failures keep their reservation. No new infrastructure or contract. Verified: 19 focused tests pass, root typecheck and lint pass; the same ten-request fake-dialer reproduction now returns one 201 and nine 429s, with one fake call. **Not verified:** live Postgres concurrency, Bolna calls, recipient ownership and production behavior. Hosted health reported moveCall off; no flags, merge or deployment changed. The broader audit remains in progress.
- 2026-12-12 · STORY-04 contract (Claude, Sonnet 5.5; written by scout-20, merged by scout-18): contracts 0.24.0 adds optional `Storyboard.hookOptions` and `otherIdeas`, and `HookChoice` for swapping the opening. Storyboards saved earlier still parse. Renumbered from 0.23.0, which `main` had taken for `WeeklyMoveInput.ownerSays`.
- 2026-12-12 · REEL-04 (Claude, Sonnet 5.5): shots no longer hard-cut. Each scene opens by dissolving, or sliding into product and offer shots, from ten still-moving frames of the previous one, inside its own length, so frame counts, beat cuts, captions and voice-over are unchanged. Stills push in or pull back; clip prompts ask for continuous motion; the storyboard preview does the same and stays still under reduced motion. Verified with real ffmpeg: a new test samples the pixels of a join, frames of two joins were inspected, and a 28 s seven-shot reel took 12.8 s to render on an M-series laptop against 10.1 s before. Preview checked at 1440 and 390 px. **Not verified:** real pictures or AI clips, and render time on Vercel's slower CPU.
- 2026-12-12 · STORY-03 (Claude, Sonnet 5.5): storyboards pick one story format, keep a hook open to the end, hook again mid-reel, give the viewer something to pick or guess, and end on a real question (an `engage` check flags like/share/tag bait). With no idea from the owner the writer invents one and it is saved as `idea`; the brief box no longer prefills the research question. The writer now sees the business's reference photos, and each still gets the first and previous frames so people and place carry across. Writer limits raised to 16,000 output tokens and 100 s. No contract change. Verified with stubbed providers: new tests for the concept, photos, frames and check; see the PR for the full run. **Not verified:** no live OpenAI or Gemini call (none was cleared for this session), so draft quality, writer latency and picture consistency are untested; Voyager ignores photos and frames.
- 2026-12-11 · dead code: `apps/web/src/lib/double-space.ts` and its test are gone. The app's Space handling is `lib/space-shortcut.ts` (`bindSpaceHold`, `createSpaceHold`, `createSpaceShortcut`), imported by `Workspace.tsx`, `Interview.tsx` and `VoiceWelcome.tsx`; nothing imported the double-space module except its own test, and the 2026-12-10 adversarial review had already listed it as the unused duplicate to delete. Every other module in `packages/*/src`, `apps/api/src` and `apps/web/src` has an importer; the only files with none are the three entry points that are reached by path (`apps/api/src/migrate.ts` from the `migrate` script, `apps/api/src/vercel.ts` from the Vercel build, `apps/web/src/main.tsx` from `index.html`). Symbol-level sweep: of 770 exported functions and consts, 13 had no reference outside their own file, 11 of those are used from `apps/api/scripts` (the Bolna helpers and `signSession`), and two are genuinely unreferenced and left alone: `MARKET_LABEL` in `packages/onboarding/src/market.ts` and `manualPostingSteps` in `review-ask.ts`. Both are small display and copy helpers that look like wiring for a UI branch rather than residue, and deleting them would remove the only mapping and the only copy of that text. Verified: apps/web 232 tests pass, root and web typecheck clean, lint clean.
- 2026-12-11 · repo layout: the root carried eighteen loose files, so the product story competed with housekeeping and the community files were easy to miss. Moved `CODE_OF_CONDUCT.md`, `SECURITY.md` and `CONTRIBUTING.md` into `.github/` (a location GitHub reads for community health files, so the new-issue links and the Community Standards tab still resolve) and `CHANGELOG.md` into `docs/`. Updated every live reference in the same commit: the README team line, the docs index, `docs/operations/run-locally.md`, `.github/ISSUE_TEMPLATE/config.yml` (the absolute URL) and the `pr-hygiene` comment. Left at the root everything a tool resolves by path: `plan.md` (read by `scripts/check-pr-policy.mjs` and the PR review), `DESIGN.md` (`scripts/taste-hook.mjs` reads `join(root, "DESIGN.md")`), `AGENTS.md` (`evals/agent-context/run.py`), `CLAUDE.md`, the package and workspace manifests, both tsconfigs, `vitest.config.ts`, `vercel.json`, `docker-compose.yml`, `LICENSE` and the submission PDF, which the hackathon submission links to at that path. The README's structure section now says, for each remaining root file, what reads it there. Verified: every relative Markdown link in the repo resolves (checked by script), `node scripts/check-workspace-imports.mjs` clean, `tsc -p tsconfig.json --noEmit` clean, the full vitest suite passes apart from the pre-existing `packages/rewind` worker crash that also happens on the parent commit, and the web build succeeds. Not verified: the GitHub UI itself (community-file resolution and the issue chooser URL) cannot be exercised from here; both use documented GitHub locations. This PR leaves `plan.md` and `DESIGN.md` at the root: those two moves need the workflow files updated, which needs a credential scope this branch does not have, so they follow in a second PR.
- 2026-12-11 · voice that works without keys: the deployment has no Sarvam or Google keys, so `/v1/health` reports `mode: replay`, `/v1/ai/speak` answers 503 and Brave refuses the browser recogniser. Every voice screen now falls back to Scout's own recorder instead of failing, the hero asks for Roman script so a spoken shop name reaches the Maps search as Latin text, the device voice speaks only with a script-matched voice and sentence by sentence so Chrome's 15 s cut-off no longer truncates it, and the Wispr Flow link is opt-in. Maps share links are read from `q=`, `ftid` and `data=…!1s0x…:0x…`. The footer is two open columns, Product and Resources, instead of a collapsed menu. Verified: web 231, onboarding 228 and api 319 tests pass, typecheck clean, taste-lint 0, and the browser smoke now follows the footer's Resources column to `/how` instead of the removed "Under the hood" entry. Not verified: no live provider call was made, because the deployment has no keys.
- 2026-12-11 · VOICE-HERO-01: shortened the landing spoken greeting and lookup progress; the review update names its evidence without ranking all customers. Eight cases passed in an isolated JavaScript harness with type syntax removed. Physical-mic and provider playback are unverified; rehearse once on the presenting laptop before promotion. The draft did not change production.
- 2026-12-11 · VOICE-HERO-01: shortened the landing spoken greeting and lookup progress; the review update names its evidence without ranking all customers. All eight cases passed with `pnpm exec vitest run apps/web/src/landing/hero-talk.test.ts`. Physical-mic and provider playback are unverified; rehearse once on the presenting laptop before promotion. The draft did not change production.
- 2026-12-11 · /how on a phone: the four chapter tabs were one sideways-scrolling strip, so Roadmap, Team and Questions sat off-screen with no sign that more existed, which reads as broken at 390 px. Below 560 px the strip is now two rows of two, every chapter is visible without a swipe, and an anchored chapter lands below the taller pinned strip instead of under it (the older landing anchors set `scroll-margin-top: 96px` at id specificity, so the new rule matches that specificity). Desktop is unchanged. Verified visually at 390 and 1440 from the packaged build, and the browser smoke now fails if any chapter sits outside the viewport or if a chapter lands under the strip.
- 2026-12-11 · live smoke gate: the typed lookup refuses a live run unless the target health says `webEnrichment: "off"` and today's `budget.remainingMicroUsd` can absorb the approved amount, and it still checks the reported run cost against that amount afterwards. Verified by refusing a stub target with web enrichment on, refusing one whose remaining budget is below the approved amount, refusing a replay server in live mode, and passing the replay smoke unchanged. Not verified: no live provider call was made; the approved amount is a reservation plus a post-run check, not a hard per-run cap.
- 2026-12-11 · demo path: the answer card is scrolled to under a sticky header, so the shop name and the "Replay: invented shop" label were partly hidden, worse on a phone. The card now carries `scroll-margin-top`, and the result scrolls with `scrollIntoView` after a `preventScroll` focus because `focus()` ignores scroll-margin. Verified by the packaged browser smoke, which now fails if the card top sits under the header: at 1440 and 390 the shop name, replay label, address and heading are clear of the nav in the screenshots.
- 2026-12-11 · demo health, codebase layer: `pnpm run check:health` fails on frozen-install drift, lint, strict TypeScript unused locals and parameters (app and web), contract tests, dead web exports, tracked build output, an invalid PIN index, and a clean build that does not reproduce (two builds compared by file hash). Removed the eight dead exports it found and the unused locals it reported. Verified: on main `59ea88d` the same command fails (11 unused locals in the app, 4 in web, 8 dead exports); on this branch it passes in 31 s. The dead-export scan names a brand-new unused file when one is added. Not verified: the PIN index source CSV is absent, so its freshness is unknown.
- 2026-12-11 · demo health, AI-process layer: `packages/onboarding/src/stages.ts` records every pipeline stage as ran, skipped with a reason, or short, with provider calls and cost, and fails the run on a stage that reports nothing, skips silently, spends in replay, touches a provider it was not allowed, claims it ran with no evidence, or spends past the ceiling; short evidence is recorded as degraded rather than fatal. Verified: 10 new tests plus 222 onboarding tests pass, and the audit refused an existing test double that claimed replay while charging 3,300 micro-USD. Also: `weeklyMoveLive` now has one 90-second deadline over the whole stream instead of a pre-first-event guard, proven by a test that was pending after 100 simulated seconds before the fix and returns 504 after it, without a second billable request. No live provider call was made.
- 2026-12-11 · health: `/v1/health` now reports the live research budget (`budget.dailyCapMicroUsd`, `budget.remainingMicroUsd`, null when unknown) and whether web enrichment is configured (`webEnrichment`), and `SpendGuard.remaining()` reads the same daily counter the cap uses. Verified: `pnpm exec tsc -p tsconfig.json --noEmit` clean; `vitest run apps/api/test/health-budget.test.ts` 3 pass (cap, settle, no-cap-is-null, floor at zero). Not verified: provider reachability and a per-run hard cap are not implemented, so the endpoint still cannot prove a lookup will stay inside a per-run cost.

- 2026-12-11 · CSS cleanup after #233: removed 131 orphaned rules/spacing lines specific to the deleted AskBox component; the two active demos still share the surviving `mic` keyframe. A pinned scan of all 171 web source/test files located AskBox selectors only in the old stylesheet rules; exact rule-group deletion was checked statically. Packaged browser CI and visual comparison remain the merge gate. No provider calls or deploys.

### 2026-12-12 · Claude (Sonnet 5.5) · One first screen: Talk to Scout (MOVE-02, VOICE)
- **Changed:** the separate typed research page ("What would you like to research?") is gone (owner request). "Type instead", a pasted or dropped picture, and a landing sample question open the text box under Scout on "Talk to Scout". "Make this reel" (`move=1`) shows no box: Scout stays on screen with "Researching…".
- **Fixed:** the map backdrop painted over messages on that screen, so errors were unreadable.
- **Changed:** the line above "Create reel" no longer shows a dollar estimate, and the share sheet shows each platform's mark (Simple Icons, CC0, one ink colour) and Scout's bird for its feed (owner requests).
- **Verified:** replay build at 1440 and 390 px; `e2e-vercel.py`, `e2e-typed-lookup.py`, `e2e-voice.py` 37/37 with a Linux user agent (on a Mac the app launches Wispr Flow, which stops the scripted taps), web tests 275/275, typecheck, lint, taste-lint. Not verified: a successful live research from "Make this reel".

### 2026-12-12 · Claude (Sonnet 5.5) · Scout tells the story by itself (VOICE-08)
- `report.spoken` was three stat sentences joined up. It is now a short story (a flight over Google Maps, what customers said, one next step) built from the same findings, with no model call.
- The answer card speaks by itself after about 1.2 s. The first sentence and the rest are fetched as soon as the card appears, so first sound no longer waits for the whole clip. After a lookup the page lands on this card (it used to land on the move card, which left Stop off screen); in replay the card says so.
- Verified: replay build in Chrome with its autoplay restriction on and real Sarvam speech: first sound 1.64 to 1.79 s on three cold starts (2.8 s of synthesis alone before splitting), no gap between the two clips, Stop visible at 1440 and 390 px, taste-lint clean.
- Not verified: iPhone or Safari autoplay; production; the `e2e-typed-lookup.py` browser script (needs Playwright's own browser). The phone call still receives only the first 300 characters of the story. Each lookup now makes two speech requests, not one.

### 2026-12-12 · Claude (Sonnet 5.5) · Guided setup redesign synced with main (UI-03)

- **Changed:** merged `main` into the branch. The mic screen is `main`'s (its bilingual lines, two ways to talk and screen capture), replacing the branch's "Which reel do you want?" headline and Hinglish examples. The storyboard keeps the photo trail and phone, with `main`'s Instagram posting, download memory and preview motion. A spoken request is no longer passed as `idea`: the writer reads it from the research question. Scout's mic is sized for the profile card, since `main` draws the bird at 320 px. The photo-pin migration is now `0016`, after `main`'s `0015_memory_events.sql`.
- **Fixed while verifying:** the first-run welcome screen scrolled sideways on a phone once the orb styles loaded there (a 320 px bird in a 208 px button); on that screen the button now takes the bird's size. This also removes the grey default button box `main` shows behind the bird. Merged PR #268's smoke-test and replay "Try" fix, without which `main`'s browser jobs fail. The upload boxes on the photo step are smaller.
- **Verified:** `e2e-vercel.py`, `e2e-typed-lookup.py` and `e2e-voice.py` (23/23) on the built output, web tests 262/262, lint, typecheck, taste-lint. Not verified: real image or video generation, the setup call, a live microphone, migration `0016` on production Postgres, the signed-in setup screen.
- **Review fix (PR #269):** quick photo picks could be saved out of order, so the reel used other photos than the ones shown. Picks and removals are now sent one at a time (`write-queue.ts`), and an unsaved pick survives the online-search refresh. Reproduced and checked in Chrome with the first save delayed.

### 2026-12-12 · Claude (Sonnet 5.5) · User memory as linked markdown (MEM-01)
- **Built:** a per-workspace log of requests, voice lines, profile and photo edits, scripts, pictures, renders, posts, shares, outreach and the onboarding call transcript; linked markdown compiled on read (no cron); a digest fed to the storyboard writer; "Scout's memory" on the profile page (follow links, download, forget). Stated facts now persist in Postgres when MongoDB is not set. Design: [user-memory.md](docs/architecture/user-memory.md).
- **Changed behaviour:** onboarding call transcripts were read once and dropped; they are now kept (phone numbers and emails removed). The consent box and the agent's spoken line say so.
- **Verified:** full test suite, typecheck and import check locally; replay screenshots at 1440 and 390 px. Not verified: a live Postgres or MongoDB, a live Bolna call, a live model using the digest, and the account-menu link (needs sign-in).
- **Owner action:** re-run the onboarding agent script (`apps/api/scripts/bolna-onboarding-agent.ts`) so Bolna speaks the new disclosure.
- **Follow-ups:** the weekly-move call and phone channel are not tied to a workspace, so they are not remembered.
- **Seen, not changed:** `BusinessProfile.tsx` logs a React duplicate-key warning for sibling sections keyed by profile id.

### 2026-12-12 · Claude (Sonnet 5.5) · Contracts for the user memory (MEM-01)
- **Changed (contracts only, additive):** `MemoryEvent`, `MemoryEventInput`, `MemoryDidInput`, `MemoryPage`, `MemoryBook`; `ShopMemory.store` also allows `"postgres"`. `CONTRACTS_VERSION` 0.21.0 → 0.22.0. No route or behaviour change here; the code follows in its own PR.
- **Verified:** contract tests and root typecheck pass.

### 2026-12-12 · Claude (Sonnet 5.5) · Scout's kid voice (VOICE-07)
- Scout's spoken replies used Bulbul v3's default speaker, a man (about 114 Hz). They now use `bulbul:v4-flash` `ritu_hi_kids` (about 327 Hz), the voice the owner chose after listening to the samples. `/v1/ai/speak` takes `voice: scout | narrator` (default scout); reel voice-overs pass `narrator` and keep v3. The device fallback prefers a woman's voice and raises its pitch.
- PR #258 merged with `chhavi_hi_kids` before the owner's choice was pushed; a follow-up PR carries the switch to `ritu_hi_kids`.
- Verified: real Sarvam calls through the changed provider for both voices in hi-IN and en-IN (0.6 to 1.1 s). Tests: 1164 of 1165 in the full run; the one PGlite setup timeout in `packages/rewind` passed when rerun alone. Typecheck, lint, build and taste-lint clean.
- Not verified: the pitched-up device voice; production (needs deploy). The Bolna phone agent is unchanged (`Simran`).

### 2026-12-11 · Keep caption fallback and order the lookup voice steps
- A browser handshake is not provider readiness. Preserve the browser/rolling caption path when the provider rejects the session or disconnects, and queue lookup updates one at a time. Mocked regression tests cover both socket failures and verify that two waiting announcements cannot start in the same idle cycle.

### 2026-12-11 · Guard paid realtime voice
- The long-lived Sarvam relay now requires a verified workspace session, matching origin and allowance from the same AI request limits as the HTTP routes before starting an upstream connection. It stays off when account auth or limits are absent.
- Local regression checks reject an unauthenticated upgrade and one over the daily allowance, without dialing a provider. The session verifier also checks membership and revocation. Instagram is unavailable in signed-in deployments while the Composio configuration is unresolved; the legacy unsigned deployment cannot use the Instagram endpoints. No live provider or account was used.

### 2026-12-11 (11:45-12:45) · Claude (Opus 5.5) · realtime voice, OSM passers-by, Instagram via Composio, persona, prod voice test
- **Changed (branch `claude/voice-stream-osm-composio`, contracts 0.20.0, on top of #229):** `/v1/ai/listen` relays mic
  PCM to Sarvam's realtime STT (saaras:v4, keyterms, server VAD) with the key kept server-side; the recorder prefers it,
  then the browser recogniser, then rolling clips. OpenStreetMap "who walks past your shop" (schools, worship, stops,
  offices, markets, banks) from the same Overpass call. Progress steps say why they run. Footer links behind one toggle.
  Instagram posting and results through Composio, one Composio user per workspace. Scout's persona lines and spec
  (`docs/product/scout-persona.md`). Shop memory design (`docs/architecture/shop-memory.md`).
- **Verified:** tests green; relay against a fake Sarvam; fake-mic Chrome run against a stand-in socket (live words in
  under a second); Instagram flow against a fake Composio; screenshots at 1440/390 of the passers-by card, why-lines and
  footer. Production voice regression (see `docs/research/2026-12-11-voice-regression-and-x.md`): Hindi/Hinglish right
  under heavy noise; Indian English lost "bakery"/"ads".
- **Not verified:** the relay against Sarvam itself and on a WebSocket-capable host; Instagram against a real account;
  OSM drivers from Vercel. `scripts/voice-regression.mjs` needs a host the runner can reach (this workspace can't reach
  scout-cloud).
- **Next:** owner merges #228, #229 and this branch; deploy the API container somewhere with WebSockets for live
  listening; keyterms on batch transcribe; decide on shop memory storage.

### 2026-12-11 · Optional nearby drivers contract
- Adds optional `StreetReport.nearby.drivers` and bumps the contract to 0.20.0. Existing reports do not need the new field. This PR contains no changes to feature consumers.

### 2026-12-11 · Browser smoke follows Inside Scout
- The replay browser smoke now checks the footer link and the `/how#under-the-hood` destination, including the page heading and chapter navigation, at desktop and mobile widths. It opens the footer disclosure on versions that have one.

### 2026-12-11 (10:55-12:10) · Claude (Opus 5.5) · GPS shop finder, sound, lag, /how, guided first answer, live-caption fallback
- **Changed (branch `claude/gps-howit-sound`, contracts 0.19.0):** `POST /v1/shops-here` finds the shops at the
  phone's GPS point: Google Maps through Treg (kept within 500 m), OpenStreetMap named shops within 150 m (many are not
  on Google), and the area name from OSM's reverse geocoder. The hero's "At the shop? Use my location" button shows them
  on a radar, nearest first; tap yours, or type the name with the area prefilled. IP location was rejected: Indian
  carriers place a phone at a city hub, often tens of kilometres off. Sounds: `play()` is silent in a background tab and
  for self-playing sections that are off screen; the skater's wheel loop stops when the story leaves the screen. The
  landing stops at "Who it's for"; Under the hood, Roadmap, Team and FAQ moved to `/how` ("Inside Scout") with a
  chapter list. Perf: observers replace scroll handlers that read layout, the story caches its position, off-screen
  sections pause CSS loops, the mic bars and the map ping animate transform/opacity only, and the printer head has its
  own layer. A spoken, ringed guide (`lib/coach.tsx`) walks a first answer (customers, select-and-ask, Make this reel)
  and the sign-in from "Make this reel". Voice: when the browser recogniser is missing or silent, the recorder sends
  4.5 s, 16 kbps clips (~9 KB) to Sarvam for live captions; the hero falls back to the recorder.
- **Verified:** 1033 vitest green; typecheck; taste-lint clean. Screenshots at 1440 and 390 px (GPS radar, /how,
  guide steps, sign-in guide). Chrome with a fake mic and SpeechRecognition removed: captions grew live from rolling
  clips (mock Sarvam). Coach ring measured 8 px around the control while scrolling. Wheel-scroll trace at 4x CPU
  throttle: the story section causes the remaining dropped frames (headless software raster overstates it).
- **Not verified:** `/v1/shops-here` against live Treg and live Nominatim/Overpass from Vercel; rolling captions with
  real Sarvam; the story's frame rate on a real phone with a GPU.
- **Next:** owner merges #228 (prod hang) and this branch; skater redesign; Composio for posting to Instagram and
  WhatsApp (it has no Google Business Profile toolkit); Wispr Notetaker has no live API (transcripts reach us only after
  a meeting, through the Wispr MCP).

### 2026-12-11 (02:00-02:45) · Claude (Opus 5.5) · hero conversation, Firecrawl step, select-and-ask, voice tests
- Merged by the owner as #225: one-line hero with Scout as the button (live voice typing), rotating real-shop examples,
  Paste link, Maps-link help on request; Firecrawl open-web step (needs `FIRECRAWL_API_KEY` in Vercel); select or tap
  to ask Scout, who answers aloud and lights the marks he means; bigger bird with Space keycap and a phone tap control;
  story 420vh; letter tiles on the tab mock. CI: contracts 0.17.0, smoke selector.
- Transcription tested in Hinglish, Hindi and English on production: clean 9/9 usable; locality names and short noisy
  sentences are the weak spots. Fixed misheard "ads"/"reel". Notes in the research file, sections 6-7.

### 2026-12-11 (02:00) · Instinct · the live street stream answers again
- **Changed:** `POST /v1/weekly-move/stream` never responded. The route treated the request's own `close` as the visitor
  leaving; on a POST that event fires as soon as the body has been read, so the stream was already closed before the first
  step: it wrote nothing and never ended, and the landing hero sat on "Finding it on Google Maps" for every visitor. It now
  waits on the response closing and ends the response when it has not ended. The smoke's landing expectations follow the
  merged hero (`Is hafte kya bechein?`, the rotating `Try` sample); every other step and selector is unchanged.
- **Verified:** built the Vercel output and ran both suites locally against it: `e2e-vercel` passes at 1440 and 390 px with
  all screenshots produced, `e2e-voice` 23/23. The route answers in under 100 ms in replay (it hung for 45 s before).
- **Not verified:** the Compose path on a real Docker host (not available here); CI covers it.
- **Blocked:** nothing.
### 2026-12-11 (01:00-02:00) · Claude (Opus 5.5) · live thinking steps, street charts, Wispr silence fix, footer, living gali
- Tested 12 real shops on production: all answer, 22-39 s each; the page showed a fake ticker. Added `/v1/weekly-move/stream`
  (NDJSON steps: locate, street, reviews, ads) and a thinking view beside the live map; the answer now comes as charts
  (street plot from listing coordinates, reviews on a sqrt scale, star strip, customers' words) and Scout reads it on Space.
- Phrases no longer count the shop's own name; complaints quote low-star reviews.
- Voice: a silent turn with Wispr Flow running waits for Wispr's text (the owner's "didn't hear anything"). Played-audio test passed.
- Fixed before it shipped: the stream route was not public, so signed-out visitors would have got 401.
- Workspaces can be renamed or removed; typed text such as "agenda.tweets" is no longer accepted as a website.
- Landing: bandhani dots replace the haldi glow; footer held to the page width with a rani/haldi block-printed border;
  68 px search field. Signed-in: shopfronts with Hindi signs, movers on the lanes, pointer parallax and light.
- Not verified: OSM Overpass (blocked); Google map embed and Wispr on the owner's Mac; prod deploy of this branch.
- Notes: `docs/research/2026-12-11-backend-test-x-and-enrichment.md`.

### 2026-12-11 · Claude (Sonnet 5.5) · Guided setup, spoken reel request, photo trail, phone reel, business calls (UI-03)

- **Changed:** setup is three steps (`?step=`): pick up to three reel photos (`POST /v1/business/photos/references`; a pick by the owner is pinned and Scout stops re-picking; migration `0016_business_photo_pins.sql`), take the setup call, check and edit the details. The profile's typed research box is gone; the mic screen asks "Which reel do you want?", and the storyboard then writes itself and makes its pictures. Shots show as a photo trail, the reel renders behind a snake game and plays on a drawn phone with share and download. Business calls has a header invitation and a redesigned one-step-at-a-time page. A price of ₹0 no longer shows.
- **Verified:** `pnpm check` (999 tests); `scripts/e2e-vercel.py` and `scripts/e2e-voice.py` (23/23) against the built app; setup against a local live API with a real website and Maps listing; the reel flow and the calls flow in Chrome at 1440 and 390 px with no sideways scrolling or page errors; a scripted spoken request through to a written storyboard.
- **Not verified:** real picture and video generation in this flow (the browser runs faked those responses), a real setup call (call availability was faked for the screenshot), a real microphone, the migration on production Postgres, and the signed-in `/app/onboarding` screen.
- **Seen, not changed:** `scripts/e2e-voice-continuous.py` (not in CI) fails on `main` as well: the mic stays on "Waiting for the microphone…" after End voice, and the script still looks for `.scout-voice-orb`, which no longer exists.
- **Cost note:** a spoken request now starts picture generation without another tap, inside the existing daily cap. Video still needs "Create reel".

### 2026-12-10 · Claude (Sonnet 5.5) · Photos from Maps and Google Images, and a photo step in setup (REEL-02, in part)

- **Changed:** the photo import now looks at the website, the Google Maps listing (`litescrape.google.serp.maps` through Treg; cover and review photos, reviewer avatars dropped) and Google Images (`serper.google.serp.images`) in parallel, keeps up to 10 from each, and continues after the owner leaves the page. Setup has three optional slots (shopfront, best-seller, inside) and starts the search by itself. `gpt-6-luna` is told each photo's source, prefers the owner's own, and skips possible other shops and close-ups of faces. Decision and its copyright and terms risk: [direction](docs/direction.md#1-decision-log).
- **Verified live** (MTR, Bengaluru, local server): 27 photos (7 website, 10 Maps, 10 Images) in 12 s for $0.0013 of Treg calls; the picker chose the shopfront and two dishes over menus and text-covered posts; an uploaded shopfront kept its slot after reload. Screenshots at 1440 and 390 px reviewed; no overflow or page errors.
- **Seen, not changed:** a Maps link naming “Mavalli Tiffin Room” built a profile for a different restaurant (“Central Tiffin Room”), and its photos would follow that profile.
- **Not verified:** the signed-in `/app/onboarding` screen, and the import on Vercel with Postgres and R2.
- **CI:** `vercel-smoke` and `compose-smoke` had been failing on `main` since #213 shortened the landing search placeholder. Updated `scripts/e2e-vercel.py`; it and `scripts/e2e-voice.py` (23/23) pass locally against the built app. After #222 added the live map, the same script matched the shop address twice; scoped that check to the match card.

### 2026-12-10 (night, 3) · Antigravity · Remove Dependabot configuration
- **Changed:** removed `.github/dependabot.yml`, removed Dependabot from the `Unreleased` list in `CHANGELOG.md`, and closed Dependabot PR #220 (TypeScript 7.0.2 update that broke `pnpm lint` in `scripts/check-workspace-imports.mjs`).
- **Verified:** `check-pr-policy.test.mjs`, `check-pr-policy.mjs`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` (`pnpm check`).

### 2026-12-10 (night, 2) · Claude (Opus 5.5) · voice turns, listening scene, render floor
- **Changed:** double Space no longer ends the session it starts (focus moved onto End voice and the browser clicked it); instant spoken replies to small talk in Hindi and English (`lib/turn-taking.ts`); end of turn by meaning (750 ms after a finished sentence, 2.4 s after "aur"/"matlab"/"jo"); room-calibrated speech line, held turns always sent, live captions beside the server recorder; ListeningScene (words drift into Scout, live transcript, thinking dots, speaking arcs) replaces the orb; GaliBackdrop fills the research screen; renderer floor 30 s → 15 s to match storyboards.
- **Verified:** tsc clean; web vitest 194 passing (new: turn-taking 10, space 2, newWords 3); render tests 16 passing with real ffmpeg; taste-lint 0; harness screenshots at 1440 and 390 px for listening, thinking, speaking and idle, no horizontal overflow.
- **Not verified:** a human voice on a real mic (Chrome's live captions beside MediaRecorder on macOS, the calibrated line on Charan's MacBook mic); Wispr Flow running at the same time; barge-in (not built: interrupting Scout is still tap or Space).
- **Next:** test on Charan's Mac: tap, Space, double Space, "namaste aap mere liye kya kar sakte ho", a long Hinglish sentence with "aur…" pauses.

### 2026-12-10 (night) · Claude (Opus 5.5) · Monid, Composio, WhatsApp agents, stale production
- **Changed:** `docs/research/2026-12-10-social-api-composio-whatsapp-agents.md`: production drift (P0), Monid free social tools plus Kling/Vyra, Composio Google Business Profile as the measurement loop, WhatsApp third-party Agents (beta), ChatGPT's pricing, competitor and judge-question pass, a Reddit query pack and four Grok prompts. Proposed decisions added to direction.md.
- **Verified:** live site (22:15 IST) serves `index-CUIJgigh.js` with no input in the hero, while `main` (`c81dd46`) has the lookup; production is built from `harshsinha-12/scout` (shared-deployment.md). Monid workspace created on Charan's Google login, with the $1 signup credit present.
- **Not verified:** no Monid call yet (api.monid.ai is blocked from the cloud session; needs the MCP connector or an allowlist entry); GBP metric names; WhatsApp Agents availability on team phones; ChatGPT's price figures (spot-check before slides).
- **Next:** Harsh syncs the fork and confirms the hero input is live; test WhatsApp Agents on three phones; run the Reddit pack through Monid once it's unblocked.

### 2026-12-10 · Claude · Repository layout, configs and package READMEs

- Grouped the 38 flat docs by purpose: `docs/product`, `architecture`, `voice`, `operations`, `design`, `archive` (what direction.md already called history) and `assets` (art, diagrams, media, screenshots). `docs/direction.md`, `docs/README.md`, `plan.md`, `AGENTS.md` and the root submission PDF keep their paths. `agnost-evals/` is now `evals/agnost/`, `film/` is `scripts/film/`. A script rewrote every relative Markdown and HTML link and every repo-root path in code comments, tests and eval files; a link check finds 0 broken relative links.
- Added `.editorconfig`, `.prettierrc.json` (config only, no reformat), `.prettierignore`, `.nvmrc`, `.gitattributes`, `.vscode/extensions.json`, Dependabot (grouped, labelled `no-plan-update`), bug and feature issue forms, `CODE_OF_CONDUCT.md`, `CHANGELOG.md`, and a README for each app, package and the media worker. Rewrote the docs index and the README's structure section.
- Reconciled with `origin/main` (#202–#213, incl. moving the 4 new `docs/screens/voice-*.png` screenshots into `docs/assets/screens/`). `pnpm check` and `check-pr-policy` pass.

### 2026-12-10 (evening) · Claude (Haiku 5.5) · bird-only screen after sign-in
- **Changed:** after sign-in the first screen is the bird alone: the headline and lede are gone, one status line sits under it ("Tap Scout, press Space, or press Space twice to dictate with Wispr Flow too"). A click on the bird or one Space toggles Scout's listening; two quick Spaces also start Scout and move the cursor into the composer, so Wispr Flow dictates there. The old "Double-Space to talk" setting is removed. The bird's head lifts and tilts with the live voice level, read from a ref each frame (no re-render); the halo writes the level. The orb is scaled up on this screen. The free shop lookup stays under the composer (owner decision).
- **Verified:** `tsc` clean; 175 web vitest tests pass; taste-lint 0 findings on the five edited files; a temporary harness at 1440 and 390 px rendered the rest and listening states with no console errors (screenshots reviewed, harness removed).
- **Not verified:** the real signed-in screen (behind the account gate, not reachable from the sandbox); Wispr Flow itself (a web page cannot start Wispr's key, so the composer focus is the hand-off); the head's movement against a human voice on a real mic.
- **Not done:** the How It Works page (empty right column, a "Can't reach the server" status line, and a suspected animation lag, not profiled); the landing gap between hero and card; the type scale; the Twitter and Google research pass.
- **Next:** profile /how for the lag, then redesign it; screenshot the landing gap; log the ChatGPT answers.

### 2026-12-10 · Claude (Haiku 5.5) · research pass and Maritime check

- **Changed:** `docs/research/2026-12-10-x-yc-competitors.md`: YC Winter 2027 RFS read from the primary page (none of the 11 asks is about marketing or small business; closest are "LLMs That Write Well" and "Own Your Intelligence"), X signals (Emergent's video agent pitch, the Andon Labs real-money test, Meta scam-ad enforcement), vendor-sourced India SMB ad data, competitors (Koro, c3ads.in, Zepto on Veo), and an explicit list of what was not reached.
- **Verified:** the YC RFS page was read in full. Main is at `e6d61bf`, which includes #203–#210; the pending label fix and brainstorm doc are already in its tree. Maritime: the Large VM `sbx-vfxjfyqqzh5ewob2` was created at $0.088/h with a 4 h cap ($0.35 maximum); it had cost $0.02 at last check.
- **Not verified:** Reddit (the browser pane refuses reddit.com and search returned vendor blogs); the 30-paper list (only two arXiv papers seen in snippets, neither read); the media worker tests on a Maritime Large VM (`sbx-vfxjfyqqzh5ewob2`) at commit `e6d61bf`: 11 passed, exit 0, no failure lines (file `RES-EXIT=0-11_passed-badlines-0.txt`). Cost at that point about $0.05 of a $0.35 cap.
- **Blocked:** WebFetch quota until 15:40 IST; Harsh's fork is not readable from this session, so the live-site sync is still his to do.
- **Next:** read AdProducer and three paper abstracts, run the same queries on X and Reddit for two days, test Emergent and Koro on one shop brief, and keep the VM for the edge-case run.

### 2026-12-10 · Claude (Sonnet 5.5) · PR #202 rebased onto main (#203–#210)

- Where the two sides overlapped: the bird is the voice button on the research home, and tapping it or holding Space opens the voice session with the orb. A tap on Space opens and closes the session. Business calls stay behind `VITE_SCOUT_BUSINESS_CALLS`, including the card this branch put on the profile. Understanding goes OpenRouter (when its key is set), then GPT-6.2 Sol, then Sarvam.
- Fixed while merging: releasing a held Space could press the "End voice" button that had just taken focus.
- Verified: build; both voice browser scripts and the Vercel smoke against the production build; hold and tap Space, and screenshots at 1440 and 390 px. The test suite passed apart from timeouts on an overloaded Mac, and those tests passed when rerun. Not tried with a real voice.

### 2026-12-10 · Claude (Sonnet 5.5) · Business photos as reference images (REEL-02, in part)

- Owner asked to save business images, have a small OpenAI model mark 2–3 as best, and use them for image and video generation.
- Added a Business photos section to the profile (upload, or import from the business website), stored per workspace and business in R2 or Postgres (`0014_business_photos.sql`). `gpt-6-luna` receives them as base64 and marks up to three. Nano Banana 3 gets those with each shot; Omni gets them beside the opening frame (without the one-picture `image_to_video` task). Google Maps photos are not imported.
- The website reader runs on our server, so it only follows https links and checks the address it connects to against private ranges.
- Verified live: of five uploads the model picked the two real photos and skipped a blurry shot, a bare logo and a text banner; a still and a 4 s Omni clip kept the shop's own box; import read photos from two public sites. Browser checks at 1440 and 390 px covered upload, removal and a failed import.
- Not verified: R2 and Supabase with real data; websites that build their images with JavaScript will yield nothing and the owner uploads instead.

### 2026-12-10 · Claude (Sonnet 5.5) · Cleaner reel text

- Owner wanted the on-screen text cleaner and more professional rather than just sharper. Replaced the rani box and black outlines with white Mukta SemiBold and a soft shadow: title top-left under a short haldi rule, one-line captions centred at the bottom.
- Compared three treatments on a real still, checked the chosen one on washed-out and plain white frames with a two-line Hindi title, and viewed rendered frames at 390 px wide.

### 2026-12-10 · Claude (Sonnet 5.5) · Model upgrades, Omni voice and sharper reel text

- Owner asked for: OpenAI for understanding instructions (GPT-6.2 Sol, low reasoning, Sarvam as backup), `gemini-nano-banana-3` for stills, and Omni's own voice in AI-motion reels (`SCOUT_REEL_VOICE=omni`, default; Sarvam records any shot whose clip fails). Video stays at 720p; Omni's 1080p is an upscale at about 1.5x the price.
- Reel text: Mukta ExtraBold, rani title card, captions above Instagram's controls, higher-quality encode. Fixed a bug in every Hindi reel: the `subtitles` filter drew the short-i vowel sign on the wrong letter; the `ass` filter with complex shaping fixes it.
- Verified live: three OpenAI parses plus latency runs (1.6–2.3 s, one 8 s timeout that fell back to rules), one Nano Banana 3 still, two 4 s Omni clips whose Hindi lines transcribed word for word, and a rendered reel mixing Omni and Sarvam voices. Text checked on rendered frames.
- Not verified: whether the narrator sounds the same across all shots of one reel (each clip is generated separately; needs a human ear), and Omni speech beyond Hindi (Google only vouches for English).

### 2026-12-10 · Claude (Sonnet 5.5) · Weekly move keeps its flag in the voice handoff (VOICE-ORB-01)

- Fixed a PR #202 review finding: after a spoken weekly move, the voice handoff rebuilt the storyboard link and dropped `fromMove=1`, so the owner got an empty brief form instead of the recommended reel.
- Verified with scripted speech on the production build in replay: the page opens with `fromMove=1`, sends `fromMove: true` and writes the storyboard by itself. `pnpm check` passed all 935 tests and the build.
- Noticed, not changed: on the dev server only, React strict mode runs `MoveCard`'s unmount cleanup on mount, which cuts the spoken reply and skips the automatic handoff.

### 2026-12-10 · Codex · Pink voice orb and ad direction prompt (VOICE-ORB-01)

- Added a pink mic, an expanding orb with rotating rings and a faster speaking pulse. The idle screen asks for an ad the owner liked or wants to make, with a cue about style, tone, and message. The reduced-motion setting keeps the pink treatment and the voice status visible.
- Reviewed the rendered stages at 1440 and 390 px. Scripted Chromium verified the prompt, ring movement, static reduced-motion variant, blocked-mic recovery, keyboard fallback, clarification and storyboard handoff. All 21 continuous voice checks passed in local replay. The final `pnpm check` passed all 935 tests and the build. Design lint and `pnpm demo:replay` also passed. The browser used scripted speech.

### 2026-12-10 · Codex · GPT-6.2 Sol for creative writing (STORY-02)

- `OPENAI_API_KEY` selects GPT-6.2 Sol with high reasoning for the storyboard, still prompts and motion prompts. The writer uses Scout’s craft and casting rules, with the existing deterministic storyboard checks. Gemini and Voyager still generate media and FFmpeg assembles the reel. Keyless replay still loads the scripted storyboard.
- The existing OpenAI key returned completed responses through the local routes for a six-shot Hindi storyboard and one prompt of each media type. The storyboard passed all six Scout checks. The still and clip stubs received the live prompts. Startup verified key-on and keyless replay configuration. No live media generation or hosted rollout was part of the run.
- `pnpm check` passed 935 tests, lint, type checking and the production build. Regression tests covered prompt request shape, casting checks, cache reuse, both motion paths and image-prompt retries.

### 2026-12-10 · Codex · Voice orb and storyboard handoff (VOICE-ORB-01)

- Fresh research opens on a large mic with Type instead available. The voice session uses an animated Scout orb, listens again after clarification and opens the matching storyboard revision after the spoken findings finish. Ending the session cancels capture, transcription, playback and auto-navigation. Audio failure leaves the completed research and its manual storyboard link available.
- Reviewed 1440 and 390 px Chromium screenshots, with reduced motion on mobile. The scripted orb journey verified clarification, playback timing, cancellation and the keyboard fallback. The voice and continuous voice browser suites passed 23 and 21 checks respectively, including delayed microphone permission and audio failure. `pnpm check` passed 931 tests and the build. Live microphone and paid speech-provider behavior remain unverified.

### 2026-12-10 · Codex · Private Generated reels library (REEL-LIB-01)

- Added Generated reels to the signed-in Profile and linked it from Account. The library paginates existing finished renders across the account's accessible workspaces, with private playback, downloads, dates and replay labels.
- Memory and PGlite tests covered pagination, signed-out and cross-account denial, membership revocation, byte ranges and the object-store signing request. Signed-in Chromium replay covered both workspace names, playback, download, pagination and the empty state at 1440 and 390 px. Reviewed screens at both widths. `pnpm check` passed 928 tests and the build. Focused tests, build, typecheck and design lint passed on the final revision. Cloud signing used a stub.

### 2026-12-10 · Codex · Business photos for storyboard shots (feasibility)

- Checked profile ingestion, the still-image provider, private media storage and the video renderer. The profile reads website text and listing details. The still-image request sends text. The renderer can animate the saved shot image.
- Checked Google's Place Photos restrictions and Gemini's reference-image support. Recorded the proposed owner upload and approved website photo path in [direction](docs/direction.md#1-decision-log). This was a source and code review.

### 2026-12-10 · Codex · Picture generation beneath the shot scripts (UI-02)

- Moved the bulk picture action, progress and errors below the last shot in the script column. The phone preview stays beside the script on desktop.
- Chromium verified four- and six-shot boards at 1440 and 390 px with mocked pictures and reduced motion. A failed batch retried only the missing shots and advanced to approval after the final picture. Reviewed screenshots at both widths. Web typecheck, production build and design lint passed.

### 2026-12-10 · Codex · Profile, research and calls redesign (UI-02 follow-up)

- The profile puts an editable research brief and the inline Business calls workflow on one page. Browser dictation fills the brief for review. The primary action confirms the profile and starts research on the submitted brief. The result links to the matching storyboard revision, which opens on the brief and source summary before showing the written reel.
- The workspace header holds the brand and account actions. Profile → Research → Storyboard runs along the bottom with Business calls and Price & stock offer in Tools. Outreach starts on the search form, saves either business audience choice if needed, and reveals the phone test with script review.
- Reviewed Chromium screenshots at 1440 and 390 px with reduced motion. Keyless replay covered scripted dictation, both audience choices, inline shortlist and rehearsal, direct research, storyboard creation, and the Tools menu. A simulated signed-in session covered onboarding and returning to outreach. `pnpm check` passed 926 tests and the production build. Design lint reported zero findings. Live calls and physical microphone input remain unverified.

### 2026-12-10 · Claude · Scout first after sign-in: the bird, hold Space, and the shop lookup

- Owner decision: straight after sign-in the owner meets Scout and can talk to it. The research home (`/app`) no longer waits for a confirmed profile (Storyboard still does), so a returning owner lands on the bird, not on an old draft. The first screen for a new business account (`VoiceWelcome`) now uses the same Scout voice button: sits and keeps watch, chirps on tap, stands and shows the voice ring while listening, hold Space to talk (Hindi hint in Hindi mode).
- The free shop lookup from the home page also sits on the research home after sign-in ("Look up any shop: name and area, address, or Google Maps link").
- `ScoutMic` and `bindSpaceHold` are shared by both screens; Workspace lost ~40 lines of duplicated wiring. Web tests (gate tests updated), typecheck, taste-lint, screenshots at 1440 and 390 px.

### 2026-12-10 · Claude · The free shop lookup is back as the hero, and takes an address

- Owner decision: the signed-out lookup ("type your shop or paste its Maps link, get this week's move with sources") is Scout's main way to win sign-ups and must never be removed. #199 had taken it out of the hero; restored `WeeklyMove` as the hero with the new headline, a lede that says what Scout actually researches (customers, who sells and advertises nearby, festivals), and the placeholder "Shop name and area, address, or Google Maps link".
- A typed street address now works: it names no shop, so Google Maps' first result for the address is taken as the listing (`looksLikeAddress`: a PIN, a house number first, or a road word with a comma). Two new onboarding tests; the Vercel browser smoke again checks the field, the sample shop and the answer.

### 2026-12-10 · Claude · Harness design: prompt caching, the owner's style card, On you / On others

- `docs/research/2026-12-10-harness-caching-and-on-you.md`: four prompt layers (house, shop, conversation, now) with cache breakpoints and per-call cache keys; pin the model where prefixes are long (`openrouter/auto` can lose the cache); voice-specific caching (pre-synthesized stock lines, same-day move reuse); a daily, versioned style card so Scout learns the owner without breaking the cache; and the HelloSol- and Kiwi-style home screen ("On you" needs a "haan", "On others" is Scout waiting). Design only; no code yet.

### 2026-12-10 · Claude · OpenRouter as Scout's brain

- New optional `OPENROUTER_API_KEY` (and `OPENROUTER_MODEL`, default `openrouter/auto`): understanding what the owner said and the JSON tasks (storyboard, business profile, interview notes) try OpenRouter first, then Sarvam, then the hosted gateway. Speech stays on Sarvam. Each call carries `X-Title: Scout · <task>` and a `trace` object for OpenRouter Broadcast (Langfuse, Grafana and others, set up in the owner's OpenRouter settings), and logs one line with generation id, tokens, cost and latency. The key lives in Vercel's encrypted environment variables, never in Git, chat or the browser.
- Three tests with a faked OpenRouter (success with trace and cost, a 402 falling through, intent model pinned to a model); AI and config tests pass. **Not yet called for real:** no key set, and openrouter.ai is outside this session's network allowlist.
### 2026-12-10 · Claude · Listening ring redesigned: woven rings and outward ripples

- The owner found the flowing bar ring busy. `VoiceHalo` now draws two soft woven rings around Scout whose shape swells evenly with the voice (three slow harmonics, near-circle in silence) and a ripple that leaves the ring at each syllable's onset and fades toward the edge in about a second; a faint green fill brightens with loudness. Reduced motion: one still ring whose width follows the loudness. Shape is tested (`ringRadius`: circle in silence, bounded swell). Screenshots with a fake mic at 1440 px.

### 2026-12-10 · Claude · The voice flows around Scout

- Replaced the bar pill under the bird with `VoiceHalo`: a canvas ring of 72 strokes around Scout. The newest loudness enters at the top and travels clockwise, fading as it goes, so a sentence circles the bird (about two seconds a lap); the ring turns slowly so silence still looks alive; reduced motion keeps it still and only breathes. Own mic stream, no React re-renders. Removed the old rings, meter and `mic-level.ts`.
- Checked in Chrome with a fake mic and scripted recogniser at 1440 px: sitting before, standing with the ring flowing while Space is held, full sentence on release. Two tests for the energy mapping; web tests and typecheck pass.

### 2026-12-10 · Claude · Scout listens: sits and keeps watch, stands to listen, voice wave, hold Space to talk

- The Research voice button is now the bird alone (no blue tile). Waiting, it sits with its legs tucked and keeps watch (slow, uneven left and right glances after 1.5 s, following the pointer when it moves). A tap chirps like the logo. Listening, it springs up onto its legs, a green glow breathes with loudness, and a Wispr-style pill of nine green bars moves with the voice in real time (`lib/mic-level.ts`: its own mic stream, 120 Hz to 4 kHz in log bands, fast attack and slow fall, CSS variables only, no re-renders).
- **Hold Space to talk** (`createSpaceHold`): holding Space past 280 ms starts listening, and letting go ends the turn, whatever the pauses in between; a quick press still toggles as before. **No more cut-off sentences:** browser speech is now continuous and ends a tapped turn only after 2.2 s of quiet (was the engine's own short pause); server speech waits 1.8 s (was 1.1 s) and ignores silence while Space is held.
- Verified in Chrome with a fake microphone and a scripted recogniser: sitting before, standing and bars moving (`--b4` up to 0.83) while held, the full sentence "Is hafte dukaan mein kya chalega" arrived only on release. Three new hold-Space tests; web tests and typecheck pass. Not verified with a real voice or with Wispr Flow running.

### 2026-12-10 · Claude · Scout's bird is the voice button; one sans family; Business calls hidden

- **Bird:** on Research, the voice button is now Scout itself (its tile, 112 px, with a small mic badge so it still reads as "tap to speak"). It follows the pointer in real time (`lib/gaze.ts`, frame-rate independent easing, back to centre after 4 s idle, off with reduced motion). Looking is built from rigid moves only: the face slides, the eyes sit deeper, the beak nearer, the tuft moves the other way, the head rotates up to 4°. The old `scaleX(.91)` turn and the squash-and-stretch bob are gone everywhere, so the bird never changes shape. Measured `--gx` −0.999 / 0.998 with the pointer 400 px left / right at 1440 px.
- **Type:** Newsreader + Schibsted Grotesk replaced by one family, Figtree (heavy headlines, plain UI), after the owner asked for the plain-English, single-sans look of YC-era product pages; Mukta carries Hindi; Tiro dropped. `fonts.css` maps the weights the stylesheets already ask for (400 to 500) onto Figtree SemiBold to Black, so headlines turn heavy without rewriting 180 rules.
- **Business calls** hidden from the nav, landing and profile (`lib/features.ts`, `VITE_SCOUT_BUSINESS_CALLS=on` brings it back); `/app/outreach` still works by direct link.
- Web tests (169, incl. 3 new gaze tests), typecheck, taste-lint (one documented `radius-literal` for the tile corner) and screenshots at 1440 and 390 px.
### 2026-12-10 · Claude · Clip cleaner, Maritime batch runner, voice/geo/WhatsApp research

- `workers/media/scout_media/clean.py`: a deterministic cleaner for the owner's own clips. Fixed order (probe, look, listen, decide, cut, finish); cuts black, frozen (≥0.5 s), blurred (sharpness under 25% of the clip median), shaky (frame-to-frame jitter) and silent (≥0.6 s, -35 dB) spans; crossfades only jump cuts, not real scene changes; 9:16 at 1080x1920 and -14 LUFS; writes a plan with every cut and its reason. On a synthetic 12 s clip it kept exactly the three good spans (6.25 s); three pytest cases, including same-input-same-cut.
- `scripts/maritime/clean_batch.py`: one small Maritime VM per clip (Python SDK, signatures checked against `maritime` on PyPI), dry run by default with a worst-case cost cap, ends each VM as soon as its job ends. The exact VM command was run locally in a clean venv installing the worker from this branch on GitHub. **Not yet run on Maritime:** this session's network allowlist blocks maritime.sh; the owner was asked to allow it.
- `docs/research/2026-12-10-voice-apps-geo-whatsapp.md`: who does voice AI for Indian SMBs and the owner-side gap, why IP targeting doesn't fit a kirana and what a public-data "catchment card" would use, and seven WhatsApp ideas ranked for one shop.
### 2026-12-10 · Claude · First five minutes: Google names Scout, newest shop first, Space on onboarding, hero copy

- **Google sign-in screen:** with the new optional `GOOGLE_OAUTH_CLIENT_ID` and `GOOGLE_OAUTH_CLIENT_SECRET`, Scout sends people to Google from its own origin (state, PKCE, hashed nonce) and signs in to Supabase with Google's ID token, so Google's chooser names Scout instead of `pnwmhscsgorqpvpmqgfs.supabase.co`. Unset, the old Supabase-hosted flow runs. Owner steps are in `docs/accounts.md`. Verified with a new test against faked Google and Supabase endpoints (forged state, missing cookie and code replay all fail); **not yet verified against real Google**, which needs the redirect URI and the Vercel variables.
- **Old drafts:** workspaces are listed newest first, so a tab with no chosen workspace opens the shop set up last, not the oldest draft (the owner landed on "Ajanta Sweets & Bakes"). An unchecked draft now says "Not your shop? Start with yours", and its tag reads "Not checked yet" instead of a button-like "Draft profile".
- **Scout from the first screen:** double-tap Space on onboarding starts "Talk to Scout"; without the recording consent it focuses the box and says why. The button no longer sits disabled.
- **Hero:** "Is hafte dukaan mein kya chalega? / Scout batayega, aapki dukaan ke liye." The compiler now treats "kya chalega", "kya bechu" and their Devanagari forms plus a week cue as the weekly move, so the headline works when spoken.
- `pnpm check` (927 tests), `pnpm demo:replay`, the Vercel browser smoke and taste-lint pass; screenshots at 1440 and 390 px of the hero and of onboarding after double-tapping Space.
### 2026-12-10 · Claude · Owner brief split into workstreams; adversarial review

- Split the owner's 10 Dec brief into nine ordered workstreams in [docs/roadmap/2026-12-10-owner-brief.md](docs/roadmap/2026-12-10-owner-brief.md), with what fits before the 11 Dec freeze. Wrote a hard review of the product and repo in [docs/reviews/2026-12-10-adversarial-review.md](docs/reviews/2026-12-10-adversarial-review.md): 26 findings, P0 to P2, with evidence and a fix order.
- Verified on `main` at `5aa1807`: `pnpm lint`, `pnpm typecheck` and `pnpm test` (926 tests) pass; Vercel build served in replay mode and screenshotted at 1440 and 390 px. The live site was not reachable from the review machine, so live-only findings come from the owner's screenshots.

### 2026-12-10 · Claude · Storyboard as the reel stage (UI-02, second pass)

- The owner found the Storyboard disconnected and cluttered. The reel preview, the full shot list and the side panel repeated the same lines up to three times, and every shot had its own button. The page now reuses the landing demo. The title sits beside one action card with the page's only button. The reel sits on the rani Set, with a phone that plays the shots beside the script. Each row shows a timecode, the voice-over, on-screen text, pace warnings and a receipt chip. The landing demo's numbered step bar runs Research → Script → Pictures → Approve → Video, and Research links back. The finished video plays in the same phone frame. A shot without a picture can get just its own from a text link on the selected row. Saved pictures aren't offered for replacement, because the image route keeps the one it has. Removed the old player and shot-list CSS from `workflow.css`.
- Reviewed 1440 and 390 px screenshots of no-profile, empty, writing, script-ready (images unavailable), some pictures, all pictures (approve), and video ready (share) states. Picture, approve and video states used mocked API responses in the browser, so no images or videos were generated. Clicking rows, play and pause, receipts, "Show shot", brief editing, and the Research link were checked in Chromium. Taste lint found 0 issues. The CSS audit did not increase colour literals, font sizes or radii over `HEAD`. The writing loop adds four commented durations over 300 ms. Type checking, 926 tests and the production build passed.
- Review fixes: a finished reel's share and download now appear before any check on whether picture or video tools are set up. Saved pictures count as done even when generation is off. The finished video's play, pause and seek events drive the highlighted script row, mapping video time onto the plan in proportion because the renderer lengthens shots to fit the voice-over. Checked in Chromium with a 30 s test video served with range support, against the 20 s plan.

### 2026-12-10 · Codex · Workspace design and action flow (UI-02)

- Reviewed all 11 supplied screen captures against the landing page. Shared navigation now stays in the same order throughout the workspace. Research groups voice and typing, Business Calls puts script review with the shortlist, and Storyboard pairs its brief and video actions with the reel preview. Profile setup identifies its destination and places the optional interview before customer receipts.
- Reviewed 1440 px and 390 px screenshots. Chromium replay covered research entry and results, profile creation and confirmation, calls from search through simulated rehearsal, Storyboard before and after writing, and offers. A simulated account confirmed that guided setup returns to Business Calls. The Vercel browser smoke, 23 scripted voice checks, full `pnpm check` (926 tests), and design lint with zero floor findings passed. Live microphone accuracy, phone calls and media generation were outside the replay verification.

### 2026-12-10 · Codex · Distinguish sign-in from account creation (AUTH-03)

- Sign-in and account creation now have their own page titles and form labels. The mode switch appears before the email fields. Switching modes keeps the email and clears the password.
- Reviewed both modes in Chromium at 1440 and 390 px with reduced motion. The replay browser smoke, type checking, production build, design lint, and 173 web and password-auth tests passed.

### 2026-12-10 · Codex · Finish sign-in after confirming email (AUTH-02)

- Scout's sign-up requests send Supabase a browser-bound PKCE challenge and Scout's callback URL. The callback exchanges the one-time code, verifies the Supabase identity, starts a Scout session, and restores the intended app page. Older links with a token fragment lead to password sign-in with a clean URL.
- The confirmation test first failed on the missing verifier cookie, then passed with the fix. All 926 tests passed in `pnpm check`. The Chromium replay smoke and sign-in screenshots passed at 1440 and 390 px. The code exchange used a Supabase stand-in. Live email delivery and redemption remain unverified.

### 2026-12-09 · Codex · Landing hero cleanup (ENTRY-02)

- Removed the trial sentence, the public lookup field and its Ask Scout button, and the “Prefer to talk?” link from the landing page. The hero leads into the illustrated demo.
- Verified the production build with the Chromium replay smoke at 1440 and 390 px with reduced motion. Reviewed both landing screenshots. Type checking and all 166 web tests passed.

### 2026-12-09 · Claude (Sonnet 5.5) · Sign in with an email and password, next to Google
- **Why:** Google was the only way in. People without a Google account, or who prefer not to use it, could not create a Scout account.
- **Changed:** `POST /v1/auth/password` (`apps/api/src/account-routes.ts`) signs in or creates an account through the same Supabase project, checks the identity the same way the Google callback does, and starts the same `scout-session` cookie (ending the old one). Origin-checked like logout; email and password validated before Supabase is called (8 to 72 characters); Supabase's error text is never passed on (wrong password and unknown email read the same); a project that requires email confirmation answers `202 confirm` and signs in only after the link. Web: `PasswordSignIn` under the Google button on `/app/sign-in`, with a Sign in / Create an account switch. Google stays the one primary button; the email submit is quiet. `docs/operations/accounts.md` has the Supabase settings.
- **Verified:** 6 new API tests (`apps/api/test/password-signin.test.ts`) against a Supabase stand-in: sign-up then sign-in, return page kept inside the app, identical wrong-password and unknown-email answers, old session ended, confirm-first flow, origin/shape refused before any Supabase call, weak-password and outage messages. Existing account tests still pass. Replay app with the session mocked, at 1440 px and 390 px: one primary button, no overflow, no contrast failures, request bodies and autocomplete attributes correct for both modes, error and confirm notes shown. `taste-lint` 0 findings.
- **Review fix:** a Supabase HTTP 5xx (from the sign-in/sign-up call or the identity lookup) is now reported as an outage (502, "try again in a moment"), not as a wrong password or a bad email; a new test covers 500 and 503 on each call and fails on the old code.
- **Not verified:** a real Supabase project (the Email provider, the confirmation setting and the real mailer); no password reset or change-password yet; no per-IP throttle in Scout (Supabase rate-limits per email and per IP).
- **Next:** password reset; link a Google user and a password user with the same email (Supabase "Link accounts").
### 2026-12-09 · Claude (Sonnet 5.5) · After login, a new account gets "How will you use Scout?" first
- **Why:** a brand-new account landed on the voice screen ("Tell me your shop's name and area") and could reach the role chooser only through a small "Other business, agency or manual setup" link. `docs/operations/accounts.md` says a first-time user chooses agency, marketer or business first, and the owner expected that screen.
- **Changed:** `AccountGate` (`apps/web/src/app/AccountGate.tsx`): the voice shop screen now shows only for an account that already chose "business" and has no workspace yet; an account with no role goes to the chooser. This changes the front door set by ENTRY-01 (voice-first entry, `docs/direction.md` 2026-12-08) for signed-in new accounts only: the landing page's "Talk to Scout" and the voice lookup itself are untouched, and "My own business" opens the website / Maps link setup.
- **Verified:** replay app with the session mocked, at 1440 px and 390 px: no role → chooser; picking "My own business" → `/app/account/business` setup; role "business" with no workspace → the voice screen; no overflow, no console errors.
- **Not verified:** a real sign-in through Google or email on a hosted deploy.
- **Next:** decide whether "My own business" should open the voice shop screen instead of the link form, so the business owner still gets the voice-first path after saying who they are.
### 2026-12-09 · Claude (Sonnet 5.5) · Profile page: actions grouped by what they do, "Business calls"
- **Why:** the bottom of the profile page was a loose stack: a plain underlined "Find business customers" link, a boxed "Edit profile" button and a bare "Business website" link, none of it aligned with what it acts on. "Find business customers" also did not say what it opens.
- **Changed:** `BusinessProfile`, `MarketChoice`, `Outreach`, `profile.css`. "Edit profile" moved to the Business details heading row (a text link; edit mode still swaps it for Save and confirm). The website and Maps links became one quiet "Read from the business website and the Google Maps listing" line under the details. Business calls is now its own entry after Who buys from you?: a heading, one sentence on what Scout does (finds, drafts what to say, phones after approval) and one link, "Find businesses to call →". The calls page is titled "Business calls", the same as its nav tab. The hairline above the call panel is straight now. `docs/product/finale-plan.md` and `DESIGN.md` use the new name.
- **Verified:** replay app (profile page with market people / other businesses, and with a rewritten profile that has a website and Maps link) at 1440 px and 390 px: both columns start on one line, no overflow, Edit profile opens the form and Cancel returns, the calls link opens `/app/outreach` titled Business calls. `taste-lint` 0 findings; `css-audit` unchanged.
- **Not verified:** a live profile built from a real website and Maps link on a hosted deploy.
- **Review fix:** the Business calls entry on the profile page (and the Business calls subtitle) said Scout "phones them once you approve it" / "calls them for you", but approving only simulates the calls (real dialling is limited to the team's test phones, `Outreach.tsx` always sends `mode: "simulated"`). Both now say the calls are rehearsed and simulated for now, and that you can hear one on your own phone, as DESIGN.md requires.
- **Next:** the right column (Bring in reviews, Talk to Scout, Call my phone) still has three quiet buttons; the call section could be one action with the phone number as a text link.
### 2026-12-09 · Claude (Sonnet 5.5) · Business calls: the phone number and Next live in "Hear it on your phone"
- **Why:** the owner could not find where to type their number: the field and "Call my phone" appeared only on the third step, and the step-two "Next" button sat under a 15-row list with the right column empty beside it.
- **Changed:** `Outreach.tsx`, `outreach.css`. The panel shows "Your phone" from the first step (when the server can dial) and keeps the number as the steps advance. The pick step's one button, "Next: what Scout says to N", moved from under the list into the panel, which stays in view beside the list on wide screens (sticky below the header; it scrolls with the page once a call is on show) and sits after the list on phones. "Call my phone" still appears once the pitch is on screen. No API change.
- **Verified:** replay app at 1440 px and 390 px, test-call status mocked as ready: field on the find step, Next stays at the same screen position after scrolling the list, number survives into the pitch step, Call my phone appears there; no overflow, no console errors. `taste-lint` 0 findings.
- **Not verified:** a real test call from the panel (no Bolna agent here).
### 2026-12-09 · Claude (Sonnet 5.5) · "Make it similar to Cadbury Diwali gifting" revises instead of asking what should change
- **Why:** on an open investigation, the follow-up "Make it similar to Cadbury Diwali gifting." did nothing: the rules found no price, origin, category, topic, exclusion or task in it, so the compiler answered "What should change? For example: a price cap…" (the pink box).
- **Changed:** `packages/compiler` (`rules.ts`, `model.ts`). New `referenceFrom` reads "similar to / more like / just like / make it like / inspired by / in the style of / same as X" and "X jaisa/jaise" as a named reference. On a revision it becomes the first topic (the searches read `topics[0]`), so the ads and customer posts are searched with it and every task that reads topics reruns by the existing invalidation table. A pointer ("similar to this", "yeh jaisa") stays the attached capture, a plain "similar ads" names nothing, and a new investigation is untouched. When a model proposes the revision, the guard puts the reference back if it was dropped.
- **Verified:** 8 new compiler tests (the exact sentence, English and Hinglish forms, pointers and "similar ads" refused, create unchanged, guard repair and a model's own wording kept) and an API test over HTTP: create, then revise with the sentence gives revision 2 with topic "cadbury diwali gifting" and the words kept as `said`. `pnpm check` passes.
- **Not verified:** the hosted live-Treg run for this sentence, and how well Meta ad search answers a brand-and-festival phrase (it can still return "Nothing matched"; the page then says to try a wider search).
- **Review fix:** the guard accepted a model's wording of the reference anywhere in its topic list, leaving an older angle first, but the searches read only `topics[0]`. It now moves the matching topic to the front (new test: `["white cast", "Cadbury Diwali gifting campaign"]` becomes `["Cadbury Diwali gifting campaign", "white cast"]`).
### 2026-12-09 · Claude (Sonnet 5.5) · Storyboard on the map from the start, and a three-step path to the video
- **Why:** the "Storyboard" tab appeared in the top nav only once you were already on it, so the step was invisible until reached; and its side column stacked three buttons ("Generating images…", "Download storyboard", "Approve storyboard") with no sense of order.
- **Changed:** `WorkflowShell`, `Workspace` (sidebar), `LockIcon`, `lib/workflow.ts`, `RenderPanel`, `StoryboardImages`, `StoryboardPlayer`, `storyboard.css`, `workflow.css`. Storyboard is always in the nav and the Research sidebar; with no research it is a padlocked, non-link step with the reason in its title and for screen readers, and it opens as soon as research exists (the last research location is kept for the tab in `sessionStorage`, so it stays open from Business calls and the profile). The storyboard's side column is now "Make the video": **Images → Approve → Video**, all three always listed with a tick (done), a dot (now) or a padlock (waiting, with what it waits for). Only the step to do now has a button; Download storyboard is a text link. The preview drops its card and shadow, the empty frame is paper with ink text (not a solid crimson block), and the script checks show the notes first with the passes folded into "N checks passed".
- **Verified:** replay app at 1440 px and 390 px: the nav before and after research; the storyboard with images unavailable (replay default), none ready, and all ready (mocked status): exactly one primary button in each state, no overflow, no console errors beyond the expected 404 for "no storyboard yet". `taste-lint` 0 findings; preview note contrast raised to ink-2.
- **Not verified:** a real image or video run (no provider in replay), so Approve and Generate video were seen only as steps, not clicked through to a finished reel.
- **Review fix:** the remembered research was one tab-wide key, so after switching workspace the Storyboard step pointed at the old workspace's investigation (not found under the new project header). It is now stored with the project id and ignored unless it matches the selected workspace (tests: kept within a workspace, not offered in another, not revived by a page with no research).
### 2026-12-09 · Claude (Sonnet 5.5) · Share sheet: one action, quiet rows
- **Why:** "Share this reel" was a stack of nine identical bordered buttons with no order or emphasis, and a long intro.
- **Changed:** `ShareMenu.tsx`, `workflow.css`. WhatsApp leads as the one filled action ("Send on WhatsApp"); the other apps and Copy link are flat hairline rows in two columns (an odd last row spans both); posting to Scout's own feed is its own "On Scout" group, marked Public, so it is not mistaken for sending; the intro is one short sentence (still says Scout posts only if you pick its feed, or nothing, and that the link works 7 days). Copy link's note is "Copied" / "Not copied", with the press-and-hold link below. No behaviour or link change.
- **Verified:** the dialog mounted in a scratch page (not committed) with and without the feed option at 1440 px and 390 px (centred dialog, bottom sheet on phones): one primary button, no overflow, no contrast findings. `taste-lint` 0 findings.
- **Not verified:** inside a real finished reel (no render provider in replay), and the system share sheet ("More apps") on a phone.

### 2026-12-09 · Claude (Sonnet 5.5) · Business calls and Storyboard: flat, details first
- **Why:** both pages still used the old poster title, shadowed cards, a yellow replay pill and (Storyboard) solid crimson direction blocks; on Business calls the "Who buys from you?" cards sat above the search the page is for.
- **Changed:** `Outreach` + new `outreach.css` (scoped `.ox-page`), `Storyboard` + new `storyboard.css` (scoped `.sb-page`). Business calls: normal title; the search steps lead as a hairline-separated list, "Hear it on your phone" is a quiet column beside it, and "Who buys from you?" moves below the work once the owner sells to businesses (it still leads until they do). Storyboard: the title drops the "Replay sample ·" prefix and the "Storyboard" kicker; shots lead as a hairline-separated run with the direction as plain text next to a hairline (no crimson block); the brief, download and video controls are a sticky column beside them (after them on phones); before a storyboard exists the form takes the page. Claims disclosures lose the green tint. No behaviour changed.
- **Verified:** replay app at 1440 px and 390 px (before/after screenshots): find, pick, pitch, approve and calls run through; storyboard empty state, Write storyboard and the shot list render; no overflow, no new console errors. `taste-lint` 0 findings; `css-audit` equal to main (114 colours, 14 font sizes, 18 radii).
- **Not verified:** image generation, Approve storyboard and the rendered video (no image or render provider in replay); a real test call on a phone; signed-in hosted flow.
### 2026-12-09 · Claude (Sonnet 5.5) · Business profile: the details lead, the call is a side panel
- **Why:** in setup the call card (mascot, consent, a grey disabled button) sat above the profile and the details could not be confirmed until the call was done or skipped. The page read as a poster, then a card, then the content, with three primary buttons on it.
- **Changed:** `BusinessProfile` + `Interview` + new `profile.css` (scoped under `.bp-page`). The name is a normal title; the status tag and the one primary action ("Confirm and continue to research" / "Continue to research") share the top right, so the action is on the first screen. Business details and Who buys from you lead on the left; Customer voice and the call sit in a right column (below on phones), as plain sections divided by hairlines: no cards, shadows, pink box, mascot, entrance animation or dotted background. "Talk to Scout" and "Bring in reviews" are quiet buttons. **Skip the call is gone**: confirming no longer waits on the call, so Confirm does what Skip did (confirm the website profile and continue to the destination). The Replay notes are one plain line instead of a yellow pill.
- **Verified:** replay app with a mocked signed-in session at 1440 px and 390 px (before/after screenshots): details first, one primary per view, no overflow, no console errors; header Confirm confirms the profile and continues; the sample call still adds interview sources and shows "Interview saved"; edit mode swaps the header action for Save and confirm. `taste-lint` 0 findings; `css-audit` equal to `main`.
- **Not verified:** the live Maps-listing form ("Add your Google Maps listing") restyled as a plain form (needs a live profile without reviews); signed-in hosted flow; a real Bolna call.
- **Next:** the same flat treatment for Business calls and Storyboard (they still use `.creative-layout` cards).

### 2026-12-09 · Claude · Casting guard: review fixes for #190

- **Bugs (found by automated review of #190):** (1) the neutral fallback copied the owner's idea into the replacement picture, so an idea like "skin whitening cream" could put the blocked wording back in front of the image and video providers; (2) the matcher caught "light skin" but not "lighter skin", so "Get lighter skin in seven days" passed the check, the repair pass and the hook refusal.
- **Changed:** `castingProblems` also catches comparatives (lighter, fairer, whiter, paler + skin, complexion, tone, face), "make skin lighter" phrasing and "lightens skin". Replacement pictures (casting guard and the rival-hook picture) use the owner's idea only if it passes the same check, otherwise a plain description.
- **Verified:** 4 new tests fail on the old code and pass now (comparatives, idea not copied, clean idea kept, comparative hook refused); creative vitest 60 pass; `pnpm check` green.
- **Follow-up (review of #191):** the first version of the "skin ... lighter" pattern allowed any 20 characters in between, so "deep brown skin wears a lighter kurta" was flagged as a skin-lightening request (an unneeded repair, then a replaced picture, or a refused hook). The reverse-order match now requires a skin-changing construction ("make her skin look lighter", "skin gets lighter", "skin becomes a shade lighter", "skin lighter"); clothing and décor comparisons pass. Regression cases in `checks.test.ts` and `storyboard.test.ts`.
- **Not verified:** the matcher is a word list, so unusual phrasings can still pass; it complements, and does not replace, a person looking at the stills.
### 2026-12-09 · Charan · Agnost evals: starter datasets and deterministic checks

- **Changed:** `evals/agnost/` with 15 review-ask wording rows and 7 peer-benchmark honesty rows (grocery, sweet shop, bakery; Hinglish, Hindi; no medical), run by `packages/onboarding/test/agnost-evals.test.ts` in the normal test run. The rows found two real gaps in the REV-01 wording check, now fixed in `review-ask.ts`: "only happy customers" style gating and "otherwise tell us privately" were not flagged, and "delete your bad review" slipped past because of the extra word. The peer benchmark passed every honesty row.
- **Also:** 10 claim-sourcing rows run against `verifyClaim`. They found a real bug: a claim could state a price or count its own quote did not carry ("plum cake for Rs 50" backed by a quote about Rs 250 still passed, as did "500 customers, 5 stars" backed by "great store"). `verifyClaim` now drops a claim whose text has a number the quote lacks.
- **Verified:** onboarding vitest 184 pass, creative and API storyboard/render/demo tests pass (60); `tsc --noEmit` clean.
- **Not verified:** Agnost-hosted offline experiments, LLM judges, online evals.
### 2026-12-09 · Scout · Readable text colours

- Measured the colour tokens against WCAG AA (4.5:1). Failing: ink-3 (3.28 on paper, 2.89 on mist), ochre (3.92 on mist), forest (4.45 on mist). Darkened those three slightly; added apps/web/test/contrast.test.ts so a new token cannot regress.
- Not changed, reported only: --t-nano (9.6px) and --t-micro (11px) are below a comfortable floor; fixing them moves layouts and needs eyes on screenshots.

### 2026-12-09 · Charan · Agnost AI analytics (local/test only)

- **Changed:** `apps/api/src/agnost.ts` wraps the real spoken-instruction turns (`POST /v1/investigations` and `/:id/revise`) with the Agnost conversation SDK (`agnostai` 0.2.3; Scout calls providers over plain fetch, so there is no supported OTel route). Off unless `AGNOST_PROJECT_ID` is set, and exports only workspaces whose `x-scout-project` starts with `agnost-test-`, so no customer, judge, MiQ or phone-call data is sent while redaction and retention are undecided. One conversation per investigation; user is the test workspace id; agent is `scout-instruction` or `scout-revise`; input, one-line output and success are captured. Never throws into a request. Env documented in `.env.example`.
- **Verified:** 9 new tests in `apps/api/test/agnost.test.ts` on the real routes; tsc clean. One real local run (replay mode, API started with `tsx src/server.ts`, workspace `agnost-test-1209`, input "Find similar Indian bakery ads and check what customers complain about.") appeared in the Agnost project Logs as `scout-instruction`, output "Bakery ads (revision 1)", Success, Dec 9 12:34 AM.
- **Not verified:** a deployed environment, the voice/phone route, token or cost fields (Scout's own cost is not passed). Setup-progress reports to Agnost were switched off (`AGNOST_TELEMETRY=0`).
- **Needs a decision:** redaction and retention before any non-test workspace is exported.
### 2026-12-09 · Charan · REV-01: neutral review invitation (pure rules, nothing sent)

- **Changed:** `packages/onboarding/src/review-ask.ts`: one neutral invitation (EN, Hinglish, Hindi) with the shop's Google review link; the link comes only from the owner's own Business Profile link or an ID-verified Place ID, never a guess; eligibility asks every customer who opted in and is fulfilled, recent and not yet asked (no rating or mood input, so no review gating); a wording check that rejects stars, "good review", rewards and pressure; the customer's own words kept as said, an optional translation that is blocked if it adds praise, rewards or numbers, and nothing ready to paste until the customer confirms. Scout never posts.
- **Not changed:** no sending, no WhatsApp wiring, no UI (WA-02 and the finale cut from 6 Dec stand). This is the tested rule layer for when the ask is wired in.
- **Verified:** 25 new tests in `packages/onboarding/test/review-ask.test.ts` (sweet shop, bakery, kirana examples); onboarding vitest 162 pass; `tsc --noEmit` clean.
- **Not verified:** a real Google review page, a real WhatsApp send.



### 2026-12-09 · Claude · Storyboard craft: prompt, checks, interactive preview

- **Why:** the storyboard prompt was generic and the page was a static list. The team's Hinglish ad-script skill has craft Scout can use (hook levers, one line per shot, a pace budget, a self-check), minus its product-specific prices and claims.
- **Changed:** `STORYBOARD.system` now carries story shape, hook levers, line-equals-shot, 2.6 words/s pacing, spoken Hindi and visual rules, with the grounding rules untouched. New `checkStoryboard` (`@scout/creative/checks`, browser-safe subpath) reports hook, length, pace, call to action and unsourced numbers. The storyboard page has a preview: play at planned length, jump from a timeline, checks beside the frame. No contract change. See [storyboard-craft.md](docs/architecture/storyboard-craft.md).
- **Verified:** 8 new checker tests and 3 prompt-consistency tests; full vitest 770 pass; `pnpm typecheck`, `pnpm lint`, taste-lint 0 new findings. Replay API + web in Chrome at 1440 and 390 px: play, pause, jump to shot 3, the hook warning on the scripted 4 s hook, no console errors, no horizontal overflow at 390.
- **Not verified:** the new prompt against a live model (replay storyboard is scripted); the preview with generated stills (images were off). Hook variations with a picker need a contract field and are left for their own PR.
- **Follow-up (same PR): project skill and Indian casting.** The craft rules moved into `packages/creative/src/craft.ts`, the one source the model prompt, the Gemini still prompt, the video prompt (`shotPrompt`) and the project skill `.claude/skills/scout-storyboards/SKILL.md` all read (a test keeps the skill's rules block equal to the code). Every request now carries a deterministic `direction` (Indian cast for the shop's city, natural range of skin tones, pace). A new `casting` check flags fair/lighter-skin wording in English, Hinglish and Devanagari; `buildStoryboard` sends such a draft back once and then neutralises it. Tests: casting and direction in `storyboard.test.ts`, `casting-prompts.test.ts`, `skill.test.ts`, regex cases in `checks.test.ts`. **Not verified:** that live generated stills show a range of Indian skin tones (needs a person looking at real output).
### 2026-12-09 · Charan · Hinglish subject fixes (found by Agnost test runs)

- **Changed:** `packages/compiler/src/rules.ts` `subjectFrom`: Hinglish glue after the shop kind ("ke", "ki", "ka") no longer erases the subject, and common Hinglish filler (liye, dikhao, dhundo, batao, dekho, karo, kya, kuch, mein, se, par, bhi) is not a subject word. "Kirana store ke ads dhundo aur dekho customers kya shikayat karte hain" was rejected with "What is this about?"; it now compiles to a "kirana store" investigation. "Bakery ke liye cake ads dikhao" was titled "Liye cake ads"; it now says "cake".
- **Verified:** 3 new tests (grocery, sweet shop, bakery, general store); compiler vitest 118 pass; API api/move-intent/phone/ai tests and evals pass (51); `tsc --noEmit` clean.
- **Not verified:** model-assisted compile (rules path only); "Mithai ki dukaan ke ads" still reads as "dukaan" (known limit, not changed).


### 2026-12-08 · Charan · RESEARCH-REL: topic match by whole word

- **Bug:** `makeEvidence` matched scope topics by substring, so "tea" matched "steam"/"team" and "oil" matched "boil". That inflated `matchedTopics` and the "N of M posts mention X" insights.
- **Changed:** `mentionsTopic` in `packages/research/src/normalize.ts` matches whole words or phrases only (any script, plural s/es allowed, case and spacing ignored).
- **Verified:** 5 new tests in `packages/research/test/topic-match.test.ts` fail before, pass after; research package vitest 38 pass; `tsc --noEmit` clean. Full-suite run left to CI.

### 2026-12-08 (08:10) · Claude (Sonnet 5.5) · This week's move, with its receipts, in the signed-in app
- **Why:** the home page showed the full street report (reasons with receipts, what not to lead with, the shops nearby) for a Maps link, but in the app the same question ("Iss hafte kya promote karu?") produced only one spoken line and a link, though the report was already kept on the move's revision (STREET-03).
- **Changed:** `MoveCard` is now one shared component (extracted from `WeeklyMove`) used by the home page and the workspace, so both show the same answer for the same shop. The workspace shows it when the move comes back with its street report (`moveStreet()` reads `revision.street`), with Make this reel going to the storyboard and a Close link; moves recorded before 0.15.0 keep the old spoken-line banner. New suggestion "What to promote this week" in the workspace's Try saying row, since typing the exact phrase was the only way to ask. No API change.
- **Verified:** `moveStreet` unit tests; driven in the replay app (shop built from a website link): suggestion fills the box, Ctrl+Enter shows the card, focus moves to it, Make this reel points at the storyboard, Close removes it, no console errors, no overflow at 1440 px and 390 px. `taste-lint` 0 findings; `css-audit` equal to `main`.
- **Not verified:** the signed-in hosted flow and live Treg research (replay only). In replay, a profile built from a Maps link carries a synthetic Maps URL the street lookup cannot read ("Could not read the place's name"), so replay needs a profile from a website link to ask the move; live Maps URLs are not affected.
- **Next:** decide whether the move should also open the workspace by default after onboarding, and whether the card should sit in a side panel instead of above the prompt.
### 2026-12-09 · Scout · Single-Space voice key

- Stacked on #182: Space now starts and stops the mic with one press, with the same field/button/link/dialog/modifier/repeat/IME guard. Double-Space stays as a setting ("Double-Space to talk").
- Listener moved to the window so it works when nothing is focused; page scroll is only taken when the key actually fires.
- Wispr Flow dictates on its own hold key (fn), not Space, so they do not collide; its typed text lands in a field, which the guard ignores.

### 2026-12-08 · Codex · Workspace double-Space activation

- Added a scoped keyboard handler to the research workspace that invokes its existing microphone control after two Space presses within 350 ms.
- Input fields, buttons, IME composition, modifier shortcuts, hidden tabs and modal dialogs are excluded.
- The continuous voice lifecycle is supplied by the parent voice-session PR. Real microphone and simultaneous native Instinct activation remain unverified.



### 2026-12-08 · Charan · VOICE-03: safe mic lifecycle, continuous turns, opt-in activation

- **Changed:** (1) Mic sessions are owned by one guard: a double tap or a reopen cannot stack two streams, and a session still waiting for browser permission when the page unmounts or the owner cancels releases the mic instead of leaving it on and reports nothing. Browser recognition ignores callbacks after unmount. (2) New "Keep talking" option (off by default, only the owner's own mic tap starts it): after Scout's spoken reply has finished and been quiet for 300 ms the mic reopens by itself; it stops on two silent turns, 8 turns, any mic error, the owner's stop tap, a language switch, or the tab being hidden. Needs "Send when I stop". (3) `whenSpeechIdle` tracks our own voice so the mic never listens to it. UI is otherwise unchanged (one checkbox in Voice options).
- **Files:** `apps/web/src/lib/voice.ts`, `voice-session.ts` (new, pure rules), `apps/web/src/app/Workspace.tsx`.
- **Verified:** 12 new tests in `apps/web/test/voice-session.test.ts` (turn rules, guard, speech-idle gate with fake timers); voice.test.ts unchanged and passing; `tsc --noEmit` clean. Browser: existing `scripts/e2e-voice.py` 22/22 and new `scripts/e2e-voice-continuous.py` 7/7 against a replay build with a scripted SpeechRecognition; 390 and 1440 px screenshots of the option row checked, no horizontal overflow.
- **Review fixes (same PR):** (1) a recorder that throws after permission (MediaRecorder/AudioContext) now releases the stream and the session guard; (2) Chrome's "no-speech"/"aborted" recognition errors are quiet turns, not failures; (3) the mic button turns into Stop while the permission prompt is open and cancels it (`pending`); (4) a watchdog (8 s + 90 ms per character, capped at 30 s) opens the speech-idle gate if `onend` never fires. e2e-voice-continuous.py now 16/16 (adds no-speech, aborted, not-allowed, pending cancel and a throwing recorder on a scripted mic); it fails on the previous head. Unit tests 16 in voice-session.test.ts.
- **Not verified:** a human voice on a real mic (VOICE-02 still open); Chrome's real permission prompt (scripted getUserMedia only).

### 2026-12-08 · Charan · MEAS-01: retyped codes, channel funnel

- **Changed:** campaign codes match after case, spaces, hyphen and dash differences; fulfilling a reference is case-insensitive; each channel shows inquiries and fulfilled orders by the code quoted; the page warns when half or more of recorded revenue has no code.
- **Verified:** 3 new tests in `apps/web/test/campaign-outcomes.test.ts` fail before and pass after; web and onboarding vitest pass; `pnpm typecheck` clean.

- Follow-up: campaign + records persist in localStorage scoped by workspace (validated on restore, dropped 7 days after expiry, delete button, coordinated across open tabs, and `mostlyUnattributed` calculated from uncoded fulfilled revenue regardless of attribution model), so week-long offers survive reloads safely. 6 new tests.

### 2026-12-08 · ChatGPT · MEAS-01 local campaign measurement

- Added optional campaign snapshot, source codes, tagged copy, manual inquiry/fulfillment and transparent first/last/linear allocation to existing offer page. No extra provider calls, storage, identity stitching or external writes. Tests authored for unknown, duplicate, expiry, capacity and exact revenue conservation; CI pending. See docs/architecture/measurement.md. Durable events and live pilot are separate gates. Added synthetic desktop/mobile browser coverage for approval, source code, inquiry vs order, linear credit, and paused sharing after edit. First browser run found an inaccessible exact select label; added explicit accessible names rather than weakening coverage. Treg provider-specific catalog schemas verified; no account calls.

### 2026-12-08 · Charan · GEO-01: related categories and spaced PINs

- **Changed:** the peer sample uses the exact primary category when it gives 3 or more peers; otherwise a small India-first alias table and additional categories widen it, and the report says "related categories". A spaced PIN (`411 001`) reads as `411001`.
- **Verified:** 3 new tests in `packages/onboarding/test/local-peers.test.ts` fail before and pass after; onboarding and web vitest pass; `pnpm typecheck` clean.
- **Follow-up:** the reviews finding adds "more than N of M peers" and the reviews needed to reach the peer median (`standing()`, valid counts only, 3+ peers). 2 new tests; onboarding vitest 137 pass.

### 2026-12-08 · ChatGPT · GEO-01 peer benchmark

- Added India PIN/category cohort and explicit city/distance fallback, stable IDs, duplicate handling, coverage and median/index, removed cheap-reach inference and misleading nearest-rival language. Weekly move consumes scoped facts and uses purchase CTA. Edge tests authored; CI pending. Follow-up covers transitive stable-ID aliases, unknown owner identity, API-level filtered sample/coverage, failed ad check and sparse sample, and recommendation/CTA behavior. No proprietary data or extra provider calls. Behavioral catchment and international adapters deferred until observed evidence. Provider parser audit: missing/invalid review counts are no longer coerced to zero; regression test covers absent, negative, fractional and explicit zero counts. Accent folding preserves Indic category marks.

### 2026-12-08 · Grok · A same-named shop in another city emptied the call list

- **Why:** A live search for cafés in Bareilly returned 189 places and kept none: every one was further than 10 km from a pin titled Ajanta Sweets & Bakes. The radius is measured from that pin. With no street address on the profile, Scout searches the name and takes the first listing that roughly matches, so a same-named shop outside Bareilly makes the whole city look too far. The filter is the one that was already there when a call was placed; the pin it measures from is what moved.
- **Changed:** If that pin sits more than 25 km from the listings that name the area in the search, the radius is measured from those listings instead. A profile that names its city is no longer pinned to a same-named shop in another city.
- **Verified:** `packages/onboarding/test/outreach.test.ts` 23/23, including a Delhi pin against Bareilly cafés and the old nearby-street case. No Treg token here, so this was not re-run as a live Maps search.

### 2026-12-08 · Grok · Mic button label sits in the middle

- **Changed:** the welcome button (“स्काउट से बात करें” / “Talk to Scout”) centres its label on both axes. The line box no longer inherits the page’s 1.55 leading, which had left the words sitting in the upper part of the black button.
- **Verified:** Chrome at 1440 and 390. The ink is centred horizontally and 0.7 px above the button’s middle in both languages.

### 2026-12-08 · Grok · Business calls stay open, and the setup call can be skipped

- **Why:** On the hosted site, Find business customers opened `/app/outreach` and the account gate sent a draft profile straight back to `/app/onboarding?next=outreach`. The interview was the only way to confirm, and it had no skip. After setup there was also no workspace link to the calling screen.
- **Changed:** A profile that exists can open business calls before it is confirmed. Research and the other pages still wait. The setup interview has **Skip the call**, which confirms the website profile and continues (to calls when that was the destination). Who buys from you stays on the calling screen, so the owner can switch to other businesses or both later, and the search opens then. Research, the profile header, and the profile itself link to Business calls. `/outreach` is served and sent to `/app/outreach`.
- **Verified:** `pnpm check` (725 tests, typecheck, web build). taste-lint 0 new findings. Chrome at 1440 and 390: a People profile shows the switch, Both opens the search, a signed-in draft stays on calls and is still sent back from research, Skip the call confirms the profile and lands on calls. No console errors.
- **Not verified:** the hosted site, a real Bolna interview, a real microphone.

### 2026-12-08 · Grok · compose-smoke finds the round mic

- **Changed:** the voice check looks for the round mic on an empty investigation, and the "Scout is listening" line no longer changes the field's height, so removing a capture is a click that lands.
- **Verified:** `SCOUT_URL=http://127.0.0.1:5173 python3 scripts/e2e-voice.py` 22/22. taste-lint 0 new findings.

### 2026-12-08 · Grok · Sentence pass reverted

- A larger-type pass (language as words, hairline field, no caption) was tried and put back. The screen that stays is the mic in the middle, the field at the bottom, evidence as type, and no search-budget control.

### 2026-12-08 · Grok · Search budget control leaves the composer

- **Changed:** the "Search budget / up to 4" select is gone from the investigation composer. A new instruction still asks for four searches, the previous default. The server cap is unchanged. The receipt still says how many of those searches ran.
- **Verified:** Chrome at 1440 and 390, empty and after a replay run. The posted body is `budget: { maxCalls: 4 }`. taste-lint 0 new findings.

### 2026-12-08 · Grok · Voice-first investigation, then type instead of cards

- **Changed:** a new investigation is a mic in the middle and one field at the bottom. Paste-a-link, the screenshot tray, and the three step cards are behind quiet disclosures. After a search, findings and evidence are a column of type with hairlines. The green pills, coloured card strips, and note-shadows are gone. "Customer said" stays indigo; inferred lines stay ochre.
- **Verified:** Chrome at 1440 and 390 on the local replay API. A sample sentence fills the field, Investigate returns receipts, and the composer stays at the bottom. No console errors. taste-lint 0 new findings. css-audit colour literals 114 (was 119), font sizes 13, radii 18.
- **Not verified:** a real microphone, the hosted site, Safari.

### 2026-12-08 (05:40) · Claude (Sonnet 5.5) · Landing revamp 2: business calls and a "Built with" strip
- **Changed:** a new landing section, `BusinessCalls`, explains business search (who to reach, pick, approve what Scout says, Scout calls) with an invented call sheet and a plain note that calls are a rehearsal today. A slow "Built with" strip (`Stack`) under the hero names the services Scout really uses, instead of a "trusted by" row. New `landing-v5.css`; footer link "Business calls". Also carries commit 7da1ed7 (one hero, steady phone demo box), which PR #167 merged without.
- **Verified:** screenshots at 1440 px and 390 px; layout shift 0 on the production build at both sizes (the dev server shows 0.008 and 0.018 from font loading in the hero, not from these sections); reduced motion turns the strip into a wrapped static list; `css-audit` unchanged from `main`; `taste-lint` 0 findings.
- **Not verified:** nothing is live here. The call sheet is an invented example, and calls to businesses stay simulated (docs/voice/phone.md).
- **Follow-up (logos):** the "Built with" strip now shows each service's own mark, in one ink colour, from `public/brand/stack/` (Simple Icons CC0 for nine; the icon files Treg, Sarvam, Bolna and Composio publish; Wispr Flow's existing PNG). Used only to say we use the service. Review fix: with reduced motion the list now wraps instead of being clipped.
- **Follow-up (logo alignment):** the logo sat lower than the text because the row was baseline-aligned. Name and role now share a baseline inside `.stack-text`, and the logo is centred against that block (measured: centre offset 0 px at 1440 px and 390 px).
- **Next:** official press-kit marks in `/public/brand/` if the team wants logos; phone menu below 1080 px; story and receipts sections.

### 2026-12-08 (04:30) · Claude (Sonnet 5.5) · Business search: keep the way back through onboarding
- **Changed:** `/app/outreach` now survives the profile-setup redirect. `businessSetupHref()` adds `next=outreach` and `setupDestination()` returns `/app/outreach` for it (before, the user finished onboarding on `/app`). `Outreach.tsx` no longer shows "signal is aborted without reason" when the dev-mode double effect cancels its first profile request.
- **Why:** AccountGate sends a signed-in user whose profile is not confirmed to onboarding from any `/app` page. That gate is intended; losing the destination was the bug.
- **Verified:** new `apps/web/test/workflow.test.ts` (4 cases, two failed before the change); `pnpm check` green (724 tests); phone-size run of the local replay flow through business search with no alerts and no console errors; the red banner is gone on the dev server.
- **Not verified:** the signed-in hosted flow (accounts are off in the keyless local run). Calls on this page are simulated by design; the page says so, but the headline "Scout calls them for you" overstates it.
- **Next:** decide whether `/outreach` (without `/app`) should redirect, and whether business search needs a nav link (today the only link is on the profile page after choosing B2B).

### 2026-12-08 · ChatGPT · PERF-01 provider deadline

- Propagated lookup deadline to Maps short links and Treg fetch; 504 on timeout; no failed cache. Cancellation test and `pnpm check` verified after merging `main` (#160, #166, #167). No live performance claims.
- ENTRY-01 #162 and PRICE-01 #163 merged after all four CI jobs and hygiene passed; production deployment and real microphone/WhatsApp still unverified.

### 2026-12-08 (03:20) · Claude (Sonnet 5.5) · Landing revamp 1: nav, headline, demo panel, footer

- **Why:** the owner shared eleven reference sites (YC-style product pages and illustrated footers) and asked for the landing page to follow their patterns instead of components that read as AI-made. This is the first slice; the app workspace and the other sections are later PRs.
- **Changed:** a new `styles/landing-v4.css` (loaded after `landing.css` and `voice-first.css`, so nothing old was edited): plain nav links with Sign in as the one pill; headline second half muted instead of italic rani; the second hero centred, with the demo window on a rani panel under the call to action; a footer of Product, Company and Resources columns, a hairline, the copyright line with the made-for badge, and a block-print flower band (`BlockPrint.tsx`, drawn in SVG, no asset). `DESIGN.md` changed on purpose: headline rule, rani use, and new Nav, Demo stage and Footer entries. Stacked on #166.
- **Left out on purpose:** "Backed by" lines, customer-logo rows and stat numbers from the references. None of it is true for Scout. The real "Built for Bharat, Scaler × Wispr Flow" badge stands where they put theirs, and the footer has no invented social links.
- **Verified:** production builds at 1440 and 390 px (plus 1024 and 820 for the nav); layout shift while the hero plays 0.0019 at 1440 and 0.0001 at 390 (budget 0.01); `pnpm check` 719 tests; taste-lint 0 findings; css-audit budgets unchanged (13 font sizes is `main`'s count). Before and after shots are in the session artifacts.
- **Not verified:** Safari and Firefox, a physical phone, and a fresh-context design review (not run). The muted headline is large text at about 4:1, which meets the 3:1 rule for display size; small muted text elsewhere is the separate grey-token issue.
- **Next, if kept:** the story and receipts sections, the app workspace, and a phone menu (links are still hidden below 1080 px). The owner then pointed out that the page opened with two stacked heroes that read as the same introduction twice (the voice-first lookup, then "Just talk." with its own pitch and a second primary button). Merged into one: the lookup stays the only headline and action; the demo moved up under it as the product shot; the second headline, pitch paragraph, "Talk to Scout" button and "See how it works" link were removed (the lookup keeps its "Prefer to talk? Start with Scout" link and the nav keeps How it works); the three proof points and the made-for badge were kept. Moving the demo up exposed an existing instability: on a phone its receipt line wrapped to a third line at "Scout searches" and pushed the page 17 px, so the strip now reserves three lines at 760 px and below. Phone layout shift: 0.0219 before, 0 after.

### 2026-12-08 (02:10) · Claude (Sonnet 5.5) · Five objective medium visual bugs

- **Changed:** (1) the new-research column may shrink (`minmax(0, 1fr)`), so a long unbroken word in the capture title no longer widens the whole page; (2) the closing "Try the research demo" link is cream on the rani stage; (3) the sound button is cream on the dark story bar; (4) the "Made for" badge wraps inside the screen; (5) an empty column says nothing matched and suggests a wider search. Stacked on PR #160.
- **Verified:** on production builds against the local replay API. (1) a 120-character word in the ask box: page width 1,211 px before, 390 px after; (2) link colour rgb(20,20,20) to rgb(255,246,234); (3) rani on the dark bar measured about 1.9:1, now cream; (4) the badge's right edge 444 px on a 390 px screen before, 372 px after, with "Wispr Flow" visible; (5) the message appears in the empty column. `pnpm check` (704 tests), taste-lint 0 findings, css-audit budgets unchanged.
- **Not verified:** (5) used a response with the ads removed (replay data never leaves a column empty), so it is a stand-in, not a real empty search. The original "cards touch the right edge" report did not reproduce on an empty new-research screen; it did with a long unbroken string.
- **Not done:** the other four medium issues (muted-grey contrast token, story speech bubbles, phone workspace navigation, phone landing menu) are design changes and wait for the revamp.

### 2026-12-08 (00:50) · Claude (Opus 5.5) · Fix the five high-priority visual issues

- **Changed:** (1) storyboard stills keep their ratio (`height: auto`, `workflow.css`); (2) the FAQ intro stops being sticky once it stacks, at 860 px and below (`landing.css`); (3) the phone prompt box grows with its text (`field-sizing: content`, a two-line floor) and drops the keyboard hint on small and touch screens, so the budget and the button share one row (`app.css`); (4) the desktop details panel is sticky under the top bar, scrolls inside, and returns to its heading on each new card, using the bar's measured height because it wraps between 981 and 1280 px (`app.css`, `Workspace.tsx`); (5) "Go back to the original" (and "restore/revert to the original") restores revision 1, and when Scout does have to ask which version, it offers up to four "Restore revision N" buttons that restore on one tap (`rules.ts`, `lib/clarify-option.ts`). The "Go back to the original" chip is hidden on revision 1.
- **Correction to the QA entry below:** issue 5 is not only offline. A restore must be heard by the rules even when a model proposes one, so the hosted AI path asked too. The new model-stub test fails on the old rules.
- **Verified:** six new compiler tests plus one intent case fail on `75e6197` and pass now; `pnpm check` (704 tests) and `pnpm demo:replay` pass; taste-lint 0 findings; css-audit budgets unchanged (119 colour literals, 12 font sizes, 18 radii). Before and after at 1440 and 390 px on production builds: stills 240 × 1280 → 240 × 427 (page 9,200 → 5,359 px); FAQ gap −211 → +32 px at 390; prompt row 129 → 42 px at 390 with the text fitting; panel heading y −603 → 85 at 1440. The restore flow ran in a browser on the local replay API (chip, then a vague phrase, then a button). The screenshots are in the session artifacts, not the repo.
- **Not verified:** Safari and Firefox (`field-sizing` falls back to the two-line floor), a physical phone, the hosted site (still on contracts 0.12.0), and the phone-call channel reading the new options aloud (covered by the existing `phone.ts` path, no call placed).
- **Next:** the nine medium and nine low issues from the QA entry.

### 2026-12-08 · ChatGPT · PRICE-01 manual offer draft

- Added /app/offer and workspace entry, product dictation, integer-paise checks, stock/expiry and owner-checked comparison freshness, approval invalidation and WhatsApp chat-picker handoff. No inventory persistence or automatic sends. Unit tests authored; CI and phone checks pending.




### 2026-12-08 · ChatGPT · ENTRY-01 fewer turns and exact listing handoff

- Start at shop name/area instead of role selection; manual/agency path remains. Final voice transcripts initiate lookup, explicit spoken yes/no confirms or rejects; interim-only text never auto-acts. Fixed generated Maps URL to round-trip through exact-ID profile setup. Added mocked signed-in desktop/mobile browser journey and corrected subpixel viewport tolerance (observed 0.9999987). CI pending.


### 2026-12-08 · ChatGPT · ENTRY-01 latency fast path

- Owner identity confirmation uses `/v1/shop-lookup`: one Maps search instead of a full street report (reviews, rivals and ads deferred). Bounded public identity cache and concurrent request coalescing; 12-second browser wait cap, retry/manual escape. Server-Timing on misses/joins. Provider latency still unmeasured; CI tests authored for one search, coalescing and rate limits.


### 2026-12-08 · ChatGPT · ENTRY-01 voice-first entry

- Centered the public lookup, inline architecture, mobile FAQ, removed landing/account sound icon; added owner voice/text welcome and live Maps confirmation, existing Bolna interview handoff, bird body motion and terminal call cleanup.
- Verification: source inspection only; CI and physical mic/phone/visual checks pending. No provider config or production deploy changed. PRICE-01 and WhatsApp policy/verification plan in `docs/product/voice-first-finale.md`.


- Follow-up: repaired stale browser smoke selectors and merged current main without discarding concurrent work. CI pending.

### 2026-12-08 · Charan · Compiler: read lakh, lac and crore in price caps

- **Changed:** `num()` and `AMT` in `packages/compiler/src/rules.ts` now take lakh, lac and crore as multipliers next to k. Before, "under 1.5 lakh" set a cap of 1.5 rupees.
- **Verified:** new `Indian amount words` tests fail before (4) and pass after; `pnpm typecheck` clean; full vitest in 3 shards.

### 2026-12-08 · Charan · Exports: keep non-Latin titles in vault note names

- **Changed:** `slug()` in `packages/exports` now keeps letters, numbers and combining marks in any script. Before, a Hindi title became `untitled`, so two investigations wrote to the same vault note.
- **Verified:** new test in `packages/exports/test/exports.test.ts` fails before and passes after; `pnpm typecheck` clean; full vitest 694 pass in 3 shards.

### 2026-12-07 (night, 23:45) · Claude (Opus 5.5) · Visual QA of the live site and main

- **Checked:** every public page and the app screens at 1440 and 390 px, on https://scout-cloud.vercel.app (public pages and read-only demo) and on a production build of `75e6197` in keyless replay with AI off. 23 issues: 5 high, 9 medium, 9 low. The report with screenshots is in the session artifacts, not the repo.
- **High:** storyboard stills render 240 × 1280 (`workflow.css:412` needs `height: auto`); the sticky FAQ intro covers the first answer on phones (`landing.css:2873`); the phone prompt box crops its text and squeezes the "Scout is listening" pill; desktop source details open above the visible area (`app.css:703`); the suggested "Go back to the original" asks which version instead of restoring (`rules.ts:223`, offline rules).
- **Not changed:** no code. CSS fixes for the stills, the FAQ, the new-research right margin, the hero margin and the "Confirmed" badge were tried by injecting them in Chrome and worked.
- **Not checked:** signed-in Google accounts, real mic, real calls, Safari, physical phones. Feed and business pages were viewed with stand-in reels.

### 2026-12-07 (night) · Antigravity (Gemini 4 Hydrogen) · Skills: add repo-local code-style skill

- **Changed:** added `.agents/skills/code-style/` (`SKILL.md` and `references/{python,react-native,react-web,web-api,workers}.md`).
- **Verified:** `node scripts/check-pr-policy.mjs` passes against `origin/main`, relative reference links in `SKILL.md` resolve, and YAML frontmatter parses. `evals/agent-context` ablation was not run (added as an opt-in skill alongside `high-agency` without changing `AGENTS.md`).

### 2026-12-07 · Claude (Sonnet 5.5) · The six stacked PRs for the re-scoped finale are open

- **Opened (each targets the one before it; merge in this order):** #153 MOVE-02 app wiring → #154 the re-scope docs → #155 SHARE-01 share menu → #156 contracts 0.16.0 (FEED-01, on its own as the repo rules ask) → #157 FEED-02 API → #158 FEED-03 screens. #153 targets `main`.
- **Main moved while this was being built** (Codex's #144 to #149, #152, and the DIR-01 docs). **#145 already shipped the workspace's "Make this reel" button and the storyboard's pinned `fromMove`**, which duplicated half of the MOVE-02 branch, so that half was dropped in the merge and #153 now holds only what #145 listed as remaining (the landing button through sign-in, the one-time ask, the storyboard writing the reel by itself). In the docs, main's new MOVE-03, FLOW-01 and PRICE-01 rows are kept and Harsh's 6 Dec drops (WA-02, OWN-01, REV-01) stay dropped. **Open question for the owner:** PRICE-01's WhatsApp send was behind WA-02; decide how the price card reaches regulars.
- **Verified:** after merging main, typecheck, `apps/api` (240 tests), `apps/web` (84 tests), the workspace import guard, taste-lint and the css-audit budgets pass on the stack, and `check-pr-policy` passes on every PR against its parent. In Chrome at the top of the stack: the landing-to-reel path, the feed, a business page (visitor, owner, another owner, unknown handle) and Share this reel → Post on Scout feed → the post. Not run on a phone, Postgres or R2.
- **Status note:** these five rows are updated on #158's branch only, so each earlier PR's own `plan.md` still shows its earlier status until the stack lands.

### 2026-12-07 (night, 01:09–01:45) · Claude (Opus 5.5) · DIR-02: Scout's code today, the field, the direction

- Read the whole repository and the live site. Mapped 198 Round 2 repos; the list is in `docs/research/competition/round2-repos-2026-12-07.txt`. Read the official hackathon page and press coverage.
- New threat found: Meta's free WhatsApp Business AI and Business Agent.
- Read on prior attempts (Dukaan, JioMart, Vyapar promos) and three field experiments (Kenya SMS training, Mexico card terminals, CHI 2025 WhatsApp sellers).
- Read full X threads (our own launch thread, the 1.07M-view MRP thread, the Wispr CEO's India thread, a quick-commerce CPM thread, a back-to-kirana post) and two more Hindi shopkeeper videos.
- Wrote `docs/research/2026-12-07-codebase-competition-direction.md`. `docs/direction.md` gets a new §7c, three decisions marked "needs OK" and pick-up item 8c. New backlog rows KIRANA-01 and ORD-01.
- Brings in the 7 Dec deep-research commit, which was pushed after PR #143 merged and so was missing from main.
- Fixed `apps/api/test/outreach.test.ts`, which read the real clock and failed between 10 pm and 8 am IST.
- Verified: the outreach test file passes 13/13. The full suite had 626/627 before the fix, and the only failure was this one. Internal links checked. Claims checked against linked sources; single posts and videos marked anecdotal.
- Not done: whether the finale includes a fresh 24-hour build; a real shop's consent; WhatsApp Cloud API work (WA-02).

### 2026-12-06 (evening) · Claude (Sonnet 5.5) · The Scout feed screens (FEED-03)

- **Changed (web only; needs FEED-01 and FEED-02):** two public routes outside the sign-in gate, each its own lazy chunk: **`/feed`** (one reel per screen with scroll-snap; the reel on screen plays, the ones next to it load, the rest are still pictures; muted until the viewer taps "Sound on"; tap to pause; the next page loads two reels before the end; `?b=<handle>` shows one business, `?post=<id>` opens at a post) and **`/b/<handle>`** (logo, name, `@handle`, bio, a grid of its reels). The signed-in owner, on their own page only (the page opens the account's workspace first, trying the tab's choice then the others, because a public page skips the sign-in gate; fixed after review), also gets "Edit your page" (bio, logo: cropped to a square and shrunk in the browser, then checked again by the API) and "Take down" on each reel. A business with no logo shows the first letter of its name. The share menu's first row is now **Post on Scout feed** (one tap, then it turns into a link to the post); its intro line says Scout posts to its own feed only when that row is picked. Landing footer links to `/feed`. Vercel rewrites for both routes in `apps/web/vercel.json` and `scripts/vercel-build.mjs`. New files: `apps/web/src/feed/` (`Feed`, `BusinessPage`, `Avatar`), `lib/feed.ts`, `lib/logo.ts`, `styles/feed.css`.
- **Verified:** `pnpm typecheck`; 111 tests across web, contracts and the feed/accounts API suites; `taste-lint` 0 findings; `css-audit` unchanged at 119 colour literals, 12 font sizes, 18 radii. In Chrome, at 390 px and 1440 px against a replay API with four real MP4s from three businesses (screenshots read): only the active reel plays and the previous one pauses after a scroll; sound toggle and tap-to-pause work; deep link opens at the right reel; `?b=` shows one business; the business page for a visitor, for the owner (bio edit saved, a reel taken down, the count dropped) and for another signed-in owner (no edit or take-down controls); a logo upload (a 600×400 picture came out as a 256×256 square on the page; a text file was refused with a clear message; removing the logo brought the letter back); an unknown handle gets a plain "no business with that name" page; with "reduce motion" on, nothing autoplays and the video's own controls show; the whole path from the real storyboard screen (Share this reel, Post on Scout feed, "On the Scout feed", opens the feed at that reel). Two layout bugs found this way and fixed before commit: the business page's grid column grew to 1012 px on a phone (a sideways-scrolling page), and the page had a large gap under the header.
- **Not verified:** on a real phone (iOS Safari autoplay and the address bar's effect on full-height reels; a logo taken with the phone camera, including HEIC photos), on Postgres/Supabase and on R2. The owner check on an account-enabled server was run in Chrome against mocked account responses (a signed-in agency with two workspaces, only the second owning the page; a signed-out visitor), not with real Google sign-in.
- **Known gaps:** (1) A name with no Latin letters, such as «शर्मा स्वीट्स», gets the handle `shop` (then `shop-2`, …): readable, not good, and it can't be changed. A fallback built from the category and city would be better. (2) `/feed` and `/b/<handle>` are drawn in the browser, so a link pasted into WhatsApp shows Scout's generic preview card, not the business's. (3) No report button and no review before a post goes public (see FEED-02).

### 2026-12-06 (evening) · Claude (Sonnet 5.5) · The Scout feed API (FEED-02)

- **Changed (API only; needs contracts 0.16.0 from FEED-01):** migration `0013_feed.sql` (`feed_pages`: one per workspace, the handle is its ID; `feed_posts`: a post points at a finished render job; created on first use too, like the render tables) and `apps/api/src/feed.ts` with a memory and a SQL repo. **Owner (signed in, own workspace):** `GET` and `PUT /v1/business/page` (bio, logo; the handle never changes), `POST /v1/business/posts` (`{investigationId, jobId, caption?}`; makes the page from the profile's name on the first post, handle `masala-co-cafe`, `-2`, `-3` on a clash; posting a job twice returns the same post), `DELETE /v1/business/posts/:postId`. **Anyone, read only:** `GET /v1/feed` (newest first, cursor, 1 to 30 a page), `GET /v1/businesses/:handle`, `…/logo`, `GET /v1/feed/:postId/video` and `/poster` (a short-lived signed R2 link, or the bytes). Posts carry `replay`, decided when the post is made from what the reel was built from (its revision's runs and evidence, a weekly move's street report, the profile's sources: `reel-provenance.ts`), not from the server's mode at that moment, so a reel made on the sample and posted after going live still says replay, and live research is never labelled replay by a replay server. One replay input makes the reel replay; with no readable research it says replay. A logo is accepted only as a PNG, JPEG or WebP data URL under 150 KB whose first bytes match its type (no SVG), and is served with `nosniff` and a `default-src 'none'` policy.
- **Verified:** `pnpm typecheck`; 18 new tests in `apps/api/test/feed.test.ts` (routes, handles, logo checks, and one repository suite run on both the memory repo and the SQL repo against the real migrations on PGlite) and new assertions in `accounts.test.ts` with sign-in on: signed out, the feed reads fine and every write is refused. Checked that dropping `/v1/feed` from the public list makes that test fail.
- **Not verified:** on Postgres/Supabase itself (PGlite only) and on R2 (a fake signer); nothing has called it from a browser yet (FEED-03).
- **Known gap (replay label):** a storyboard written by the canned sample writer over live research can't be told apart, because the writer's mode is not stored with the storyboard; that needs a contracts field. Only reachable by switching a server from live to replay.
- **Known gap:** no way for a visitor to report a post, and no review before a post is public: an owner's tap is the only gate. Taking a post down is the owner's. A report link needs a contact address the team has to choose.

### 2026-12-06 (evening) · Claude (Sonnet 5.5) · Contracts 0.16.0: the Scout feed (FEED-01)

- **Changed (contracts only, additive):** `FeedHandle`, `PublicBusiness` (handle, name, bio, city, logo path: nothing private from the profile), `FeedPost` (a posted reel, with `replay` so replay data is never shown as live), `FeedPage` (newest first, cursor), `BusinessPage`, `OwnPage`, `PublishReelInput` (the render job is the reel; caption optional) and `PageEditInput` (bio and logo; the handle never changes). `CONTRACTS_VERSION` 0.15.0 → 0.16.0. No route or table yet: those are FEED-02.
- **Verified:** `pnpm typecheck`; 6 new tests in `packages/contracts/test/feed.test.ts` (handle rules, post and page shapes, malformed ids refused, caption trimmed, handle not editable).
- **Not verified:** nothing runs against these yet.

### 2026-12-06 (evening) · Claude (Sonnet 5.5) · Share menu on a finished reel (SHARE-01)

- **Changed (web only):** "Send on WhatsApp" becomes **Share this reel**, the one button; "Download video" stays a text link. It opens a native `<dialog>` (a card on a computer, a sheet from the bottom on a phone) listing WhatsApp (the WA-01 message, unchanged), X, Telegram, Facebook, LinkedIn, email, **Copy link**, and **More apps** where the browser has a share sheet (`navigator.share`: Instagram, Messages and every installed app on a phone). All are plain links to the signed 7-day reel link; Scout posts nothing. New: `apps/web/src/lib/share.ts` (targets, share sheet data, copy), `apps/web/src/app/ShareMenu.tsx`, styles in `workflow.css`. If no share link can be made, Download stays the button, as before.
- **Verified:** `pnpm typecheck`; 7 new tests for the links (`apps/web/test/share.test.ts`); taste-lint 0 findings; `css-audit` unchanged (12 font sizes, 18 radii). Chrome at 390 and 1440 px on the replay API with only the render and share endpoints faked: one primary button in the panel, every row and link as expected, focus moves into the dialog, Esc closes it, Copy link writes the link to the clipboard and says "Copied", More apps sends `{title, text, url}` to the share sheet, no horizontal scroll, no console errors.
- **Not verified:** on a real Android or iOS phone (the actual share sheet and the apps behind each link); X, Telegram, Facebook and LinkedIn opening with the link filled in (the links follow each service's documented share URL, none was opened). Facebook and LinkedIn read the page behind the link, and a signed link that redirects to a video may show no preview card there.

### 2026-12-06 · Codex · Workspace import boundaries (QUAL-01)

- Added a TypeScript source check to local and CI checks. It rejects undeclared Scout package imports and private entry points, including relative imports across workspace boundaries. Declared the web app's existing exports-package dependency, removed five unused direct Zod declarations, and removed the retired Contributors generator.
- Verified a frozen install, deliberate violations, lint, typecheck, 621 tests, web build, and the synthetic replay journey. Rendering tests used a local FFmpeg build with subtitle support. Hosted deployment and live provider calls were outside this check.
### 2026-12-06 · Codex · Weekly-move concurrency (MOVE-03)

- Rewind now gives a project's first weekly move a stable investigation identity. Requests racing the first write replay the existing key or append to the winning timeline. Existing move histories retain their IDs.
- Reproduced four failures across MemoryStore and Postgres before the fix. All 56 Rewind and move API tests pass with the fix, and the TypeScript check passes against the current tree.
### 2026-12-06 · Codex · Shared reel byte ranges (WA-03)

- Shared MP4 links backed by storage without signed URLs now support single byte ranges. Signed-storage redirects continue to let object storage handle the range.
- Confirmed the new API test returned the full file before the fix. All 15 render-route tests and TypeScript passed after the change. Did not test a physical Safari device.
### 2026-12-06 · Codex · Browser render lifecycle (RENDER-07)

- Poll one render status request at a time so a slow response cannot overwrite newer progress. Stop polling after a terminal response, and abort polling and media downloads when leaving a storyboard. Release blob-backed previews on cleanup.
- Verified fake-timer regressions for delayed, failed and cancelled polls, WhatsApp link tests, web typecheck and the production build. Browser playback from a live object store was not exercised.
### 2026-12-06 · Codex · Weekly move to reel (MOVE-02)

- The workspace's weekly-move reply now links to a storyboard pinned to that move revision. The API uses that revision's hook and street evidence even after the owner asks for a new move. Ordinary storyboard requests retain their existing behavior.
- Verified 10 focused tests and web typecheck. The API regression creates two moves and verifies that the earlier revision still opens with its own hook. Landing prefill and live browser rehearsal remain.
### 2026-12-06 · Codex · Outreach clock (QUAL-02)

- Fixed the outreach eligibility test that failed when CI ran after 10 pm IST. It now verifies dialler-off readiness and quiet hours against explicit daytime and nighttime clocks.
- Verified all 13 outreach tests. No calls were placed.
### 2026-12-07 (night) · Claude (Opus 5.5) · DIR-01 part 4: deep research, one entry doc

- Added `docs/research/2026-12-07-deep-research.md`:
  - **Why now:** quick-commerce discounts are settling, brand margins on quick commerce now match kiranas, Diwali 2026 shoppers want value over speed; counter-evidence is included.
  - **The strategy doc's 8 sources checked** against the originals, with two corrections.
  - **Brand vs local-shop marketing**, using Ehrenberg-Bass.
  - **Ground voices:** TV9 Laxmi Nagar ground report and a Money9 analysis (6 Dec) as full transcripts, a shopkeeper's price comparison, top comments, 12 X searches (the Wispr Flow founder's "ajao" post among them).
  - **Five root-cause analyses**, voice personalisation through the Wispr Flow API's context fields, open-source tools (IndicConformer, IndicF5, PyMC-Marketing), Voyager costs per shop, a measurement plan with a holdout, and new edge cases.
- `docs/direction.md`:
  - A **doc map** making it the single entry point.
  - Six decisions: mixed sweets-and-daily-needs demo shop (needs Charan's OK); reach not ads; price card; Wispr Flow API for owner dictation; no cloned voice; one entry doc.
  - New §7b and pick-up items 8a and 8b.
- New backlog rows FLOW-01 and PRICE-01. `docs/README.md` now points to direction.md first.
- **Verified:** every number checked against its linked source; single posts and videos marked anecdotal. Documentation only.
- **Not done:**
  - The Round 2 problem statement is still missing.
  - No Wispr Flow API key yet.
  - Reddit stays blocked in the browser pane.
  - No owner interviews yet.

### 2026-12-06 (evening) · Claude (Sonnet 5.5) · The weekly move into the reel, in the app (MOVE-02, app wiring)

- **Changed (web only; no contract change. Builds on #145, which added the workspace's "Make this reel" button and the pinned `fromMove` reel; this adds what #145 listed as remaining):** the landing "Make this reel" now goes to `/app/sign-in?q=Iss hafte kya promote karu?&move=1` instead of prefilling a different English sentence. Sign-in and the profile step keep the query. The workspace, once the server answers, asks the move **once** (and removes `move` and `q` from the address, so a reload doesn't ask or pay again), and shows #145's **Make this reel** under the spoken line. That opens `/app/storyboard?investigation=…&revision=…&fromMove=1`; the page writes the reel by itself when none exists for that revision and keeps `fromMove` on every rewrite (`apps/web/src/lib/move-reel.ts`, reusing #145's `weeklyMoveStoryboardHref` for the link).
- **Verified:** `pnpm typecheck`; `pnpm vitest run` 633 tests (61 files) incl. 5 new for the links and the move-reply check; taste-lint 0 findings. Chrome (system, headless) at 390 and 1440 px against the replay API: landing sample, "Make this reel", workspace asked the move with one `POST /v1/investigations`, storyboard `POST` body `{revision, language, fromMove: true}`, first shot is the hook with voice-over "filter coffee", no console errors, a reload sent no second ask.
- **Not verified:** on a phone; with real Google sign-in (the keyless server skips it, and the gate keeps the query on the redirect by reading the code, not by running it); on live Treg and the live storyboard model.
- **Found, not changed:** a replay profile built from a website carries `mapsUrl` `…/place/?q=place_id:ChIJsyntheticSAMPLE…`, which the Maps-link reader can't use, so asking the move for it returns 400 "Could not read the place's name". Real profiles have a readable link or none. For the browser check I set a readable `mapsUrl` with `PUT /v1/business/profile`.

### 2026-12-06 (evening) · Claude (Sonnet 5.5) · Finale re-scoped: five items dropped, a share menu and the Scout feed added

- **Decision (Harsh):** no website draft for the 13 Dec finale (tokens; `docs/direction.md` §8 already froze it). V2-SITE-01 moves from P0 to P1 and stays `todo`; V2-SITE-02 and V2-GROW-01 (which depend on it) stay P1. Also removed from the plans: **WA-02** (WhatsApp on Meta's test number; hard to set up), **OWN-01** (owner's own clips), **REV-01** (review ask) and the **timings panel and stills-first delivery**. LOOP-01 lost its source (the shop's WhatsApp), so it stays `todo` and is not for the finale.
- **Added:** **SHARE-01** (a share menu on a finished reel: WhatsApp, X, Telegram, Facebook, LinkedIn, email, copy link, the phone's share sheet) and **FEED-01 to FEED-03** (Scout's own feed: each business has a public page with its logo and name, the handle is its ID, and anyone can scroll through the reels). New work goes in this order: MOVE-02 wiring, SHARE-01, FEED.
- **Changed (docs only):** `plan.md` §8, `docs/direction.md` (§1, §4, §5, §7a, §8), `docs/product/finale-plan.md`. No code.
- **Noted for later:** if it comes back, serve every site from the existing API function at one route (for example `/business/<slug>`) and keep the `SiteSpec` in Postgres; no per-site Vercel deploy. `scout-cloud.vercel.app` reported contracts 0.12.0 on 6 Dec while `main` is 0.15.0, so that deployment is behind `main`; check which Vercel project it is before the 11 Dec freeze.
- **Not verified:** the `/business` path the owner mentioned; it returns 404 on `scout-cloud.vercel.app` and is not in the repo.

### 2026-12-06 (afternoon) · Claude (Opus 5.5) · DIR-01 part 3: personas, journeys and the "make money" demo

- Added `docs/research/2026-12-06-personas-and-journeys.md`: what BCG, McKinsey, Grant Thornton, Redseer, Meta/RAI, Bain/Meta and a 60-firm MSME study found, and the gap Scout fills; three owner personas and three customer personas, each trait tied to a source or marked anecdotal; today-vs-Scout journeys; a three-phone, three-minute demo; answers to the deck questions from the Round 2 rules.
- `docs/direction.md` §7a: the backbone line and demo spine.
- Sources this pass: YouTube (India Today Hindi transcript and top comments; one wrong-video load discarded), X searches, web searches for LinkedIn and case studies. Reddit is blocked in the browser pane; LinkedIn posts came only through search snippets.
- Verified: claims checked against the linked sources; unsourced ones marked [open] or [anecdotal]. Documentation only.
- Not done: the Round 2 problem statement and judging criteria (not public; needs the 27 Nov email or Discord); store-count figure for the deck; real interviews.

### 2026-12-06 (midday) · Claude (Opus 5.5) · DIR-01 part 2: evidence, WhatsApp and review rules, new items

- Added `docs/research/2026-12-06-kirana-whatsapp-evidence.md`: what the hackathon site asks for (small-business example is voice bookkeeping; finale is build and demo in person; other teams in our theme built udhaar ledgers), adoption evidence (Jaipur 1,003-shop study, Bloom et al., marketing vs finance RCT, Redseer willingness), owners' words from the news, WhatsApp Coexistence and opt-in rules, HelloSol and an "On you" list for a shop, review policy (Google, IS 19000:2022), real data feeds, and an edge-case table.
- `docs/direction.md`: new decisions (send on the owner's behalf after "haan" to opted-in customers; reviews in customers' own words only; owner clips first; voice-note replies; no news feed), the WhatsApp flow on Meta's test number, demo facts and finalist references, a latency budget, two new bugs, and a new pick-up list. New backlog rows WA-02, OWN-01, REV-01, LOOP-01.
- Verified: claims checked against the linked sources; internal links checked. Documentation only.
- Not done: the hackathon dashboard (problem statement, judging criteria) needs the team's login; no public master-class recording found; "Ombrics" not identified; YouTube interviews not watched.

### 2026-12-06 · Claude (Opus 5.5) · DIR-01: shared direction doc after the mentor's feedback

- Why: Charan and Harsh need one file their agents (Claude, Codex, Cursor, ChatGPT) all read and update. Inputs: the owner's notes, a mentor's feedback on the launch scripts/film (live demo, ~3 min, no music, no AI editing, don't add what you can't demo, show production readiness), Harsh's audit (#141), and a research pass.
- Added `docs/direction.md`: decision log; the problem with evidence (kiranas still about 91% of grocery but quick commerce in 477 cities; kiranas keep credit, trust and WhatsApp orders; two jobs, retain regulars vs win discovery); Scalio and others compared (Scout decides what to make, generators are rented); WhatsApp facts (₹0.8631 marketing, first 1,000 service messages free from 1 Oct 2026) and the owner-forwards design; demo shape and human-made references; backend plan (stills first, pick the hook before paying for video, pre-run research, timings panel); 9 current bugs; ordered pick-up list to the 11 Dec freeze; interview kit.
- Verified: links and claims checked against the sources listed in §11; documentation only, no code changed.
- Not done: Reddit could not be opened directly (only via search), X research stopped when the browser disconnected, no YouTube interviews watched. The demo-shop choice in §1 is a proposal awaiting the owner.

### 2026-12-06 (morning) · Charan (Instinct agent) · MOVE-02 app: the workspace shows the spoken move

- **Changed:** `apps/web/src/lib/move-answer.ts`: when "iss hafte kya promote karu?" is said in the workspace (new investigation or revise), the reply is a weekly-move revision, so the workspace shows `move.spoken` as a notice (and speaks it when the words came by voice) instead of swapping the open investigation for the move's record. 3 unit tests.
- **Verified:** web tests 67 pass; web typecheck. **Not verified:** in a browser (no run of the workspace here), live voice.
- **Left:** "Make this reel" in the workspace sending `fromMove: true`. MOVE-02 stays `doing`.

### 2026-12-05 (night) · Claude (Opus 5.5) · VOY-01: Voyager as an opt-in media provider

- Why: the owner is buying a Voyager trial (3 days) to test image and video quality. Voyager is one jobs API over Nano Banana, Seedance and others; list prices (voyager.so/developers, 2026-12-05): Nano Banana 2.1 $0.04/image, Seedance 2.0 $0.15/s, Seedance 2.5 $0.23/s at 720p. Gemini Omni at 720p is about $0.07/s, so Voyager video costs 2 to 3x more and stays opt-in per test.
- Built: `voyagerClient` (create with `Prefer: wait=60` and an Idempotency-Key, long-poll `?wait=25`, https-only download with size limits, key scrubbed from errors), `voyagerImageProvider` (ImageProvider) and `voyagerClipProvider` (ClipProvider; reads the image field from the model's `input_schema`). Config `SCOUT_MEDIA_PROVIDER`, `VOYAGER_*`; separate spend keys `voyager-image-cost`, `voyager-video-cost` under the existing daily caps.
- Verified: 6 new tests with a fake fetch; full suite 596 passed; typecheck clean.
- Not verified: no Voyager key in the session. The video model id (`seedance-2.0`) and image-field name are unconfirmed; run `VOYAGER_API_KEY=... pnpm voyager:smoke` first, then `--image` for one paid still.

### 2026-12-05 (evening) · Grok · Finale direction audit (read-only)

- **Read:** plan §1 and §8, the finale plan, `docs/archive/demo.md`, the 5 Dec competition map, and the web routes (`WeeklyMove`, `Workspace`, `Storyboard`, `AccountGate`, `workflow.ts`). No product code changed. No `pnpm check`, no browser, no provider calls.
- **The joint is still open.** Landing "Make this reel" goes to `/app/sign-in?q=Make a reel: …`. Sign-in keeps `q`, and the research box is prefilled with that English sentence. It does not run the weekly move and does not send `fromMove`. `Storyboard` posts `{ revision, idea, language }` only. The workspace never reads `move`. MOVE-02 and STREET-03 stay API-only until that wiring lands.
- **Direction for the 13 Dec stage:** one shop, one weekly move, one reel whose hook is a real customer sentence, WhatsApp on a real phone, then the existing "change your mind" rewind. `docs/archive/demo.md` still scripts the sunscreen research agent; the finale plan still schedules a website draft (V2-SITE-01) for 10 Dec. Do not start the website, lead CRM, or more calling before the joint and two rehearsals (DEP-03).
- **Status line:** §1 contracts said 0.14.0; `CONTRACTS_VERSION` in code is 0.15.0. Corrected the version only. §6 still says Treg has had no live call; §1 is the one to trust.

### 2026-12-05 (evening) · Claude (Sonnet 5.5) · Send the reel on WhatsApp (WA-01)

- **Changed:** API `POST …/render/:jobId/share` (signed in, the reel's own workspace) returns a link to a finished reel that works for 7 days; the public `GET /v1/reels?t=<token>` checks it (HMAC over workspace, job and expiry; forged, re-pointed or expired links get 404) and redirects to a fresh 10-minute R2 link, or sends the bytes when the store cannot sign. The token rides in the query because Fastify caps path parameters at 100 characters. The key is the R2 secret with a `reel-share:` prefix (stable on every instance, like the outreach key), random per process in local runs. Web: once the video is in, `RenderPanel` asks for the link, and "Send on WhatsApp" becomes the one button (`https://wa.me/?text=…`, no number, so WhatsApp asks which chat; Hinglish or English by the storyboard's language); "Download video" moves to a text link per `DESIGN.md`. If no link can be made, Download stays the button. Scout sends nothing itself and uses no WhatsApp Business API.
- **Verified:** `pnpm typecheck`; `pnpm vitest run` 605 tests (58 files) incl. 3 new render-route tests (redirect, other workspace refused, forged / re-pointed / expired / wrong-key links refused, bytes fallback), the signed-out check with Google sign-in on (`accounts.test.ts`), and 2 web tests for the link; web build; taste-lint 0 new; css-audit unchanged. Chrome at 1440 and 390 px against the replay API with only the render state, links and share faked: one button, `wa.me` link carries the full reel link, no horizontal scroll, no console errors beyond the faked 404/503.
- **Not verified:** opening the link on a real Android or iOS phone (WhatsApp app, then the video in the phone's browser), and a real R2 redirect (tests use a fake signer). The link is anyone-with-the-link for 7 days by design: the owner chooses to send it.

### 2026-12-05 (evening) · Claude (Sonnet 5.5) · The reel from the Gali Report (STREET-03)

- **Changed:** Rewind keeps the street report with the move (`Revision.street`, contracts 0.15.0 in #136; `SqlStore` column `street`, migration 0012, added on first use like `move`). `weekly_move` reuses the kept report when the same shop asks again within 24 h in the same mode: no provider calls, header `x-scout-street: reused`, and the revision's summary says so. The `fromMove` reel (MOVE-02 part 3) now gets the hook's review (`hookQuote`: the street phrase's example) and the names to avoid (the street's rivals plus the profile's competitors). `buildStoryboard`: the hook shot keeps a `customer_voice` claim when its words are in that review (`quoteIndex`, or the words in order, since phrases skip filler words: "service ... slow"); the model sees `avoid`; a shot naming a rival goes back with the existing repair and is dropped if the rewrite still names it (the hook shot only loses its on-screen text; fewer than 3 shots left is an error). Rival names match whole words, with a short form ("Kaapi Katte Café" -> "kaapi katte", "Filter House Indiranagar" -> "filter house") but never a single leftover word ("Nimbu Café" is not "nimbu"). The storyboard prompt now describes `hook` and `avoid`.
- **Verified:** `pnpm typecheck`; `pnpm vitest run` 611 tests (57 files), including new creative tests (hook claim, hook not in the review, rival names, rewrite, drop, too few shots), Rewind on Memory and PGlite (street kept, reuse noted), and API tests on the replay sample (second ask: no provider calls; reel: hook backed by the sample's real review, "Kaapi Katte" shot dropped).
- **Review fix (#137, Codex):** the move's hook shot is never dropped for naming a rival, since the reel promised to open with it: a rival in its on-screen text drops the text, one in its visual gets a neutral close-up of the product instead, and a hook line that itself names a rival is refused (2 new tests).
- **Not verified:** the real storyboard model with `avoid` (no live run here), a rival name written in Devanagari (not caught by the Latin-name match), and a live Treg street. The app does not send `fromMove` yet (MOVE-02 app wiring), so "iska reel banao" is an API path for now.

### 2026-12-05 (evening) · Claude (Sonnet 5.5) · Contracts 0.15.0: the street report kept with the move (STREET-03)

- Contracts only, ahead of STREET-03 as `AGENTS.md` asks. Additive: `Revision.street` (`{ query, report: StreetReport }`) on `weekly_move` revisions, so the reel and a later move reuse the street research instead of calling Treg again. `StoryClaim`'s `customer_voice` note now also covers a review excerpt from the shop's own street report (the reel's hook). No route or behaviour changes here.
- Verified: `pnpm typecheck`; revisions without `street` still parse, a revision with one round-trips.

### 2026-12-05 (evening) · Charan (Instinct agent) · README: Contributors section removed

- **Changed:** removed the Contributors table from the README "Team" section, at the owner's request. `scripts/contributors.mjs` and its test stay (they only rewrite a README block that no longer exists); removing them also means editing `.github/workflows/pr-hygiene.yml`, which needs a separate change.

### 2026-12-05 (evening) · Claude (Sonnet 5.5) · Status refresh and the B2B agent on part C

- **Live agent:** the B2B outreach agent (`90ab28d4-…`) got part C's prompt with `bolna-outreach-agent.ts --update` after #132 was deployed (Vercel, `cda47be`). Read back from Bolna at 18:23 IST: `{{business_brief}}` and `{{approved_answers}}` in the prompt; `call_terminate` 240, `hangup_after_silence` 10, endpointing 900 ms, interruption after 2 words, noise cancellation 70 unchanged; id unchanged; no call placed. Bolna's records show no onboarding or B2B call since the part A update (last ones 15:37 and 16:17 IST), so neither change has been heard on a real call yet.
- **Statuses:** 45 §8 rows still said `review` / `doing` for PRs already merged; each now names its PR (matched by ID in the PR title or branch). MOVE-02 stays `doing`: its API parts are merged, the app wiring is not (Charan's part 3 note). §1 gains rows for the Bolna calls and the Gali Report / weekly move, the contracts line reads 0.14.0, and the phone row no longer says no call was placed. §15 ticks the collaborator invite, WEB-06, the Treg token and Supabase / Vercel. `docs/product/finale-plan.md` gets a "where it stands" column. STREET-03 and WA-01 claimed.
- **Left as they were (not verifiable here):** PHONE-01 (ask-by-phone agent still not created), WEB-10, EVAL-04 (README line missing), branch protection (the API answers 404), the dependency graph and the review secret. REEL-02 is used for two different items (P0 reels, P1 storyboard realism); not renumbered here.

### 2026-12-05 (evening) · Charan (Instinct agent) · MOVE-02 part 3: the reel opens with the move's hook

- **Changed:** contracts 0.14.0 (`StoryboardInput.fromMove`, additive). `buildStoryboard` takes a `hook`: it is shown to the model, then becomes the first line of shot 1 whatever the model wrote (the claims on the replaced line leave with it, since the hook is copy, not a claim). `POST /v1/investigations/:id/storyboard` with `fromMove: true` reads the project's latest weekly move from Rewind: none gives a 422 asking for the move first, an `ask_owner` move gives the owner question, otherwise hook and idea come from the move.
- **Verified:** creative unit tests (hook first, shown to the model, claims dropped, no hook leaves the model's opening), API tests (no move, then move then reel). Part 1 and 2: PRs #127 and #133.
- **Not done:** the web app does not yet send `fromMove` or the spoken ask; the Make this reel button on the landing card still goes through its own path. Set to `review` because the three acceptance clauses hold on the API; `done` needs the app wiring and a look at it running.

### 2026-12-05 (evening) · Charan (Instinct agent) · MOVE-02 part 2: the spoken ask runs and Rewind keeps the move

- **Changed:** contracts 0.13.0 (`Revision.move`, additive). `Rewind.recordMove`: a project has one "This week's move" investigation; each move is a new revision on it (no research tasks, plan empty, the spoken words kept). `SqlStore` stores it in `revisions.move` (migration 0011, also added on first use like `said`). API: `weekly_move` from `POST /v1/investigations` and `/revise` builds the street report and move for the owner's profile and returns the investigation view plus `move`; no profile asks for one (422), no research tools is 503. The phone route speaks `move.spoken`.
- **Verified:** rewind invariants on Memory and SQL (PGlite), API test for create, replay and second revision. 
- **Next:** part 3: the storyboard's first line is `move.promote.hook`, and the app wires the spoken ask. MOVE-02 stays `doing` until then.
### 2026-12-05 (evening) · Claude (Sonnet 5.5) · Voice calls v2, part C: the B2B caller answers from the profile and approved answers

- The outreach call gets `business_brief` (kind, up to 10 products, address, customers, languages, rating; no price range) and `approved_answers` (the pitch's prices, terms and FAQs; "None approved." when empty). Values lose `{}` so nothing typed can look like a Bolna variable. Prompt: answer in one or two sentences from the call details only; say a price or term only if it is written in the approved answers; otherwise "the team will confirm".
- `/app/outreach` pitch step gains "When they ask": prices, delivery/minimum/payment, and up to 6 question-and-answer pairs. Pre-filled from the profile; approving saves a change back as `salesAnswers` (manual). Simulated calls: an interested business asks about rate and minimum and hears the approved terms.
- Verified: 110 tests across web, onboarding outreach, API outreach and interview (5 new); typecheck clean; taste-lint 0 new; css-audit unchanged (12 sizes, 18 radii). Chrome at 1440 and 390 px against the replay API: answers entered, approved, saved on the profile (an empty row dropped), two simulated calls show the rates exchange, the next pitch is pre-filled; no console errors.
- Not done: the live outreach agent still has part A's prompt. Run `bolna-outreach-agent.ts --update` only after part C is deployed (the prompt needs the new variables), then a real test call.

### 2026-12-05 (evening) · Claude (Sonnet 5.5) · Contracts 0.12.0: approved sales answers (voice calls v2, part B)

- Additive. `SalesAnswers` = optional `prices`, optional `terms` (delivery, minimum order, payment), and up to 6 `faqs` ({ question, answer }). It goes on `ProfileFields.salesAnswers` (so `ProfileEditInput` accepts it and a re-import keeps manual edits) and on `Pitch.answers` (the pitch's editable copy). The B2B caller will answer only from these (part C, `docs/voice/voice-calls-v2.md`).
- Verified: `pnpm typecheck` clean; parsing checks: old profiles and pitches still parse, strings are trimmed, a seventh FAQ is rejected.

### 2026-12-05 (evening) · Claude (Sonnet 5.5) · Voice calls v2, part A: calmer turn-taking, 4-minute B2B call

- Plan, evidence and the owner's decisions are in `docs/voice/voice-calls-v2.md` (onboarding cutting in happened on a phone call; update the existing onboarding agent; approved prices and answers live on the profile; B2B calls may run up to 4 minutes).
- Evidence: the last five onboarding call records on Bolna show Scout replying in the owner's thinking pauses ("ठीक है।") and then being cut off mid-word ("नोट कर", "माफ़ कीजिए,"). The live agents used 0.7 s / 0.5 s endpointing and `number_of_words_for_interruption: 1`, with noise cancellation off.
- Both person-to-person agents now share one turn-taking setup in `bolna.ts`: endpointing 1100 ms (onboarding) / 900 ms (B2B), interruption after 2 words, `noise_cancellation_level` 70, `incremental_delay` 900. Onboarding replies: max 100 tokens, at most two short sentences, no bare acknowledgements. B2B: `call_terminate` 240 s, `hangup_after_silence` 10 s; the API keeps a call pending up to 5 minutes and the panel polls that long.
- Both agent scripts gain `--update <agent id>` (Bolna `PUT /v2/agent/{id}`, full config, keeps an existing webhook). Both live agents were updated in place and read back from Bolna with the new values; ids unchanged.
- Verified: outreach and interview API tests (29, two changed, one new); repo typecheck clean; script dry runs.
- Not verified: a real call after the update. Next: place one onboarding and one B2B test call and compare with the transcripts above.

### 2026-12-05 (evening) · Claude (Sonnet 5.5) · Hear the B2B call on your own phone (V2-B2B-01)

- `/app/outreach` has a "Hear it on your phone" panel beside the steps (after them below 1100 px). Once a pitch exists, the owner enters a phone and Scout rings it with the pitch as it reads now, playing the call to the first business picked, so they hear the agent before approving. A clock runs while the call is live; then the outcome, a one-line summary and the transcript ("Scout" / "You"). It replaces the collapsed box that only appeared after the simulated calls. Sticky on wide screens, capped to the screen height so a long transcript scrolls inside it.
- API: `GET /v1/outreach/test-call` returns `ready`, `quietHours`, `callsLeftToday` (never the allowed numbers), so the panel says plainly when the server cannot dial or it is quiet hours. An off-list number now gets "add it to OUTREACH_TEST_NUMBERS". No contract change.
- Verified: 12 outreach API tests (one new) and the web tests pass; typecheck clean; taste-lint 0 new findings; css-audit within budget. Checked in Chrome at 1440 and 390 px against the replay API with only the Bolna call routes faked (ringing, then a finished transcript, and the server-off state); no console errors.
- Not verified: a real Bolna call. The local `.env.local` has `BOLNA_API_KEY` and `BOLNA_OUTREACH_AGENT_ID` but no `OUTREACH_TEST_NUMBERS`, and the dialer also needs Google sign-in configured. Whether Bolna returns transcript turns mid-call is unknown; the panel shows them whenever the poll has them, at the latest when the call ends.

### 2026-12-05 (evening) · Claude (Sonnet 5.5) · Contributors table in the README

- README "Team" gains a Contributors table: commits per author on `main`, merges left out, names only (no emails), with a link to GitHub's live contributors graph. `scripts/contributors.mjs` rewrites the block between `<!-- contributors:start/end -->`; its `node:test` runs in pr-hygiene beside the policy test. Counts at `0ba3f4d`: Harsh Sinha 167, Charan Rathore 105, Claude 47 (commits the agent authored itself; their trailers name no human). Dhruv has no commits on `main`.
- Not automated on push: an Action committing to `main` may be blocked by its review rules, so the table is refreshed by running the script.
- Verified: `node --test scripts/check-pr-policy.test.mjs scripts/contributors.test.mjs` (5 pass); the generated table matches `git shortlog -sn --no-merges origin/main`.

### 2026-12-05 (evening) · Charan (Instinct agent) · MOVE-02 part 1: the weekly-move intent

- **Changed:** contracts 0.11.0 (`WeeklyMoveOp`, additive, own commit). Compiler: `extract` hears the weekly-move ask (a promote cue and a week cue together, EN / Hinglish / Devanagari), `compileRules` returns `weekly_move` before any investigation op, and the model guard treats it like restore/export: rules own it, a model may neither invent it nor turn it into something else. 5 eval cases in `evals/intent/cases.json`, 5 guard tests.
- **Verified:** `pnpm vitest run` 578 tests across packages, API and web; typecheck; web build. Not run: live speech (no recogniser here).
- **Next:** MOVE-02 part 2, the execution: the spoken route builds the project's move, Rewind keeps the move as a revision, and the storyboard's first line is `move.promote.hook`. Until it lands, the API answers the intent with a clarification.

### 2026-12-05 (afternoon) · Claude (Opus 5.5) · Competition map, the weekly move (MOVE-01) and the landing tool (STREET-02)

- **Corrected:** the morning's field count (66 repos, 34 ledgers, Scout the only demand product) was wrong: its categories summed to 56 and the method was not recorded. Replaced by `scripts/research/competition_map.py` and `docs/research/competition/` (20 searches, 441 repos, 268 that name this event, keyword pass plus a hand-read table). One Take Reel (a paid voice-to-reel product, same theme) is a direct rival on the reel; Speak2Sell, KalaSetu Vaani, BolCatalog, BusinessDost, Kirana Saathi are adjacent. Finalist status unknown for all. The team doc no longer uses the kirana-closure statistic as a cause.
- **Changed:** contracts 0.10.0 landed in #126 (`WeeklyMove`, `Occasion`, `Vertical`, `WeeklyMoveInput`). `packages/onboarding`: `occasions.ts` (11 dated occasions, sources, caveats for moon or regional dates), `move.ts` (rules in the file header). API `POST /v1/weekly-move` (public, shares the street cache, no extra provider calls). Web: `landing/WeeklyMove.tsx` under the hero, `api.weeklyMove`, styles from existing tokens.
- **Review fixes (#125):** split Contracts 0.10.0 into #126 per `AGENTS.md`, fixed `alternatives` wording when a lower-count phrase wins via occasion bonus or ties, and prevented the occasion fallback from recommending a complained-about item (asks the owner instead).
- **Verified:** `pnpm check` 541 tests, typecheck and web build pass. Screenshots at 1440 and 390 px looked at (no horizontal overflow). taste-lint ratchet 0 new findings; css-audit colour literals unchanged at 120. Replay endpoint answered "filter coffee" for the sample with Christmas in 20 days, 2 of 5 rivals advertising and "service slow" to avoid.
- **Not verified:** live Treg for any of this (no token here); Bulbul reading the Hinglish lines; whether owners trust a rule-based recommendation (field test, 10 Dec). Occasion "sells" lines are rules of thumb for the owner to confirm, labelled as such in the contract.

### 2026-12-05 · Antigravity (Gemini) · Contracts 0.10.0 for weekly move (MOVE-01, before #125)

- Contracts only, split out of PR #125 ahead of `MOVE-01` / `STREET-02` as `AGENTS.md` asks. Additive: `Vertical`, `MoveEvidence`, `MoveReason`, `Occasion`, `WeeklyMoveInput`, and `WeeklyMove`, bumping `CONTRACTS_VERSION` from `0.9.0` to `0.10.0`. No route or behaviour changes here.
- Verified: `@scout/contracts` build/typecheck and PR policy check pass locally.

### 2026-12-05 · Claude (Sonnet 5.5) · B2B outreach: find business customers and call them (V2-B2B-01)

- Review fixes (#121): contracts moved to their own PR (#123), which #121 now stacks on. A real call that ends before Bolna's transcript is ready stays `calling` for up to 4 minutes from the start (the start time is carried, signed, in the call id), like the onboarding call, instead of reading as no answer. Market reasons are capped at 200 characters and name three Google categories at most. Draft pitches fit `Pitch`'s limits for the longest valid profile. "Dobara call kijiye" is now a callback; only a refusal ("dobara call mat karna") is an opt-out. New tests for each; 28 outreach tests and 105 onboarding tests pass.
- CI: compose-smoke had been red on `main` since #115 (`scripts/e2e-voice.py` clicked "English", which now sits behind the collapsed `.opts-toggle` options). The script opens the options first and picks English from the "Speech language" group; 22/22 checks pass locally against replay (`SCOUT_URL=http://localhost:5191`).
- Finale plan in plain words: [docs/product/finale-plan.md](docs/product/finale-plan.md) (due 11 Dec), linked from the plan header and the docs index.
- Onboarding now suggests who a business sells to (B2C, B2B or both) from its Google category, website and offerings, with a plain reason; the profile model may propose it too. The owner's tap is saved as `market` (`manual`). Prospect search and calls refuse until the owner has confirmed B2B or both.
- Treg: one live `treg.google.serp.maps` call for "bakery in HSR Layout, Bengaluru" returned 100 places with phone, latitude and longitude, served by DataForSEO, cost 1,400 µ$ (call id `01a2454f…`). Maps rows now keep the phone (E.164) and coordinates.
- Prospect search: one Maps search per kind of customer (max 3), interleaved, deduplicated, the owner's own listing left out, distance from the owner's listing (one more Maps search), callable first. Replay sample gained deliberately invalid phones (+91 0…) and coordinates.
- Bolna: new "Scout (B2B outreach caller)" agent created with `scripts/bolna-outreach-agent.ts --apply` (id `90ab28d4-52c8-4a92-b3fe-41e678ee5a7c`; no call placed). It asks for the business by name, says it is an AI calling for the owner's business, makes only the approved offer, stops at the first no, honours "don't call", no tools, 150 s cap. Bolna's docs confirm `{{var}}` from `user_data` works in the prompt and the welcome message.
- Calls to found businesses are simulated (deterministic per business, labelled). A real call goes only to numbers on `OUTREACH_TEST_NUMBERS`, never 22:00 to 08:00 IST, capped per day; call ids are HMAC-signed per workspace. Outcomes from a real transcript come from fixed rules (opt-out first).
- Screens: the profile asks "Who buys from you?" with Scout's guess pre-selected; `/app/outreach` runs who and where, shortlist (masked phones, nearest first), pitch approval (Hinglish / English, opening read out) and simulated calls with transcripts. Checked in Chrome at 1440 and 390 px against the replay API: five simulated calls, no console errors, no horizontal scroll; taste-lint 0 new findings.
- Review fixes (#122): the pitch fields are bound to the pitch, so "How the call opens" shows the owner's edits as they type and the approved wording is exactly what was previewed (an edit also survives switching Hinglish / English). "Call this phone" is guarded while a real test call is in flight: two submits in the same tick send one request, and the button stays disabled until the call ends or fails. Checked in Chrome at 1440 and 390 px against the replay API; taste-lint 0 new findings.
- Verified: `pnpm check` (556 tests); new tests in `packages/onboarding/test/outreach.test.ts` and `apps/api/test/outreach.test.ts`. Not verified: a real Bolna call (needs a team number in `OUTREACH_TEST_NUMBERS` on the server), Kannada or other languages beyond Hindi and English, and keeping opt-outs across sessions.

### 2026-12-05 · Claude (Sonnet 5.5) · Contracts 0.9.0 for B2B outreach (V2-B2B-01)

- Contracts only, landed ahead of the B2B outreach backend (#121) as `AGENTS.md` asks. Additive: `MarketKind` and `MarketSuggestion` (who a business sells to; optional `market` and `marketSuggestion` on the profile), `ProspectSearchInput` / `Prospect` / `ProspectSearch`, `Pitch` and `OutreachLanguage`, `OutreachCallInput` / `OutreachCall` / `OutreachOutcome` / `CallTurn`. No route or behaviour changes here.
- Verified: contracts typecheck; existing profiles still parse (both new profile fields are optional). The full suite passed on the stacked branch; locally, PGlite-backed API tests time out on a loaded machine (also when run alone), so CI is the check here.
- CI: carries the compose-smoke fix from #121 (`scripts/e2e-voice.py` opens the voice options before picking English; red on `main` since #115) so this PR can go green on its own. Same change as `518ce7f`, so the stack merges cleanly.

### 2026-12-05 · Claude (Sonnet 5.5) · DOCS-13 closed

- DOCS-13 is marked `done`. Its roadmap merged in PR #104 (landed via #113). Its acceptance criterion holds on `main` `e24a61f`: the spec is linked from the plan header and `docs/README.md`, and its backlog was reconciled into §8 by PR #119.
- Checked `main` after the conflicted merges of #117 and #115: no conflict markers in the tree, all three new run-log entries present, the Finale and Scout 2.0 sections of §8 intact, and no new duplicate backlog IDs (the older REEL-02 duplicate remains). Documentation only; no code run.

### 2026-12-04 · ChatGPT · CI-02 runtime verification
- Proposed adding existing scripted voice browser checks to keyless Compose CI and documented [feature map](docs/product/feature-map.md). No app, provider, or deployment changes.
- Verification pending: draft PR CI; existing baseline CI passed on `f129af1`. No physical microphone, live provider, or production isolation claim.
- Next: inspect CI output and screenshots; repair stale driver assertions only against intended behavior before making the check required.

### 2026-12-05 · Claude (Opus 5.5) · Finale review and the Gali Report backend (STREET-01)

- **Review:** compared Scout with the visible Build for Bharat field (66 public small-business repos: 34 ledgers, 1 demand-generation product, Scout), ETHGlobal Mumbai's 8 finalists and other recent winners, Treg's new Local Business API (2 Dec), stack updates and recent papers. Recommendation: narrow V2 for the finale; re-aim the Treg discovery spike at the owner's own street; cut admin CRM, outbound calling, mobile, MCP and Halo training until after 13 Dec. Full write-up in the team doc; new finale backlog above (STREET, WA, BENCH).
- **Changed:** contracts 0.8.0 (`StreetReportInput`, `StreetPlace`, `StreetPhrase`, `StreetFinding`, `StreetReport`; additive, own commit). `packages/onboarding`: `adsSearch` on the Treg and replay tools (same `anyapi.facebook.ads_search` endpoint research verified on 30 Nov), `findListing` extracted from `buildProfile` unchanged in behaviour, new `street.ts` (`buildStreetReport`, `customerPhrases`, `areaOf`, `streetSearch`). API: `POST /v1/street-report`, public, per-visitor limited, cached 30 minutes. Sample fixture gains an invented street and advertisers, labelled synthetic.
- **Verified:** `pnpm check` (typecheck, 531 tests, web build) passes. Tests cover: phrases counted once per review and never from one review; complaints marked by rating; ads credited only to a matching page name; the spoken summary contains only numbers from findings; a name Maps does not return is refused, not guessed; reviews or ads failing still yields a report that says so; cache hit does not spend again; rate limit and budget errors.
- **Not verified:** any live Treg call for this feature (no token here); Indian coverage of Treg's local data; the Hinglish wording read aloud by Bulbul; the UI (STREET-02 is next).
### 2026-12-05 · Claude (Sonnet 5.5) · Scout 2.0 backlog reconciled into §8; Halo not pursued

- Owner decision: skip the Halo competition track and focus on the 13 Dec finale. V2-GYM-01, V2-EVAL-01 and V2-TRAIN-01 to V2-TRAIN-03 are recorded as not pursued. The finale benchmark remains BENCH-01 (PR #117).
- Reconciled all 29 roadmap IDs into a new [§8 Scout 2.0](#scout-20-reconciled-2026-12-05-from-docsscout-v2-planmd) section: 20 new rows, with V2-OPS-01 folded into JOBS-01 + COST-01, V2-MEM-01 into VMEM-01/02 + AGENT-01, V2-LANG-01 into LANG-01 to LANG-04, and MCP-01 already present. V2-EVAL-02 is renamed V2-EVALOPS-01 because its short form clashed with EVAL-02. V2-CALL-02 and V2-B2B-02 are `blocked` on the telecom/legal gate.
- Added dependencies the roadmap left out: V2-ADMIN-01 needs AUTH-01 / DB-02, V2-LEAD-02 needs JOBS-01, and V2-CALL-01 builds on PHONE-01. VGIT-04 is marked as a duplicate of RW-GIT-03. The roadmap's §8 now points here.
- HARNESS-01 (PR #118) and WEB-16 (PR #114) are marked `done`; both are merged on `main`.
- Verified with a script against both files: all 29 roadmap IDs are accounted for exactly once, every new row has 7 columns, every dependency names an existing ID or STREET-01, and the section anchor resolves from both files. `git diff --check` is clean and the PR policy check passes locally. Documentation only. No code, provider calls or `pnpm check` run.

### 2026-12-04 · Claude (Opus 5.5) · Taste hooks, design lint, eyebrows removed (WEB-16)

- WEB-15 (PR #110) was merged; this branch starts from `main` at `f129af1`.
- `scripts/taste-lint.mjs` (no dependencies) checks the tells the design field calls out: raw colours and pure black/white outside tokens, off-scale type and radii, hover/press responses over 300 ms, `transition: all`, transitions on layout properties, removed focus rings, `100vh`, keyframes without reduced motion, small uppercase or tracked labels, gradient text, default display faces, unsized images, raw colours in JSX style props, plus project `banned` patterns from `.taste.json`. `--ratchet HEAD` reports only what an edit made worse.
- `.claude/settings.json`: a UserPromptSubmit hook adds `DESIGN.md`'s story and Do's and Don'ts when a prompt is about UI; a PostToolUse hook on Edit/Write/MultiEdit lints the edited file against `HEAD` and returns regressions to Claude. Both never block. Verified by piping sample payloads (a deliberate `#123456` and `transition: all 400ms` on `:hover` produced three findings; a non-UI prompt produced none).
- Floor findings fixed: `100vh` now falls back to `100dvh` (app and workflow shells), storyboard stills and the screenshot thumbnail carry width and height, two intentional focus styles marked with a reason. Lint totals for `apps/web/src`: 194 findings, 0 floor (183 are colour literals, mostly illustration palettes).
- Landing: the numbered "01–04" labels on the receipts cards (not a sequence) and the small kickers above section headings are gone; the headings say it alone. Rendered eyebrows at 1440 px: 8 → 0 (Playwright, `gates.py`). Above-the-fold gate at 1280×800: headline, lede and "Talk to Scout" visible.
- The "Scout brings back" label on the who-it's-for cards moved from tracked mono to the body face; rendered small-caps labels at 1440 px: 3 → 0.
- Hero and closing: the second action is a text link (one button per view); `.taste.json` adds `banned:two-button-row` so the hook flags a second button. On phones the action now sits under the headline, on the first screen (`Talk to Scout` at y = 244 px at 390×844; it was below the demo and the paragraph). Hero line now says what the owner gets back from not scrolling: "It does the scrolling for you, checking what buyers say and what other shops run". Layout shift unchanged (390 px 0.004, 1440 px 0.009 on load).
- `apps/web/public/llms.txt`: a plain description of Scout for AI agents, with the same facts as the landing page.
- `/doubts` (new page, route added to vite, `vercel.json` and `scripts/vercel-build.mjs`): a free, copyable prompt that turns an owner's reviews, comments or DMs into the doubts that stop people buying, with a real quote each and what the next ad should show; an illustrative example from the block-print story. Linked from the footer and `llms.txt`. Why: on design X, posts people can reuse are bookmarked 1.2–4.5× as often as they are liked, and an ad-format thread drew "how do I find what's working without being chronically online?"; this is the free taste of Scout's research. 0 lint findings; no horizontal scroll at 390 px.
- `pnpm check`: 515 tests in 50 files pass; web build passes.

### 2026-12-05 · Codex · Scout agent context ablation (HARNESS-01)

- Audited tracked prose and ran nine isolated VOICE-03 trials. Median scores out of 10 were 9 full, 10 domain-only, and 3 minimal. The registered rule selected domain-only context for this compiler task.
- Removed the blanket plan read and redundant rules from the agent entry points. Moved deploy steps into the runbook and enforced run-log changes, contract version increases and prohibited file paths in CI. Added the repo-local `high-agency` skill and a follow-up probe for negation spanning brand clauses.
- Verified with the compiler probes, blinded judge, PR policy tests, full `pnpm check`, synthetic demo replay and eight Python media tests. One task supplies the pruning evidence. The skill, additional domains and a future VOICE-03 implementation require their own outcome tests.

### 2026-12-04 · Codex · Scout V2 MCP, B2B outreach and mobile roadmap

- Expanded the Scout V2 plan with the Claude and ChatGPT connector and a customer-run workflow for finding nearby B2B prospects, approving a campaign, and calling eligible contacts through the customer's voice agent.
- MCP-01 remains `todo`. The V2 backlog proposes simulated customer outreach first, followed by a live pilot after the existing telephony requirements are met.
- Added an iOS and Android chat-and-voice app pilot with USB installs, optional Google Play distribution and ongoing customer UI refinement. The V2 backlog defines physical-device acceptance checks.
- Verified roadmap links, backlog rows, platform distribution references and `git diff --check`. The local dependency cache was incomplete, so `pnpm check` could not run locally. Connector, calling and mobile app implementation remain proposed.

### 2026-12-04 · Codex · Integrate the open Scout changes

- Combined 15 open PRs with their original commit history. Preserved the render completion and narration behavior, both sets of research and Rewind tests, and the backlog and documentation entries.
- The spoken-history contract landed on `main` in PR #111. PR #112 merged the integration into the prerequisite branch. PR #113 targets `main` with the same tested runtime tree and preserves all 15 original heads for a merge commit.
- The integrated tree passed `pnpm check` (515 tests, typechecks and build), eight media-worker tests, synthetic demo replay, and packaged Chromium smoke at 1440 and 390 px. No production migration, live-provider calls or microphone tests were run.

### 2026-12-04 · Codex · Spoken history contract prerequisite (VGIT-01)

- Bumped contracts to 0.7.0 with optional spoken language, channel and exact words for instructions and revision views. This lands the schema for PR #94 independently of persistence and deployment.
- Verified schema parsing for old and new payloads and ran `pnpm typecheck`. No database migration, spoken-history persistence or live provider was exercised in this change.

### 2026-12-02 · ChatGPT · CAP-02 URL capture robustness

- PR #96 verification preserved bare host URLs with an explicit port followed by a query or fragment. Both new cases reproduced the regression and all 13 capture tests passed after the fix. No URL was fetched.
- Regression-first commit 6d95c43 covers malformed percent escapes, credential-bearing/unsupported URLs and explicit YouTube time formats. Fix safely decodes slugs, rejects non-web schemes/userinfo and parses numeric or h/m/s timestamps. No remote fetch or automatic tab capture introduced.
- Candidate CI pending; no production calls or deployment. References: MDN URL API and YouTube embedded-player start parameter. Follow-on EXT-01/CAP-01 remain separate.


### 2026-12-02 · Codex · Fail closed on reel narration (RENDER-01)

- Reject missing live voice, empty audio, and undecodable narration before upload. Probe decoded stream duration with FFmpeg, preserve the storyboard language argument, and label replay silence in the persisted job step.
- Pinned main f666437: three injected/fixture regressions fail with the tests alone and pass with the candidate on isolated Maritime Linux. `pnpm check` passed 462 tests, typechecks and web build. `pnpm demo:replay` passed (2 calls for the revision, 3 from scratch, 0 for restore).
- No live Bulbul requests, production R2 writes or motion calls. The provider response has no independent speech-language verification. Retries currently re-synthesize lines; durable job state detects interruptions, but does not resume individual narration segments. Measure paid re-synthesis and interruption frequency before proposing per-shot reuse or a worker change.

### 2026-12-02 · Codex · Conversational voice scoring harness (VOICE-02 / VOICE-05)

- On pinned main f666437, added a private-input scorer with frozen human references, matched cohort checks, per-language WER and critical-field accuracy, latency percentiles, premature submission, false confirmation and stale playback.
- Three deterministic scorer regressions passed. The checked-in suite does not measure hearing quality or provider performance. Owner/Harsh must supply consented Hindi, Hinglish and English recordings and independent labels. Wispr stays on supported dictation, in a separate live microphone cohort; Bolna Syl remains untested pending account and pricing verification.

### 2026-12-02 · Codex · VGIT-01 compiler guard claim

- PR #99 follow-up: the first-version command again restores revision 1. A new investigation about backup and restore software can use the model to identify its subject. Both regression cases failed before the fix. All 89 compiler tests passed locally with fixture and stub inputs. No microphone or live-model check.

- PR #94 retains transcript persistence and revision storage ownership. This branch guards the independent compiler defect that mapped qualified, unresolved requests to revision 1.
- Five new cases fail on pinned main f666437 with the tests alone. The candidate compiler suite passed 87 tests, including deterministic Hindi and English restores and rejected model guesses. No shared contract changes or paid calls.

### 2026-12-02 · ChatGPT · DOC-04 root hierarchy

- Integration verification: both Compose build targets resolve to `deploy/Dockerfile` in `docker compose config`. The combined tree passed Chromium replay smoke against the Vercel build output. The Compose runtime awaits its candidate CI job.
- Moved the unchanged Dockerfile to deploy/Dockerfile, pointed both Compose targets at it, added root navigation and documentation links. Root Compose, package tooling, agent instructions, plan and submitted PDF remain in place. The root PDF and docs/deck/Scout-Round2-Deck.pdf have the same Git blob; keep the submitted URL until owner confirms it can be retired. No extra configuration directory for a single file, no runtime changes.
- Inspected main f666437 and active PRs. Candidate CI and independent review pending; direct docker build callers must now use -f deploy/Dockerfile. The supported docker compose up --build command is unchanged.


### 2026-12-02 · ChatGPT · MF-06 temporal merge fix

- Integration verification: all eight media-worker pytest cases passed on Python 3.12. They use synthetic timestamps. Actual media alignment and recall were not measured.
- Propagated pause/max_len from segmentation to merging; equal labels cannot erase a silence or duration boundary. Existing short nearby merge remains available. No new dependencies, no hosted changes. Single unusually long aligned words are not split by this fix.
- Regression commit 6ec21aa and candidate CI pending; no claims about real-media retrieval quality yet.


### 2026-12-02 · ChatGPT · MF-06 regression-first
- Added tests for same-label speech separated by silence, maximum interval duration and unaffected nearby merge behavior. Baseline CI pending. No paid media calls.


### 2026-12-02 · Codex · Atomic render quota admission (RENDER-02)

- Integration verification: the combined Scout tree passed all 507 Vitest tests, including the render admission and retry suites. That run used PGlite and test data. This candidate still needs its GitHub checks.

- Reproduced on main `f666437`: concurrent approved storyboards both returned 202 with either the workspace or global limit set to one.
- Moved reuse, quota count, and job creation into one admission step. The Postgres transaction takes a shared advisory lock; the in-memory store completes the check and write synchronously. Existing jobs still bypass the quota, zero still means unlimited, and media work stays outside the lock.
- Verified: Linux `pnpm check` (462 tests) and `pnpm demo:replay` pass. Disposable PostgreSQL with two pools passed eight 24-request bursts for each limit, plus duplicate reuse and 24-hour expiry. No provider calls or production writes. Next: independent review.

### 2026-12-02 · Codex · Terminal render state (RENDER-03)

- Integration verification: the combined Scout tree passed all 507 Vitest tests after resolving its render-route overlap with #97. Late completion rejection, cleanup, and replay narration receipts coexist. This branch still needs candidate CI and the base merge after #97 lands.

- Reproduced on `f666437`: a render expired during polling, its retry finished, and then the first worker changed the old failed job to done. A newer heartbeat also could not protect a job when a poll carried an older observation.
- Made failure check the current heartbeat and completion update only running jobs. Clean up a late worker's output when storage definitely rejected its receipt. Preserve uploaded objects on an uncertain database result, since the commit may already have succeeded.
- Verified: three regressions fail on base and pass on the candidate, including memory and SQL cutoff checks and keyless retry through HTTP. Linux `pnpm check` (463 tests) and replay pass. No production or live provider test. Next: independent review.

### 2026-12-03 · ChatGPT · Scout 2.0 roadmap (DOCS-13)

- Added [visual companion](docs/archive/scout-v2-visuals.md) with Mermaid architecture, acquisition and training flows, static dashboard and voice wireframes, reward and credit charts, and delivery sequence. All are proposals or illustrative data; no UI code or live metrics added. GitHub rendering not yet visually verified.

- Added the requested standalone [Scout 2.0 proposal](docs/archive/scout-v2-plan.md), including voice-first UX, admin lead discovery and CRM, website/social growth tools, consent-aware calling, Scout Brain/Gym/Bench, phased delivery, credits and 23 proposed backlog items.
- Linked the proposal from the living plan and documentation index. Existing task owners and implementation statuses are unchanged; reconcile proposed V2 IDs with existing tasks before claiming implementation work. Competition and commercial funding remain separate.
- Verification: documentation-only; checked roadmap content and repository references. No runtime changes, external API calls, training, publishing or outreach performed. Local `pnpm check` and demo replay not run in the connector; CI and independent review pending.

### 2026-12-03 · ChatGPT · PROV-07
- Discussion query was hardcoded to India regardless of scope.market. Derive the market wording from the region code; test India and US through actual request construction. This does not prove a provider's results are geographically representative.
- Candidate regression tests committed; CI and independent review pending. No production or paid calls.


### 2026-12-03 · ChatGPT · ONB-10

- PR #106 verification found that malformed comma groups still produced prices. Validate grouping before removing separators. All 20 proposal tests passed, including three new cases that failed before the fix and a control for valid Indian and western grouping. No live model was called.
- Whitespace/currency-only strings coerced to zero; hex/exponent and internal currency fragments could become plausible-looking amounts. Require decimal strings after optional leading INR prefix and comma removal; preserve explicit numeric zero for a minimum.
- Candidate regression tests committed; CI and independent review pending. No production or paid calls.


### 2026-12-03 · ChatGPT · EXEC-03

- PR #107 review follow-up: resolve explicit preservation to the completed source revision that supplied the previous view. Returning to a matching scope keeps the refreshed evidence, and an older success cannot stand in for an unfinished source. The new regression failed on both stores before the fix. Typechecking and 67 focused Rewind, research and API tests passed. No live provider was called.
- Preserve only a completed previous key, including when scope changed in an earlier revision. Candidate regressions included; CI pending. No provider calls.


### 2026-12-03 · ChatGPT · EXEC-04
- Scoped executor cache keys by project; limited pending promise sharing to the current execution so another run's cancellation or budget cannot govern it. Old SQL cache entries will miss until repopulated/expired. Concurrent identical runs may pay separately; completed cache reuse remains. CI pending; no live calls.


### 2026-12-03 · ChatGPT · RES-03
- Recorded research, public community signals and Treg capability/price metadata in docs/archive/research.md. No live data calls or verified market-impact claims. New source layer remains an experiment, not a new service.


### 2026-12-04 · Claude (Opus 5.5) · Taste pass: talk-to-reel hero, `/how`, tokens, DESIGN.md (WEB-15)

- Integration verification: `pnpm check` passed all 507 tests and the web build on the combined tree. The generated Vercel output also passed Chromium smoke at both widths. A local mounted Compose stack and live providers were not exercised.

- PR #110 follow-up: kept `/how` reachable from the footer, made the Vercel output preview follow every SPA rewrite, and made the reel captions readable and fully visible with reduced motion. Chromium replay smoke passed at 1440 and 390 px against the generated Vercel output, including the landing, reel, architecture and workspace. Hosted routing and live providers were not exercised locally.

- Hero: "Just talk. Get a reel that sells." One primary action, **Talk to Scout** (`/app/onboarding`, where the browser and phone interview already live). The research box moved out of the hero; the closing has the same action plus "Try the research demo".
- Hero demo: the last step is now **Get the reel** (a 9:16 frame cycling three shots, with a reduced-motion fallback). Empty columns say what will land in them. The dollar figure left the landing page.
- Phones: the demo sits straight after the headline and fits a 390 px screen (its right edge used to be clipped: content 487 px wide in a 354 px box).
- The live architecture board and per-call US-dollar costs moved to `/how` (route added to `apps/web/vercel.json` and `scripts/vercel-build.mjs`).
- Tokens: font sizes 31 → 12 unique, radii 46 → 18, interaction timings over 300 ms capped at 280 ms (scroll-story beats unchanged). Colour literals outside token definitions are 238: the largest remaining debt.
- New: `DESIGN.md` (Google Labs DESIGN.md format: story, colour meanings, type, shapes, motion and perception rules), `scripts/css-audit.py`, `docs/design/design-taste-log.md`. `docs/design/design-system.md` type section synced with the fonts actually loaded.
- Verified: `pnpm typecheck` and the web build; screenshots at 1440 and 390 px of the hero, the reel step, every scrolled section, the closing and `/how`. Not verified: the Vercel deploy route for `/how` (only the local preview), and the onboarding call itself (unchanged code).
- Follow-up the same night: colour literals outside token definitions 242 → 120 (rgba of token colours now `color-mix(in srgb, var(--token) N%, transparent)`; near-white variants merged into `--white`/`--paper`; new `--black`, `--pure`, `--stage-shade`, `--stage-ink`). The scroll story's fifth chapter is now "Get the reel"; its receipt tape shows results (3 rival ads, 2 buyer posts, 1 price, a 30 s reel) instead of US-dollar costs; the FAQ prices a question in rupees first. `pnpm test` 460/460, build, screenshots of the story end and contact sheet.

- Second follow-up (02:30 IST): the hero demo now keeps one size while it plays. On a phone it grew from 485 to 1,083 px as cards arrived and pushed "Talk to Scout" down while people reached for it (layout shift 0.13). Every state now shares one box: the typed sentence reserves its room, cards that have not arrived hold their place invisibly under the column's promise, both chip sets share one grid cell, the receipt has two lines of room, and on phones the three columns are a swipe row with the next one peeking in. Layout shift while the hero plays and the page scrolls: 390 px 0.13 → 0.0005, 1440 px 0.009 → 0.006 (Playwright, `PerformanceObserver` on `layout-shift`, production build via `vite preview`). `pnpm check` 460/460.

### 2026-12-01 (evening) · Claude (Opus 5.5) · Demo scripts/film v2 (FILM-02) and spoken history on revisions (VGIT-01)

- PR #94 follow-up: SqlStore retries discovery after a failed schema check. A PGlite fault-injection test reproduced ongoing transcript loss on the old branch. Both Rewind and API suites passed (42 tests). No production migration or live calls were run.

- **Film:** re-cut the 2:00 demo from the exported file (no project files). Voice and bed separated with REPET-SIM; voice chain deepens and clears only the voice; harsh whooshes clamped above 1 kHz; old 3–5 kHz chirp replaced by a warmer synthesized one; dead air cut in whole beats at 124 BPM (5 cuts, 2.8 s) and 6 beats added under a new 9.4 s three.js scene where a furry Scout hops across a macOS-style dock (Wispr Flow, Bolna, Maps → Treg → Ad Library, Reddit, Amazon.in → computer use → Gemini, Bulbul, Instagram). Directed camera with ORB-tracked highlights on the news and Reddit beats; captions pasted back unmoved. Final 1:59.9, −14 LUFS, −1 dBTP. Scripts and notes in `scripts/film/`. Tiles use neutral glyphs plus names; official logo files from the brands' press kits can be dropped in.
- **Not possible here:** Whisper and AI stem separation (model hosts are blocked), so stutters were checked by ear-proxy (pauses and spectrogram), not by transcript; the voice is deepened by EQ, not pitch.
- **VGIT-01:** revisions now keep `said` (exact words, language, channel). The text used to be dropped after compiling, so "GitHub for what you said" had no commit messages. Contracts 0.7.0, migration 0010, SqlStore adds the column on first use and falls back without it. Phone route tags `channel: phone`. Design for the repo view, blame, branches and releases in `docs/architecture/voice-git.md`.
- Verified: typecheck; `apps/api` + `packages/rewind` 213 tests pass (2 new Rewind suites on both stores, API journey asserts the words).

### 2026-12-01 · ChatGPT · PR #93 review fixes (ONB-07, ONB-08, WEB-18)

- Replaced unsourced onboarding receipt examples with capability labels and kept the landing receipt label in sentence case.
- Added a project-scoped Maps enrichment route that keeps the current profile identity, all supported manual/interview fields, their original provenance and interview source receipts; a normal new-business POST remains a replacement.
- Aligned direct Google Maps CID/place-id links in the frontend and backend and added parser, listing lookup and interview-enrichment regression coverage.
- Verification: reviewed the changed code and added tests; local `pnpm check`, live Treg and browser checks not run in the GitHub connector. CI still needs to verify this revision. Items remain in review.

### 2026-12-01 · Claude (Opus 5.5) · Onboarding with Scout on stage, website + Maps link, landing cards (ONB-07, ONB-08, ONB-09, WEB-18)

- Looked at the live site signed in (built-in browser, the owner's existing Google session): the Ajanta Sweets draft profile shows "No verified customer quotes yet" because a website alone only joins a Maps listing whose own site matches.
- **Maps link (ONB-07):** `ProfileLinkInput` gains optional `mapsLink` (contracts 0.6.0, additive). `buildProfile` pins that exact listing (place id / cid / name match, never "first result") beside the website and fetches its reviews; a non-Maps value or a wrong listing is a clear `LinkError`. Onboarding and the profile page take a website, a Maps link, or both; a Maps link pasted into the website box moves itself. A draft without reviews now shows "Add your Google Maps listing", which rebuilds the profile and carries over manual and interview fields (they come back marked as manual edits).
- **Onboarding (ONB-08):** role and setup screens are two columns: a rani stage with Scout, a speech bubble that reacts to hover, focus and paste, and floating receipts; illustrated role cards (shopfront, brand tag, client stack), business first; "Or just tell Scout" picks the role from speech (`roleFromSpeech`, EN/Hinglish/Hindi rules, null instead of a guess); English/हिन्दी toggle.
- **Waiting (ONB-09):** `Bird` gains `look` (scan / left / right); `ScoutLoader` shows the bird glancing left and right with the step it is on, used by the account gate, workspace setup and profile build.
- **Landing (WEB-18):** the b/c/s letter tiles are now small drawings (print block, filter-coffee tumbler, sunscreen tube), each quote says which language it was said in, and "Scout brings back" is a receipt with a figure per line, aligned across cards. Try chips on the pink closing band are now cream on rani with short labels (the full sentence fills in on click).
- **Research and design:** `docs/architecture/voice-memory-and-agency.md`: voice version control on memoRABLE's event-log model with fixed revert phrases, Scout acting on its own screens through an action registry, screen capture, Bolna tuning, storyboard realism, and trending music via Instagram's Audio API (trending list with no query, `audio_id` attached at publish, no download). Backlog VMEM-*, AGENT-*, PHONE-04, REEL-02/03 added.
- Verified: `pnpm check` (49 files, 458 tests, build); new onboarding (3) and intent (5) tests; Playwright + Chrome screenshots at 1440 and 390 px of the role picker, setup form, setup while reading, landing cases and closing band, zero page errors. Not verified: production after deploy, a real Maps rebuild against live Treg, a real microphone.

### 2026-12-01 · Claude (Opus 5.5) · README as a product story; new diagram with real logos (DOCS-12)

- README rewritten as the product story, in the style of Kaam Ki Baat: why Scout exists, how it feels (one Diwali week at Ajanta Sweets), what Scout does step by step, what a reel costs a shop, why owners love it, what makes it different, and where it stands (live vs building now). No test metrics and no sunscreen sample in the README.
- Docker, keys, environment variables, development, repository map and evals moved to `docs/operations/run-locally.md` (linked from the README and `docs/README.md`).
- `docs/assets/diagram/scout.html` redrawn around the voice agent: you say it → Scout's seven steps → your reel, with real logos (Meta and Gemini from @lobehub/icons, MIT; Reddit, Google Maps, WhatsApp, Instagram, Vercel, Supabase, Cloudflare from Simple Icons, CC0; Wispr Flow from the deck) in `docs/assets/diagram/logos/`. Sarvam, Bolna, Treg and Amazon are text until we have their official marks. Old walkthrough screenshots removed; `docs/assets/media/reel.gif` added (trend-mode preview cut from the Ajanta Gemini stills).
- Architecture diagram box text and labels now use Nunito (OFL, `docs/assets/diagram/fonts/`) for readability; Virgil stays for headings.
- New hand-drawn technical diagram `docs/assets/diagram/architecture.html` → `architecture.png` (rough.js, MIT, and the Virgil font, OFL, vendored under `docs/assets/diagram/`), shown in the README under "How it fits together"; `scripts/render-diagram.py` renders both diagrams.
- Costs in the README are provider list prices (Bolna, Sarvam, Gemini, Dec 2026, $1 = ₹92) plus Treg costs measured in Scout; labelled as such.

### 2026-12-10 (evening, pass 5) · Claude (Opus 5.5) · X research on ads, kiranas and decks; deck outline
- **Changed:** `docs/research/2026-12-10-x-pass-3-decks.md` (X reading 20:35–20:50); `docs/deck/finale-outline.md` (7 slides plus appendix).
- **Not done:** the deck itself (needs the real demo shop and any pilot proof from Charan); opening individual hackathon-winner decks.

### 2026-12-10 (evening, pass 4) · Claude (Opus 5.5) · /how: real marks, Treg credit, lag
- **Changed:** the "You speak" step shows Wispr Flow's mark; sources show Meta's and Reddit's official marks (simple-icons) and an "a" wordmark tile for Amazon.in (its mark is not distributed there); "Fetched through Treg" links treg.to. The pipeline cards no longer blur the animated board behind them (five backdrop blurs per frame, the likely lag). The offline line reads "Counts appear when the live server answers".
- **Verified:** tsc, 175 tests, taste-lint 0, screenshots at 1440 and 390 px. Headless frame timing showed no drops, but headless has no GPU, so the lag fix is not measured on a laptop.

### 2026-12-10 (evening, pass 3) · Claude (Opus 5.5) · landing type like YC pages; owner goes to the bird, not the form
- **Changed:** `landing-hero.css` (loaded last): landing headings in variable Figtree 680 with -0.04em tracking (was Figtree ExtraBold/Black via "Scout Display"); hero padding cut so the demo shows in the first desktop screen; the lede is two lines; the Ask button is ink, not grey, while empty. After the bird finds the shop, the owner lands on `/app` (the bird) instead of `/app/onboarding`; the profile is drafted in the background. "Talk to Scout" on /how and /doubts goes to sign-in, not the form.
- **Reference:** tryrender.ai measured in the browser: Inter 650, -0.045em, line-height 1.02, white page, short grey lede, product card right under the button.
- **Verified:** tsc clean; 175 tests; taste-lint 0; landing screenshots at 1440 and 390 px.
- **Not verified:** the sign-in path end to end (Google sign-in is off in the sandbox).

### 2026-12-10 (evening, pass 2) · Claude (Haiku 5.5) · X research pass
- **Changed:** `docs/research/2026-12-10-x-pass-2.md`: X live search on Wispr Flow, AI ad agents and Treg. Treg's Reviews API (9 Dec) is the main finding; a People API post is excluded from Scout.
- **Verified:** three X searches read as text; posts quoted, not verified.
- **Not done:** the full 30 minutes; platform terms for Treg; the post-sign-in routing (AccountGate sends signed-out or keyless visitors to the business profile, not the bird screen).
- **Next:** wire the bird screen into the sign-in path; the logos; Treg credit on the review cards.

### 2026-11-30 · Claude (Opus 5.5) · End-of-day handoff (HANDOFF-02)

- Rewrote `docs/archive/handoff.md` for the next session: what is live (checked against production: live Treg, R2 media, Google sign-in, demo workspace, public AI gateway), what was verified today (browser Bolna interview, Gemini stills, a rendered video), what waits on the owner (Langfuse not added; phone number in git history; token rotation; bucket-scoped R2 keys), what is left in priority order (similarity and vision on captures, brand kit, Instagram, render worker, usage ledger, Langfuse, MCP, editable PPTX, design pass) and how to re-render the docs assets.

### 2026-11-30 · Claude (Opus 5.5) · README live link; the skater thinks above his head (WEB-07)

- README now opens with a **Live** line pointing to https://scout-cloud.vercel.app/, the hosted app and its backend API on Vercel.
- The landing story's skater line is now always a thought cloud floating clear above his head, joined by two rising puffs, instead of a speech balloon placed at a fixed offset that covered his head during ollies and gestures. The rig exposes `head()` (the crown, or a raised hand if higher), and the cloud is anchored 72 px above that point each frame, on the side he faces.
- Verified: web typecheck, 44 web tests; screenshots at 1920×1080 and 1366×768 through all five chapters show the head never covered.

### 2026-11-30 · Claude (Opus 5.5) · README problem section: quick commerce and Gen Z (DOCS-10)

- "The problem" now opens with why neighbourhood shops are losing customers to quick commerce (about 2 lakh kiranas closed per AICPDF; ₹64,000 crore of quick-commerce orders in FY25) and why Gen Z, who find brands on Reels, no longer reach them; then how Scout helps a shop post Gen Z-targeted Reels from one sentence. Every figure links to its source and is labelled as market context, not Scout demand.

### 2026-11-30 · Claude (Opus 5.5) · In-app screenshots in the README (DOCS-09)

- New "Screens" section in the README: landing, research, change your mind, business profile, storyboard and the architecture diagram, captured at 1440×900 (2x) from the app on the recorded live fixture (`docs/assets/screens/*.jpg`, ~250–400 KB each). Captions say what is replay and what is the sample business.
### 2026-11-30 · Claude (Opus 5.5) · Demo opens on its research; no loading card between pages (ACC-04)

- The demo workspace now opens its latest investigation (Ajanta Sweets: sweets ads and family gifting) instead of an empty "New investigation".
- Changing pages no longer flashes a "Scout workspace · Loading…" card: while the account loads the page shows nothing, and the Scout bird fades in at the centre only after 500 ms. The extra profile check before every page is skipped once this tab has seen the workspace's profile confirmed.
- Verified: web typecheck; local smoke of /app and /app/profile (no loading card, no page errors). Not verified against production auth or the demo there.

### 2026-11-30 · Claude (Opus 5.5) · Pitch deck PDF at the repo root (DOCS-07)

- `Scout-Pitch-Deck.pdf` (the Round 2 deck, rendered from `docs/deck/src`) now sits at the repo root and is the first link in the README, so visitors see it on the front page. The README links both decks as PDF and PowerPoint; the technical deck files are renamed `docs/deck/Scout-Technical-Deck.*` so they no longer share the pitch deck's name. Re-render with `docs/deck/src/deck_ribbon.py` then `deck_render.py`, and copy `docs/deck/Scout-Round2-Deck.pdf` here.

### 2026-11-30 · Claude (Opus 5.5) · Read-only demo workspace for visitors (ACC-03)

- `SCOUT_DEMO_PROJECT` names one workspace that signed-out visitors may read (GET/HEAD only); any change is refused with "This is a read-only demo". Other workspaces still need sign-in. `/v1/auth/session` adds the demo's public summary (name, link, language, goal; never members or email) when signed out.
- Web: "See the demo" in the landing nav and "See a demo workspace" on the sign-in page open it; every header then shows "Demo · <name> · read-only" with a Sign in button.
- Demo data: the owner's account workspace `ajantasweets.com` (profile, 1 investigation with 12 evidence cards, storyboard with 6 images, approval, rendered video), found with a read-only query.
- Verified: `apps/api/test/demo-workspace.test.ts` (read allowed, write 403, other workspaces 401, no demo unless configured, setting validated), accounts and public-AI suites, typecheck. Not verified in a browser against production. Owner action: set `SCOUT_DEMO_PROJECT` in Vercel and redeploy.
### 2026-11-30 · Claude (Opus 5.5) · Round 2 deck in the repo, page 4 in the landing style, better skater hands (DOCS-06)

- Brought deck v3 (receipt ribbon, narrating skater) from the unmerged `claude/WEB-13-landing-redesign` branch into `docs/deck/src`, made it render anywhere (repo-relative fonts, script-relative paths, Chrome detection), and rendered `docs/deck/Scout-Round2-Deck.pdf` and `.pptx`.
- Page 4 ("From curiosity to creative direction") rebuilt in the landing hero's language: a window with the dark voice panel and understood-chips, the spoken revision card, the real evidence screen with the creative brief overlapping, and the four step tabs. The three tiny screenshots it replaced were unreadable.
- Skater hands (`skater-line.ts`, used by the landing and the deck): an open palm for wave and the new "present" gesture, the wave raised beside the head instead of on it, and a rounded index finger for point. Deck poses regenerated from `apps/web/lab/deck-skater.html`.
- Verified: rendered all 10 slides and reviewed them (fixed a class clash that shrank slide 6's bars); pose sheet reviewed; PPTX validates; web typecheck.

### 2026-11-30 · Claude (Opus 5.5) · Technical pitch deck, PDF and PowerPoint (DOCS-06)

- New 16-slide deck: problem (quick commerce and kirana closures), where buyers are (Gen Z, Reels), why shops can't advertise, solution, users (owner, marketer, agency; 7.3 crore MSMEs), architecture, stack, every external call (Wispr, Sarvam saaras:v4 / bulbul / sarvam-105b, Treg's three endpoints, gemini-3.1-flash-image, Gemini Omni, Lyria, FFmpeg, Bolna, Composio, Supabase, R2, Vercel), the research and creative workflows with measured costs, dependencies with what happens if each gets costly or stops, business impact, launch plan, roadmap (brand kit from business context, logo and photos; Instagram post and replies).
- Files: `docs/deck/src/pitch.html` (source), `docs/deck/Scout-Pitch-Deck.pdf` (selectable text, rendered by Chrome), `docs/deck/Scout-Pitch-Deck.pptx` (each slide as a full-quality image with the slide text in speaker notes), `scripts/render-deck.py`. Every external figure cites its source on the slide; plans and pricing are labelled as plans.
- Not done: a natively editable PowerPoint. LibreOffice (needed to check native slides visually and to convert) could not be installed here.
### 2026-11-30 · Claude (Opus 5.5) · Landing hero board fits, and the landing says Scout makes the ads (WEB-17)

- Hero demo board: cards were wider than their ~150 px columns (a grid item's min-width defaulted to its content), headings wrapped unevenly, sources truncated to a few letters and the "Over ₹1,500" pill wrapped. Now the phone sits beside the voice panel and the board takes the full width (~200 px columns); headings share one row height across columns (subgrid); cards show the source only (the date was the same on every card) and a status pill replaces the repeated kind label. At "Say it", hidden cards no longer take room, so the empty board stays short (it stretched very tall); cards still rise in via `@starting-style`. The phone caption and window title stay on one line.
- Copy: the hero says Scout then makes the ads (storyboard, product photos, ready-to-post reel) and adds a "Makes the ads" proof point. Roadmap: "Reels, photos and storyboards" moved to Working today; Building now adds "Your brand in every frame" (gather business context, logo and photos from the website, Google Maps and Instagram and use them in every image and reel). The roadmap timeline no longer strikes through its column labels.
- Verified: web typecheck; measured card vs column edges at 1100, 1280, 1440 and 1680 px (all inside); screenshots of the demo at each step at 1440, 1100 and 390 px, the hero and the roadmap.

### 2026-11-30 · Claude (Opus 5.5) · README diagram, aligned and short (DOCS-05)

- Rebuilt the "how Scout works" diagram the team drafted elsewhere, on one grid: four columns with 72 px gutters, each outside card centred on the runtime step it talks to, so arrows are straight (three have one elbow) and nothing crosses; every bottom edge ends on the same line. One title and at most one short line per card; one icon style (40 px badges, same offset everywhere). The four "what you see today" tiles are identical 16:9 frames captured from the app on the recorded live fixture.
- Files: `docs/assets/diagram/scout.html` (source), `docs/assets/diagram/scout.png` (rendered at 2x), `docs/assets/diagram/shots/*.png`, `scripts/render-diagram.py` (render, and `--shots BASE_URL` to re-capture). README shows the diagram under the intro.
- Verified: rendered and reviewed the PNG twice (fixed an overlapping subtitle, a missing glyph, an uncentred mock and uneven chips). The "notice & say" tile shows the keyless sample ad and "Offline mode", because the capture ran without the hosted AI server.

### 2026-11-30 · Claude (Opus 5.5) · Docker judges reach the app, and the README explains keys (DOCS-04)

- Found that in a Docker run (no Google sign-in) every landing entry point (Sign in, Research it, the sample sayings, Try it) went to `/app/sign-in`, which said sign-in was unavailable and linked back to the landing page: judges could not reach the app without typing `/app`. Now, with sign-in off, `/app/sign-in` opens the workspace and keeps the typed question (`?q=`), `/app/onboarding` opens the business profile, and the account pages say accounts are off and link to the app.
- `docker-compose.yml` now forwards storyboard image (Gemini), Google sign-in and onboarding interview (Bolna) settings from `.env`; each stays off while empty. Video stays out of Docker (needs FFmpeg and R2).
- README: the Quick start is now "Run with Docker": steps, what works with no keys, a per-feature table of the keys to put in `.env` and where to get them, an example, how to check `/v1/health` and `/v1/ai/capabilities`, and which half-finished settings stop the API at startup.
- Verified: typecheck; web, config and accounts tests; `docker compose config`; config accepts the forwarded empty values (all off) and switches features on when set; in Chrome, landing Sign in → `/app`, `/app/sign-in?q=…` → workspace with the question filled, `/app/onboarding` → `/app/profile`, `/app/account` → the new message. Ran the API like a default Docker run: with the hosted gateway answering 401, the profile still builds (fewer fields) but storyboard writing fails with "The writing model could not be reached." Not verified: a real `docker compose up` (Docker daemon not running on this machine).
- Blocked (owner): the hosted gateway still returns 401 to signed-out callers. Deploy #78 and set `AI_GATEWAY_PUBLIC=on` in Vercel Production, or Docker runs keep losing cloud speech and storyboard writing.
### 2026-11-30 · Claude (Opus 5.5) · App pages share the landing page's motion and sound (WEB-16)

- Every app page (research workspace, business profile, storyboard, account and sign-in screens) now uses the landing page's feel. `lib/feel.ts` defines `--spring` (it was used by the landing CSS but never defined), adds a soft tick under every press, the bird's chirp on logo hover, and `useCue`, which plays a sound only on a real transition (never on page load, never when switching investigations). `styles/feel.css` holds spring-and-blur entrances (the landing's cap-in) for cards, shots, insights and panels with a stagger, hover lift, and the hero's italic rani accent on the workspace and profile headings. All motion stops under prefers-reduced-motion.
- Sounds: whoosh when research, a profile or a storyboard starts; chime and receipt printer when results land or a video finishes; card flip when opening sources, when shots arrive and per generated image; chime on profile confirm, approval and a successful interview; a soft thud on failure. The landing's sound toggle is in every app header; the workspace pins it in the brand row on phones.
- Landing: the "Nine tabs, or one sentence" section had no space above the pink story band; it now has the same padding below as above, and the "tabs open" pill no longer covers the last checklist line on phones.
- Verified: typecheck, 44 web tests (new `test/feel.test.ts` for the cue rules), production build. Screenshots at 1440 px and 390 px of the landing section, workspace (empty and with results), profile (empty and filled), storyboard (empty and with shots), reviewed. In Chrome, counted Web Audio voices: tick on press, whoosh on Investigate, chime and printer on results, flip on opening sources, and silence when reloading a finished investigation. Not verified: how the sounds feel to a listener; the render and interview cues in a live run (replay only).
- Next: none required. If the sounds feel too busy, lower the press tick in `installFeel`.

### 2026-11-30 · Claude · Keyless Docker can reach the hosted AI gateway again (DOCKER-02)

- Found that `https://scout-cloud.vercel.app/v1/ai/*` (capabilities, understand, structure, speak, transcribe) answered `401 Sign in to continue` after Google sign-in went live, so a keyless `docker compose up` silently lost cloud speech and fell back to browser speech and rules.
- Added `AI_GATEWAY_PUBLIC` (default off). When `on`, and the AI limits are configured, signed-out callers may use `/v1/ai/*` only; every other `/v1` route still needs sign-in. Config refuses `AI_GATEWAY_PUBLIC=on` without `AI_GATEWAY_LIMITS=on`. Documented in `docs/operations/hosted-cloud.md` and `.env.example`.
- Verified: `apps/api/test/public-ai.test.ts` (closed by default; open only for `/v1/ai/*`; per-IP cap still returns 429; other routes 401; closed without limits; config refusal), plus the ai, accounts and config suites; typecheck clean. Not verified: production. Until the Vercel variable `AI_GATEWAY_PUBLIC=on` is set and Production is redeployed, Docker installs still get 401 from the gateway.
- Next: set the variable, redeploy, then run `docker compose up --build` against the hosted gateway and confirm the badge reads Scout cloud; demo account once the org is named.

### 2026-11-30 · Claude · Remove the ?demo=sunscreen path (DOCKER-01)

- Removed the `?demo=sunscreen` query parameter from the workspace and the "Open the demo" link on the local sign-in screen (it now always says "Back to Scout"). Judges running `docker compose up` land on the plain app at `localhost:8080`; the in-app "The sample sunscreen ad" button stays. README, `docs/archive/demo.md` and the two Python voice e2e scripts now use `/app`.
- Also merged earlier today (#76): both interview call limits (`ONBOARDING_CALLS_PER_PROJECT_PER_DAY`, `ONBOARDING_CALLS_PER_DAY`) default to `0` = unlimited. Deployed code from before #76 rejects `ONBOARDING_CALLS_PER_DAY=0`, so set it in Vercel only after the redeploy.
- Verified: typecheck clean, 40 web tests pass. Not verified: the Python e2e scripts after the URL change (need a browser and a running server).
- Next: the Docker path for judges (keyless start, speech through the hosted gateway) and a demo account, once the owner says which org it connects to.

### 2026-11-30 · Codex · Onboarding interview completion and turn-taking (PHONE-03)

- Bolna marked a browser interview completed with a transcript after Scout had reported it as unanswered. Recovering that interview applied five profile fields. Scout now waits for a transcript after disconnect and can recover the most recent falsely failed interview when Bolna completes it.
- The onboarding agent now waits for a longer pause before responding and explains that Scout processes answers after the call. Verified the live 700 ms endpointing and 180-second limit by reading the agent back. A live call with the new settings is still needed to assess how it feels.
- Removed the default two-call workspace cap. The interview form accepts an uncapped workspace and the API still enforces the shared daily limit. Verified `pnpm check` and focused tests for polling, webhook completion, recovery, genuine no-answer outcomes, and repeat calls.

### 2026-11-30 · Codex · Guided account-to-reel journey (ONB-05)

- Replaced the landing entry point with sign-in and unified the account header. The three roles have their own entry pages and follow the same sequence from website and public contacts to the Bolna interview and profile confirmation.
- The storyboard uses the confirmed business and selected research revision. Added generation of missing stills in one action, plus prompts for realistic scenes and continuity from each still to its clip.
- Verified with `pnpm check`, simulated Google and Bolna in a local browser, replay research, and ffmpeg rendering a downloadable 30-second reel from synthetic motion. Production Google sign-in and paid Bolna/Gemini calls remain to be verified.

### 2026-11-30 (19:40 IST) · Claude (Opus 5.5) · Round 2 deck and WEB-14 polish
- **Deck:** `docs/deck/Scout-Round2-Deck.pdf`, 10 slides from the owner's brief, with real Scout screens captured from the replay workspace (sunscreen journey: 21 of 25 customer posts mention white cast; revision 2: 2 of 4 searches, 1 reused). Sources re-checked on 30 Nov: PIB 10 crore Udyam registrations (crossed 30 Oct 2026); IAMAI–Kantar 87 crore Indic-language users and 57% urban preference; Ipsos ₹49,000 crore FY2025 digital ad spend. **Corrected:** India SME Forum's detailed findings give 35.6% (2,787 of 7,835) struggling to find the right digital tools, not 52.6% (that figure appears only in the highlights); Sarvam's current prices are STT ₹29.40/hr, Bulbul v3 ₹30 per 10k chars, Sarvam-105B ₹10 / ₹25 per million tokens (introductory through 2026), so the illustrative spoken turn is ≈ ₹1.17. The hosted deployments' /v1/health could not be fetched from this session; confirm the live URL before submitting.
- **UI:** macOS note cards (title bars, ruled paper, system green/orange/red states) on the landing, story, workspace and profile; a segmented section switcher that follows the scroll; more synthesized sounds (flip, key, print, whoosh) and a visible sound switch in the hero; the skater now points, takes the headphones off, waves and kickflips, with a comic speech bubble per chapter.
- **Owner actions:** Scaler and Wispr Flow logo files into `apps/web/public/brand/` (scaler.svg, wispr-flow.svg); Dhruv's GitHub handle; the YouTube walkthrough link in the README once it is public.

### 2026-11-30 · ChatGPT · DOC-03 product-first repository guide
- **Changed:** README product story, workflow diagram, reproducible eval, full current module map; added a docs index and moved detailed voice/phone operations to a linked runbook. No runtime paths or existing runbooks moved; no dependencies or deployed configuration changed.
- **Verified:** inspected canonical Kaam Ki Baat README, agent guide and retained-reference index; inspected Scout tree at 26d4b7f, source manifests, previous CI and existing runbooks. All relative file links checked. Current main is moving; independent review and candidate CI pending. Genuine demo screenshots/video not embedded because not independently inspected; link to historical CI artifact instead.

### 2026-11-30 · ChatGPT · EXEC-02 evidence write failure
- **Changed:** a failed evidence publication is now classified as a failed task, not successful completion. Only Rewind's typed `run_closed` is an intentional discard. The outer task handler records the failure with a user-safe message; successful sibling evidence and provider cost accounting remain intact. No automatic paid retry or transactional persistence redesign.
- **Verification:** regression-first commit 15e10c4 injects failures at `recordTaskResult` in MemoryStore and SqlStore/PGlite, using the existing replay fixture; checks all-failure and partial-failure scenarios, persisted status, receipt and no duplicate provider calls. Baseline and candidate CI results to be attached in the PR. Real deployed database failure not exercised.
- **References:** https://sre.google/sre-book/testing-reliability/ and https://docs.aws.amazon.com/wellarchitected/latest/framework/rel04.html motivate fault injection and explicit failure boundaries; expected behavior comes from Scout's existing task/run contract.

### 2026-11-30 · Claude · Generation caps can be switched off (0 = no cap)

- The owner hit "The daily image-generation cap has been reached" with Google's own limits nowhere near (Tier 1, peak 5 of 100 requests per minute). Their database showed today's `gemini-image-cost` counter at exactly the 1,000,000 cap they had set: ten attempts used it up, and a failed attempt is never refunded. Now `GEMINI_IMAGE_DAILY_CAP_MICRO_USD`, `GEMINI_VIDEO_DAILY_CAP_MICRO_USD`, `RENDER_PER_PROJECT_PER_DAY` and `RENDER_PER_DAY` accept `0` for no cap. With no cap the spend guards never refuse, still count the spend when they can, and are not stopped by an unreachable counter (before, any database error was reported as "cap reached"). Defaults are unchanged.
- The Treg research cap `LIVE_DAILY_COST_MICRO_USD` also accepts `0` now (no guard is built, the same as unset). The per-visitor and AI-gateway limits are switches: set `RUN_LIMITS` and `AI_GATEWAY_LIMITS` to `off`.
- Left as they are on purpose: the onboarding phone-call caps (anyone can type any Indian mobile number, so removing them would allow unlimited calls to strangers), and the per-run research budget (`BUDGET_MAX_CALLS`, `BUDGET_MAX_COST_MICRO_USD`), which limits one investigation, not a day.
- Verified: `pnpm check`; tests for config, both spend guards (including a database that throws) and render limits of 0 and of 2. Not verified: the hosted site, which needs the variables set to `0` and a redeploy. A counter reset for today is a one-line SQL update the owner can run.
### 2026-11-30 · Claude · Review fixes for the merged WEB-14 and REEL-02 PR (#67)

- Three review comments on #67 were still valid on `main`. (1) Landing demo: with reduced motion, the "Say it" and "Change your mind" buttons reset the typed count, which blanked the sentence; stepping now keeps the whole sentence visible. (2) Architecture diagram: SMIL packet and burst animations ignore the CSS reduced-motion rule; with that preference they are no longer rendered at all. (3) Render job: optional media (music, hook-and-proof clips, per-shot Omni clips) now shares a 200 second budget from the job's start on the 300 second function. When it is spent, remaining optional media is skipped and those shots keep their stills, so assembly always has time; each call's timeout is capped by what is left.
- Verified: `pnpm check`; two new tests for the budget (per-shot clips and music plus hook-and-proof clips) with a faked clock; Chrome with reduced motion on and off: the full 103-character sentence stays visible after stepping and there are zero `animateMotion` elements with the preference on, while they still animate (9 elements) with it off.
- Not verified: the real hosted time per clip, so the 200 second figure is a safe guess, not a measurement. The notices about merge conflicts and the oversized-PR `rules` check on #67 were already moot: it merged.

### 2026-11-30 (18:10 IST) · Claude (Opus 5.5) · WEB-14 landing redesign and REEL-02 reels (branch `claude/WEB-13-landing-redesign`)
- **Why:** the owner found the landing, business profile and workspace screens sloppy, the skater unrealistic, the ribbon and live board meaningless, the type generic; and asked for reels that can go viral, researched.
- **Landing:** type is now Newsreader / Schibsted Grotesk / IBM Plex Mono / Tiro Devanagari (Instrument Serif, Geist, Bricolage and three.js removed). A two-column hero with a clickable product demo (language toggle, four steps, cards that tilt and flip to their receipt). A marquee of things you could say, in three languages. The story now has a chapter rail you can click, a new 2D line-art skater (keyframed push and ollie, two-bone IK, painter's-order outlines, haldi print offset; lab page `apps/web/lab/skater.html`), a receipt tape that prints ahead of the story, cards you can drag and flip, and a separate vertical story on phones. "Scout, live" is now a live architecture diagram fed by `/v1/stats`, with Benchmark D bars. New sections: who it's for, roadmap, team (GitHub avatars), a "Made for Build for Bharat · Scaler × Wispr Flow" badge.
- **App:** business profile start screen with a sample-profile preview from the onboarding fixture; workspace rail with labelled navigation and a flow strip. Merged origin/main (capture tray, onboarding, RENDER-01) and kept its behaviour.
- **Reels (REEL-02):** see `docs/architecture/reel-playbook.md`. 11 new unit tests and one ffmpeg test (music bed, beat cuts, a clip for one shot).
- **Verified:** `pnpm typecheck`, `pnpm test` (all files pass), `pnpm build`; screenshots at 1440 × 900 and 390 × 844.
- **Owner actions:** Dhruv's GitHub username (the team card links to the repo until then); the official Scaler and Wispr Flow logos from their press kits into `apps/web/public/brand/scaler.svg` and `wispr-flow.svg` (the badge shows the names in plain type until then); Gemini credit for REEL-02.
### 2026-11-30 · Claude · AI motion clips with Gemini Omni (VIDEO-01)

- The hosted video was a slideshow (each still held while the voice-over played). With `SCOUT_VIDEO_CLIPS=on`, each shot's still is now animated into a 9:16 clip by `gemini-omni-1.2-flash` (the owner's key lists Omni and no Veo), then joined with the voice-over and captions. The clip's own audio is discarded, a clip shorter than its scene is held on its last frame, finished clips are stored in R2 at once so a retry never pays twice, a failed clip leaves that shot's still and the page says so, and spend is reserved per second against a shared daily cap (default $3; one 30 s video at 720p is about $2.10). The page shows the price before **Generate video**. New: `apps/api/src/omni.ts`, the `clip` hook in `render.ts`, settings in `docs/architecture/render.md`, a decision entry.
- Verified: `pnpm check`; the provider against a fake fetch (request body, link-ready polling, inline data, errors, key redaction); the job layer (price shown, one clip per shot with the visual brief, cache reuse, cap stop, fallback with refund); the real renderer with real ffmpeg (clips used, short clip held, clip audio absent from the output); and **one real Omni call** (3 s, 360p, about $0.07): the response shape matched, the file downloaded after its state became ACTIVE, and a full 30 s reel composed from that real clip at 720x1280 with Hindi captions, inspected frame by frame.
- Not verified: a real 720p, multi-shot render on Vercel (generation time, the 300 s limit with six or more shots), real photos as input (provider safety rules), and the price at 720p for a full video. The owner turns it on with the settings in `docs/architecture/render.md` and runs the first one.
- Next: if long renders hit the 300 s limit, move clip generation to a worker; per-shot "regenerate this clip"; the usage ledger (COST-01).
### 2026-11-30 · ChatGPT · SUB-02 reproducible judge setup
- **Changed:** README feature-level credential/optional runtime table, actual Compose forwarding boundaries and verified baseline CI link; added a keyless Docker Compose CI job reusing the existing Chromium smoke test. No runtime or dependency changes.
- **Verified:** read the pinned main 7bbe000 config, .env.example, Dockerfile, Compose and browser smoke; existing main CI 46412525914 passed 402 Vitest tests, Python and Vercel packaged smoke. Owner-workspace health returns replay with ephemeral memory; not a persistence or real-mic check.
- **Pending:** candidate CI, independent review, actual human Wispr and mic recording, YouTube and deck submission. Do not claim new Compose CI passed before results exist.


### 2026-11-30 · Claude · Approve a storyboard, then render the video (RENDER-01)

- A storyboard with a still for every shot can be approved; approving unlocks "Generate video". The render runs as a background job: voice-over for each shot (Sarvam, or silence in the replay sample), one scene per shot, captions burned in with a bundled Devanagari-capable font, loudness evened out, and a vertical 720x1280 reel of 30 to 44 seconds stored in R2 with a poster. The page shows progress, plays the video and offers a download (short-lived signed links, so a large file never passes through the API). One render in flight per storyboard (a unique index), a render done once is not repeated, a job that stops reporting for 3 minutes is failed so it can be retried, and there are daily caps per workspace and in total. New: migration 0009, `scripts/vercel-build.mjs` ships the font and, with `SCOUT_BUNDLE_FFMPEG=1`, a hash-checked pinned ffmpeg; the function limit is 300 s; CI installs ffmpeg so the render tests make a real reel. `docs/architecture/render.md` is the owner's setup guide.
- Verified: `pnpm check`; the renderer against a real ffmpeg (30 s, 720x1280, sound, Hindi title and captions visible in the poster); the routes (approval, lifecycle, failure and retry, caps, stale-job reaper, voice rule, signed links, project isolation) and the SQL one-at-a-time guard; Chrome at 1440 px and 390 px from "Write storyboard" through image generation (stub), approval and a real render to a playable 30 s video, surviving a reload; the Vercel build in both modes (the pinned download matched its hash and landed as an ELF binary next to the font).
- Not verified: the Linux ffmpeg actually running inside a Vercel function (I could only read its build configuration: libass, fontconfig, x264), real Sarvam voice and real photos (expect 1x to 2x the synthetic timing), a 44 s render, concurrent renders on one vCPU, and the R2 signed links against the real bucket. The owner follows `docs/architecture/render.md` and runs the first hosted render.
- Next: the usage ledger and per-provider caps (COST-01), automatic retry, motion clips, then the worker and Redis when concurrency matters.

### 2026-11-30 · Claude · Bolna onboarding interview (PHONE-02)

- A business owner can add to their profile in a 3-minute interview, by phone or in the browser, from the profile page. Consent first; Indian mobile numbers only; no phone calls 22:00 to 08:00 IST; no daily call limit by default (`ONBOARDING_CALLS_PER_PROJECT_PER_DAY` and `ONBOARDING_CALLS_PER_DAY`, 0 = off). When the call ends Scout reads the transcript once (not stored), asks a named model task (`interview_profile`) for offerings, price range, audience, competitors and languages, and fills those fields marked `interview` without touching the owner's own edits; the profile goes back to unconfirmed. New: a separate tool-free agent (`scripts/bolna-onboarding-agent.ts`, dry run by default), call routes, a secret-path webhook, migration 0008, the price range row on the profile, and a labelled replay sample when no Bolna keys are set. The server refuses live calls unless Google sign-in is on.
- Verified: `pnpm check`; tests for the agent config, the execution and session calls against a fake fetch, the merge rules, both channels over HTTP, quiet hours, limits, the webhook, a no-answer call, and the SQL claim; Chrome at 1440 px and 390 px through the replay interview (consent, run, fields added and sourced as Interview, price row shown, no page errors). No Bolna call was made.
- Not verified: any real call. Bolna's docs page and its SDK README name different browser-session endpoints (I used the SDK's `/web-call/freeswitch-session`), the webhook payload shape is from the docs and not from a delivery, and Bolna may need to enable web calls on the account. The owner creates the agent and runs the first real phone and browser call. Nothing proves the number belongs to the person asking; the caps are the guard.
- Next: approve a storyboard, then generate the video.

### 2026-11-30 · Claude · Two-path onboarding (ONB-04)

- After Google sign-in a new user now chooses "I'm a marketer" or "I run a business". A marketer gets a workspace in one click with no data collected and lands in research; on a storyboard with no brand yet, the page asks which brand it is for and sends them to the profile step. A business enters name, link (required), language and goal, then lands on the profile page. The workspace API accepts a marketer with only the account type and still rejects a business without its details. The agency type is no longer offered to new users; existing agency accounts are unchanged.
- Verified: `pnpm check`, a new API test for both paths, and a Chrome walk-through at 1440 px and 390 px against a local server with a stand-in Google login (welcome, marketer to research to storyboard brand step, business form to profile, reload keeps the workspace, no page errors), screenshots checked. No provider calls.
- Not verified: real Google sign-in on the hosted site (needs the provider setup in `docs/operations/accounts.md`); the profile page prefills the saved link only in live mode, so I checked the saved link through the session instead.
- Next: PHONE-02 (Bolna 3-minute interview), then approve-and-generate video.

### 2026-11-30 (14:05 IST) · Claude (Opus 5.5) · WEB-13 (branch `claude/WEB-13-workspace-capture`)
- **Changed:** the workspace can now take what the user saw three ways: paste a link (an offline "link snapshot" names the platform, page kind, product slug and `?t=` moment: "Instagram reel", "Amazon product page: …"), **Snap a screen** (`getDisplayMedia`, one frame, stream stopped at once), or paste/drop/choose a screenshot. The user adds a line of what's on it in any language; the link, title and that line go to `/v1/captures`; **the image stays in the browser** (object URL, never uploaded; no contract change). The results board is denser: column counts, 6 cards per column (3 on phones) with "Show all N", no "New" badge on revision 1 where everything is new, 3-line title clamp, findings set large in Instrument Serif, and the composer collapses its voice options once results are on screen.
- **Verified:** typecheck; 367 tests (3 new in `apps/web/test/capture.test.ts`); Playwright with system Chrome at 1440 and 390 px: link + synthetic pasted screenshot + note, then a run and the ₹500 revision on replay, zero console errors. Page height for the same two-revision journey went from 4,737 px to 2,087 px at 1440, and to 3,873 px at 390.
- **Not done:** the screenshot isn't read by the server (no OCR or vision); ranking results by similarity to the capture (Codex's item 3) is still open. The user's 130 s Hindi workflow video couldn't be transcribed here (no STT reachable from the sandbox); its frames show profile → research → storyboard, which this change leaves intact.
- **Next:** similarity ranking against the capture; real-mic rehearsal; the 3-minute recording.
### 2026-11-30 · ChatGPT · DOC-02 hosting and voice roadmap
- **Changed:** README navigation and product framing, proposed shared deployment migration and research-backed voice/adoption evaluation. No runtime changes, no new dependencies. Existing production/fork workflow remains active.
- **Verified:** inspected canonical main b2ddf1d, Vercel build entry/config, current hosted-cloud docs and Kaam Ki Baat README. Vercel project creation in own-track returned HTTP 400 (GitHub integration authorization required); no deployment confirmed. Reviewed indexed official Canto-2/Syl announcements and research abstracts. Full winner implementations unavailable.
- **Not verified:** live provider integrations, microphone, new deployment or candidate CI. Owner authorization and independent review pending.

### 2026-11-30 · Claude · R2 media storage for stills (STORE-01)

- Created the private bucket `scout-media` in Cloudflare R2 (public URL off, no custom domain) and moved storyboard stills into it. Postgres keeps the pointer and the generation lease. New stills upload to R2 under a lease-named key, stills saved earlier in Postgres are copied across on first read, an upload that fails keeps the paid image in Postgres, and a pointer whose object has vanished is cleared so the shot can be generated again. Added R2 settings (`CLOUDFLARE_S3_ENDPOINT`, `CLOUDFLARE_ACCESS_KEY`, `CLOUDFLARE_SECRET_ACCESS_KEY` together or not at all; `CLOUDFLARE_R2_BUCKET` optional, default `scout-media`), migration 0007, and `media` on `/v1/health`. Decision entry and backend plan updated.
- Verified: a put, get and delete round trip on the real bucket (2 KB, bytes identical, bucket empty afterwards), then the real repository code against it with a local database: save, read back, legacy move, vanished object, 11 checks passed and its test objects were removed. `pnpm check` passes; new tests cover an S3-compatible fake server, the project check, lost leases, upload failure and the legacy move. Nothing was deployed and no paid provider was called.
- Not verified: the hosted Vercel function against R2 (needs the four variables set on Vercel and a redeploy), the migration on the Supabase database, and bucket-scoped keys (the keys used so far can reach every bucket in the account).
- Next: audio, reels and thumbnails in the same bucket (needs RENDER-01 and JOBS-01), signed URLs when reels need ranged playback, a retention rule.

### 2026-11-30 · Codex · Captioned storyboard reels (REEL-01)

- Added `pnpm reel:render` for downloaded storyboards, stills and narration. It measures the audio, times the shots, burns captions, and exports a vertical MP4, poster, captions and timeline. Missing narration can be requested from the local Scout speech API and saved for reuse.
- `pnpm check` passed (360 tests), and the local Vercel bundle built. Assembled a 30.00-second 720×1280, 30 fps replay with stereo AAC from synthetic audio. Inspected the title and Hindi captions. A loopback speech stub was called once for a missing file, which the next render reused. A missing still stopped before speech synthesis, and overlong narration was rejected before writing an output.
- Recorded Google sign-in, two-stage onboarding and client workspace isolation in `docs/architecture/backend-plan.md` §9. Hosted rendering, motion generation and the manual provider run remain open.

### 2026-11-30 · Codex · Storyboard stills (IMG-01)

- Added opt-in Gemini 9:16 stills, one saved image per exact draft and shot, an atomic generation lease, and a separate daily reservation cap. The storyboard displays the saved files and exports them alongside the JSON.
- Verified `pnpm check` and desktop and mobile replay with a stubbed Gemini response. Checked project isolation, duplicate requests, expired leases, stored bytes and ZIP contents. Live image generation and deployment remain with the owner.

### 2026-11-30 · ChatGPT · VOICE-06 late speech playback
- **Changed:** retain a playback generation across asynchronous server TTS; cancelling or replacing a reply invalidates its pending response and fallback. Active object URLs are released on interruption, completion or failed playback. No provider, recorder or dependency changes.
- **Regression:** seven deferred-response and playback-lifecycle tests in apps/web/test/speech-playback.test.ts, including a normal completion control. Test-only commit 459864f precedes the fix. References: MDN HTMLMediaElement.play and React Synchronizing with Effects (ignore stale async results).
- **Verification:** candidate GitHub CI and independent review pending; direct site and local clone inaccessible from this environment. No microphone, live provider or production test claimed. Scope excludes in-flight recorder and research lifecycle races.
- **Next:** verify red/green CI, then review and merge only when required checks pass; deploy fork sync is a separate step.

### 2026-11-30 · Codex · Google sign-in and workspace onboarding (AUTH-01)

- Added Supabase Google PKCE, a revocable Scout session, and onboarding for businesses, freelancers, and agencies. Signed-in requests check workspace membership before fetching or changing data. An explicit transfer adds the owner to the existing browser project and keeps draft IDs and historical links.
- Verified with PGlite and a simulated OAuth provider. A second account could neither read nor edit the first workspace or claim it again. Both saved storyboard revisions, profile data, and claim sources survived transfer. Chromium replay at 1440 and 390 px also reopened the original storyboard URL and verified agency client switching and logout.
- Real Google configuration, hosted migration, and deployment remain with the owner. No live provider calls were used.

### 2026-11-30 · Codex · Reopen saved storyboard revisions (UI-01)

- PR #52 follow-up. Load the most recent storyboard for the selected research revision from the draft payload. Keep the investigation-wide lookup for callers that omit the revision and for the link to a draft from another revision.
- Verified with `pnpm check` (357 tests and the web build). In keyless Chromium replay at 1440 and 390 px, saved distinct drafts for revisions 1 and 2, reopened both URLs and checked the original claim sources. The URL without a revision reopened the active draft. Live testing remains with the owner.

### 2026-11-30 · Codex · Judge-facing onboarding and storyboard screens (UI-01)

- Built `/app/profile` and `/app/storyboard`. The profile shows field provenance and customer quotes. Edits are saved as manual and confirmation preserves untouched fields. The storyboard follows the selected investigation revision and shows shot directions, voice-over text, on-screen copy, and the review or research passage behind each claim.
- Added a scripted café replay for keyless setups. Start the dev stack in replay mode with `SCOUT_REPLAY_FIXTURE="$PWD/packages/research/fixtures/synthetic-cafe.json"`, open `/app/profile`, and choose the sample business. In Research, ask for similar café ads and customer opinions on filter coffee and breakfast.
- Verified `pnpm check` (356 tests and web build) and the complete link → edit → confirm → research → storyboard journey in Chromium at 1440 × 900 and 390 × 844. Checked screenshots, persisted data, both claim source types, exact revision navigation, and zero browser errors or external requests. The owner will run live providers. Gemini images and reel assembly are tracked separately.

### 2026-11-30 · Instinct · Selective client retry mitigation review
- Scope: against main 5a6e347 (PR37 dependency update included), restore prior Workspace/api retry behavior and remove the pending-operation helper/tests only. Preserve publication ownership, brief links/wrapping and v0.5.0 contracts. Add this row/log without changing other owners status or claims.
- Reason: four private MemoryStore/SQL controls confirm retained-key retries can return 200 without a run after the server commits a revision/key then fails before startup. PR34 was merged by another account after the blocker was recorded. No recovery contract or budget/mode behavior selected.
- Verified: exact four-file reversal locally, pnpm check 25 files / 252 tests, typecheck/build, Vercel Build Output browser create/revise/inspect/restore/brief/download at 1440/390 with 44 source links and zero page/API errors. Recorded fixture, typed input, AI off and ephemeral local store only.
- Limits: this restores prior duplicate-investigation and revision-conflict risks after response loss, not full recovery. Current-integrator coordination and then-current regression/performance gate still hold merge/deployment. No live-provider or human-mic proof.


### 2026-11-30 · Instinct · Demo reliability review candidate
- Changed: reject publication under the wrong project before writes; render angle-delimited brief links with HTTP(S)-only targets and wrap the brief grid; retain an operation key after an uncertain response until success or an input change.
- Verified locally on main 898ca70 plus this patch: pnpm check passed 26 files / 260 tests, typecheck and build. Browser replay at 1440 and 390 px, create/revise/inspect/restore/export; 44 rendered source links and downloaded Markdown checked; dropped-create-response retry kept one investigation and reused its key.
- Limits: recorded replay fixture, typed Hindi/Hinglish, AI off, ephemeral local store. Not human-mic, live-provider, hosted-worker, reload-durable retry, or performance proof.
- Held: merge/deployment and current-integrator coordination; startup recovery with original budget/mode persistence; shared-worker liveness; Indian-owned-brand filtering. No tradeoff for those known bugs is accepted by this review candidate.

*Append newest first. Format: date · who · what changed · how verified · next / blocked.*

### 2026-11-30 (11:45 IST) · Claude (Opus 5.5) · WEB-12 (PR from `claude/WEB-12-3d-skater-phone`)
- Skater: rebuilt as an original 3D character (three.js, lazy chunk). It renders to an ID mask, and an edge shader draws only the outlines, cream on rani, so the set shows through the body. It has hair, headphones, cuffs and hems, and two-bone IK. The 2D rig remains the no-WebGL fallback. It rides clear of the evidence columns.
- Phone: `AdPhone.tsx` shows a device with a titanium band, Dynamic Island, status bar and glass, playing an illustrative block-print Reel. Threads start at its 0:03 scrubber mark.
- Scout active: a Mac menu bar in the hero shot (Wispr Flow mic orange, Scout lit in haldi, "listening" drop-down). In the app, `/` or ⌘K focuses Scout so Wispr Flow's key dictates straight into it; the listening state shows in the page and tab title (`lib/hotkey.ts`).
- Koi back under the cards while Scout searches; clicking it shows tips about reuse and restore.
- Specs: `docs/archive/next-tracks.md` (LANG-01..04 live interpreting for sellers; RW-GIT-01..05 GitHub-for-voice), rows in §8.
- Verified: typecheck, 355 tests, Vercel output served locally, Playwright with WebGL (swiftshader) at 1440/390.
- Open: the owner's screen recording never reached this session (only a preview card), so the outline style is matched from the bfcm.shop frame grid. The line weight and hair still need the owner's eye.
- Merge follow-up: fixed the replay submit layout shift and redrew the still koi after resize. Removed the unused shaded renderer and illustrative engagement counts. `pnpm check` passed; the unchanged Vercel smoke passed at 1440 and 390 px. Verified the koi tip and repaint at both widths, and the SVG skater with WebGL disabled.

### 2026-11-30 · Claude (Sonnet 5.5) · handoff, the CDN cache for stats, and the Gemini result (HANDOFF-01)
- **Added:** `docs/archive/handoff.md`: what is live and verified, the blockers that wait on the owner, what is left in priority order with acceptance criteria (screens, images, voice-over-first reel, real capture and similarity, Wispr clip; then cost control, jobs, storage, voice interview and the 3-minute Bolna agent, MCP, Langfuse, auth), how the repo and its CI rules work, known bugs, and the measured facts. Written so a new session or another agent can continue without this conversation.
- **Gemini, measured:** the key lists 65 models (image, Omni video, TTS, music) but **every generation call returns HTTP 402 "prepayment credits are depleted"** (both image models tried). Nothing Gemini can be verified until the owner tops up in AI Studio. The image step is therefore specified as provider-neutral (`ImageProvider`) with a Treg image model as the fallback.
- **Changed (CDN):** `/v1/stats` sends `Vercel-CDN-Cache-Control: public, max-age=10, stale-while-revalidate=60`, answers any origin with `Access-Control-Allow-Origin: *` and drops the `Vary: Origin` added by the CORS plugin. Four initial checks on the `47904d2` deployment returned `MISS` at age 0. **Follow-up on `bec82c5`:** four HTTP 200 responses produced three `HIT`s followed by `STALE` at age 10 seconds. A subsequent three-request check returned `STALE`, then two `HIT`s.
- **Other PRs:** #46 (the other contributor's one-line docs fix) merged. #42 (landing polish) has three of its four review findings fixed on its branch (unsupported "founders and marketers tried it" FAQ claim removed, collapsed FAQ answers hidden from assistive technology, rolling sound silenced in a hidden tab); it still fails the 1,500-line size rule, whose `large-pr` bypass is an owner decision, and its playhead-restarts-on-poll bug is open.
- **Next:** see `docs/archive/handoff.md` §3.

### 2026-11-30 · Claude (Sonnet 5.5) · the privacy guard now catches separators inside the number
- **Why:** a review on #45 (correct): the guard only allowed a separator right after the country code and then required nine contiguous digits, so a number grouped with spaces or hyphens inside the national part (the usual way people write one) slipped through, even though the entry claimed coverage of spaces and dashes. My own test had only exercised a space after the country code.
- **Changed:** the pattern allows a space or hyphen between any digits of the national number (and a bracketed country code), with lookarounds so it still does not fire inside longer digit runs, dates, ids, decimals or hashes, does not cut a longer grouped number short, and still matches a number followed by a full stop at the end of a sentence. New tests cover ten written forms (country code with spaces or hyphens between the groups, brackets, a trailing full stop) and a list of things that must not fire (dates, ids, versions, large numbers, a commit hash). The example numbers are deliberately not written in this log: the guard scans it too, and a guard that has to be told to ignore examples is a weaker guard.
- **Verified:** across all 22 tracked prose files the new pattern finds no non-placeholder number (no new false positives); the old pattern missed 5 of the 6 separated forms tried and the new one catches all 6; `pnpm check`. Writing the example numbers into this very entry made the guard fail, which is the guard working.
- **Not covered, stated:** numbers written in words, split across lines, or inside images and binary files; the guard scans markdown and `.env.example` only.

### 2026-11-30 · Claude (Sonnet 5.5) · DATABASE_URL moved to the transaction pooler; the burst is fixed (OPS-01 closed)
- **Changed (a production setting, not code):** `DATABASE_URL` on Vercel production now points at Supabase's transaction pooler (the same host, user and password with port 6543 instead of 5432), set as a hidden variable by piping the value so it never appeared in a command line. The session-pooler string stays in the owner's `.env.local` for `pnpm db:migrate` and is the instant rollback.
- **Verified on the deployed site (46468a9):** 12 sequential requests per route healthy; a burst of **30 concurrent requests: 30 x 200** (before: 13 x 200 and 17 x 500) and **60 concurrent: 60 x 200**; a real flow through transactions and writes: capture 201, create 201 (run completed, 15 evidence cards), revise 201 (revision 2, compare-and-set), restore 201 (revision 3), a restore on a stale base refused with 409, reads 200.
- **Not working, not claimed:** the CDN cache on `/v1/stats`. The deployed source sends `s-maxage=10, stale-while-revalidate=60` and Vercel strips `s-maxage` from what it sends to browsers (expected), but three requests in a row still reported `x-vercel-cache: MISS` with `age: 0`. Likely candidates: `Vary: Origin` from the CORS plugin, or the function route needing `Vercel-CDN-Cache-Control`. Low priority now that the pooler no longer saturates.
- **Other open PRs looked at:** #46 (draft, one-line `plan.md` fix by the other contributor, no conflict) left alone. #42 (WEB-11 landing polish, the other contributor, about 1,800 lines) had a `plan.md` conflict, now resolved on its branch so CI runs, but it **fails the repo's 1,500-line size rule** (needs the owner-approved `large-pr` label) and has **4 unresolved review findings**: an FAQ attributing itself to "founders and marketers who tried Scout" with no completed sessions (breaks AGENTS.md: never fabricate user validation), the revision-tape animation restarting on every stats poll, collapsed FAQ answers still exposed to screen readers, and the skater's rolling sound continuing in a hidden tab. Not merged.

### 2026-11-30 · Claude (Sonnet 5.5) · the live site under database pressure: 503 with a retry hint, and a cacheable stats endpoint (FIX-B)
- **Measured on production after the pool fix (#40):** 12 sequential requests per route were all healthy (`/v1/stats` 200, `/v1/business/profile` 404 as designed, `/v1/investigations` 200), but a burst of **30 concurrent requests gave 13 x 200 and 17 x 500**. Vercel starts a separate instance per concurrent request, so even 1 to 3 connections each exceeds the Supabase **session** pooler's hard limit of 15 clients in total. The code change reduced the pressure but cannot beat that ceiling: the lasting fix is the transaction-pooler `DATABASE_URL` (owner action, docs/operations/hosted-cloud.md).
- **Changed:** a saturated or unreachable database (`EMAXCONNSESSION`, pool connect timeout, too many clients, a dropped connection) is now answered with **503, `Retry-After: 2` and a plain message** (code `provider_unavailable`) instead of a generic 500 that looks like a crash; anything else is still an honest 500. `/v1/stats` (public, content-free, polled by the landing page) is now cacheable at the CDN: `s-maxage=10, stale-while-revalidate=60`, so visitors stop querying the database one by one.
- **Verified:** `pnpm check`; 7 new tests (the exact production error, pool timeout, too many clients, a dropped connection, an unrelated error stays 500, error-code detection, the stats header). **Not verified:** the effect under real load on the deployed site (re-measured after deploy); that the web app retries on a 503 (it was not changed).
- **Owner action:** switch `DATABASE_URL` on Vercel to the Supabase transaction pooler (port 6543).

### 2026-11-30 · Claude (Sonnet 5.5) · removed a personal phone number from the public plan (privacy)
- **What happened:** a review on #41 (correctly) flagged that I had written the owner's real mobile number into `plan.md` (the PHONE-02 row) to explain that it is the *recipient* of a Bolna call. The number was never needed for that explanation, the repository is public, and `AGENTS.md` forbids committing private data. It was merged to `main` and fast-forwarded to the deploy fork.
- **Changed:** the row now says the owner's number is kept in local configuration and never committed. New test `apps/api/test/privacy.test.ts` scans every tracked `.md` file and `.env.example` for a real-looking Indian mobile number (with or without `+91`, spaces or dashes; obvious placeholders allowed) and fails if it finds one; it prints only a masked fragment.
- **Verified:** the test passes on the cleaned file and its pattern matches the version of `plan.md` that was on `main` before this fix; `pnpm check`.
- **Not fixed (needs the owner's decision):** the number is still in **git history** (the merge commit of #41 and the commit that added the row), in the cached diff of #41 on GitHub, and in forks or clones made since. Removing it from history means rewriting `main` on both repositories with a force-push, which I will not do unprompted. If the number matters, treat it as exposed (expect spam or scam calls) and decide whether a history rewrite and a GitHub cache purge request are worth the disruption.

### 2026-11-30 · Claude (Sonnet 5.5) · first real-model run of onboarding and storyboard, and what it found (FIX-A)
- **Live run** (production, real Treg and the real Sarvam model, one throwaway project): a profile from a Maps link, then a research run, then a storyboard. Profile facts were right (Toit, Brewpub, Bengaluru, 4.5 stars from 63,034 reviews). Storyboard: 6 shots, 22 s, no competitor brand named in the script.
- **Bug 1 (profile):** the model contributed nothing (no offerings, tone, languages or customer themes). Reproduced with the same builder and real data: the gateway returned a complete 10-field answer (1,911 characters) and my strict, all-or-nothing validation discarded all of it, most likely over `null` for fields the model could not fill (zod's `.optional()` rejects null). My fixtures never contained a null, so the tests missed it; the builder also swallowed the failure silently.
- **Bug 2 (storyboard):** the claim check dropped one unverifiable claim (grounding verified 0, dropped 1) but the voice-over line that asserted it ("Customers say the food here is exactly why they keep coming back") stayed in the script.
- **Changed:** `sanitiseProposal` and `readProposal` read model output field by field (trim, clip, de-duplicate, `null` means not provided, loose numbers and "neutral" accepted, malformed claims counted as dropped) and never throw; `onWarn` reports a failing or unusable model, and the API logs it; a **repair pass** asks the model once to either quote the source exactly or stop asserting the dropped claims, keeps whichever draft has fewer unverified claims, and reports the counts of the one kept; the `storyboard` prompt explains `repair`. zod is no longer imported by `packages/onboarding` or `packages/creative`, so those packages no longer declare it.
- **Verified:** `pnpm check` (351 tests, web build). New tests include the exact failure (a complete answer with nulls keeps every valid field), loose values, malformed claims, the repair pass (asks once with the dropped claims and the previous draft; keeps the better draft; warns when it does not help or fails; skipped when everything verified), and API-level versions of both bugs.
- **Not verified:** the live re-run after deploy (done next); Hindi storyboards; that a repaired draft is better prose, only that it has fewer unverified claims.

### 2026-11-30 · Claude (Sonnet 5.5) · production database connections: EMAXCONNSESSION (OPS-01)
- **Found:** after the onboarding code deployed, `GET /v1/business/profile` returned a 500. The Vercel runtime log said `(EMAXCONNSESSION) max clients reached in session mode - max clients are limited to pool_size: 15`. The Supabase **session** pooler allows 15 connections in total, and every serverless instance kept a pool of up to 5, including while frozen. `/v1/stats` (polled by the landing page) was failing intermittently too: 500 on one request, 200 on the next. This is not specific to the new routes; they only surfaced it.
- **Changed:** `DATABASE_POOL_MAX` (default 5; the Vercel entry defaults to 3), idle connections dropped after 10 s, a connection attempt fails after 8 s instead of hanging, and the Vercel entry calls `attachDatabasePool` (from `@vercel/functions`, already a dependency) so idle connections are closed before an instance is frozen.
- **Verified:** `pnpm check`; 4 new tests (config default and bounds, pool options, the host receives the pool with the configured size, no pool without a database). **Not verified:** the fix under real load; I re-test the live site after deploy.
- **Owner action (the lasting fix):** switch `DATABASE_URL` on Vercel to Supabase's **transaction pooler** string (port 6543), which allows many more clients; keep the session-pooler string for `pnpm db:migrate`. See docs/operations/hosted-cloud.md.

### 2026-11-30 (10:40 IST) · Claude (Opus 5.5) · WEB-11 landing polish (PR from `claude/WEB-11-landing-polish`)
- Story: the koi is gone; an original cartoon skater (`landing/skater-rig.ts`: two-bone IK legs and arms, ink-outline cel style, pushes, ollies, kickflip) rides the ticker ribbon, chasing the camera. Tricks land on chapter changes (kickflip on "Change your mind"). Threads carry travelling light beads; cluster labels are dark tabs; cards lift and reveal their receipt on hover. Captions and the closing headline moved from Bricolage to the serif.
- Live board: globe replaced by a revision tape (`RevisionLoom.tsx`) drawn only from `/v1/stats` totals: dots = paid searches, gold arcs = reused searches, forks = spoken revisions; a playhead lights arcs as it passes. Layout tightened.
- "Nine tabs, or one sentence" rebuilt (`Contrast.tsx`): nine squeezed tabs close one by one into a voice note that types itself; replayable. FAQ (`Faq.tsx`) two-column with an accessible accordion and a new, sourced cost answer (Treg prices in §1).
- Hero tightened; macOS window lights; sound toggle in the nav (`lib/sound.ts`, synthesized, off by default, rolling-wheel texture follows the skater's speed); GitHub icon in the footer; odometer fix from PR #2 ported.
- Verified: typecheck, 260 tests, Vercel build served locally with seeded replay data; Playwright screenshots at 1440 and 390 px, no page errors.
- Not done: WEB-10's Rive character (this rig is the code-drawn version); receipts section still plain; sounds not listened to on real speakers.

### 2026-11-30 · Claude (Sonnet 5.5) · zod 3.25 -> 4.6.7 (GHSA-mrhx-c7xc-m3w5)
- **Why:** the dependency review failed on a new package declaring `zod@^3.25.0`: "Zod can exhaust memory while validating oversized constrained collections" (high; vulnerable `< 4.6.6`, there is no patched 3.x). The whole repo was on 3.25.76, so this was an existing exposure that a new declaration surfaced, not something introduced by that PR.
- **Changed:** every workspace package now declares `zod ^4.6.7` (lockfile resolves 4.6.7, already present as a transitive). Code changes: two `z.record(...)` calls need a key schema in zod 4 (`BusinessProfile.fieldSources`, the AI `understand` body). `CONTRACTS_VERSION` 0.5.0 -> 0.5.1 (no shape change). `@composio/core` allows `zod >=3.25.76 <5`.
- **Verified:** `pnpm typecheck` clean; `pnpm check` (260 tests, web build). **Not verified:** the browser bundle at runtime beyond the CI Vercel smoke test; request bodies were already limited to 256 KB by Fastify, which bounds the advisory's memory risk but does not remove it.

### 2026-11-30 · Claude (Sonnet 5.5) · backend plan v2, and a measured answer: a long Vercel function can render a reel
- **Why:** the owner asked whether a longer Vercel function works for reel rendering, whether a VM is needed, and for a backend plan in the repo.
- **Measured** (`scripts/render-probe/`, a throwaway preview deployment, removed afterwards; production untouched): on the project's plan a function has 1 vCPU and about 2.3 GB; a 30 s / 720x1280 reel assembles in about 21 s, 44 s in about 29 s, 44 s at 1080x1920 in about 58 s, a 120 s reel in 78.6 s (so the raised limit is honored past 60 s); ffmpeg peak memory 134 to 221 MB. Output dimensions and duration were checked with ffprobe every time. Synthetic inputs, so real photos will take longer (expect 1x to 2x).
- **Found:** (1) `apad` + `-shortest` + `-c:v copy` never terminates on ffmpeg 7.0.2 (fine on 7.1.1): the same idiom is in the Scalio assembler; use `apad=whole_dur=D` + `-t D` and pin one ffmpeg version. (2) my own probe clamped width and height to 120, which made the first pass a 120x120 video: caught because the output was downloaded and inspected.
- **Added:** `docs/architecture/backend-plan.md`; decisions for no credits, the 3-minute call, Redis and the long-function approach; backlog items RENDER-01, REDIS-01, JOBS-01, COST-01, STORE-01.
- **Not verified:** a render with real images and real voice-over; concurrent renders on the one vCPU; the 300 s ceiling itself (proven to 79 s); the bundled ffmpeg is a GPL build.
- **Next:** REEL-01 and RENDER-01 on real stills (Treg image model until the Gemini key arrives); JOBS-01; the owner to provide a Redis URL, a worker host and a calling number.

### 2026-11-30 · Claude (Sonnet 5.5) · grounded storyboard backend (STORY-01, backend)
- **Changed:** contract `Storyboard` (v0.5.0, own commit). New `packages/creative`: `buildStoryboard` turns a business profile and an investigation's visible evidence into a shot-by-shot script. Hooks, visuals and offers are creative; every **factual claim** must carry a quote and is kept only if its words are in the cited evidence card or in one of the profile's already-verified review quotes (a card the user excluded cannot back a claim). The result records how many claims survived and how many were dropped. API: `POST/GET /v1/investigations/:id/storyboard` (needs a profile, needs an AI, per-visitor limit, tenant scoped), a named `storyboard` task with a fixed prompt (competitor ads are insight only: never copied or named), table `storyboards` (migration 0004, same DDL on first use).
- **Verified:** `pnpm check` (typecheck, 298 tests, build): claims accepted and rejected (invented words, a quote from another card, a missing card, a quote not in the profile's reviews, unknown sources, excluded evidence), shot renumbering / clamping / cap at 8 / fewer than 3 usable shots is an error, 422 without a profile, 503 without an AI, 404 across projects, 502 on an unusable result, rate limit, PGlite repo.
- **Not verified:** a storyboard written by the real model (the gateway needs this deployed); that the model keeps competitor names out of the script (the prompt says so; nothing checks it); Hindi voice-over quality; migration 0004 on the real Supabase.
- **Next:** web screens for onboarding and the storyboard; images (Gemini key from the owner); voice-over with Bulbul; the ffmpeg animatic reel; ONB-03, MCP-01.

### 2026-11-30 · Claude (Sonnet 5.5) · onboarding foundation: Business Profile from a link (ONB-01, ONB-02)
- **Why:** the owner's idea: onboard a business from its website or Google Maps link, use that context for research, then write a storyboard. Research needs the business's own context; the profile is that context.
- **Changed:** contract `BusinessProfile` (v0.4.0, own commit). New `packages/onboarding`: safe link parsing and Maps short-link resolution (Google hosts only), Treg tools (`web.extract`, Maps search, Maps reviews) that reserve against the daily live-spend guard and settle to the reported cost, `quoteIndex` (a quote must be in a real review), and `buildProfile`. API: `POST/GET/PUT /v1/business/profile`, `POST /v1/ai/structure` (named tasks only), a `structured` capability on the AI ladder (own key, gateway, off), `business_profiles` table (migration 0003 and the same DDL on first use), replay sample for keyless runs.
- **Verified:** `pnpm check` (typecheck, 285 tests, build). Tests: link rejection (localhost, IPs, ports, credentials, non-https), short-link hop restrictions, quote verification (exact, normalised, ellipsis, joined, out-of-order, tiny), fabricated quotes dropped, the model cannot set rating, name or address, works with no model or a failing one, website-to-listing join only on the same domain, Treg response parsing, reserve/settle/refuse, the SQL repo on PGlite, tenant isolation, the per-visitor limit, `/v1/ai/structure` refusing unknown tasks and oversize input. **Live Treg**: a profile from a real public business, from both a Maps link and its website, correct name, category, city, rating and website; about 2,400 µ$ each.
- **Not verified:** the model step on the real gateway (needs this deployed); migration 0003 on the real Supabase (not applied; the table is also created on first use); the replay sample is invented, not a real business; scraping Google Maps may be against Google's terms (see decisions.md).
- **Next:** STORY-01 (grounded storyboard), ONB-03 (voice interview), MCP-01. Waiting on the owner: a Gemini key (images), Langfuse keys, a Bolna number.
- **Review fixes (#36):** the website-to-listing join no longer compares the last two hostname labels (that made `alpha.co.in` equal `unrelated.co.in`): hosts must be identical or a true subdomain, and a bare public suffix never matches (`sameSite`, no new dependency). A Maps link carrying a place id or cid must get exactly that place (no first-result fallback), and a name-only link must match the listing's name (`nameMatches`). 51 onboarding tests.
- **CI flake fixed:** `ai.test.ts` "the routes enforce it end to end" used the shared SQL limiter with the real clock; the limiter counts per-minute buckets, so three calls straddling a minute boundary let the third through (CI failed at 04:41:00.9 UTC). The clock is now pinned in that test (the limiter already accepted `now`); the other limiter tests either pin it or make a single call.


### 2026-11-30 · Claude (Sonnet 5.5) · clean subject and a no-angle board (SUBJ-02, INS-01)
- **Why:** the live check of the Cred sentence (after SUBJ-01) no longer said sunscreen, but showed two rough edges: the model put the word "ad" in the subject (title "Credit ad ads", search for "credit ad"), and with no angle there were no insight cards at all.
- **Changed:** `tidySubject` / `tidyOp` strip trailing ad / ads / advertisement(s) / creative(s) / campaign(s) from the subject of whatever `compile()` returns (a subject that is only such a word is left alone). `synthesise` now, when `scope.topics` is empty and at least 3 ads name an advertiser, says how many advertisers there are and which repeat ("7 comparable ads come from 4 advertisers. Most frequent: Google (3), PayPal (2)."), grouping advertiser names case- and spacing-insensitively and citing every ad it counted. It never runs when an angle was named, so existing insights are unchanged. SUBJ-01's "not verified" real-model item is closed: it was checked live after PR #32.
- **Verified:** `pnpm check`; 11 new tests (subject cleaning for rules and model, create and revise; advertiser counts, repeats, none-repeat, single advertiser, too few, unnamed and hidden ads, angle named; an API journey whose insight cites real card ids).
- **Not verified at merge time:** the live site after this deploy. The Cred sentence is rerun right after it and the result is posted on the PR.
- **Next:** unchanged: VOICE-02 (real microphone), DEP-03 (timed rehearsal), SEC-01.

### 2026-11-30 · Claude (Sonnet 5.5) · any subject, and the attached sample no longer hijacks it (SUBJ-01)
- **Bug:** the user said "I really like the Indiranagar का गुंडा है credit ad. Can you see if there are similar ads?" with the demo sunscreen sample attached and got "sunscreen ads and white cast" (live research, $0.0011). Reproduced on the public gateway: with the sample attached the model proposed `category: sunscreen, topics: [white cast]`; without it `category: credit`. The rules also fell back to the capture's category whenever the sentence had no category from a nine-word beauty list.
- **Changed:** the capture's content is used by the rules, and sent to the model, only when the user points at it (`refersToCapture`: "like this", "yeh opening", "this one"); its id still attaches. New `subjectFrom` takes the subject from the user's words for any product, service or topic ("ads for running shoes", "food delivery app ads"), else the compiler asks "What is this about?" with no beauty options. The model prompt now says any subject is valid, says what the capture is for, and has non-beauty examples. The beauty categories remain as canonical names only.
- **Verified:** `pnpm check` (typecheck, 234 tests, build). The exact sentence with the sunscreen sample attached now gives category `credit` and no topics; a recording model proves it is not shown the capture's text; an API test shows the provider is asked for `credit` and never `sunscreen` or `white cast`; six non-beauty subjects through rules; "find more like this" still uses the capture; the demo sentence is unchanged; Benchmark A unchanged.
- **Not verified:** the real Sarvam model with the new prompt (needs the deploy; the guard does not depend on the prompt); how well price checks (Amazon.in) suit services; brand-origin tables are beauty-only, so other subjects show "needs a check" for origin, never a guess.
- **Found, not changed:** the workspace pre-attaches the sample ad in demo mode and only a small "(sample)" label says so. A confirm step or a clearer "using this ad as context" chip would help.

### 2026-11-30 · Claude (Sonnet 5.5) · hosted site on live Treg research (LIVE-01); spend cap priced per call kind
- **Changed (settings, not in git):** after PR #30 merged and the fork was fast-forwarded to `8fea032`, set on Vercel production `TREG_TOKEN` (hidden), `LIVE_DAILY_COST_MICRO_USD=500000`, `RUN_LIMITS=on`, then `SCOUT_MODE=live`, and redeployed with the documented CLI fallback. `/v1/health`: `mode: live`, `provider: treg`, `store: postgres`, `googleDocs: false`. Composio stays off on the public site: the export runs as the owner's Google account and the site has no login.
- **Changed (code):** the spend guard reserves a price per call kind (ads 2,000, discussions 3,000, prices 15,000 µ$) and settles to the cost Treg reports, instead of a flat 15,000 per call. $0.50 now buys about 30 full journeys or about 160 first searches instead of about 33 calls. A refused reservation is given back; a failed call keeps its reservation; a ticket settles against the UTC day it was reserved on.
- **Verified:** one real run on the public site (`/v1/stats` before and after): externalCalls 3 to 5, cost 0 to 2,980 µ$, ads 12 to 24, discussions 6 to 18. `pnpm typecheck`; the spend-guard tests (per-kind, settling, refund, day rollover, shared Postgres counter, fail closed).
- **Not verified:** the cards' provenance on the live site (my check script lost the throwaway project id, and I did not start a second paid run); a 429 or a cap hit on the live site; a price-capped revise on live data (the Amazon.in call); behaviour of the new settling code against the real Supabase pooler.
- **Next:** open the site and read a live card; VOICE-02 and DEP-03; SEC-01.

### 2026-11-30 · Claude (Sonnet 5.5) · backend hardening and real recorded data (HARD-01, PROV-02)
- **Changed (hardening):** `POST /v1/runs/:id/cancel` is scoped by project (it used to close any run whose id was known). A run still open after 2 minutes with no executor on the instance is closed as failed on read, so a killed serverless function cannot leave the UI waiting. `RUN_LIMITS=on` rate-limits starting or revising research per visitor (shared Postgres counters, own bucket names). `LIVE_DAILY_COST_MICRO_USD` caps live research spend per UTC day: each provider call reserves a worst-case 15,000 µ$ first and fails closed if the counter is unreachable. The event stream honours `ALLOWED_ORIGINS`. The Vercel function now logs (it was `logger: false`, so failed background runs left no trace).
- **Changed (data):** three real Treg calls ($0.0165) saved as `evals/fixtures/captured-sunscreen.json`, trimmed by `trimForFixture` (no usernames, avatars, thumbnails); the evidence from the trimmed copy equals the raw body's for three topic sets. The Vercel function replays it; badge reads "Replay: recorded live data". `capture-fixtures` trims on capture from now on.
- **Verified:** `pnpm typecheck`; `pnpm test` (all green); Vercel Build Output built and served locally, health says `provider: replay:captured`, request logs reach stdout without headers; `scripts/e2e-vercel.py` passes at 1440 and 390 px on system Chrome and I looked at the 1440 px workspace screenshot (real Dot & Key ad, "21 of 25 customer posts mention white cast", receipt "replay · replay:captured").
- **Not verified:** the deployed site (nothing was pushed); the limits against the real Supabase pooler; the live spend guard with real Treg calls through the API.
- **Found, not changed:** tenancy is still the `x-scout-project` header (SEC-01); `ai_usage` is created at runtime, not by a migration; `exports`, `media_assets`, `project_members` tables are unused; the pytest crash with a global `pytest-playwright` is local (`-p no:playwright`).
- **Next:** owner decision on LIVE-01; real-microphone test (VOICE-02); timed rehearsal (DEP-03); Supabase Auth (SEC-01).

### 2026-11-30 · Grok · landing tiles on the Open Graph card
- **Changed:** `apps/web/public/og.png` now places the six landing-hero tiles (ad, voice, customers, price, revisions, brief) in their arc on the right of the share card. The left side is unchanged: mark, "Say what you saw. / Know what works.", and the one-line description. `og:image:alt` names those tiles.
- **Verified:** looked at the 1200×630 render. Tiles are inside the frame (no ink on the outer pixel row or column). `pnpm exec vitest run apps/web/test/open-graph.test.ts`.
- **Not verified:** a fresh unfurl in WhatsApp, Slack, or iMessage. Those apps can keep the previous card until they refetch.

### 2026-11-30 · Grok · Open Graph card for the public site
- **Changed:** `apps/web/index.html` now has Open Graph and Twitter card tags for https://scout-cloud.vercel.app, and `apps/web/public/og.png` is a 1200×630 paper card (the landing line "Say what you saw. / Know what works."). Crawlers read these from the HTML, so they are not injected by JavaScript.
- **Verified:** `pnpm exec vitest run apps/web/test/open-graph.test.ts`. The PNG header is 1200×630. Looked at the card: paper background, the favicon mark, Instrument Serif headline.
- **Not verified:** a live unfurl on WhatsApp, Slack, X, or iMessage after the deploy. Those caches can keep an old preview until the platform refetches.
- **Also:** the interrupted fast-forward of https://github.com/harshsinha-12/scout `main` was retried and landed on canonical `7a1ab73`. This Open Graph commit still has to be merged and fast-forwarded before the live site serves the card.

### 2026-11-30 · Grok · deploy repo stays in sync with canonical main
- **Changed:** `AGENTS.md` now says that after a merge to https://github.com/charan-rathore/scout `main`, fast-forward https://github.com/harshsinha-12/scout `main` to that same commit. That fork is what Vercel builds for https://scout-cloud.vercel.app. `docs/operations/hosted-cloud.md` and `docs/architecture/decisions.md` say the same. No force-push; stop if the fork is not a fast-forward.
- **Verified:** the fork's `main` was `68a39ee`, eight commits behind canonical `main` `36bf439`, with no commits of its own. Fast-forwarded it to `36bf439` (`68a39ee..36bf439`). `git ls-remote` now shows that SHA on https://github.com/harshsinha-12/scout `main`.
- **Not verified:** that this push started a Vercel production build, or that the new deployment finished healthy. The GitHub connection is what Harsh reported.

### 2026-11-30 · Claude (Sonnet 5.5) · demo script refreshed for the AI-native video
- **Changed:** `docs/archive/demo.md` rewritten: three ways to record (own keys in Docker: Sarvam + live research + the Google Doc; keyless Docker as a judge would; the public live link), a setup that builds a private `.env` with only the needed keys without printing them, a 3:00 script in the order create, Hindi revise, restore, Google Doc export, spoken clarification, a refreshed "if something breaks" table, and the rule not to show keys.
- **Why the Google Doc step needs setup A:** Composio is deliberately **not** configured on the public cloud, otherwise any visitor could create documents in the owner's Drive.
- **Not verified:** a timed rehearsal (the script is untimed; aim for 2:50); the export step from the web button with live data.

### 2026-11-30 · Claude (Sonnet 5.5) · hosted Scout cloud on Vercel (AI-05)
- **Changed:** deployed Charan's Vercel Build Output to a new project `scout-cloud` (account harshsinha-12, Hobby; Charan's team was not reachable from this login) with the Sarvam key and database URL as sensitive server-side variables, `SCOUT_MODE=replay`, and caps on (12 calls/min per visitor, 400/day overall). New shared Postgres limiter (`createSqlLimits`) because in-memory counters reset on every serverless instance; hashed IPs, RLS on, in-memory fallback. Each browser now gets a private random project id (a shared `demo` project would let visitors see each other's work). `docker compose up` defaults `SCOUT_AI_GATEWAY_URL` to the cloud (empty value opts out). `docs/operations/hosted-cloud.md`.
- **Verified (public URL):** `/v1/health` store postgres; Hindi audio -> Saaras text; Bulbul audio; 12/min cap (10 more calls then 429 across instances); a stranger's project list is empty; `ai_usage` holds only hashed IPs and has RLS on; real-AI browser test 11/11 on the live site; a keyless local app through the cloud shows "AI · Scout cloud", 11/11; offline regression 22/22.
- **Not verified:** load time on 4G; behaviour near the daily cap under real traffic; Vercel Hobby limits under a burst; keyless Docker run through the cloud on a clean export (done after this PR merges).
- **Next:** refresh the demo script; the 20 recordings; the first Bolna call (needs a number; the public URL for it now exists).

### 2026-11-30 · Codex · EVD-WHY claim receipts
- The synthesis and price join share the same evidence snapshot. Counted claims cite the full measured corpus, and verified prices cite both the ad and any visible listing used in the join. Spoken Hindi supports the inclusive price cap.
- The new replay test verifies denominator evidence, listing receipts and scope membership. Node 22 `pnpm check` passed (152 tests). The public contract shape is unchanged.
- Provider data, translated voice and user comprehension remain unmeasured. The distinction between source location and what supports a claim follows [Why and Where, ICDT 2001](https://homepages.inf.ed.ac.uk/opb/papers/ICDT2001.pdf).

### 2026-11-30 · Codex · RES-02 research during cache failures
- Cache read failure falls through to the provider budget. Cache write failure retains the successful evidence and cannot cause another paid call.
- Added read and write failure regression cases with exact provider call and cost assertions. Full checks delegated to remote CI.

### 2026-11-30 · Codex · RES-TTL provider response freshness
- The executor supplies the task kind when writing response caches. Memory and SQL share defaults of 30 minutes for prices, 6 hours for ads and 24 hours for discussions. These are initial policy values; measure live staleness, hit rate and provider spend before tuning.
- The clock-controlled regression failed because prices still hit the cache after one hour. The candidate refreshes prices and reuses the other two responses. PGlite stores the same three expiration intervals. Node 22 `pnpm check` passed (152 tests).
- Existing SQL rows keep their recorded expirations until refreshed. Historical evidence remains attached to its revision. The policy is inspired by assigning different durability to inputs in [rust-analyzer’s implementation notes](https://rust-analyzer.github.io/blog/2023/07/24/durable-incrementality.html).

### 2026-11-30 · Codex · RES-CANON marketplace query inputs
- A changed angle changed the Treg price query but reused the old evidence. Added topics to the price dependency projection. Equivalent normalized angles still share a key and old immutable revisions retain their receipts.
- The regression failed with an unexpected reuse on base and passes with a new price task. Node 22 `pnpm check` passed (152 tests). Synthetic replay reproduced the 2 revised, 3 from scratch, and 0 restore call counts. No live calls.
- Rewind's verifying trace needs every input to the provider and normalizer before result-level early cutoff is safe. Future synthesis reuse should compare derived evidence inputs and preserve current revision receipts. [Build Systems à la Carte, ICFP 2018](https://www.microsoft.com/en-us/research/publication/build-systems-la-carte/)

### 2026-11-30 · Codex · RW-08 terminal transition races
- A terminal status now commits once. Postgres locks the run row and MemoryStore guards its synchronous update. Concurrent callers receive the same outcome.
- Added a concurrent cancellation/completion regression for both stores. Remote CI pending.

### 2026-11-30 · Codex · RW-07 project evidence identity
- Derived a stable project-scoped evidence ID for new writes. Existing rows still win on project and content hash, so old receipts continue to resolve.
- Added a regression for identical public observations in two independent projects on both stores. Full checks delegated to remote CI.

### 2026-11-30 · Codex · RW-06 historical evidence
- Indexed successful results by revision and task key. A reused or preserved task resolves through its recorded source or prior decision. Later reruns no longer rewrite old receipts.
- The new regression failed on MemoryStore and SqlStore on base. Six targeted tests passed after the fix, including reuse and restore. Full GitHub CI pending.

### 2026-11-30 · Codex · WEB-07 live reuse trend
- The board plots up to 50 observed `/v1/stats` snapshots since page load. It starts with a dot, skips repeated responses and hides the chart when offline. No animation or fabricated history.
- Node 22 `pnpm check` passed (154 tests). At 1440 and 390 px, the production web preview showed a sample point, then a trend after actual replay investigations and revisions incremented the API totals. Offline chart removal and reduced-motion rendering passed. Inspected both screenshots.
- Live provider data and historical trends across browsing sessions were not exercised.

### 2026-11-30 · Codex · EV-04 evidence boundary
- Added a replay regression with harmless markers in retrieved ad copy and a discussion title. The test proves they reach evidence, compares operations, scopes and plans with the clean control, and checks that neither marker enters the generated brief.
- The test failed on the original brief exporter. Generated briefs now use deterministic findings, neutral source labels and numbered links. The workspace and per-source vault notes retain the original evidence for inspection.
- Verified the targeted API and export tests and Node 22 `pnpm check` (152 tests). Live delivery, model-based synthesis and human voice were not exercised.

### 2026-11-30 · Codex · DB-03 migration idempotency
- The CLI and CI now exercise the same ordered migration runner. An advisory transaction lock serialises the ledger check and SQL application. Earlier successful files stay committed if a later file fails.
- Node 22 `pnpm check` passed (152 tests). PGlite applied the real portable schema, skipped Supabase-only SQL, skipped the applied file on repeat and accepted a corrected retry after transactional rollback.
- Hosted Supabase and Docker were not exercised. No remote database was changed.

### 2026-11-30 · Codex · CI-01 Vercel replay browser smoke
- Added a Playwright job against the generated Build Output. The loopback harness reads the generated routing manifest and exercises its API rewrite and SPA fallback.
- The base could not generate the artifact because the build script was absent. On the stacked OPS-02 build, both 1440 px and 390 px flows reached a completed, labelled replay with evidence and saved landing and workspace screenshots. Local verification used the existing Chromium headless shell.
- Instinct confirmed Rewind and Media Fingerprint as the selected direction and reported an organiser extension to 30 Nov at 11:59 PM. The portal's account-specific fields and timezone remain unverified. Pinned the smoke runner to Ubuntu 24.04 after GitHub moved ubuntu-latest to an image unsupported by the pinned Playwright release. Hosted runtime and real microphone testing are separate checks.

### 2026-11-30 · Codex · OPS-02 Vercel Build Output restored
- Recovered the deployment files from the Claude branch after PR #2. Adapted the shared bootstrap to retain the current Sarvam ladder, phone routes and Postgres TLS. The no-key function reports an ephemeral replay store.
- The rewrite test failed on the base because the helper was absent. Node 22 `pnpm check` passed (154 tests), the build generated both static and function artifacts, and loopback `/app` and `/v1/health` returned successfully.
- The web build reports an existing CSS warning. Hosted Vercel deployment and live integrations were outside this verification. CI-01 adds the browser smoke against these artifacts.

### 2026-11-30 · Codex · WEB-10 character and Rive board study
- Created an original four-pose skater model sheet and a Rive skateboard with foot contacts, cruise, ollie and kickflip preview timelines. Stored the editable project in `docs/assets/art/skater`.
- Rive CLI 1.9.2 verified with zero errors or warnings. Inspected the artboard and rendered distinct frames for all three previews. No account or publishing was used.
- Built a jointed character from a separate original cutout atlas. Verified both leg IK constraints, shoulder/elbow chains, the push, crouch and ollie, plus emitted `pop` and `land` events in the headless preview.
- Added and rendered full-body kickflip, grind and pointing poses. Kickflip includes keyed pop and land events. Web choreography, audio playback, Android performance and 1440/390 recordings remain open. Current CLI publishing requires signing into a Rive account.

### 2026-11-30 · Codex · RES-01 research and evaluation handoff
- Restored the missing research reference from the handover as a current code-linked design. It maps precise dependency traces, early cutoff, optional demand-driven work, claim provenance and source-media alignment to Scout’s existing boundaries.
- Checked the cited primary sources and repository file references. The synthetic replay scenario and RES-CANON regression provide the initial controls. No new performance or customer result is claimed.
- Future early-cutoff work needs output and current-receipt parity against full recomputation. Media Fingerprint needs authorized sample validation, and voice onboarding needs a consented user evaluation.

### 2026-11-29 · ChatGPT · DOC-01 repository documentation and verification guide
- **Changed:** README quick start, voice demo, repository map, architecture and evidence boundaries; added docs/operations/verification.md and strengthened the PR template. No runtime code or dependency changes. Existing branch work remains untouched.
- **Verified:** inspected main at 331e4e0, package scripts, Docker configuration, API routes, test suites and Actions logs. Baseline CI was green (90 Vitest tests; Python job passed). The previous dependency-review job failed because dependency graph support is disabled; main was unprotected and rulesets empty at audit time.
- **Not verified:** candidate build/test execution locally (GitHub DNS unavailable in the execution environment); real microphone, live ads/prices, real-media ASR and deployed authentication remain separate gates. PR CI and independent review pending.
- **Next:** owner enables dependency graph and branch protection; reconcile README/plan with the active WEB-06 branch before merge, retaining its deployment instructions if that work lands. Do not merge until required checks and review pass.

### 2026-11-30 · Claude (Sonnet 5.5) · Composio Google Docs, verified live
- **Changed:** `apps/api/src/composio.ts` now uses a Composio session (`@composio/core`) instead of the legacy REST `/api/v3/tools/execute` call; same `createGoogleDoc` signature and env variables (`COMPOSIO_API_KEY`, `COMPOSIO_USER_ID`). A not-connected account yields an error carrying a fresh Connect Link. `apps/api/scripts/composio-connect.ts` connects Google Docs and makes one read-only call. 9 new tests (fake session).
- **Verified live:** project key accepted; Connect Link approved by the user; read-only `GOOGLEDOCS_SEARCH_DOCUMENTS` OK (log `log_Ue3iwz7mN-Ki`); one real brief export through the API created a Google Doc (3.0 s) with the title, the replay label and labelled hypotheses, and 12 hyperlinks matching the Markdown brief's 12.
- **Not verified:** export of a brief built from live (non-replay) data; the export from the web button (the API route it calls is what ran); behaviour when the Connect Link is used by a different Google account.
- **Next:** none blocking. `COMPOSIO_USER_ID` is one configured identity (Scout's existing model); per-user identities arrive with Supabase Auth (SEC-01).

### 2026-11-30 · Claude (Sonnet 5.5) · fix: unclosed CSS brace on main, and a read-aloud race
- **Changed:** closed the `.variants` rule in `apps/web/src/styles/app.css`. A merge-conflict resolution had dropped its `}`, so the AI badge, level meter, "I heard" line and chips (everything after it) were swallowed as nested CSS and unstyled.
- **Found by:** the Docker build warning `Expected "}" to go with "{"` on a clean export of `main`. Behavior tests could not catch it; they do not assert styling.
- **Also fixed (found while verifying):** a race in the read-aloud flag. It was armed when the request was sent, so a re-render with the previous finished view could speak the OLD revision's summary and use up the flag, and the new revision was never read out (the offline browser test failed 3 of 3 checks once). It is now armed only after the new revision exists and speaks only for exactly that investigation and revision.
- **Verified:** brace depth 0, `vite build` with no CSS warning, a screenshot of the badge and chips, the offline browser test 22/22 on three consecutive runs, the real-AI browser test 11/11, `pnpm check`.

### 2026-11-30 · Claude (Sonnet 5.5) · phone channel, real-data fixes, "I heard"
- **Changed:** `apps/api/src/phone.ts` + `bolna.ts` + `scripts/bolna-agent.ts|bolna-call.ts` + `docs/voice/phone.md` (Bolna voice agent calls `POST /v1/phone/ask`); shared spoken replies in `@scout/exports` (a restore no longer claims new searches; Hindi insights) so web and phone speak the same words, with no contract change; the amount-pattern fix (`₹500, keep` was ₹5,00,000); the "I heard" line and searching-for chips. Captured and inspected real Treg responses for all three endpoints (kept outside the repo: real public posts and ads).
- **Verified:** live-mode API journey on real Treg (create 3.1 s, revise 2.9 s, 0 errors); the real model through `/v1/phone/ask` over HTTP; `pnpm check` 122+ tests; offline e2e 22/22; real-AI e2e 11/11. Bolna key valid (read-only `/user/me`); **no call placed, no agent created**.
- **Found by the real data:** repeated creatives inflated counts (fixed in the ad-variants PR); "₹500, keep" became ₹5,00,000 and the model-first guard enforced it.
- **Not verified:** a real Bolna call (the account has no phone number), the agent config against Bolna's validator (dry run only), a live run through the browser, Bulbul voice by ear.
- **Next:** deploy the Scout cloud or open a tunnel; choose a Bolna number; `bolna-agent.ts --apply`; one demo call to the user's phone after 08:00 IST. Then the deck/video refresh and the 20 recordings (VOICE-05).

### 2026-11-30 · Claude (Sonnet 5.5) · repeated ad creatives collapse into one card (contracts 0.3.0)
- **Changed:** `Evidence.attributes.variants` (additive optional field, **CONTRACTS_VERSION 0.2.0 → 0.3.0**); `collapseVariants` in the ads normalizer; a "+N similar ads" label on the card and in the inspector.
- **Why:** a live Treg capture returned 30 ads that were 19 distinct creatives; one advertiser filled 17 cards, which inflated every pattern ("19 of 19 ads") and cluttered the board. After the fix the same capture reads "9 of 9 ads".
- **Verified:** 2 new normalizer tests; `pnpm check`; the insight counts re-run on the real capture.
- **Not verified:** whether other providers' ad shapes repeat creatives the same way (only the Treg/AnyAPI shape was seen).
- **Next:** none blocking. Contract changes ship alone, per CONTRIBUTING rule 5.

### 2026-11-30 · Claude (Sonnet 5.5) · AI-native: Sarvam ladder, model-first understanding
- **Changed:** `apps/api/src/ai/*` (providers for Saaras v4, Bulbul v3, Sarvam-105B; gateway client; limits; ladder; `/v1/ai/capabilities|transcribe|speak|understand`); `compile()` is model-first with the rules as verifier (`guardModelOp` owns prices, brand origin, exclusions, category/topics, open revision, `preserve`); rules learn "X ko hata do"; web records speech (silence stop, live level), plays Bulbul replies, shows an AI-tier badge and falls back to browser speech; config, compose and `.env.example` gain the new variables; deck and README wording moved from "no AI needed" to AI-native.
- **Verified (real APIs, small spend):** Saaras v4 on Hindi and Hinglish audio (codemix best for our rules; translit returns "paanch sau" which the rules cannot parse); Bulbul output round-tripped through Saaras; Sarvam-105B on five spoken requests, 200 to 440 ms. Chrome with a fake microphone playing a Hinglish WAV: transcript, investigation created, Bulbul audio played, fallback when cloud speech fails (9/9). Offline regression 22/22. `pnpm check`: 110 tests.
- **Found by the real run:** the model returned `create` while an investigation was open, over-preserved tasks, and dropped an exclusion; fixed in the prompt (examples) and the guard (`preserve` needs a keep cue; exclusions merge), each with a test.
- **Not verified:** the hosted gateway (not deployed), Bulbul voice quality by ear (speaker is the model default), real human voices (VOICE-05), Bolna, Composio live.
- **Next:** deploy the gateway (AI-05), confirmation card (AI-06), score the 20 recordings (VOICE-05), Bolna phone channel (PHONE-01), Hindi brief (AI-04).

### 2026-11-29 (late) · Claude (Opus 5.5) · landing v2, live board, backend controls, PR process
- **Changed:** owner rejected landing v1; three directions mocked (Paper & Ink / The Set / Night Canvas), owner chose A+B. Rebuilt the landing: "Say what you saw. Know what works." hero with the real compiler in one input; our own superellipse icon tiles on underdamped springs; product window that lays flat on scroll; odometer metrics (only provable numbers); rani-pink Set with the Catmull-Rom camera rail, paper props, marigold threads, a cream koi and a BFCM-style ticker ribbon on a Bézier (`textPath`); "Scout, live" board with a canvas text globe fed by new `GET /v1/stats`; receipts, FAQ, closing. Backend: `SqlResponseCache` (research_cache), user search budget (contracts 0.2.0) with per-run receipts, `/v1/stats`, `pnpm db:migrate`. Tokens moved to ink + marigold + rani. Process: CODEOWNERS, pr-hygiene workflow (plan.md must change, PR size, contract bump, dependency review), claude-review workflow, REVIEW.md, CONTRIBUTING rewritten around this one living doc.
- **Verified:** 57 vitest + 5 pytest green; web typecheck/build; Playwright screenshots of every section at 1440 and 390 px with zero console errors; live board read real counts from the running API; `db:migrate` applied once then skipped on a Postgres socket.
- **Not verified:** workflows run on GitHub (first PR will tell); branch protection and the review secret (owner actions); any live Treg/Composio call (still no token); globe performance on low-end Android.
- **Next:** owner review of WEB-06; PROV-01 Treg token; DB-01 Supabase; EXT-01 extension (Codex).
- **Merged `main` (Harsh's voice prototype, PR #1) into this branch:** kept his hint copy beside the search budget, both web test folders, his Supabase status, both run-log entries. Closed the gap his log named: Postgres TLS (`DATABASE_SSL=auto|require|disable`, optional `DATABASE_CA_CERT`) for the API pool and `db:migrate`, with tests. After merge: 90 vitest + 5 pytest green.

### 2026-11-29 (late night) · Claude (Sonnet 5.5) · submission-requirements audit
- **Changed:** `docker-compose.yml` publishes a literal `"8080:80"` (was `${SCOUT_PORT:-8080}:80`), so a judge's script that reads the file literally finds the port; `SCOUT_PORT` removed from `.env.example` and the README.
- **Verified against the Round 2 build requirements:** repo public; PR #1 merged into `main`; `docker-compose.yml` on `main`; `docker compose up` with no `.env` and no keys starts, API healthy; `GET /` on :8080 returns Scout's own page (title "Scout · Turn what you notice into what you know"), not a default nginx page; landing renders at 1440 and 390 px with no console errors; every variable the app reads is in `.env.example`; about 8.7k lines of own code in the repo.
- **Deck:** now 20 pages; added a Solution slide and an "If a dependency gets costly or stops working" slide (incl. AI models). Delivered outside the repo.
- **Not verified:** real-microphone accuracy; live ads + Amazon calls; a hosted live link (optional).
- **Next:** (human) record and upload the YouTube demo, submit by 30 Nov 23:59 IST.

### 2026-11-29 (night) · Claude (Sonnet 5.5) · Round 2 voice-first prototype
- **Changed:** `normalizeSpeech` (Devanagari + Hindi number words → the Roman Hinglish the rules already parse) and two rule fixes (the "above" pattern now accepts the word *rupees*; "brief … docs … send" word order). In-app voice: mic button, hi-IN/en-IN switch, live transcript, send-on-silence, read-aloud, spoken clarifications/acks, replay label spoken, fallbacks (`apps/web/src/lib/voice*.ts`, `Workspace.tsx`). Fixed a race where a late background refresh undid "New investigation". Phones show the work area (mic) before the investigation list. Docker: `Dockerfile`, `docker-compose.yml`, `deploy/nginx.conf`, `.dockerignore`; empty env values now mean "unset" (`loadConfig`); `.env.example` lists every variable. Deck PDF (18 pages) built outside the repo. README + `docs/archive/demo.md` rewritten for the voice-first flow.
- **Verified:** `pnpm check`: 80 tests, typecheck, build OK. Chrome (system) + a scripted SpeechRecognition/speechSynthesis: 22 checks pass against the dev server and against `docker compose up` (Hindi create/revise/restore, English switch, spoken clarification, blocked mic, unsupported browser, 390 px no overflow, screenshots viewed at 1440 and 390). Docker built from scratch with no .env; API healthy; data survives an API restart. Treg: token works, 3 endpoint prices read from the catalogue, 1 live Reddit call ($0.0019). Supabase: migrations 0001 + 0002 applied through the Session pooler (SELECT 1 and `public.investigations` checked).
- **Not verified:** speech recognition with a human voice on a real mic (VOICE-02); Hindi voice availability on the demo machine; live ads + Amazon calls; API against Supabase (needs TLS option in the pg pool); Composio; extension; hosted live link; the usability study. Deck market figures are cited from press reports, the sizing is assumptions.
- **Next:** (human) record the ≤ 3:00 YouTube demo from `docs/archive/demo.md`, confirm the repo is public, submit; (agent) VOICE-02 analysis once recordings exist, PROV-03 live end to end, TLS option for `DATABASE_URL`.
- **Blocked:** nothing. Delivered as a PR from `orchestrator/supabase-check/voice-prototype` into `main`, one commit per task.

### 2026-11-29 · Claude (Opus 5.5) · initial build
- **Changed:** created the monorepo; contracts; Rewind engine with Memory + SQL stores; Postgres migrations (core + RLS); EN/HI/Hinglish rule compiler with model guard; Treg + Replay providers (endpoint IDs from Treg's open-source catalogue); bounded executor; deterministic synthesis + price join; brief/Obsidian/JSON Canvas exports; Fastify API with SSE; Python media worker (segmentation, CLI, WhisperX pipeline); landing page (Thread hero with arc-length Béziers and analytic springs, live compiler playground) and the workspace; scripts `demo:replay` and `capture:fixtures`; docs.
- **Verified:** `pnpm check`: 49 vitest tests (incl. the 20 Rewind invariants on PGlite), typecheck clean, web build OK; `pytest` 5 passed; Playwright drove the whole workspace journey against the running API (zero console errors); screenshots reviewed at 1440 px and 390 px. Fixed a bug found in review: the Reddit normaliser turned synthetic permalinks into reddit.com URLs (regression test added).
- **Not verified:** any live Treg / Composio / WhisperX call; RLS on real Supabase; extension; deploy.
- **Next:** PROV-01 (Charan: Treg token) → PROV-02 captured fixture → DEP-01/02 → EXT-01 (Codex) → WEB-03 Wispr dictation clip.
- **Blocked:** collaborator invite (proxy), so Charan adds `harshsinha-12` manually.
- 2026-12-11 · onboarding fundamentals: the four fixed questions become a conversation that picks the next one from what the shop profile already holds and what the owner has said. `packages/onboarding/src/fundamentals.ts` defines the money, customers and market slots, `slotFilled` (the profile has it, or an owner statement lands on it), `nextQuestion` (the next unanswered slot with the reason it was picked) and `enrichDecision` (whether an outside lookup is worth it yet, and why), with one export line in the package index and 20 tests. No screen calls it yet, so nothing in the demo path moves. Verified: fundamentals 20 pass, the other 228 onboarding tests still pass (248 total), root and web typecheck clean, `node scripts/check-code-health.mjs` passes after removing a `kinds` set that nothing read. Not verified: no UI is wired to it, so it is not exercised in the browser or the packaged replay.
- 2026-12-11 · CI-01 · The packaged Vercel replay smoke now submits a typed shop through the real streaming handler at 1440 and 390 px rather than relying only on the rotating sample button. It uses localhost, no live flag, and the checked-out contracts version. Verified: the version extraction matches the pinned contracts source, and #235 previously passed this replay script manually. The updated workflow is pending CI; no provider test or deployment is implied.
- 2026-12-11 · Weekly move: only reuse a saved answer for the same query on network failure; a different shop never inherits it. Scope a pending reconnect retry to the active lookup, so starting another search or leaving the page cancels it. Added three focused tests; all nine targeted landing tests and the web type check passed. No host or provider call.
- 2026-12-11 · STREET-01 · The shop report now separates review themes from products found on menus and listings. Published listings are not evidence of demand, stock, or today's price. Replay copy in the app no longer claims a live lookup. Intended browser gate: replay sample on 1440/390. No live provider calls or deploys.
- 2026-12-11 · Shop memory: a same-fact Mongo refresh that no longer includes speech now clears the previous transcript, matching the in-memory replacement. Isolated Node harness: assertion fails on e31b7b5 and passes with the change; speech refresh and a second shop remain unaffected. Added Vitest regression; hosted database and candidate CI not claimed.

- 2026-12-11 · RENDER-01: recheck time after writing the motion prompt and loading references. If fewer than 20 seconds remain, release the unused video reservation and keep the still. Both added route regressions fail before the fix and pass after it; the motion suite passes (12 tests, including three real FFmpeg tests). No live provider was called.
- 2026-12-12 · landing and "Scout, call me": the hero drops the language switch and follows how the owner speaks (`heroLangOf`), the location finder and the Maps-link guide appear only after a lookup fails, the story is silent while it scrolls and each scene holds longer, the skater's gestures ride damped springs with a low-pass filtered body, the footer sits behind a "Product and resources" disclosure, and a new `POST /v1/move/call` lets the page ring the owner to talk this week's move through (Bolna; Indian mobiles only, quiet hours 22:00 to 08:00 IST, one call per number per 10 minutes, three per IP per hour, `MOVE_CALLS_PER_DAY` default 30). Verified: CI on the head is green for node, python, compose-smoke, vercel-smoke, dependencies and review; a local pass at 390 and 1440 checked the hero, the collapsed and opened footer, and the receipts band. Not verified: the call itself, which needs the Bolna key and would spend a real call, so its guards rest on the five route tests; and the Vercel preview, which sits behind deployment protection, so the pass ran against the local dev server.
- 2026-12-12 · landing and "Scout, call me": the hero drops the language switch and follows how the owner speaks (`heroLangOf`), the location finder and the Maps-link guide appear only after a lookup fails, the story is silent while it scrolls and each scene holds longer, the skater's gestures ride damped springs with a low-pass filtered body, the footer keeps its two open columns on a desktop and sits behind a "Product and resources" disclosure on a phone, and a new `POST /v1/move/call` lets the page ring the owner to talk this week's move through (Bolna; Indian mobiles only, quiet hours 22:00 to 08:00 IST, one call per number per 10 minutes, three per IP per hour, `MOVE_CALLS_PER_DAY` default 30). Verified: CI on the head is green for node, python, compose-smoke, vercel-smoke, dependencies and review; a local pass at 390 and 1440 checked the hero, the collapsed and opened footer, and the receipts band. Not verified: the call itself, which needs the Bolna key and would spend a real call, so its guards rest on the five route tests; and the Vercel preview, which sits behind deployment protection, so the pass ran against the local dev server.
- 2026-12-12 · AUDIT-01: an adversarial audit of the Gali Report found six defects and this fixes all six with a test each. A failed Firecrawl or Tavily read was reported as "no page named this shop" and spoken as "the internet had nothing"; a failed read is now marked failed and says the web could not be read. A missing or non-numeric `x-treg-cost-micro` settled the reservation to zero, so the daily cap could never be reached; an unreported price now keeps the reservation. Also: a 200 that is not JSON no longer surfaces as a JavaScript parse error, two identical requests join one build instead of paying twice, a generic word like "new" can no longer be the shop-name match key, and the "web" answer only claims what the report read. Verified: with the eight source files reverted and the tests kept, 11 of the 21 new tests fail; with the change all six new files pass (21 tests), and the wider suites are green here (packages/onboarding, research, compiler 426; contracts, creative, exports 86; apps/web 244; apps/api 335 across two shards), typecheck and the workspace-import lint clean. Not verified: `packages/rewind` and so `pnpm check` end to end, because that suite crashes the vitest worker on pristine main in this environment; CI covers it. No provider was called.
- 2026-12-12 · finale reliability (PR #247): shop lookups forgive typos, Hindi names and branch links (nearest same-name listing to the pin); the street search retries once and is skipped with a note rather than failing the report; the move is never a service or praise phrase; the answer is two sentences with the proof behind "See the proof"; empty review columns are hidden; the coach is offered with a glow instead of opening itself; in a voice session Scout reads the request back and "haan" starts the research (the button glows "Yes, start research"); the voice screen's Hinglish lines became English then Hindi, taking turns (`Bilingual`); the landing map loses the cut-off park, the contour ovals, the rings and the river. `scripts/live-check.mjs` (+ a three-hourly workflow) runs 14 off-script checks against the live site. `docs/design/design-review-prompt.md` is the adversarial design-review prompt. Verified: typecheck, web 241 and onboarding tests, taste-lint 0, screenshots at 1440. Not verified: the live check against the new deploy (run it after merge); Vosk on a real mic; the Bolna call (needs `BOLNA_API_KEY` and `BOLNA_MOVE_AGENT_ID` on Vercel). Open: WhatsApp share check, Hindi review summary on the profile, more human spoken lines, the street-address match ("Kali bari").
- 2026-12-12 · FN-01 · Codex · Four short-name cases passed on Chromium. Full suite hit database timeouts. Next check the example tap target.
- 2026-12-12 · FN-02 · Codex · Center taps focus at both widths, 31 landing tests passed. Next check outage speech.
- 2026-12-12 · FN-03 · Codex · 41 tests and four synthetic browser turns passed. Next check cancellation.
- 2026-12-12 · move-stage layout (PR #259): updated `.move-stage` in `apps/web/src/styles/street-live.css` to `repeat(2, minmax(0, 1fr))` and added matching desktop width check in `scripts/e2e-typed-lookup.py`. Verified: `check-pr-policy.mjs`, `pnpm lint`, `pnpm typecheck`, `pnpm build`.
- 2026-12-12 · tour praise tone (PR #265): `tourFor` in `apps/web/src/landing/tour.ts` now selects `tone === "praise"` (instead of `!== "complaint"`) to match `customerView().love`, with two regression tests in `apps/web/src/landing/tour.test.ts`. Verified: `check-pr-policy.mjs`, `pnpm lint`, `pnpm typecheck`, `tour.test.ts`, `pnpm build`.
- 2026-12-12 · landing header (owner request): the header on `/`, `/how` and `/doubts` is now one solid floating pill in `map-paper` at every scroll position. Removed the transparent-at-top and translucent-scrolled states, the dark-over-story state, their two scroll observers and the unused CSS. On phones the `/how` chapter strip floats below the pill and the hero badge sits 8px lower. Verified: header styles measured identical at four scroll positions on the three pages at 1440 and 390px (local Vite, no API, no provider calls), screenshots reviewed.
- 2026-12-12 · smoke jobs red on main (owner request): since PR #249, `vercel-smoke` and `compose-smoke` failed on the old landing headline, which hid two more breaks. In replay the hero's "Try" button looked up a shop the server cannot answer, so it now offers the recorded Masala & Co. Café; live servers keep Ajanta Sweets. `e2e-typed-lookup.py` now presses "Explore my shop" and holds the real request while it checks the loading layout. Verified locally on the built output: `e2e-vercel.py`, `e2e-typed-lookup.py`, `e2e-voice.py` 23/23, 257 web tests, typecheck, lint, taste-lint, hero screenshots at 1440 and 390. Not run: the Docker Compose stack itself.
- 2026-12-12 · live audit fixes (claude/live-audit-fixes): main's CI was red for three merges because both smoke scripts pinned the old headline; they now check the shop box. `/v1/health` names the deployed commit and the scheduled live check fails when live is not main's head. The hero gets Scout back as the button (Enter searches, examples type themselves out, Paste link back); the hero hint waits for 20 quiet seconds. The report leads with the move plus three numbers, the step strip no longer sits over content, the map caption no longer covers Google's card, the chart grid has no holes. A one-day shop memory on the device answers a repeat search in about 0.3 s; the server cache keeps reports for a day. `/v1/near-me` gives the backdrop the visitor's city's real road and shop names (IP location plus OpenStreetMap Overpass, no prompt). New `scripts/ui-audit.py` (every page, both widths, every control): main 505 findings, this branch about 250, mostly content passing under the sticky nav. Verified: typecheck, web 254 and onboarding tests, taste-lint 0, screenshots at 1440 and 390. Not verified: `/v1/near-me` and the live site itself (this workspace cannot reach Vercel or Overpass; the route is unit-tested with a stubbed fetch), the Google map iframe (blocked here).
- 2026-12-12 · storyboard creativity (contracts 0.24.0): more story formats and hook levers in `craft.ts`; three random sparks per request; scripts return two other openings and two other ideas, shown on the storyboard page (an opening swaps the first shot while the reel has no pictures; `POST …/storyboards/:id/hook`). Fallback writers run storyboards at temperature 0.9, not 0. Fixed memory capture, which read a `concept` field a saved storyboard does not have. Verified with stubbed and replay writers only, and screenshots at 1440 and 390px; no live model call, so output quality is unmeasured.
- 2026-12-12 · merging the opening choice with the guided journey (#269): pictures now start by themselves, which would have closed "Open it another way" at once. An opening can be swapped until the video is approved; the server drops only the first shot's picture and the page makes it again. Script, picture and video models were faked or replayed; no live call was made.
- 2026-12-12 · review fixes for the opening choice (follow-up to #271, which merged before them): the hook swap and video approval now take one database-backed lease on the reel, "Create reel" is off while a swap is in flight, and a sample reel's choice is labelled replay in memory.
- 2026-12-12 · FN-04 · Codex · 79 targeted tests and two widths passed. Server report builds can be shared and continue after disconnection. Next verify owner corrections.
- 2026-12-12 · FN-05 · Codex · Corrected an owner rejection without a second lookup in replay at both widths. 43 tests passed. Next check the first search.
- 2026-12-12 · FN-09 · Codex · GPS fallback preserves typed name. Verified per-request distance ordering and zero searches for a poor fix, with synthetic coordinates only.
- 2026-12-12 · FN-11 · Codex · Keyboard, mobile picker, illustrated street and receipts verified. See docs/finale-progress.md.
- 2026-12-13 · FN-14 · Codex · Desktop section tracking used width-relative observer margins and the mobile nav hid all sections. Corrected observer dimensions, added a keyboard menu, restyled the three case receipts, continued the street with a scroll-linked trail and a temporary area label from explicit GPS. The comparison switches between a price cap and the original strategy. Verified the 2 of 3 plan and no rerun at restore against apps/api/test/api.test.ts. 56 tests, five responsive widths, six GPS fixtures, web typecheck, build and taste ratchet passed. Static fallback for reduced motion. See finale/sc14 screenshots. Next check signed-in session.
- 2026-12-12 · FN-12 · Codex · A pasted URL returned no map frame at 390 and 1440 and the workspace blank lookup ran an example. HeroAsk now focuses on empty input, offers explicit examples and retains the picked GPS query for retry. LiveMap draws the search until resolution. ScoutThinking enlarges the bird. 76 tests, typecheck, build, taste, typed HTTP replay, six GPS fixtures, four synthetic speech cases, mic, cancellation and shop-suggestions-check passed. See finale/sc12{before,after}{map,search}*.png. Live paid lookup awaiting a cap. Next test voice Rewind.
- 2026-12-12 · FN-13 · Codex · Spoken version words and Hindi plan targets failed 10 of 14 new cases. Compiler rules now bind explicit numbered versions, original or parent and clarify mixed commands before export. All 14 passed after, 199 compiler, API and Rewind tests passed including PGlite. API replay restored prior scope with evidence, zero run tasks and no duplicate revision after retry. Transcript fixtures only. Physical mic separately opened in Brave in 975 ms at 48 kHz with signal, one local sample, no recording. Chromium shell reported NotSupportedError. Next polish the example interaction.
- 2026-12-12 · FN-06 · Codex · Moved the example out of the field while keeping the bird. Four widths, 68 tests, browser checks, build and web typecheck passed.
- 2026-12-12 · FN-10 · Codex · Replay works with CHROME_PATH, integrated evidence in docs/finale-progress.md.
- 2026-12-12 · FN-07 · Codex · Random metadata contained the price in CI. Check all content before and after deleting. Nine memory tests passed.
- 2026-12-12 · FN-08 · Codex · Hero waits for microphone and responds to actual recorder level. Simulated permissions, oscillator and late-grant cancellation passed at both widths.
- 2026-12-12 night · signed-in screens (claude/app-screens-polish) · Claude · The shop search is first after sign-in, on its own surface with the home page's big bar (it sat under the voice stage, under the street drawing, with blank space below). One "Tap to talk" button replaces the two voice cards. Sound is always on (device volume decides); the sound switch is gone. Setup fills the 1120 px column with a "What Scout knows so far" card; the header lines up with the content (logo and title both at 160 px at 1440, 16 px at 390). Uploads take any image or video (a video gives a still drawn in the browser) and refuse PDFs, documents and SVG on the page and by bytes on the server. Research: Wispr Flow's Canto-2 (names and specialised terms), Bolna's Syl (one-word replies, enabled through sales) and Bolna web calls (talk to the agent from the website). Jellykit is a consumer site with no API to connect; Scout already compresses photos in the browser, and video needs WebCodecs (UP-02). Verified locally in replay: typecheck, web 278 tests, API photo tests, screenshots at 1440 and 390. Not verified: live site, the Asha Tiffins/Ajanta photo mix (DATA-01).
- 2026-12-12 night, follow-up · Claude · Owner: no 'Tap to talk' button, drive people to tap the bird; alignment. The pill is gone: a halo and a bubble point at Scout (beside him on a computer, above-right on a phone so the step bar never covers it). The workspace search uses a plain 'Look up' (one bird per screen) that spans the card on the heading's edges; its empty status line is hidden. Setup: steps in one row from the card's left edge to its right, card and Next share those edges, panel beside them from the steps down (measured: 160/908 at 1440, 16/374 at 390). 278 web tests, lint 0.
- 2026-12-12 late · Claude · Live site was stale because Vercel's build rate limit (Hobby plan) failed main's deploys, not because fixes were missing. Landing: 'on a phone.' in rani, who-cards lose the hairline border for layered depth and a tone bar. App logo bigger (38 px mark). Typecheck and lint only: no screenshots (owner at 3% of the weekly limit).
- 2026-12-12 · research screen (Harsh's screen recording; merged over #284, which had moved the shop search to the top of this screen, so Charan should confirm): the first screen no longer scrolls in either direction (the gali map was positioned 28vh outside its stage and sized from the whole window, so it added scroll both ways), the "Look up any shop, ask Scout" block is gone from the workspace (it stays on the home page; this reverses the 10 Dec placement), "Type instead" is now "Chat with Scout" on that first screen, and a menu button by the logo hides and shows the investigations sidebar (remembered on desktop; a slide-in menu on phones). Also restores the mic's accessible name "Start voice research" (the same one-line fix as #288), so both smoke tests pass again. Verified locally in replay on the merged code: no page or desk scroll at 1440x900, 1384x820, 1280x650, 900x700, 390x844 and 375x667, empty, chat open and in a voice session (one case left: 24 px at 375x667 with an ad attached to the chat); UI audit on `/app` 5 findings per width before this work, 1 after (the #284 speech bubble never holds still for the audit's click; a real click starts voice); 1289 tests, `pnpm lint`, typecheck, build, `demo:replay`, code health, taste-lint 0, both packaged smoke checks, voice checks 37/37 with Wispr Flow switched off (on a Mac its link prompt blocks headless clicks). Live check of the deployed site before the change: 14/14. Not verified: a real phone, a real mic.
- 2026-12-13 · SOURCE-MARKS (Claude, Sonnet 5.5; Harsh's screenshot of the result card): every outside source named in the answer carries its mark (`landing/SourceMark.tsx`, Simple Icons): Google Maps, Meta Ad Library and Wikipedia on the card and its proof links, WhatsApp on the status draft, and Zomato, Swiggy, Instagram, Facebook or Reddit on the "On the web" rows (Justdial has no published mark, so a globe). Festival dates and the owner's own correction get drawn icons, never a brand. The card is re-laid out: shop header, pick beside the numbers, one tile per reason (stacked on phones), a tinted "Don't lead with this", and "Hear Scout say it" as a text link. It shows the same in the workspace. Closed card height at 1440 is unchanged (727 to 724 px); at 390 it grows from 1113 to 1324 px. Verified on a local replay build: `pnpm check` (1342 tests), `check:health`, `demo:replay`, `e2e-typed-lookup.py`, `owner-correction-check.mjs`, taste-lint, screenshots at 1440, 1024 and 390 px. UI walk: main 296, this branch 306; the difference is on the taller phone result page and is the floating nav and closed panels. **Seen, not fixed:** the review phrase filter (`STOP` in `onboarding/src/street.ts`) lets filler words through, so a live card read "Try promoting always" and named "about" as a complaint. **Not verified:** production, a real phone, the signed-in workspace by eye.
- 2026-12-13 · SETUP-STREET (Claude, Sonnet 5.5; Harsh asked for the landing result panels during onboarding): setup step 2 shows what customers say and the Google review chart; step 3 shows a map of the profile's address, "Who is around you" and "On the web"; step 1 is unchanged (it already has the photos). A card with no data is left out. A home-page lookup of the same shop (matched by place ID or CID, else exact address with a matching name) is reused; otherwise setup reads the street once in the background through `/v1/weekly-move` by name and address, so **each new business without that saved lookup costs one paid street report**. Also: the review filter now drops filler words such as "always" and "about", and "1 similar shops" is fixed. Verified on a local replay build: `pnpm check` (1347 tests), `check:health`, `demo:replay`, `e2e-typed-lookup.py`, `owner-correction-check.mjs`, taste-lint, screenshots at 1440 and 390 px, and stubbed cases (lookup fails, another branch returned, web pages present, saved lookup). **Seen, not fixed:** profiles save `mapsUrl` as `…/maps/place/?q=place_id:…`, which `parseLink` reads as the shop's name, so anything that passes it to a street report should fail to match; the signed-in weekly move does exactly that (`apps/api/src/app.ts`). **Not verified:** a live provider run of the setup lookup, a real phone, production.
- 2026-12-13 · LEDGER-SHEET (Claude, Sonnet 5.5; Harsh: the cards look like AI slop): the street report is one ruled sheet instead of nine shadowed boxes, on the home page and in setup. Customers' words are large with a tally per review and the review line beside it; the striped boxes, the empty "Items listed online" column, photo pills, tinted stat and reason tiles and the floating map card are gone; the plot draws at most four rings. Chart styles moved from `street-live.css` to `street-charts.css`. The report is taller than before (1633 to 1983 px at 1440, 2841 to 3128 px at 390) because review lines and photos now show at a readable size. Verified on a local replay build: `pnpm check` (1347 tests), `check:health`, `demo:replay`, `e2e-typed-lookup.py`, `owner-correction-check.mjs`, taste-lint, screenshots at 1440 and 390 px, and all five walk-through stops. **Seen, not fixed (also on main):** the photos panel and the web panel share the tag `data-ask-card="web"`, so walk-through stop 4 ("find you on N sites") rings the photos. **Not verified:** a live provider report, a real phone, production.
- 2026-12-13 · VOICE-ONB (Claude, Sonnet 5.5; Harsh's two screenshots and his portfolio voice agent): the role and business setup screens now have a voice guide. It is the same live call as Talk to Scout with its own instructions and tools (`choose_role`; `point_to`, `fill_box`), minted by `POST /v1/account/guide`, which checks the signed-in account because a new owner has no workspace (`/v1/ai/*` refuses them). It starts by itself for a new owner, so **the browser asks for the microphone on arrival**; it hangs up when the tab is hidden and redials on return, hangs up after 90 quiet seconds, and "stop" keeps it off for the tab. It never presses "Let Scout read it". Without live voice the old mic (now hi-IN) and typing remain; the setup form has no voice there. Hindi is the default language and the "Bring the saved research" checkbox is gone (the API still accepts `legacyProject`; nothing on the web sends it). Verified: typecheck, targeted tests, taste-lint; live `gpt-realtime-2.1` calls against a local API with accounts and replay research, Chrome's fake mic playing macOS Hindi speech, 1440 and 390 px: greeting, role tapped, "Babai Tiffins" filled, "website नहीं है" led to the Maps steps with that box lit, a pasted link led to the button, a mumble got "साफ़ सुनाई नहीं दिया, यहाँ type कर दीजिए"; overlap probe clean on both screens; no console errors in the final runs (one earlier redial failed with a closed connection, which showed a raw "Failed to fetch" and now shows a Hindi line). Live walk before the change: `ui-audit.py` 292 findings (mostly the landing page), `live-check.mjs` 14/14; it cannot reach these signed-in screens. **Seen, not fixed (also without this change):** the setup screen shifts 0.011 to 0.014 when the heading font loads. **Not verified:** a human voice on a real mic, a real phone (iOS Safari's mic and autoplay rules especially), production.
- 2026-12-13 · VOICE-ONB review fixes (Claude, Sonnet 5.5; PR #313 comments): the setup guide now hears typed shop and agency names (2.5 s after the last key, links 1.5 s) without moving the cursor or the page, and a redial (back from Google Maps, language switch, quiet hang-up) is told which box it had reached, so it no longer re-asks about the website. Verified: typecheck, guide tests, taste-lint, and both cases against the live model with a scripted mic at 390 and 1440 px.
- 2026-12-13 · who-cards voice note (PR #315): redesigned the three who-it's-for cards in `apps/web/src/landing/Sections.tsx`, `apps/web/src/styles/landing.css`, and `apps/web/src/styles/landing-hero.css` as owner voice notes with ticked Scout checklists. Verified: `check-pr-policy.mjs`, `pnpm lint`, `pnpm typecheck`, `pnpm build`.
- 2026-12-13 · FINDS-SAMPLE-SOURCE (Claude, Opus 5.5; owner saw "Searched · from fixtures.scout.invalid · 6 found" on the research board): in replay, sample findings are named for the source each imitates, marked "(sample)" so replay stays labelled: `/ads/` reads "Meta Ad Library (sample)", `/posts/` "Reddit (sample)", `/listings/` "Shop listing (sample)", with that source's mark; the made-up host never shows. The "from …" status line now leads each source name with its mark, and "· N found" no longer breaks across lines at 390 px. Verified on a local replay build: `finding-source.test.ts`, web typecheck, unused-export check, taste-lint, screenshots of the findings card at 1440 and 390 px (both tabs). **Not run:** the full UI walk and `live-check` (the dev API on 8787 belonged to another session), production. Also updated `scripts/e2e-vercel.py`, `scripts/e2e-voice.py`, and `scripts/e2e-ai-voice.py` finding selectors from `.card` to `.card, .find` to match `ResearchFindings.tsx`.
