# Decisions & incident log

Why things are the way they are — including the failures that shaped them. If you are about
to "clean up" something that looks odd, check here first: most of the oddities are scar
tissue from a real outage.

Newest sections last. Anchors (`#d1`…) are referenced from other docs.

---

## <a id="d1"></a>D1 — Rebuild the pipeline in TypeScript, retire n8n

**Context.** The original pipeline was an n8n workflow: one YouTube video → one post. It
kept a topic history it never actually read, so it repeated itself.

**Decision.** Rebuild as a plain TypeScript job in this repo: ingest many sources → cluster
into stories → **check each story against a real embedding memory** → synthesize tiered
posts. n8n was deactivated once the new pipeline passed shadow runs.

**Why it matters.** Dedup is the core value, not a nicety. `covered` + pgvector is the
mechanism; don't remove it for a "simpler" title-matching approach.

## <a id="d2"></a>D2 — Autonomous publishing with a model gate, not a human queue

**Decision.** A *different* model than the drafter scores every post 0–40 and lists critical
fails. Pass → publish. Fail → the post is written to disk as `draft: true` and never
deleted. A Telegram digest reports each run for spot-checking.

**Thresholds** (`config.ts` → `GATE`): note 27, flagship 30, deep-dive 31.

**Why 31 and not 34.** The grader scores conservatively — the *best* daily notes top out
around 32–33. An early 34 bar meant good pillars queued forever. The real protection is the
**critical-fail list** (fabrication, hidden primary source, thin-summary-dressed-as-analysis,
financial advice), not the numeric score. Tune the fails, not the number.

## <a id="d3"></a>D3 — Automated commits must be authored as Ken Ashe

**Incident.** Nine posts were committed and pushed, and the site never changed.

**Cause.** Vercel **Hobby** does not deploy commits whose author is not a project
collaborator. The pipeline was committing as its own identity, so every build was silently
skipped.

**Rule.** Every automated commit — from the pipeline (`publish.ts`) *and* from any agent
using the API — must set author **and** committer to `Ken Ashe <kenashe@gmail.com>`.

**Symptom to recognise:** "the run succeeded and committed, but the site is stale."

## <a id="d4"></a>D4 — Verify model *account access*, not just that an ID exists

**Incident.** The notes writer was switched to `gpt-5.6-sol`. The ID was real and documented,
but the account lacked access. The next live run returned `model_not_found` for every post:
**0 published**.

**Cause.** Two mistakes: assuming a documented model ID implies entitlement, and skipping
the shadow run for a "trivial" one-line change.

**Rules.** (1) Confirm the account can actually call a model before switching. (2) **Never
skip shadow validation for a model swap** — it is exactly the change that fails silently.

## <a id="d5"></a>D5 — Treat all feed text as hostile to YAML and MDX

**Incident.** A production Vercel build failed and stayed broken. Cause: an arXiv paper
titled `...for Every Dimension $n\geq 4$`.

Two separate bugs, both triggered by that one title:
1. **Frontmatter.** The title went into a double-quoted YAML scalar; `\g` is an invalid YAML
   escape → the content collection failed to parse. The quoting helper escaped `"` but not
   backslashes.
2. **Body.** `$ρ_{\min}=10^{-6}$` — MDX parses `{` as a JavaScript expression → compile
   error.

