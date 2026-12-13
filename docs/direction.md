# Scout direction: the one page every agent reads first

**What this is.** The shared brain for Charan, Harsh and every agent they use (Claude, Codex, Cursor, ChatGPT). It holds *why* and *what next*: decisions, the problem as we understand it, how we differ, the demo direction, the backend plan, known bugs and the ordered pick-up list. **Status and owners stay in [plan.md §8](plan.md#8-backlog)**; verification stays in the [run log](plan.md#16-run-log).

**Started:** 6 Dec 2026, from the owner's notes, a mentor's feedback on our launch scripts/film, Harsh's finale audit ([PR #141](https://github.com/charan-rathore/scout/pull/141)) and a research pass (web, X, Reddit via search, papers). Sources are at the end. **Detailed evidence, WhatsApp/review rules and the edge-case table:** [docs/research/2026-12-06-kirana-whatsapp-evidence.md](research/2026-12-06-kirana-whatsapp-evidence.md).

---

## 0. How to read and update this file (any agent, any tool)

1. **Read in this order:** this file → `plan.md` §1 and §8 → the latest run-log entries → the doc for the item you are touching.
2. **After a discussion or research session, update this file in the same PR as the work:**
   - Add a dated line to the [decision log](#1-decision-log) (`YYYY-MM-DD · who · decision · why`). Never delete a decision; supersede it with a new line that says which one it replaces.
   - Put new evidence in the section it changes, tagged **[fact]** (with a link), **[inference]** (our reading) or **[open]** (unanswered). Add the source to [§11](#11-sources).
   - If the [pick-up list](#8-what-to-pick-up-now-in-order) changes, change it here and mirror the IDs in `plan.md` §8.
3. **For ChatGPT or any tool without repo access:** paste this file, ask for the change as a diff against the section headings, then commit it (or ask Claude/Codex to). Keep headings stable so links keep working.
4. Keep it short. If a section grows past one screen, move the detail to its own doc and link it.

### Doc map: one entry point for the whole repo (7 Dec)

This file is the **only** place to start. Everything else is an appendix. If two docs disagree, this file and `plan.md` win.

| Read when | Doc | Status |
|---|---|---|
| Always, first | **this file** → [plan.md](plan.md) §1, §8, §16 | live |
| You need the evidence behind a decision | [research/2026-12-07-codebase-competition-direction.md](research/2026-12-07-codebase-competition-direction.md) (what Scout's code is today, the ~1,000-team field, Meta's free WhatsApp agent, why Dukaan and JioMart didn't stick, the proposed direction and demo) · [research/2026-12-07-deep-research.md](research/2026-12-07-deep-research.md) (why now, the 8 strategy-doc sources checked, brand vs local marketing, ground voices, root-cause analyses, voice personalisation, tools) · [research/2026-12-06-kirana-whatsapp-evidence.md](research/2026-12-06-kirana-whatsapp-evidence.md) (WhatsApp and review rules, data feeds, edge cases) · [research/2026-12-06-personas-and-journeys.md](research/2026-12-06-personas-and-journeys.md) (personas, journeys, three-phone demo) | live appendices |
| You are building the finale | [finale-plan.md](product/finale-plan.md), [backend-plan.md](architecture/backend-plan.md), [phone.md](voice/phone.md), [voice-calls-v2.md](voice/voice-calls-v2.md), [render.md](architecture/render.md), [storyboard-media.md](architecture/storyboard-media.md), [hosted-cloud.md](operations/hosted-cloud.md) | reference; this file's §8 decides the order |
| You want the owner's latest asks or the open problems | [roadmap/2026-12-10-owner-brief.md](roadmap/2026-12-10-owner-brief.md) (10 Dec brief as workstreams) · [reviews/2026-12-10-adversarial-review.md](reviews/2026-12-10-adversarial-review.md) (what is broken or messy, with a fix order) | live |
| You are touching design or UI | [DESIGN.md](design/DESIGN.md), [design-system.md](design/design-system.md) | live |
| Running or deploying | [run-locally.md](operations/run-locally.md), [hosted-cloud.md](operations/hosted-cloud.md), [accounts.md](operations/accounts.md), [verification.md](operations/verification.md) | live runbooks |
| History only | [brief.md](archive/brief.md), [handoff.md](archive/handoff.md), [scout-v2-plan.md](archive/scout-v2-plan.md), [scout-v2-visuals.md](archive/scout-v2-visuals.md), [next-tracks.md](archive/next-tracks.md), [research.md](archive/research.md), [voice-research.md](archive/voice-research.md), [demo.md](archive/demo.md) (the old scripts/film script; superseded by §5) | superseded where this file disagrees |

---

## 1. Decision log
- 2026-12-13 · Owner + Antigravity · Aligned Kavya (`kavya_hi_conversational`) with `RohanSrivastavaa/ginti-ghar` Sarvam Bulbul v4 Flash findings: use neutral defaults (`pitch: 0`, `pace: 1.0`, `loudness: 1.0`, `24000` Hz, no temperature override) and space-separated native/English acronym spelling (`"ए आई"` / `"A I"`) instead of dots or hyphens in `spoken-text.ts` and `voice-text.ts`.
- 2026-12-13 · Owner + Antigravity · Fixed Hindi `"main"` (`मैं`) pronunciation in both `prepareSpokenText` (`apps/api/src/ai/spoken-text.ts`) and browser fallback (`prepareDeviceSpokenText` + `speakDevice` selecting the `hi-IN` voice from normalized Devanagari text in `apps/web/src/lib/voice-text.ts` and `apps/web/src/lib/voice.ts`), while preserving street addresses like `"12th Main"`.
- 2026-12-13 · Owner + Antigravity · Restored a `Test voice` / `Stop test` button in `ResearchVoiceStage` and `Workspace` voice options (using `voiceSampleText` in the selected `hi-IN` or `en-IN` language) while keeping `kavya_hi_conversational` (`scout`) and `bulbul:v3` (`narrator`) as the only two API voice profiles.
- 2026-12-13 · Owner + Antigravity · Refined Kavya (`kavya_hi_conversational`) for clearer English & Hindi pronunciation and more convincing delivery: balanced temperature (`0.62` `hi-IN`, `0.60` `en-IN`), crisp conversational pace (`0.98` `hi-IN`, `0.97` `en-IN`), warm grounded pitch (`0.02`/`0.01`), `48000` Hz sample rate, `loudness: 1.18`, full spoken-text normalization (`apps/api/src/ai/spoken-text.ts`: Hinglish-to-Devanagari conversion in `hi-IN` while keeping quoted English/brands intact, currency/unit/rating/acronym expansion, and pause cleanup), plus matching `prepareDeviceSpokenText` and `rate: 0.97` in browser fallback (`apps/web/src/lib/voice-text.ts`, `apps/web/src/lib/voice.ts`).
- 2026-12-12 · Owner + Antigravity · Removed the temporary voice-model comparison presets (`kavya_hi`, `ritu_influencer`, `simran_influencer`, `ishita_expressive`, `simran_companion`, `simran_enhi`, `ritu_kids`, `chhavi_kids`, `nupur_en_kids`, `shubh_enhi`, `v3_simran`), the `Voice model` dropdown, and the `Test voice` UI control, leaving tuned `kavya_hi_conversational` (`scout`) as Scout's sole conversational voice and `bulbul:v3` (`narrator`) for reel voice-overs.
- 2026-12-12 · Owner + Antigravity · Tuned Scout's final `kavya_hi` / `scout` voice (`kavya_hi_conversational`) to a warmer, more expressive influencer cadence (`loudness: 1.1`, `temperature: 0.82/0.78`, `pitch: 0.05/0.04`, `pace: 1.0/0.98`) and added `ritu_influencer` (`ritu_hi_social_lively`) and `simran_influencer` (`simran_hi_social_energetic`) for direct creator comparison. Supersedes the sharper `pitch: 0.18, pace: 1.08` birdish lift above.
- 2026-12-12 · Owner + Antigravity · Finalized Scout's voice on Bulbul v4 Flash `kavya_hi_conversational` (`kavya_hi` / `scout`) with a light birdish pitch/pace lift, `enable_preprocessing: true`, 24 kHz output, and per-language tuning for Hindi/Hinglish (`hi-IN`) and Indian English (`en-IN`). Replaces the earlier `simran_enhi` UI recommendation and `ritu_hi_kids` default while keeping all presets testable in the dropdown and `narrator` on Bulbul v3.
- 2026-12-12 · Antigravity · Added selectable Sarvam TTS voice presets (`simran_enhi` recommended on `bulbul:v4-flash`, plus `scout`/`ritu_hi_kids`, `chhavi_kids`, `nupur_en_kids`, `kavya_hi`, `shubh_enhi`, `v3_simran`, `narrator`) in `/v1/ai/speak` and the workspace voice dropdown with a Test voice action, keeping `"scout"` as the API default so existing callers and reel narration stay unchanged.
- 2026-12-12 · Codex · FN-05. A stock correction is an owner choice, not evidence of demand. Keep it in the current result only. Reuse the report and offer an editable decision with undo.
- 2026-12-12 · Codex · FN-04. Invalidate a lookup and any owner reply together on edit. Leave shared provider builds intact. Only show work observed in the stream.
- 2026-12-12 · Vorflux · Keep the existing voice cascade, Rewind and typed operations. Fix truthful spoken status, session-bound approval and caption cancellation first. Literature does not establish a Scout-specific reason for a new voice or workflow framework. Use isolated synthetic replay; real acoustic quality, provider latency and cost remain unmeasured. The call-admission fix stays in a separate PR.
- 2026-12-12 · Vorflux · Count accepted outbound move-call attempts before dispatch, across instances in existing SQL. Keep uncertain provider attempts counted and stop on admission-store failure. A fake-dialer reproduction bypassed every process-local limit; no new queue or framework is needed ([admission decision](architecture/call-admission.md)). Recipient verification remains separate, and this does not enable the hosted call feature.
- 2026-12-12 · Harsh + Vorflux (VF-AUDIT, in progress) · Audit Scout toward conversational orchestration before choosing new infrastructure. Keep Rewind and typed, server-authorized operations. Use isolated replay for this review; no paid provider calls, production writes, automatic publishing, merge or deployment. The deploy fork is behind canonical main; validate fixes on canonical and do not duplicate changes already merged there.
- 2026-12-12 · Codex · FN-03. Only ask for more shop details after a validation failure. Keep typed errors quiet and speak in the language detected on this turn.
- 2026-12-12 · Codex · FN-02. Keep the search field clear for typing and dictation. A tap on the overlaid example launched an unrelated lookup. [Apple search fields](https://developer.apple.com/design/human-interface-guidelines/search-fields) and [Flow dictation](https://docs.wisprflow.ai/) informed the separate voice control. [Google Maps](https://support.google.com/maps/answer/4610185) accepts a place or address. [Predis](https://predis.ai/ai-social-media-post-generator/) offers prompt or image to post. Our opportunity is helping choose what to promote before asking for a brief.
- 2026-12-12 · Codex · FN-01. A short typed name needs an area hint. Two browser widths reproduced accidental speech on Enter.

| Date | Who | Decision | Why |
|---|---|---|---|
| 2026-12-12 | Harsh + Claude | Keep a user memory of what the owner says, asks, does and gets made, including call transcripts, as linked markdown the AI reads; no cron ([user-memory.md](architecture/user-memory.md)). This replaces "the transcript is read once and not stored" | Scout should know the shop without being told twice. Compiling on read needs no scheduled job, and the owner can read, download and delete all of it |
| 2026-12-11 | Codex | Gate the typed landing lookup in packaged replay CI | The spoken demo needs a working typed fallback. This checks the same streaming route without spending or claiming live proof. |
| 2026-12-11 | Codex | Saved weekly answers are single-shop: reuse only for the same query, and cancel old reconnect retries | A weak connection must not swap the owner’s shop or silently run superseded lookups |
| 2026-12-11 | Codex | Reviews provide themes; menus and listings provide items to verify | No inventory or sales inference from review words. Replay is explicitly a sample, never a live lookup. |
| 2026-12-11 | Codex | Match transcript replacement across shop-memory stores | Refreshing a fact without speech must not carry forward an older transcript. |
| 2026-12-11 | Charan + Codex | Keep the approved still when preparing optional reel motion uses up the time left; release the unspent motion reservation | Preserve a finished reel without starting a clip the render cannot wait for (RENDER-01) |
| 2026-12-05 | Harsh (audit, #141) | Finish **Gali Report → weekly move → cited reel → WhatsApp** before starting the website draft, lead CRM or more calling | The weekly-move reel works on the API but not as a click path in the app |
| 2026-12-11 | Codex | Remove only styles exclusive to the retired AskBox | #233 removed the component. Keep shared animations and generic styles; confirm the packaged replay on desktop/mobile before merging. |
| 2026-12-10 | Charan | **The free shop lookup stays in the landing hero, always.** Name and area, an address or a Maps link; the answer is real research with sources | It is the free taste that brings owners to sign up; removing it (#199) was never asked for |
| 2026-12-06 | Charan + mentor feedback | **Agents do not make the slides or edit the demo video.** The team makes them by hand; agents only gather references (§5) | Judges can spot AI editing and everyone will use it; hand-made stands out |
| 2026-12-06 | Charan + mentor feedback | **Live demo of the working product, about 3 minutes**, rough slides are fine; most of the time on the solution, not the problem | The launch scripts/film spent its length on the problem and showed no working product |
| 2026-12-06 | Charan + mentor feedback | **No background music** in any recording; a clear mic | Music clashed with an unclear voice |
| 2026-12-06 | Charan + mentor feedback | **If we can't demo it by 11 Dec, we don't build it.** Core idea first | Features that can't be shown cost time and blur the story |
| 2026-12-06 | Charan + mentor feedback | **Show production readiness**: live, real users, measured latency, analytics, failure handling | That is what separates a product from a concept video |
| 2026-12-06 | Charan | **WhatsApp + voice is the entry point** we double down on | Owners already take orders and lists on WhatsApp and send voice notes |
| 2026-12-06 | Charan | **Scout should use services like Scalio and Voyager**, not compete with them on content generation | Content generation is crowded (§3); our edge is deciding what to say |
| 2026-12-06 | Charan | **Scout may send on the owner's behalf** from the owner's own WhatsApp Business number (Coexistence), but only to opted-in customers and only after the owner's spoken "haan" | Forwarding by hand is too much work; WhatsApp rules allow it with opt-in (evidence doc §4) |
| 2026-12-06 | Charan + policy check | **Reviews: Scout asks every customer and hands back their own words with the Google link; it never writes a review, filters to happy customers or offers anything** | Google treats incentives and selective asking as fake engagement; India's IS 19000:2022 covers sellers too (evidence doc §6) |
| 2026-12-06 | Charan | **Owners can send their own clips and photos**; Scout cuts the reel from real footage first, AI video only to fill gaps | Real footage is faster, cheaper and trusted; generic AI ads draw skepticism |
| 2026-12-06 | Charan + evidence | **Scout replies to the owner in voice notes** in their language (Sarvam Bulbul), text second | Many Bharat users ask for voice notes because they can't read text easily (evidence doc §2) |
| 2026-12-06 | Charan (inspired by HelloSol) | A **"On you" list** from the shop's WhatsApp (orders, questions, complaints) is the home screen idea; for the finale only three kinds plus "5 people asked for X → tell them" | Turns WhatsApp traffic into demand signals and retention; full inbox waits (evidence doc §5) |
| 2026-12-06 | Claude + evidence | **No news feed.** The weekly move may cite one outside signal (mandi price, festival, scheme link) with source and date | Avoids a feature we can't demo or keep accurate (evidence doc §7) |
| 2026-12-06 | Claude (proposal, needs owner OK) | The demo shop should be one where quick commerce is **not** a substitute (bakery, sweet shop, boutique, block printer), not a plain kirana | See §2: kiranas mostly need retention on WhatsApp; discovery shops need reels |
| 2026-12-07 | Claude (proposal, needs owner OK; refines the line above) | Demo **one mixed shop: sweets plus daily needs** (milk, paneer, bread, namkeen, fresh mithai), so one demo shows the 11 pm paneer order and a festival box | Kirana money is retention and reachability; sweet-shop money is occasions. Both are in the evidence (deep research §8) |
| 2026-12-07 | Charan + evidence | **This file is the single entry point** for the repo; other docs are appendices (doc map above) | One shared brain for Charan's, Harsh's and ChatGPT's agents |
| 2026-12-07 | Claude + evidence | Scout sells the shop **reach and memory inside its own catchment, not "ads"**, and measures **orders, not views**, with a 20% holdout | Brand marketing laws applied to one shop (deep research §4, §9) |
| 2026-12-07 | Claude + evidence | Add a **price card**: the few staples where the owner's price beats an app price *the owner checked that day*, sent to opted-in regulars, with credit and exchange rules stated | Owners say they're cheaper but "it never reaches the customer"; customers say shops charge MRP (deep research §5.2, root-cause analysis B) |
| 2026-12-07 | Claude + evidence | Use the **Wispr Flow API** for the owner's dictation in the app: warm it up when Scout opens, with `dictionary_context` = shop items + customer names and `conversation` = the open thread; Sarvam stays for WhatsApp voice notes | Flow's API takes exactly the context that makes "wahi bhej do" work (deep research §7.1); the judges built Flow for "ajao"-style speech |
| 2026-12-07 | Claude | **No cloned owner voice in the finale** | Consent and trust risk; Sarvam voices are enough (deep research §7.2) |
| 2026-12-06 (evening) | Harsh | **Drop from the finale:** WhatsApp on Meta's test number (WA-02), the owner's own clips path (OWN-01), the review ask (REV-01), the timings panel and stills-first delivery, and the website draft. **Add:** a share menu on a finished reel (SHARE-01) and Scout's own feed with a public page per business (FEED-01 to FEED-03) | Meta test numbers are hard to set up and the rest costs time and tokens before the 11 Dec freeze. The WhatsApp, review and owner-clip decisions above stay as direction for later, not for the finale |
| 2026-12-07 | Claude + evidence (needs Charan's and Harsh's OK) | **Stop leading with "Scout answers customers at 11 pm"**; it supersedes that part of the 6 Dec decisions. Meta's free Business AI and Business Agent already answer inbound WhatsApp chats in Indian languages. Scout stands on the owner's side: hears the owner, decides who should hear what, writes it politely, sends on "haan", counts orders. Scout handles replies to its own messages only | Meta launched both in India (May and July 2026); neither decides or sends proactively (codebase-competition doc §3) |
| 2026-12-07 | Claude + evidence (needs OK) | **The reel is not the kirana's end goal.** It stays as an optional Status post for the sweets side; the kirana story ends on orders | A kirana owner's son on our own launch thread: "the end goal is a reel?" (doc §1) |
| 2026-12-07 | Claude + evidence (needs OK) | Add a `kirana` vertical, an **"aaj kya aaya" list** by voice (instead of a catalogue), customers with opt-in, and **orders with attribution** | The code has none of these; kiranas carry 500 to 1,000+ items, so a catalogue won't work (doc §1, §3) |

---

| 2026-12-08 | Charan + Harsh (meeting) | **Voice-first entry, centered public shop lookup, WhatsApp price/stock loop**; computer use is optional, not the demo dependency. Reopen PRICE-01 as owner-approved manual share first; WA-02 remains conditional on actual credentials and consent. | No role dashboard or pasted link as the default; a real owner must be able to speak and get one useful action. See [voice-first finale slice](product/voice-first-finale.md). |
| 2026-12-08 | Charan | **Business calls stay available after setup, and the setup call can be skipped.** The owner can switch who they sell to later. A draft profile can open calls; the other workspace pages still wait for a confirmed profile. | The calls link sent a draft profile back to the interview, and the interview had no way past the call. |

| 2026-12-08 | Charan + ChatGPT | **GEO-01: scoped local peers, median/index, explicit coverage; behavioral catchment only from observed consented outcomes.** | Public listings are supply, not visitation; no extra provider calls. See [local benchmark](architecture/local-benchmark.md). |
| 2026-12-08 | Charan + ChatGPT | **MEAS-01: measurement after the offer**; first-party source codes and manual fulfilled-order evidence, not enterprise identity or inferred lift. Supersedes the reel-share-only ending for the price-offer demo. | Close the loop without requiring WA-02; see [measurement](architecture/measurement.md). |
| 2026-12-09 | Owner | **Remove the signed-out shop lookup form from the landing hero**, along with the trial sentence and voice sign-in link. Updates the public lookup portion of the 8 Dec entry decision. | The landing hero introduces Scout and leads into the illustrated demo. |
| 2026-12-10 | Codex | **Exchange email confirmation codes through Scout's existing auth callback**. Send older links to password sign-in after clearing the token fragment. | Supabase's previous default redirect put the token in a URL fragment that Scout's server could not read. See the [accounts runbook](operations/accounts.md#sign-in-with-an-email-and-a-password). |
| 2026-12-10 | Owner | **Give sign-in and account creation distinct headings**. Put the switch above the email fields. | The sign-up form still said “Sign in to Scout”, so people had to read the submit button to tell which form they were on. |
| 2026-12-10 | Owner | **Carry the landing page’s Paper & Ink treatment into workspace navigation and the core workflows.** Put the text field beside the voice prompt, the shortlist action with the shortlist, and video actions beside the storyboard. | The workspace screens used different navigation and sent owners looking for the next action. |
| 2026-12-10 | Owner + Codex | **Put reel research and business calls together on the profile.** Keep Profile → Research → Storyboard in the bottom bar and put calls and offers in Tools. | Confirming the profile used to drop the owner into a separate voice screen that still needed an instruction. The editable brief can now start research directly. |
| 2026-12-10 | Owner | **Put bulk picture generation directly below the storyboard’s shot scripts.** | The separate title-side card made the action feel detached from the shots it uses. |
| 2026-12-10 | Codex (proposal) | **Use owner uploads and approved photos from the business website as references for reel shots.** | Reuse the private media store and the existing still-to-video path to make reels look like the actual shop. |
| 2026-12-10 | Harsh | **Business photos are built: owners upload them or import them from their website, a small OpenAI model marks the best 2–3, and those guide both the stills and the video.** Google Maps photos stay out (changed by the next decision from Harsh below). | A real-model check kept the shop's own gift box in the picture and the clip; without references the model invented a different one. |
| 2026-12-10 | Harsh | **Scout also gets photos from the shop's Google Maps listing and Google Images, next to its website: all three at once, in the background, at most 10 from each.** Setup asks for three optional photos (shopfront, best-seller, inside). | Reels need pictures of the real shop and few owners will upload them. Accepted risk: public photos still belong to whoever took them, and Google's terms restrict scraping and reusing Maps content. Each photo shows its source, the owner can remove it, and found photos are used only as references, never posted as they are. |
| 2026-12-12 | Harsh | **Reels should be creative, interactive stories about this business, with hooks all the way through and smooth joins.** Promote what the owner asked for; if they asked for nothing, Scout invents the idea. Pictures use the business's own photos. | Drafts read alike and a six-shot reel looked like six separate cuts (STORY-03, REEL-04) |
| 2026-12-10 | Owner | **Add Generated reels to the signed-in profile, with a shortcut in Account.** | Owners can find, play and download finished reels from their workspaces even if they never posted them. |
| 2026-12-12 | Harsh | **More creative reels, with a choice of hooks and ideas.** Each script draws random starting points from a wider set of story formats and openings, and comes with two other openings and two other ideas. The craft comes from a house ad-script guide; that product's brand, prices and scripts are not copied into this public repo. | One safe idea per shop was not enough, and the owner knows which opening sounds like them |
| 2026-12-10 | Owner | **Lead fresh research with a large mic and a single animated voice orb.** | Scout handles clarification in the same session and opens the matching storyboard after it finishes speaking the research summary. Typing remains available from the voice screen. |
| 2026-12-10 | Owner | **Use Scout pink for the research mic and animate an orbit around it after the tap.** | Invite the owner to describe an ad they liked or the style, tone, or message of the ad they want to make. |
| 2026-12-10 | Owner | **Use GPT-6.2 Sol at high reasoning effort for storyboard writing and still and motion prompts.** | Use Scout’s craft and grounding rules for the writing. Gemini or Voyager still produces the media, and FFmpeg assembles the reel. |
| 2026-12-10 | Claude (proposal, needs OK) | **Sync `harshsinha-12/scout` tonight; after the finale, serve `scout-cloud` from `own-track/scout` on `main`** | The live site missed every merge since the morning, including the hero lookup ([research](research/2026-12-10-social-api-composio-whatsapp-agents.md) §0) |
| 2026-12-10 | Claude (proposal, needs OK) | **Test WhatsApp's third-party Agents on team phones; if one has it, the owner talks to Scout as a WhatsApp chat in the demo** | An owner-to-Scout channel with no Business API approval or test number (same doc §3) |
| 2026-12-10 | Claude (proposal, needs OK) | **After the freeze: Monid free Reddit/YouTube as a research provider, Vyra for reels from the owner's clips; Composio Google Business Profile as the calls/directions measurement loop** | Free sources Treg and the browser can't reach; outcome metrics a judge trusts (same doc §1–§2) |
| 2026-12-11 | Harsh | **A new business sets up in three steps: choose the photos for the reel, take the setup call, then check and edit the details.** The owner picks up to three photos; Scout's pick is only where they start. | Setup was one long profile page, and the owner had no say in which pictures the reel copied. |
| 2026-12-11 | Harsh | **The owner asks for a reel by tapping Scout and saying it, and the storyboard and its pictures then start on their own.** Replaces the typed brief and the business calls panel on the profile (10 Dec). Typing stays as a fallback on the mic screen. | A text box after setup felt broken. Pictures now cost money without a second tap; making the video still needs one. |
| 2026-12-11 | Harsh | **Show the shots as a trail of photos, and the reel on a phone with play, share and download. A snake game fills the wait while it renders.** | The wait is long and the result is watched on a phone. |
| 2026-12-11 | Harsh | **Invite every business into business calls from the top right of the app.** Calls stay simulated until TRAI registration. | Calls were hidden in a menu, and any business can use them. |

| 2026-12-11 | ChatGPT (proposal, #236) | **Warm and specific over chatty.** On the landing page, ask one short question, say what is being checked and name the review evidence without an unsupported ranking. Keep the deployed synthesis and playback unchanged. | Scout sounds like a useful shop-side teammate when it listens and mentions the shop, not when it gives a feature pitch or a guessed ETA. A real listening test is still needed. |

## 2. The problem, sharpened

### What the evidence says

- **[fact]** Kiranas still hold most of the grocery market: Redseer put it at about 91% in 2025, and NielsenIQ had traditional trade at 82% of FMCG sales in the year to June 2026, with a 4.2% value decline for April–June 2026.
- **[fact]** Quick commerce is moving out of the metros: dark stores are in 477 cities (CLSA, Aug 2026), and about a third of them are now in tier-2 cities and smaller towns. In a Grant Thornton survey (1,600+ consumers, 1,000 kiranas), 51% of consumers said they rely less on kiranas than a year ago, and Datum found 46% of quick-commerce shoppers cut kirana spending.
- **[fact]** Closure counts are disputed: trade bodies claim 2 lakh closures in 2024 and about 10 lakh in FY26, but these are unverified.
- **[inference, anecdotal]** What kiranas lose first is the ₹50–200 impulse buy and the late-night slot, not the monthly staples. A widely shared X thread (185K views) says this, citing Bernstein and NuvoRetail, but we have not read those reports.
- **[fact]** What kiranas keep: credit (udhaar), trust built over years, free home delivery for regulars, often lower prices on basics (a viral post compared eggs at ₹5.5 locally vs 50–100% more on apps), and **orders over WhatsApp** (shopkeepers describe taking monthly orders on WhatsApp Business with free delivery above a threshold).
- **[fact]** WhatsApp is the channel: 97% of MSMEs in one survey use WhatsApp or WhatsApp Business; 60% of digitally aware MSMEs use WhatsApp Business for sales and marketing (ISF survey); and one report found 70% of surveyed users prefer WhatsApp for sending shopping lists and orders to their local grocery store. WhatsApp reported 7 billion voice notes a day back in 2022.
- **[fact]** The marketing gap is real: over 90% of MSMEs take digital payments, but only 13% use digital marketing; about 70% still rely on referrals, print or trade events.
- **[fact]** People are tired of generic AI marketing: one analysis of seven marketing subreddits found skeptical threads about AI marketing drew about three times the upvotes of tool recommendations.
- **[fact, HCI]** A CHI 2025 interview study with 14 home-based Indian WhatsApp sellers found they lean on the *personal* nature of WhatsApp and their own networks, and feel left out by WhatsApp's advanced business tools.

### How owners actually adopt technology (added 6 Dec)

- **[fact]** In a study of 1,003 Jaipur shops, cost and infrastructure were not the barrier; low perceived benefit and lack of customer demand were (PLoS ONE 2019). **[fact]** In Bloom et al.'s Indian field experiment, firms hadn't adopted better practices mainly because they didn't know about them (QJE 2013). **[fact]** In an RCT, marketing skills grew small firms' profits through more sales, stock and hiring (Management Science 2018).
- **[inference]** So Scout must show value on the owner's own shop in the first minute, act as the information channel, and lead with sales growth.
- **[fact]** The hackathon's own small-business example is voice bookkeeping, and several finalist-theme teams built udhaar ledgers. **[inference]** Our line: *"Everyone helps the kirana count money. We help it make money."*
- Details and owners' own words from the news: evidence doc §2–§3.

### What this means for Scout

- **[inference]** We should not try to pull people off 10-minute apps. That fight is about logistics and discounts, and a marketing tool can't win it.
- **[inference]** There are two different jobs, and we should not blur them:
  1. **Keep the regulars (kirana, chemist, dairy):** the customer already knows the shop. The job is staying top of mind where they already order, on WhatsApp: "what came in today", "Diwali hamper ready", "monthly list reminder". The output is a WhatsApp Status image or short clip plus a forwardable message, not an Instagram reel.
  2. **Win discovery (bakery, sweet shop, boutique, salon, tailor, block printer, café):** quick commerce doesn't replace these. People find them on Instagram and Google Maps. Here reels and the Gali Report (how you rank on your street, what your customers praise) earn their place.
- **[inference]** The Scout we already built (Gali Report → weekly move → reel) fits job 2 best. For the finale, show **one discovery shop end to end**, and mention job 1 as the same engine with a WhatsApp Status output.
- **[superseded 6 Dec]** ~~Scout never messages customers; the owner forwards.~~ Now: Scout sends from the owner's own number after the owner's spoken yes, only to opted-in customers. It still reads as the shop speaking (which the CHI study says matters). See §4.

### What we still don't know (interviews must answer)

- **[open]** Does a bakery or sweet-shop owner already post reels? Who makes them (son, niece, local freelancer)? What did the last one cost?
- **[open]** Would they trust a "this week's move" from Scout, and what makes them trust it (their own reviews quoted back? a neighbour's shop?)
- **[open]** Will they send a voice note to a *business* number, or only to people they know?
- **[open]** What would they pay per month, and who in the family approves it?

Interview kit: [§9](#9-interviews).

---

## 3. How Scout differs (and plugs into the rest)

| Product | What it does | What it does not do |
|---|---|---|
| **Scalio** (Delhi, 2025; 500K+ Android installs; US$29.99–49.99/month) | Learns your brand once, then makes reels, photoshoots, posts and stories, plus a social calendar; scheduled posting; ads on the higher plan | Its pricing page lists no voice input, no research or competitor analysis and no analytics. It answers "make me a post", not "what should I promote this week, and why" |
| **Conqer AI** | Daily branded posters sent to the owner on WhatsApp | Same poster logic for everyone; no street or review evidence |
| **Meta Business AI on WhatsApp** (India, May 2026) | Replies to customers, recommends products, drives sales inside WhatsApp Business | Customer service, not marketing decisions or creative |
| **WATI / AiSensy / Interakt** | Broadcasts and chatbots over the WhatsApp API | Tools for someone who already knows what to send |
| **Canva, Predis, InVideo** | Design and video tools | Need a person who knows marketing |

**Our wedge, in one line:** *Scalio makes the post. Scout tells the owner which post to make this week, why, in their own customers' words, from one voice note, and hands it back on WhatsApp.*

- **The brain is ours:** street research (rivals, ratings, review gap, who advertises), the weekly move with sources, the hook taken from a real review, Rewind keeping every change, voice in Hindi and Hinglish.
- **The hands are rented:** video and image generation through Gemini today, Voyager as an opt-in A/B ([PR #140](https://github.com/charan-rathore/scout/pull/140)), and Scalio's API later (**[open]** its footer links API docs we have not read; check terms before building).
- **[inference]** Say this out loud in the pitch: "We don't compete with Scalio, we tell Scalio what to make." It answers the obvious judge question.

---

## 4. WhatsApp + voice: the entry point

> **Paused for the finale (6 Dec, evening):** the Meta test-number flow below (WA-02) is dropped. For the finale the owner shares a finished reel from a share menu (SHARE-01) and can post it to Scout's own feed (FEED-01 to FEED-03). Click-to-chat on WhatsApp stays (WA-01). The rest of this section is the direction for after the finale.

### Facts that shape the design

- **[fact]** WhatsApp Business Platform prices in India (from 1 Oct 2026): **marketing message ₹0.8631**; utility, authentication and service ₹0.115; **the first 1,000 service messages a month per number are free**. The free WhatsApp Business app broadcasts to at most 256 contacts.
- **[fact, Meta pricing page]** When the owner messages Scout first, Scout's free-form replies inside the customer-service window are service messages, so a pilot fits inside the free 1,000.
- **[fact]** **Coexistence** lets the owner's existing WhatsApp Business app number also run on the Cloud API (India supported), so Scout can send *as the shop* while the owner keeps the app. Opt-in is required, templates are needed outside the 24-hour window, and WhatsApp caps marketing messages per person (evidence doc §4).
- **[fact]** Meta's free **test number** can message up to 5 allow-listed phones with no business verification: enough to demo owner and customers on team phones.

### The flow we want to show

1. The owner sends a voice note to Scout's WhatsApp number: *"Iss hafte kya promote karu?"*
2. Scout replies with the weekly move (one line, two reasons with sources), then the stills, then the reel when it is ready (async, which is normal on WhatsApp).
3. Scout replies **as a voice note** (Bulbul), then says who it would send to: *"14 log jo opt-in hain. Bhej doon?"*
4. The owner says **"haan"**. Scout sends from the shop's number (10-minute undo). Customers who reply land in the owner's **On you** list.
5. After a delivered order, Scout asks every customer for a review in their language and hands back their own words with the Google link (evidence doc §6).

### What exists vs what is needed

| Piece | State |
|---|---|
| Signed reel link opening on a phone, "Send on WhatsApp" (click-to-chat) | **In review** (WA-01) |
| Voice in the web app (hi-IN / en-IN), Hinglish intent, "iss hafte kya promote karu?" on the API | Done in replay; **never tested with a human voice on a real mic** (VOICE-02) |
| WhatsApp Cloud API on the **test number** (5 team phones), webhook, voice-note in, voice-note out | **Dropped for the finale** (6 Dec). Was about a day of work; Sarvam publishes a WhatsApp-bot guide that handles voice messages |
| Coexistence on a real shop's number | **Not for the finale**: needs a Tech Provider or partner and a Meta Business Portfolio |
| Fallback if the test-number flow isn't solid by Tue 9 Dec | Demo the same loop with web voice input and the WA-01 hand-off; say plainly that WhatsApp is next |

**[open]** Agent 37 (one always-on agent per shop, with a WhatsApp connection) could host a per-shop assistant cheaply, but its WhatsApp link may not use the official API. Pilot only, never with real customers, until we check.

---

## 5. Demo direction (made by hand; agents only gather references)

**What the finale is [fact]:** shortlisted teams build and demo in person before Wispr leadership, AI founders and investors (Nexus Venture Partners is named). **[open]** Copy the finale judging criteria from the dashboard into §1.

**Shape (about 3 minutes, then questions):**

| Time | What happens |
|---|---|
| 0:00–0:20 | One real shop, one number (for example its Maps rank on its street) and the owner's one-line pain, in their voice if consented |
| 0:20–2:20 | **Live:** a teammate sends the voice note (on WhatsApp if §4 is ready, else in the app) → Gali Report on a real, consenting shop → weekly move with sources → reel → forward on WhatsApp |
| 2:20–2:45 | One hand-drawn diagram: what is ours (research, decision, Rewind, voice) vs rented (generation) |
| 2:45–3:00 | What's next and real numbers: shops tried, time to first output, cost per reel |

**Rules from the feedback:** no music; a lapel mic; one speaker and one person driving the laptop; screenshots and a raw (unedited, no music) screen recording as the fallback; rehearse twice on Thursday 11 Dec. If something fails, switch to the recording without apologising, then go back to live.

**References to study (all human-made):**

- **Steve Jobs, iPhone launch (Macworld 2007):** he uses the product live instead of describing features, and reveals it in small steps. Behind the scenes it was a rehearsed "golden path" on fragile prototypes. **[inference]** That is exactly our job: one golden path, rehearsed until it can't fail.
- **Steve Jobs, GarageBand (Macworld 2004):** often called the best live product demo. He plays a backing track John Mayer recorded in GarageBand and composes a live part into it on stage, so the audience watches something being made in front of them. Our version: a real voice note becomes a real reel on stage.
- **Airbnb seed deck (2008/09):** short, plain slides that back up the founder's spoken pitch.
- **YouTube's Sequoia deck:** one simple claim (sharing video is too hard; we make it easy).
- **Buffer's deck:** real traction numbers on the slide. Ours: shops tried, minutes saved, cost per reel.
- **Real finalist demos to watch:** freeCodeCamp's TreeHacks 2026 documentary (finalists demo live; the grand prize, Shepherd, was a smart cane shown working), Lovable's Build Launch Win livestream (finalist pitches from 36:29), and the ETHGlobal showcase where every project has a short demo video. Watch for: how fast they get to the product, and how they recover when something stalls.
- **Hackathon judging advice:** keep the demo itself to about half of the time or more (AngelHack), and a confusing demo loses to a simpler one judges understand (JetBrains judges).

**Production-readiness to show (not tell):** a live URL, labelled replay vs live (write the time to first evidence, time to reel and cost per reel down by hand; no panel), and one handled failure (for example a clip refused by the provider stays a still and the reel still finishes).

---

## 6. Backend plan: latency and quality without compromise

**Where time goes today [fact, from `docs/architecture/render.md`]:** the render runs inside a Vercel function capped at 300 s; optional media may use only the first 200 s; clips are made three at a time, and one 3-second 360p clip took about 22 s in a real test; anything that runs out of time stays a still.

Ordered by impact on what the owner feels:

1. **Stills first, video later.** Send the move, the storyboard stills and the voice-over in seconds; the reel follows when ready. On WhatsApp this is natural and hides the render time. *Measure:* time to first useful output (target under 30 s).
2. **Pick the hook before paying for video.** Generate 2–3 hook stills, let a multimodal model judge them pairwise against the shop and the review quote, and render video only for the winner. This mirrors CTR-driven ad generation, where a multimodal LLM is both judge and generator (WWW 2025). *Measure:* human preference on 10 shops, cost per reel.
3. **Start research before the owner asks.** Run the Gali Report as soon as the Maps link arrives during onboarding, so "iss hafte kya promote karu?" answers from cache. Rewind and the response cache already support reuse.
4. **Parallel voice-over per shot, cached by text + voice.** Re-renders and retries then cost nothing.
5. **Move long renders off the 300 s function** only after measuring how often we hit the limit; record the reason in `docs/architecture/decisions.md` (AGENTS.md rule). Options: a job worker, or a sandbox host such as Agent 37.
6. **Analytics (content-free):** per-step timings, cost per reel, failures by type, a funnel from link pasted to reel forwarded. No customer content in events.
7. **Quality A/B:** Gemini vs Voyager on the same 10 storyboards, rated blind by three people on a fixed rubric (hook in 3 s, matches the shop, no AI tells, captions legible).

8. **Owner's own clips first.** Cut the reel from the owner's clips and photos (sent on WhatsApp); generate AI video only for missing shots. No generation wait, no AI tells, lower cost. *Measure:* time to reel with 3 owner clips (target under 60 s).
   - **[fact]** Google's Places API exposes photos for display under its policies. The Maps Platform terms restrict scraping, caching and creating content from Maps content. Use photos provided independently by the owner or approved from the business's own site as the reel's source. [Place Photos](https://developers.google.com/maps/documentation/places/web-service/place-photos) · [Maps Platform Terms](https://cloud.google.com/maps-platform/terms)
   - **[inference]** Start with a Business photos section during profile review. Keep approved files in private R2 and record the workspace, source and approval in Postgres. Assign relevant photos to individual shots. Keep the original when the product or branding needs an exact match, or use it as a Gemini reference for a new still that feeds the existing video renderer. [Gemini image references](https://aistudio.google.com/docs/image-generation#use-14-images) · [Scout's media storage](architecture/storyboard-media.md#where-stills-are-stored)
9. **Voice-note replies:** stream Bulbul (first byte under 250 ms per Sarvam); try Bulbul v4 Flash for warmer, more expressive replies (same API, one-line change).

**Latency budget for the recorded demo (targets, not measured yet):** voice note in → transcript under 2 s; weekly move from the cached Gali Report under 3 s; spoken reply starts under 1 s after that; stills under 30 s; reel from owner clips under 60 s; send after "haan" under 2 s. Measure each one and put it in the run log.

**Not for now:** model-level video acceleration (feature caching such as PreciseCache, ICLR 2026; DisCa; FIS-DiT). These only help if we host the video model ourselves, and we use hosted APIs.

---

## 7. Bugs and risks right now (6 Dec)

| # | Issue | Where | Effect on the demo |
|---|---|---|---|
| 1 | The workspace hands a saved weekly move to the storyboard with `fromMove`. The landing action still prefills the research box | MOVE-02, PR #141 | Rehearse the workspace path and finish the landing hand-off |
| 2 | Gali Report has only run on replay; never live on Treg for a real shop | STREET-01 | The live demo depends on it |
| 3 | Voice never tested with a human on a real mic (word-error rate unknown) | VOICE-02 | The opening voice note could misfire on stage |
| 4 | Renders past 200 s of optional media fall back to stills | `docs/architecture/render.md` | A long reel can come out half stills |
| 5 | WhatsApp is only click-to-chat; no inbound voice notes | WA-01 | §4's entry point isn't real yet |
| 6 | Voyager adapter untested with a real key | PR #140 | Don't switch providers without the smoke test |
| 7 | Supabase Auth and the "user A can't read user B" test are not done | DB-02 | Matters once real shops sign in |
| 8 | `plan.md` §6 still says Treg has had no live call; §1 is correct | PR #141 | Confuses agents reading the plan |
| 9 | Real AI sales calls to businesses need TRAI registration | finale plan | Keep calls simulated plus one call to a team phone |
| 10 | Owners can't upload their own clips or photos for a reel (only a research screenshot) | storyboard/render | Reels depend on AI video |
| 11 | No opt-in record or send-on-behalf path; no review-ask loop | new | The new WhatsApp decisions can't run yet |

---

## 7a. The backbone line and the demo story (6 Dec, afternoon)

**Everyone helps the kirana count money. Scout helps it make money.** Udhaar ledgers and billing apps count money (and other teams in our theme built them). Scout brings orders: it answers customers on WhatsApp when the owner can't, tells the owner what people asked for, and sends one polite message the owner approves by voice.

- Personas, journeys and the three-phone demo are in [research/2026-12-06-personas-and-journeys.md](research/2026-12-06-personas-and-journeys.md).
- **Customer side matters too [fact, YouTube comments]:** viewers blame rude service, overpricing and no returns, not only discounts. So every Scout message is polite, shows the price and states the return rule.
- **The sharpest number:** in a 60-firm study, 70% of micro firms had a Google profile but only 3.3% got customers from Google; the barrier is time (42%) and know-how (30%), not budget (5%).
- **Update (6 Dec, evening):** the spine below needs WhatsApp inbound, which is dropped for the finale. The shorter spine: ask by voice → Gali Report → this week's move → the reel with the customers' own words → the share menu → it shows on the Scout feed under the shop's page.
- **Demo spine (3 min, longer version):** 11 pm customer voice note answered in seconds → owner hears "5 people asked for paneer" and says "haan" → regular orders from the message → owner's own clip becomes a Status post → review in the customer's own words → "Is hafte ki kamai" card. Every number labelled real or demo.

## 7b. Deep research, 7 Dec: the thesis, why now, root causes

Full evidence: [research/2026-12-07-deep-research.md](research/2026-12-07-deep-research.md).

- **Thesis:** the kirana loses because it **can't be reached and can't be heard**, not because it's worse. Scout gives it a voice on its customers' phones: it answers every message, tells the owner who asked for what, sends one honest message on "haan", and counts the orders that come back.
- **Why now [fact]:**
  - Quick-commerce discounts have settled around 15% (Jefferies, Sep 2026), and Zepto's free-delivery minimum doubled to ₹199.
  - FMCG brands now earn about the same on quick commerce as in kiranas (Parle, AWL, Nov 2026).
  - Diwali 2026: only 22% of quick-commerce users cared most about speed; 71% wanted value, 65% quality.
  - *Against:* traditional-trade value still fell 4.2% in Apr–Jun 2026 (NielsenIQ).
- **Root causes:**
  - **(A)** no availability outside the owner's attention;
  - **(B)** an information gap, not a price gap (staples are often cheaper at the kirana, but nobody knows);
  - **(C)** decision cost, not tool cost;
  - **(D)** the relationship has no channel between visits;
  - **(E)** any failure in front of customers kills adoption.
- **The strategy doc's 8 sources are confirmed**, with two corrections:
  - The Flourish sample's owners were 83% under 40, so add the son or nephew at the counter as a persona.
  - The "Ipsos" partner on the India SME Forum survey isn't in any coverage we found, so cite the survey alone.
- **The government-backed WEF/BCG X playbook** names WhatsApp order bots, AI posts and local-language voice as the right uses for micro firms. It never mentions kiranas. That gap is ours.

## 7c. The field and the direction (7 Dec, night)

Full write-up: [research/2026-12-07-codebase-competition-direction.md](research/2026-12-07-codebase-competition-direction.md).

- **The field.**
  - About 1,000 teams reach the 13 Dec finale (30,000+ took part); 15 teams share ₹30 lakh.
  - The organisers' own small-business example is "voice bookkeeping for shopkeepers".
  - In 198 Round 2 repos we found 78 small-business entries, at least 33 of them ledgers, khata or billing tools (about 20 called "DukaanVoice"). None we found brings the shop's customers back.
- **The threat.** Meta's free WhatsApp Business AI and Business Agent answer customers 24/7 in Indian languages. Answering is commodity; **deciding and sending for the owner, and proving orders, is not.**
- **Why Dukaan and JioMart didn't stick:** a storefront link brings nobody new, and putting a platform's brand between the shop and its customers erodes the very trust that's the shop's edge. Scout keeps the shop's own number and voice.
- **Deeper causes:**
  - MRP comes from an 8–12% retail margin, so price-truth messages cover staples only.
  - The money is share of wallet from existing customers.
  - Brands pay over ₹1,000 CPM on quick commerce, so offers sent through a kirana's own WhatsApp list are a later business model.
  - The Wispr CEO's "social cost" of writing means a polite, correct message in the customer's language is part of the product.
- **Demo:** owner speaks the day's stock → Scout picks who asked or is overdue → "haan" → a real customer phone gets a polite message and replies "do kilo bhej dena" → order card → evening total. Labelled demo until a real shop opts in.
- **[open]** Is the finale a fresh 24-hour build? Ask on Discord.

## 8. What to pick up now, in order

Everything here must be demoable by **Thu 11 Dec** (freeze). IDs go in `plan.md` §8.

0. **Voice-first entry and price proof (ENTRY-01, PRICE-01; merged):** one conversational question at a time, confirm the resolved shop, use the existing consented Bolna interview, then show one owner-verified offer with WhatsApp hand-off. See [voice-first finale slice](product/voice-first-finale.md). Do not claim live delivery or savings until verified.
0a. **MEAS-01:** one approved offer → channel-specific response code → manual inquiry → actual fulfilled order → transparent revenue allocation. No auto-send, server persistence or causal attribution yet. See [measurement](architecture/measurement.md).
0b. **GEO-01:** exact category and local peer sample, transparent review median/index, avoid inferred ad costs. Dynamic customer catchment waits for observed demand. See [local benchmark](architecture/local-benchmark.md).
1. **Close the loop** (bug 1): Gali Report → weekly move → reel (with `fromMove`) → share. MOVE-02 (app wired, in review), STREET-03, WA-01.
2. **Run it live on one real, consenting shop** (bug 2) and write down every timing and cost by hand. This is our "real user" proof.
3. **Share menu** on a finished reel (SHARE-01): WhatsApp, X, Telegram, Facebook, LinkedIn, email, copy link, the phone's own share sheet.
4. **Scout feed** (FEED-01 to FEED-03): every business has a public page (logo and name; the handle is its ID) and anyone can scroll through the published reels.
5. **Real-mic voice test** (VOICE-02) with 20 Hinglish utterances; fix the top misparses.
6. **Owner dictation through Wispr Flow** (FLOW-01, new): warm up when the app opens; shop items and customer names in `dictionary_context`; the open WhatsApp thread in `conversation`; falls back to Sarvam and then the browser. Only if a Flow API key arrives by 9 Dec.
7. **Price card** (PRICE-01, new): owner says 3 prices by voice → a WhatsApp card for opted-in regulars, with "price checked today" and credit and exchange lines. Demoable in under 20 seconds. **Open question:** its send path was WhatsApp, and WA-02 is dropped for the finale; decide how the card reaches regulars (a share link from the share menu would do).
8. Voyager A/B (PR #140) and interviews (§9) run alongside.
8a. **Kirana core, if Charan and Harsh agree** (KIRANA-01, ORD-01, new — note that ORD-01 depends on a customer messaging path after WA-02's drop):
    - a `kirana` vertical;
    - the "aaj kya aaya" voice list;
    - customer cards with opt-in;
    - "who asked / who is overdue" picks;
    - an order card from a reply to Scout's message;
    - the evening total, labelled.

    This supersedes the reel-first ending of item 1 for the kirana demo.

**Dropped for the finale (6 Dec):** WhatsApp on Meta's test number (WA-02), owner's own clips (OWN-01), the review ask (REV-01), the timings panel and stills-first delivery, and the "On you" list (LOOP-01, which needed WhatsApp).

**Frozen unless demoable:** the website draft (V2-SITE-01), Scout's own lead search, more B2B calling, the Rive skater, the browser extension, a news/policy feed, Coexistence on a real number, Google Trends.

---

## 9. Interviews

**Who:** 5+ owners before 11 Dec, at least 3 from discovery shops (bakery, sweets, boutique, salon) and 2 kiranas. Consent first; no recordings in Git.

**Ask (in their language):**

1. How do new customers find you? How do old customers order?
2. What did you post or send last week? Who made it? How long did it take?
3. Show me your WhatsApp Business: broadcasts, Status, catalogue. What gets replies?
4. Have Blinkit, Zepto or Instamart changed which customers come in, and when?
5. If someone told you "promote this item this week because your customers keep praising it", would you believe them? What would make you believe them?
6. Would you send a voice note to a business number to get a post made? Try it now (with our test number).
7. What do you pay today for marketing (person, agency, boosts)? What would you pay per month?
8. What would make you stop using a tool like this?
9. If Scout messaged your customers from your number after you said "haan", would you be comfortable? Which messages never?
10. Do you ask customers for Google reviews today? How?

**Mine before the interviews:** YouTube interviews with kirana and bakery owners about quick commerce and WhatsApp orders (Hindi and regional channels), and the CHI 2025 WhatsApp sellers paper. **[open]** Nobody has collected these yet.

---

## 10. Open questions for the team

- **Need from Charan or Harsh:** log in to the hackathon dashboard and paste the Round 2 problem statement and the finale judging criteria into §1 (Claude can't sign in for you).
- "Ombrics reports": we couldn't identify this source. Did you mean Redseer, Bain, Kantar, or another firm? We used Redseer, NielsenIQ, Grant Thornton, JP Morgan and Elara figures as reported in the press.
- Which real shop is the demo shop, and has it agreed?
- Is the finale offline (stage, projector, Wi-Fi)? This decides how live the demo can be.
- What exactly does the finale brief ask for? Copy it into §1 when it arrives.
- Do we apply for the WhatsApp Cloud API under Scout's name now? Who owns the Meta business account?
- Budget: the owner offered $20–30 more. The best uses so far are a Bolna India number ($5/month) and Treg credit for live street runs.

---

## 11. Sources

Voice interaction
- [Medhi et al., Designing Mobile Interfaces for Novice and Low-Literacy Users (2011)](https://www.microsoft.com/en-us/research/publication/designing-mobile-interfaces-for-novice-and-low-literacy-users/) and [Patel et al., Avaaj Otalo (CHI 2010)](https://hci.stanford.edu/publications/paper.php?id=144). **[inference]** Pair speech with tappable choices. Different domains; neither study validates a Scout speaker or script.

Business photos
- [Google Places Photos](https://developers.google.com/maps/documentation/places/web-service/place-photos) · [Maps Platform Terms](https://cloud.google.com/maps-platform/terms) · [Gemini image references](https://aistudio.google.com/docs/image-generation#use-14-images)

Market and behaviour
- [Clickpost, Kirana vs quick commerce 2026](https://www.clickpost.ai/blog/kirana-vs-quick-commerce-india) (Redseer 91%, NielsenIQ 82% and −4.2%, closure claims)
- [IndustryWired, Quick commerce and local shops](https://industrywired.com/business/quick-commerce-india-how-it-is-changing-retail-and-local-shops-12856769) (Grant Thornton 51%, Datum 46%)
- [Tribune/ANI, quick commerce in 477 cities (CLSA)](https://www.tribuneindia.com/news/business/quick-commerce-expands-to-477-cities-as-players-target-smaller-untapped-markets-clsa/); [Apparel Resources, a third of dark stores in tier-2](https://apparelresources.com/business-news/sourcing/indias-q-commerce-dark-stores-push-smaller-cities-network-set-triple-2030/)
- [Outlook Business, kiranas take orders on WhatsApp](https://www.outlookbusiness.com/corporate/kiranas-embrace-tech-to-counter-quick-commerce-threat)
- X: [Janhavi Jain thread on what quick commerce changed](https://x.com/janwhyy/status/2044668601802818009) (anecdotal, cites Bernstein and NuvoRetail); [egg prices post](https://x.com/GuruShareMarket/status/2052268301397774659); [Dharmesh Ba on a Tiruppur shop's economics](https://x.com/dharmeshba/status/1998626312748150851) (not fully read)
- [YourStory, MSME digital adoption](https://yourstory.com/2025/05/digital-transformation-msme-adoption-india-2025) (13% digital marketing); [ISF survey via Media Infoline](https://www.mediainfoline.com/brand/overregulation-of-data-and-digital-tools-risks-undermining-msme-success-in-india-reveals-india-sme-forum-survey) (60% use WhatsApp Business)
- [Entrepreneur India, 97% of MSMEs on WhatsApp](https://entrepreneur.com/en-in/news-and-trends/whatsapp-and-whatsapp-business-dominate-msme-landscape-with/476232); [70% prefer WhatsApp to send grocery lists](https://sathee.iitk.ac.in/gk/current-affair/07-01-2024/technology/whatsapp-targets-small-businesses-for-its-next-growth-phase-in-india); [TechCrunch, 7 billion voice notes a day](https://techcrunch.com/2022/03/30/people-are-sending-7-billion-voice-messages-on-whatsapp-every-day)
- [zplatform, AI marketing on Reddit](https://zplatform.ai/guides/ai-marketing-reddit/) (skepticism draws about 3x the upvotes)

WhatsApp
- [Meta, WhatsApp Business Platform pricing](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing); [TelecomTalk, Oct 2026 India rates](https://telecomtalk.info/whatsappbusiness-price-reveal-telegram-arattai-may-benefit/1012403/); [DEV, Business app 256-contact broadcasts](https://dev.to/buildbyravirai/whatsapp-business-api-for-indian-businesses-in-2026-setup-pricing-and-the-mistakes-everyone-makes-12n0)
- [Meta, Business AI on WhatsApp for small businesses in India](https://about.fb.com/news/2026/05/introducing-business-ai-on-whatsapp-for-small-businesses-in-india/)

Competitors
- [Scalio about](https://studio.scalio.app/about), [pricing](https://scalio.app/pricing/), [Play Store](https://play.google.com/store/apps/details?id=com.scalioai.app), [Tracxn](https://tracxn.com/d/companies/scalio/__-roDcpTBFKZA4OV7NewpSTF83HSJVTrd1diEfY1izks)
- [Conqer AI](https://indiacsr.in/conqer-ai-marketing-posters-whatsapp-small-business/)

Papers
- ["Business on WhatsApp is tough now", CHI 2025](https://dl.acm.org/doi/10.1145/3706598.3713988); [Situated infrastructuring of WhatsApp for Business in India, CHI EA 2024](https://dl.acm.org/doi/abs/10.1145/3613905.3651034)
- [CTR-Driven Advertising Image Generation with MLLMs, WWW 2025](https://arxiv.org/abs/2502.06823); [Design Your Ad, CVPR 2026](https://openaccess.thecvf.com/content/CVPR2026/papers/Xu_Design_Your_Ad_Personalized_Advertising_Image_and_Text_Generation_with_CVPR_2026_paper.pdf)
- [PreciseCache, ICLR 2026](https://arxiv.org/abs/2603.00976); [DisCa](https://arxiv.org/abs/2602.05449); [FIS-DiT](https://arxiv.org/html/2605.11869); [Efficient video diffusion survey](https://arxiv.org/html/2604.15911v1)

Demos and decks
- [Steve Jobs iPhone 2007, notes](https://echai.ventures/startingup/r/steve-jobs-introduces-the-original-iphone-macworld-2007--r-steve-jobs-introduces-the-original-iphon) and [the golden path behind it](https://www.ibtimes.co.uk/sleight-hand-white-lies-bottle-scotch-how-apple-pulled-off-first-iphone-launch-1600085); [GarageBand 2004 analysis](https://www.freecodecamp.org/news/why-steve-jobs-garageband-reveal-is-the-best-live-product-demo-of-all-time-535c3192e267/)
- [Airbnb, YouTube, Buffer and other real decks](https://www.cirrusinsight.com/blog/startup-pitch-decks)
- [AngelHack demo tips](https://angelhack.com/blog/10-tips-to-help-you-rock-your-next-hackathon-demo/); [JetBrains, notes from the judging table](https://blog.jetbrains.com/ai/2026/06/how-to-win-a-hackathon-notes-from-the-judging-table/)

**6 Dec additions:** all sources for the adoption evidence, owners' news quotes, WhatsApp Coexistence and opt-in rules, review policy, data feeds, finale field and HelloSol are listed inline in the [evidence doc](research/2026-12-06-kirana-whatsapp-evidence.md).

**Research gaps (be honest):** Reddit could not be opened directly from our tools, so Reddit evidence here comes through search results and secondary analyses. X research was cut short when the browser disconnected. No YouTube interviews have been watched yet. The hackathon dashboard (problem statement, criteria) needs a login we don't have, and no public recording of the master class was found.