**Fixes (both in `publish.ts`, both permanent).**
- `q()` escapes backslashes *first*, then quotes.
- `sanitizeMdxBody()` escapes `{`, `}` and `<Word` **outside** fenced/inline code.
- **(added 2026-08-28)** `sanitizeMdxBody()` *normalizes* braces rather than blindly
  prefixing: models sometimes emit LaTeX-escaped `\{` already, and adding another
  backslash produced `\\{` — an escaped backslash plus a RAW brace, which MDX parses as
  an expression. That broke the 2026-08-27 deploy (acorn: "Expecting Unicode escape
  sequence"). Every backslash run before a brace is now collapsed and re-escaped once,
  making the transform idempotent; regression tests pin it.

**Rule.** Ingested titles and model output are untrusted input for YAML and MDX. Never
interpolate them raw. The sandbox cannot run `astro build` (npm is firewalled), so this
class of bug only appears at deploy — hence the unit tests in `pipeline/test/`.

## <a id="d6"></a>D6 — Feed access differs from a datacenter IP

Several feeds work from a laptop and fail from the GitHub Actions runner. Verifying a feed
locally proves nothing; **only a live run does**.

| Feed | Symptom | Resolution |
|---|---|---|
| Reddit `.json` | 403 from cloud IPs, every user-agent | switched to `.rss` |
| r/MachineLearning | 429 when fetched right after r/LocalLLaMA | moved **last** in `sources.yaml` — keep it there |
| YouTube feeds | intermittent 404/500 in bursts | jitter + retry-with-backoff in `ingest.ts` |
| Search Engine Land | 403 from the runner only | dropped; Martech promoted to `primary` in its place |
| Martech | intermittent 429 from the runner (fine 08-07 and 08-10, 429 on 08-08/09) | `rss()` now uses `getTextRetry` (3 tries, 1s/2s backoff), same helper `youtube()` uses |

`getTextRetry` deliberately retries **every** error rather than only 5xx/429: YouTube's
transient failure *is* a 404, so status-based filtering would break that case. The cost is
that a permanently dead feed burns ~3s before being logged and skipped — acceptable, since
dead feeds get removed rather than left in the registry.
| Anthropic, Meta, DNJournal, namepros | dead / 403 | removed |

## <a id="d7"></a>D7 — Only primary sources may anchor a deep-dive

**Incident.** The first two pillar attempts both scored ~20/40 with a *fabrication* critical
fail. The pillar had chosen a breaking security rumour covered almost entirely by YouTube
commentators, and asserted unverifiable model names and incident details as fact.

**What did NOT work.** Tightening the prose prompt. Two rounds of sourcing-discipline
instructions moved the score 20 → 19. The cluster, not the writing, was the problem.

**What worked.** Requiring the pillar to anchor on a story containing a **primary** source.
Score jumped to 33, no critical fails.

**Rejected alternative:** "allow a tier-2 anchor if N sources corroborate." The rumour
cluster had **four** corroborating YouTube channels — that rule would have reinstated the
exact failure. Corroboration among commentators is not a primary source.

**Implementation.** `primary: true` in `sources.yaml` marks trade newsrooms that do original
reporting, even at tier 2. Deliberately a *separate flag* rather than promoting them to
tier 1, because `tier` also feeds `rankScore` (+0.5) and would have pushed domain/crypto
stories into flagship slots. **`primary` affects pillar eligibility only.**

## <a id="d8"></a>D8 — Beachheads need reserved slots, not better keywords

**Observation.** Two of the four beachheads produced nothing. The `[deepdive]` log showed
why: `digital-assets:10(0p)` — stories but zero primaries — and `marketing-ops:0(0p)`.

**Two different root causes.**
- *digital-assets*: every feed was tier 2, so no pillar could ever anchor → fixed by D7's
  `primary` flag.
- *marketing-ops*: **there were no marketing sources at all.** Classification was never the
  bottleneck; you cannot classify what was never ingested. Widening keywords against an
  AI-research corpus would only mislabel AI papers.

**Also.** Even once ingested, marketing stories never win a daily slot: tier 2 + single
source ≈ 0.6–0.75 rank vs. ~1.1+ for an arXiv paper. Hence **reserved slots** (1 domains,
1 crypto, 1 marketing) taken from the notes budget.

**Lesson.** Before tuning a classifier, check the corpus actually contains the thing.

## <a id="d9"></a>D9 — Emit the full entity graph on every page

**Trigger.** A reviewer claimed the site had no Person schema. That was wrong — the homepage
had a complete one — but checking it surfaced a real gap.

**Gap.** `personKenAshe` was imported by two pages. Every blog post and hub referenced
`#ken-ashe` as a bare `@id` with **no `sameAs`**. Google resolves cross-page `@id`s once it
has the homepage; single-page parsers — most LLM scrapers — do not. So ~99% of pages, and
the ones most likely to be an entry point, carried no identity disambiguation.

**Fix.** Every content page emits a self-contained `@graph`: page node + breadcrumbs +
`WebSite` + `Person`. Homepage output verified byte-identical afterwards. ~1 KB per page.

**2026-09-10 addendum.** Lucky Domains now carries three identical copies of the node
(`index.html`, `news/website-relaunch.html`, `founder/ken-ashe/index.html`) and `sameAs`
gained `https://luckydomains.io/founder/ken-ashe/`, a `ProfilePage` whose `mainEntity` is
this node. Both repos were updated in the same pass.

**Constraint.** `personKenAshe` is mirrored on luckydomains.io and must stay byte-identical
across both sites. Adding a `sameAs` profile means updating **both**.

**How the mirror is done (2026-09-08).** The node lives once as TypeScript in
`src/data/schema.ts`. On Lucky Domains it is embedded as pretty-printed JSON inside the
`@graph` of two files in the `kenashe/luckydomains` repo: `index.html` and
`news/website-relaunch.html` (`about.html` carries only a short founder blurb that shares the
`@id`). The check that matters is semantic, not textual: serialize `personKenAshe` and compare
it, key for key, with the Person object parsed from each Lucky Domains page. Procedure: edit
`schema.ts`, push, then replace the Person object in both Lucky Domains files with the
serialized node (JSON-LD only, no visible copy) in the same pass. Lucky Domains deploys from
`main` via GitHub Pages in under a minute; kenashe.ai takes 10 to 20 minutes on Vercel, so
the two sites can briefly disagree after a change. That window is expected.

**Revision log.** The node changed four times on 2026-09-04 through 2026-09-08 as the
"AI application builder" identity settled: jobTitle, description, `mainEntityOfPage`
(/about/), email, NJ/US address, credentials (now CPA, CGMA, PMP, PMI-ACP), `alternateName`
"Kenneth Ashe", and `sameAs` (GitHub, LinkedIn, X, PMI, Investing.com contributor profile,
Sessionize). `@id` stayed `https://kenashe.ai/#ken-ashe`. `sameAs` is for profiles Ken
controls; published works and press coverage never go in it. `founder` is expressed on the
Lucky Domains Organization node, not on the Person (schema.org has no Person.founder).

## <a id="d10"></a>D10 — Name the primary source in every post

**Observation.** The daily gate pass rate sat at 4–5 of 10. Four of five failures on one run
were the *same* critical fail: the post leaned on an arXiv paper but called it "a new study"
instead of naming it, which the gate reads as a thin summary dressed up as analysis.

**Fix.** The shared synthesis prompt now requires naming the primary source by title and
author/lab (plus arXiv ID when the source material provides one, copied verbatim, **never
invented**) and bans vague references.

**Result.** Pass rate went to 7–8 of 10, and every post now carries a real citation — which
also feeds the `citation`/`isBasedOn` structured data.

## <a id="d11"></a>D11 — Schedule the pillar mid-week

The pillar originally ran Sundays and skipped every time. Weekends are the thinnest day for
*new* material (only ~32 unseen items vs ~103 mid-week), so the eligibility bar was never
met. Moved to **Tuesday**. The rotation logic is weekday-independent; only the attempt day
changed.

## <a id="d12"></a>D12 — Log the decision, not just the outcome

Both D8 and D11 were invisible until a one-line log was added showing *why* the pillar
skipped, with per-beachhead counts. The `[deepdive]` and `[select]` lines exist because
silent, plausible-looking behaviour hid two structural bugs for weeks.

**Rule.** When a code path silently chooses or skips, log the inputs to that choice.

## <a id="d14"></a>D14 — First-party claims need a first-party source

**Incident.** The first pillar the fixed rotation produced (marketing-ops, 2026-08-11) scored
23/40 and queued. It described ChatGPT Ads — `ads.openai.com`, a $25/day floor, CPC ranges,
targeting rules — as confirmed fact, sourced mainly to a Martech guide.

**Why this is different from [D7](DECISIONS.md#d7).** D7 was commentary and rumour, fixed by
requiring a primary anchor. Here the anchor was legitimate original trade reporting; the
problem was a *claim class*. A vendor's own pricing, availability and platform mechanics
belong to the vendor — asserting them on third-party authority is unsafe even when the
third party is a real newsroom.

**Fix.** A rule in the shared synthesis prompt (all tiers, not just pillars — notes cover
product launches constantly): cite the company's own announcement for first-party claims;
where specifics are only second-hand, name who reported it and mark them reported rather
than confirmed; never invent a plausible number.

**Why the shared prompt and not the gate.** The gate already treats this as a critical fail —
it is what caught the pillar. The writer simply was not told the standard it would be judged
against. Same shape as [D10](DECISIONS.md#d10), where aligning the prompt with the gate took
the daily pass rate from 4–5/10 to 7–8/10.

## <a id="d15"></a>D15 — Never touch `content.config.ts` (the 45-minute build trap)

**Incident.** Adding a `builds` content collection for three small detail pages made the
Vercel build run to exactly 45 minutes — Hobby's hard build timeout — and fail. Twice: the
second attempt removed the collection but left an explanatory *comment* in
`src/content.config.ts`, and still timed out.

**Cause.** Astro keys its content-layer cache on that config file. Any byte change — even a
comment — invalidates it, forcing a full re-render including re-optimization of every image
(~1,500 at 570+ posts), which no longer fits inside the 45-minute Hobby timeout. Normal daily
builds only pass because they run on a warm cache.

**Rules.**
- Treat `src/content.config.ts` as frozen. Do not add collections, comments, or formatting
  changes to it without accepting a cold build that currently CANNOT complete on Hobby.
- New page types go in as static routes under `src/pages/` (see `src/pages/building/*.astro`,
  whose canonical copy lives in `docs/builds/*.md`).
- A failed build does not save cache, so retrying a cold build just times out again;
  recovery is making the config byte-identical to the last successful build.
- The durable fix is cutting image work out of the build (the 3.3 GB repo problem) or a
  paid Vercel plan; until then this constraint is structural.

## <a id="d16"></a>D16 — Digest images are compressed WebP, never lossless PNG

**Incident (2026-09-16).** The production deploy of that day's pipeline run failed: Vercel
spent 42m19s cloning the repository and about 2 minutes building, and hit the 45-minute
Hobby limit. Deploys of near-identical trees the same day took 11, 33, and 44 minutes.

**Cause.** The tree at `master` was 5.5 GB, 99.7% of it 2,083 `gpt-image-1` PNGs under
`src/assets/blog/` (1536×1024, average 2.63 MB, ~25 added per run, ~2 GB per month). Vercel
clones with `--depth=10`, so history is irrelevant; the current tree is the whole payload,
and PNG bytes neither compress nor delta in a pack. Whether a clone finishes inside the
window depended only on GitHub-to-Vercel throughput that hour. Visitors never receive the
PNG: Astro serves 20-450 KB WebP derivatives from it.

**Decision.**
- `images.ts` requests `output_format: 'webp'`, `output_compression: 80` (constants in
  `image-output.ts`) and writes `hero.webp` / `inline-N.webp`. The content schema's `image()`
  accepts WebP, and the MDX path is derived from the file name, so `src/content.config.ts`
  stays untouched (D15).
- `assertImageBudget` runs before the pipeline commits: over 15 MB of new images in a day,
  or any single image over 1.5 MB, fails the run with a message pointing at the request
  body. A failed run is visible; a silent regression to PNG is how the repo got here.
- Existing PNGs are re-encoded to WebP in batches of ~100 posts per commit, one batch per
  successful deploy, so Astro re-optimizes ~250 images at a time instead of all 2,083 (the
  D15 trap). History keeps the PNG blobs; no rewrite. The full audit is in the operator's
  thread notes (2026-09-16).
- Not chosen: moving images to Blob/R2/LFS. It requires a schema change (D15 cold build) and
  LFS objects still download during the Vercel build.

**Completion record (2026-09-18).** Phase B finished across batches 1 to 9 (PRs #68 to #76),
each assembled with `docs/migrations/tooling/prepare_batch.sh` and verified on production
before the next began.
- 837 migration posts; 2,083 PNGs converted to WebP (quality 80, dimensions unchanged).
- Original PNG bytes 5,479,873,161; replacement WebP bytes 274,953,648; net current-source-tree
  reduction 5,204,919,513 bytes (95.0%).
- 0 PNG files remain under `src/assets/blog/`.
- 1,043 migration redirects created (308, exact paths) and verified live; `vercel.json` holds
  1,091 rules of the 2,048 limit.
- Git history was intentionally not rewritten; the PNG blobs remain in history.
- Reader-facing delivery already used WebP derivatives, so the principal benefit is source-tree
  and deployment-payload reduction (Vercel's depth-10 clone), not page weight.
- The 20 Phase A posts born as WebP were not modified.
- Inline MDX image `sizes` remains a separate future optimization (now D17).

## <a id="d17"></a>D17 — Inline Digest images get srcset/sizes through the renderer, not global config

**Finding (2026-09-18).** Every inline Markdown image in a Digest post shipped as one 1536px
WebP with no `srcset` and no `sizes`, for a slot that renders at ~327px on a 390px viewport
and ~582-592px on anything wider. Heroes, `/blog/` cards, Writing thumbnails, and
`EssayFigure` were already responsive because they call `<Image>` with explicit `widths` and
`sizes`. The cause was not a missing `sizes` attribute: `@astrojs/mdx` renders Markdown
images through Astro's `<Image>` with no `widths`, which emits a single candidate.

**Rejected: global `image.layout: 'constrained'` + `responsiveStyles`** (experiment branch
`experiment/global-responsive-images`, PR #77, closed unmerged). Measured on the same commit:
- Vercel deploy 17m13s wall (under the 45-minute limit, over our comfort line for a config
  change that re-optimizes every image).
- Transforms 4,362 to 9,816; `dist/_astro` image bytes 456 MB to 641 MB (+41%); each inline
  image gained six variants (640/750/828/1080/1280/1536).
- Astro derived `sizes="(min-width: 1536px) 1536px, 100vw"` from the intrinsic width, so
  Chromium at DPR 2 on any viewport of 768px or wider still selected the 1536px file (zero
  saving for most laptops); DPR 1 desktops got 1280w for a 592px slot.
- Blast radius: every existing `<Image>` gained `data-astro-image` attributes, `object-fit:
  cover`, and a rehashed URL for every transform variant (749 of 1,490 pages changed).

**Decision.** `src/pages/blog/[...slug].astro` passes `components={{ img: InlineFigure }}` to
`<Content />`. `src/components/InlineFigure.astro` renders `<Image widths={[480, 768, 1200,
1536]} sizes="(min-width: 690px) 592px, calc(100vw - 48px)">` with lazy loading, async
decoding, and no `layout`/`fit`, so the element stays a plain `<img>` sized by `.prose img`.
Article files, image assets, global image config, and every other `<Image>` call are
untouched. Inline transform-variant URLs change (they are referenced only inside their
article HTML and are not redirected, consistent with the Phase B policy for variants).

**Completion record (2026-09-19).** Shipped in PR #78, merge commit b96165b; Vercel production
deploy 4m54s (the rejected global config took 17m13s on the same day).
- Contrary to the sentence above, no existing inline URL changed: the fallback `src` and the
  1536px transform kept their hashes (0 of 1,067 current inline URLs), so only the 480/768/1200
  variants were new (+3,295 transforms, +96 MB of build output vs +185 MB for the global config).
- Verified on production in Chromium: 390px selects 480w at DPR 1 and 768w at DPR 2; the
  592px column selects 768w at DPR 1 and 1200w at DPR 2. Ten sample inline images went from
  1,485 KB to 113 / 316 / 316 / 663 KB respectively. Heroes, `/blog/` cards, Writing
  thumbnails, `EssayFigure`, og:image, schema images, and all 1,043 Phase B redirects unchanged.

## <a id="d18"></a>D18 — New Digest artwork is stored at 1200×800, not the API's 1536×1024

**Context (2026-09-19).** The 1536×1024 source size was never a design choice: it was the
only landscape size the now-deprecated `gpt-image-1` offered (`1024x1024`, `1536x1024`,
`1024x1536`), and `images.ts` wrote the API response to disk unchanged. No template ever
serves more than 1200px: the hero asks for `widths=[480, 768, 1200, 1600]` and Astro drops
1600 rather than upscale; `InlineFigure` (D17) asks for up to 1536 but the browser selects
1200w at most on the 592px column; cards top out at 1000. The pixels above 1200 cost source
bytes and build-time transforms and were never delivered.

**Decision.** For new posts only, `image-output.ts` asks **`gpt-image-2`** (arbitrary output
sizes) for exactly **`1200x800`, `quality: low`, `output_format: webp`,
`output_compression: 80`**, and `images.ts` writes the response as-is to the existing
`hero.webp` / `inline-N.webp` path. `quality` is pinned to `low` deliberately: the request had
omitted it and the API resolved the default to `low` in the 2026-09-19 three-image pilot
(editorial hero, chain-vs-tree diagram, stopwatch-vs-documents concept; all 1200×800 WebP,
160-174 KB, 14-17 s, 131-285 output image tokens), those images passed visual review against
the site's series look, and pinning it keeps per-image cost and latency predictable instead of
tracking whatever the API's default becomes. Raising it is a reviewed one-line change plus a
re-pilot.
There is no resize or re-encode in the normal path and no intermediate file. Before the
write, `validateGeneratedImage` (`sharp` metadata, now an explicit pipeline dependency)
requires the bytes to decode as WebP at exactly 1200×800 and **fails closed** otherwise: the
story is recorded as an error and not published, rather than an off-standard response being
silently normalized into place. File names, MDX paths, the content schema, and every template
are unchanged.

**Guard.** `assertImageBudget` (run before the pipeline commits) also runs
`checkImageAssets` over every new file under `src/assets/blog/`. Always enforced: WebP by
extension and by content, readable dimensions, width ≤ 1200px, and D16's byte budget.
Enforced unless the path is listed in `IMAGE_ASSET_EXEMPTIONS` (`image-output.ts`, path →
one-line reason): exactly 1200×800. An exemption can therefore admit a genuinely
non-standard shape (a tall flowchart) but never a PNG/JPEG, never anything wider than 1200px,
and never an over-budget file. Adding one is a reviewed code change; there is no
environment-variable bypass.

**Completion record (2026-09-20).** Shipped in PR #80 (merge b96165b → 12cdeb0; quality pinned in a906d3d). First live run after the merge: Content Pipeline run 35454546019 on 2026-09-19 (16:18–16:38 UTC, head 75faa50) published 9 posts and 1 draft with 25 new images. Log: `[images] 25 new image(s), 2.7 MB total, within budget` and `[images] 25 new image(s) are 1200x800 webp`; `errors: []`. All 25 files verified on `master` as WebP 1200×800, 54,174–292,912 bytes; 0 PNG/JPEG and 0 1536-wide assets under `src/assets/blog/`. Production deploy of the pipeline commit (367580d) completed in about 2 minutes. Rendered: hero srcset 480/768/1200w, inline srcset 480/768/1200w with the D17 `sizes`, `width="1200" height="800"`, og:image 1200×800; Chromium selected 480w (390px, 1×), 768w (390px 2× inline; 592px column 1×) and 1200w (2× column), never a candidate smaller than the device pixels needed. Older 1536×1024 posts, the 1,043 Phase B redirects, and the spot pages were unchanged.

**Not changed.** The 2,083 migrated images and the Phase A posts stay at 1536×1024; nothing
resizes or recompresses existing assets, and D16's redirects and records are untouched.
Expected effect per new image: fewer source bytes (pixel count 0.96 MP vs 1.57 MP, −39%
before any codec difference) and one fewer transform for inline images (the 1536 candidate
is not generated for a 1200px source). `MODELS.image` in `config.ts` remains dead config
(ARCHITECTURE "Known wart"); `images.ts` calls `IMAGE_MODEL` directly.

## <a id="d13"></a>D13 — Skipped: FAQPage schema

Considered for LLM answer-extraction, rejected. Google restricted FAQ rich results to
government/health sites in 2023, so there is no search upside, and mismatched markup risks
a structured-data manual action. The question-shaped `##` headings already give LLMs clean
Q&A structure in the HTML. Do not add it without a new reason.

## <a id="d19"></a>D19 — The Digest speaks in the first person, including the Lucky Domains disclosure

**Decision (2026-10-03).** Digest posts are written in Ken Ashe's voice ("I", "my"), so the
publisher may never be referred to in the third person inside a post body. The Lucky Domains
disclosure sentence (ARCHITECTURE "Lucky Domains links") is "I run Lucky Domains, which ...",
not "Ashe runs Lucky Domains, which ...".

**Why.** An audit on 2026-10-03 found 64 published posts mixing voices: 45 ended with a
back-filled "Related: Ashe runs the SEO practice at Lucky Domains ..." trailer (plus 14
"Related on this site: Ashe ran into ..." variants), and from 2026-09-13 the synthesis prompt
itself gave the model a third-person example for the disclosure, which produced sentences
like "Ashe runs Lucky Domains, which works on SEO ... and this is where I see the real shift."
It reads as a template artifact.

**What changed.** All 64 bodies were rewritten to the first person in one pass with the same
function the pipeline now runs (`pipeline/src/voice.ts`, `enforcePublisherVoice`); frontmatter,
links and everything else untouched. The prompt's example and the voice rules were corrected,
and `run.ts` now applies the guard after the Lucky Domains link guardrail and drafts any post
that still names the publisher in the third person (a critical fail). A quoted phrase such as
"reads like Ken wrote it" is not a publisher reference and is left alone.

**Not changed.** Essays, Building pages and the Newsroom are hand-written and may use either
voice; this decision covers the automated Digest only.

## <a id="d20"></a>D20 — Digest images move to GPT-Image-2.6 Sunburst, with `gpt-image-2` as a fallback

**Context (2026-11-11).** OpenAI deprecated `gpt-image-2`; access shuts off on 2027-02-10.
Without a change, every image request after that date fails, `images.ts` logs a warning and
drops the images, and the Digest keeps publishing without artwork. OpenAI's successors are
GPT-Image-2.6 Sunburst (quality-first) and Flare (speed-first). Both list the same API token
rates ($5/M text input, $8/M image input, $30/M image output), so price does not decide it,
and latency does not matter for a once-a-day batch.

**Decision.** `IMAGE_MODEL` is **`gpt-image-2.6-sunburst`**. The request is otherwise unchanged
(D18: `1200x800`, `quality: low`, `webp`, compression 80), and `validateGeneratedImage` still
requires exactly 1200×800 WebP. Sunburst could not be piloted first (agents have no OpenAI key
and no Actions scope), so `generateWithFallback` tries `IMAGE_MODELS` in order, Sunburst then
`gpt-image-2`, and takes the first response that validates. An HTTP error or an off-standard
response from Sunburst moves on to the fallback and logs
`[images] gpt-image-2.6-sunburst failed; used fallback gpt-image-2`; nothing is resized into
place. Fail-closed is preserved: if any model returned bytes and none validated, the last
validation error is thrown and the story is recorded as an error. If every model errors, there
is no image, as before.

**Removal.** Once the run logs show Sunburst images passing (`[images] N new image(s) are
1200x800 webp` with no fallback line), delete `gpt-image-2` from `IMAGE_FALLBACK_MODELS`. Do
it no later than 2027-02-10; after that the fallback request only fails and is skipped.
If Sunburst keeps falling back, check its response size/format before raising `quality` or
changing the stored standard.

**Not changed.** Prompts, art direction, file names, the size budget (D16), existing images,
and the dead `MODELS.image` config. The public Building page stack for the autonomous blog now
names the image model correctly (it still said `gpt-image-1`).

## <a id="d21"></a>D21 — The creator-site redesign changes the frame, not the addresses or the Digest

**Context (2026-11-29).** After five design rounds Ken approved a personality-led creator site:
his name as the identity, navigation Projects / Videos / Writing / About, a graphite introduction
with a mint accent, light reading surfaces. Search visibility had recently fallen, so the
migration had to be provably neutral for everything already indexed.

**Decision.**
- No address moves. `/building/` keeps its path and is only *labelled* Projects. No redirect was
  added or removed; `vercel.json` is byte-identical.
- The Digest is untouched: articles, tag pages, topic hubs, their titles, descriptions,
  canonicals, robots directives, structured data and sitemap membership are identical before and
  after (compared page by page; record in `docs/redesign-2026-11.md`). Publishing stays paused.
- Digest, Digest topics and Newsroom move from the header to the footer, which is on every page,
  so each keeps a sitewide link and its click depth from the homepage. The homepage no longer
  lists the three latest Digest articles (they go from depth 1 to depth 2).
- The palette changed by re-pointing the existing design tokens, so existing page bodies were
  re-themed without being rewritten. Project and essay bodies, headings and structured data stay
  with their pages.
- Identity (`personKenAshe`, `SITE_TITLE`, `SITE_DESCRIPTION`) is deliberately unchanged: it is
  mirrored on other sites (D9) and will change in one coordinated pass.
- `src/content.config.ts` and `astro.config.mjs` are untouched (D15).

**Rollback.** Revert the merge commit (one PR), or use Vercel's Instant Rollback to the previous
production deployment while deciding. An Instant Rollback switches off automatic assignment of the
production domain; promote a deployment afterwards to restore it (`docs/redesign-2026-11.md`,
"Rollback"). Nothing in the redesign migrates data.

## <a id="d22"></a>D22 — Videos come from a committed archive, synced by a keyless script

**Context (2026-11-29).** Ken publishes long videos and frequent Shorts and wants them on the
site with no manual step, including renames, new thumbnails, deletions and privatised videos.

**Decision.**
- `scripts/sync-videos.mjs` maintains `src/data/videos.json` and `src/assets/videos/`; the site
  builds from those files and never calls YouTube. A sync outage cannot break or empty the site.
- Keyless by default (channel feed + YouTube's own full-length and Shorts playlist feeds + oEmbed
  for availability). An API key is optional and only widens coverage. No paid service.
- Removal needs two separate confirmations and is refused when implausibly many videos vanish at
  once (D12: log the inputs to silent decisions). Removed records are marked, not erased.
- The workflow commits as Ken Ashe (D3) and only when something changed, so there is no rebuild
  every 30 minutes. Failures surface as a red run and one `video-sync` issue.
- Thumbnails are stored as YouTube serves them (JPEG, ~100–250 KB each, about 3 MB for 16
  videos); astro:assets makes the served sizes. This adds a few transforms per new video and does
  not touch the content-layer cache (D15).

**Added 2026-11-30, before launch (Ken's review).**
- **Exclusion list.** `src/data/video-exclusions.json` names public videos Ken keeps off the site.
  The site model enforces it at build time and the sync honours it on every run (never adds a
  listed video; marks an archived one `excluded`), so no sync can restore an excluded video.
- **Unclear availability keeps the video.** oEmbed's 401/403 means "private" or "public with
  embedding off". That answer alone never removes anything: the sync asks the video's own page,
  and if that does not answer clearly either, the video stays and the run finishes as `attention`.
  Since 2026-11-30 the same holds after oEmbed's 404/400: a bot check, sign-in wall or unreadable
  page keeps the video. Only the video's own page saying "private" or "unavailable" counts.
- **Off until switched on.** The workflow runs only when `VIDEO_SYNC_ENABLED` is exactly `true`,
  so the website launch and the automation are separate steps. Roll back = switch it off first.
- **Least privilege.** The workflow's own `permissions:` block (`contents: write`,
  `issues: write`) is all it needs; the repository default stays read-only.

**Not chosen.** Fetching at build time (a YouTube hiccup would fail or empty a deploy); a
client-side embed of the channel (nothing for crawlers, requests to YouTube on every visit); the
Data API as a requirement (a credential to rotate for no gain at this channel size).

## <a id="d23"></a>D23 — Writing is one dated list; project cards are text-only

**Context (2026-11-30).** Ken's review of the redesign preview found the homepage's "recent
writing" was not his three most recent pieces, his new Forbes article had nowhere to go, and
project cards were borrowing YouTube thumbnails now that Videos is its own section.

**Decision.**
- **One writing list, ordered by original publication date.** `src/data/writing.ts` holds `essays`
  and `externalArticles`. `site-model.ts` merges them and sorts by `published`; record order in the
  file means nothing, and an "Updated …" label never moves a piece. The homepage shows the first
  three of the same list `/writing/` shows. The homepage's no-repeat rule no longer applies to
  writing: it was hiding the newest essays whenever their video was shown higher up.
- **Articles published elsewhere are records, not markup.** One record feeds the homepage, the
  Writing page (labelled "Published in …", linking out), the Newsroom's Bylines list and its
  structured data. `versionOf` keeps a republished copy of an on-site essay to the Newsroom only.
  Quoted expert-panel contributions stay a separate Newsroom list: they are not bylines.
- **Forbes is described as membership and contribution.** "Forbes Business Council member and
  contributor"; never coverage. The Forbes.com author page was verified and added to
  `personKenAshe.sameAs` (the only change to that record; mirror it on luckydomains.io, D9).
- **Project cards are text-only, everywhere** (Ken's final correction): the homepage, `/building/`
  and "Smaller builds" use one card with no picture, whatever the record has. The listing is
  consistent; project pages carry the visuals. Existing image assets and `image` fields stay.
- **A project's picture is the `image` in its record or nothing.** The related video stays related
  (`video`), and ordinary project pages show it as one compact link (`RelatedVideo.astro`) to its
  entry on `/videos/`. Pages keep a player only where the video is the project (Returning Your
  Things) or the project's own output (AI explainer producer). A page that no longer shows a
  video no longer carries `VideoObject` structured data for it.
- **The hero name is sized from its column** (container units) on desktop, so it cannot reach the
  portrait at any window width or zoom.

**Not chosen.** A separate homepage list for writing (one more thing to maintain); moving essays
into a content collection (touches `src/content.config.ts`, D15); hiding the overflowing name
behind the portrait; decorative placeholders for projects without pictures.

## <a id="d24"></a>D24 — The original look returns; the redesign's features stay

**Context (2026-11-30).** After seeing the creator-site redesign (D21–D23) in production, Ken
preferred the original site's aesthetic: it felt like the site of someone actively building with
technology, while the redesign read as a conventional personal-branding site.

**Decision.** Restore the visual layer of production before the redesign (`8b35b45`) on top of
current production, selectively, not by reverting `40f9a11`:
- Back: the original `global.css` tokens and fonts, `Header.astro` (with its phone menu),
  `Footer.astro`, `BuildCard.astro` receipts, the homepage composition, the Writing and About
  layouts, `// build` and `// writing` marks and the amber `//` before project-page headings.
- Kept: `/videos/` and the sync archive, the shared writing records and recent-writing rule,
  external articles, Forbes, text-only project cards, related-video links, the four-item navigation
  with the Digest and Newsroom in the footer, analytics at the end of the body, and the small-screen
  layout corrections. The approved homepage wording is kept and set in the original style.
- Changed from the original on purpose: labels below 14px are 14px, and tap targets are 44px.
  Ken confirmed both, and chose the plain-English `summary` over the technical `dek` on receipt
  cards and the "next build" link.

Addresses, metadata, structured data, indexing and automation are unchanged (compared page by page
against production). **Rollback:** revert this change's merge commit; the redesign's look returns.
The procedure is in [docs/restoration-2026-12.md](docs/restoration-2026-12.md).

