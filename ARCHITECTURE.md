# Architecture

How kenashe.ai is built and operated. Companion to [PROJECT.md](PROJECT.md) (setup) and
[DECISIONS.md](DECISIONS.md) (why).

---

## System map

```
                    ~36 RSS/API feeds  (DATA_SOURCES.md)
                              │
                    ┌─────────▼──────────┐
   GitHub Actions   │  pipeline/src/     │      Postgres + pgvector
   cron 0 13 * * *  │  run.ts            │◄────►  covered / items / runs
                    └─────────┬──────────┘        (dedup memory)
                              │ commits .mdx + images
                    ┌─────────▼──────────┐
                    │  master branch     │──── Vercel build ────► kenashe.ai
                    └────────────────────┘
```

Two independent halves that meet at the repo: the **pipeline writes files**, the **site
builds files**. There is no runtime API, database call, or server in the published site —
it is fully static.

## The site

Astro 6, Tailwind 4, MDX, statically generated, deployed on Vercel (Hobby). Content is a
file-based Astro content collection at `src/content/blog/`, validated by the Zod schema in
`src/content.config.ts`.

Notable routes:

| Route | Source | Purpose |
|---|---|---|
| `/blog/[...slug]` | `src/pages/blog/[...slug].astro` → `layouts/BlogPost.astro` | posts |
| `/topics/` + `/topics/[slug]` | `src/data/topics.ts` | the four beachhead hubs (see PRODUCT.md) |
| `/building/` | `src/data/builds.ts` (+ `building-cards.ts`) | Projects: one receipt card per project |
| `/videos/` | `src/data/videos.json` | full-length videos and Shorts from the sync archive |
| `/writing/` | `src/data/writing.ts` | essays and articles published elsewhere |
| `/llms.txt`, `/llms-full.txt` | generated | LLM-oriented site summary |
| `/robots.txt` | generated | explicitly AI-crawler-friendly |

### Projects, videos and the homepage

Added by the 2026-11 redesign and unchanged by the restoration of the original look (D24), which
replaced only how the pages are drawn. One record per item, and one module that decides what the
homepage shows:

- `src/data/builds.ts` — projects. `title` (card title), `summary` (plain-English line used on
  every card), optional `link` (write-up), `video` (YouTube id) and `image` (an authentic picture
  in `src/assets/building/`). `unlisted: true` keeps a record off the site. The page heading of a
  write-up is the title line in its own page file, deliberately separate from the card title.
- `src/data/writing.ts` — the writing records: `essays` (on-site, each with optional `video`) and
  `externalArticles` (articles published elsewhere). The homepage, `/writing/` and the Newsroom's
  Bylines all read them and order by `published`, the original publication date.
- `src/data/videos.json` + `src/assets/videos/` — written only by `scripts/sync-videos.mjs`
  ([docs/video-sync.md](docs/video-sync.md)). The build never contacts YouTube.
- `src/data/home.ts` — optional homepage choices: `featured`, `homeProjects`, `hide`, `corrections`.
- `src/lib/site-model.ts` — pure functions: builds the items, relates a project or essay to its
  video, and picks the featured piece, three projects and three videos with no repeats, and the
  three most recently published pieces of writing. Automatic featured piece = newest full-length video ("Latest video"); a pinned piece is
  "Featured …". Choices that cannot be honoured are skipped with a `[site]` build-log message.
- `src/lib/site.ts` feeds it the real records; `src/lib/images.ts` resolves pictures through
  astro:assets. Project cards are `src/components/BuildCard.astro` (the original receipt), writing
  entries `src/components/EssayEntry.astro`, video cards `src/components/site/*`.

Videos play in place only when chosen (`Player.astro` is a plain link to YouTube; the inline
script in `BaseLayout.astro` upgrades it), so list pages make no request to YouTube on load.
Since the restoration of the original look (D24) there is no cross-page picture transition: cards
are text, and the original design had none.

### Writing essays and their images

Essays under `/writing/` are static pages (see AGENTS.md, human/machine split). Their
metadata is `src/data/writing.ts`; each entry may declare one `image` (file in
`src/assets/writing/`, alt, optional caption). Three consumers read that single entry:

- `src/components/EssayFigure.astro` renders it on the page (hero with `priority`, or inline);
- `src/pages/writing/index.astro` derives the 16:9 thumbnail via `coverOf()`;
- the page frontmatter derives the social/schema image via `ogImageOf()` (1200px JPEG).

`src/data/writing-images.ts` is the resolver: declared image if the page source renders
`<EssayFigure>` (else the build fails), otherwise the first `essay-figure` `<img>` on the page,
otherwise `null` with a build warning and a text-only listing. The pure rules live in
`writing-image-rules.ts` with node tests. Derivatives are emitted by astro:assets (sharp) with
explicit dimensions; thumbnails lazy-load, a hero loads eagerly.

### Structured data (load-bearing for the LLM-discoverability goal)

`src/data/schema.ts` holds two canonical nodes — `personKenAshe` and `websiteKenAshe`.

- **Every content page emits a self-contained `@graph`**: page node + `BreadcrumbList` +
  `WebSite` + `Person`. This matters because single-page parsers (most LLM scrapers) do not
  crawl the homepage first to resolve an `@id` reference. See [DECISIONS.md](DECISIONS.md#d9).
- Posts additionally emit `citation` / `isBasedOn` (source provenance, from frontmatter
  `sources`) and `mentions` (entities with Wikidata `sameAs`, from frontmatter `entities`).
- **`personKenAshe` must stay byte-identical everywhere**, including the copy on
  luckydomains.io. Import it; never hand-copy it.

### Analytics & measurement

Two things run on every page from `BaseLayout.astro`, both cookieless:

- **Vercel Web Analytics** (`<Analytics />`, the `@vercel/analytics` package) — visits, page
  views, referrers, countries, devices. Dashboard: project → Analytics.
- **Vercel Speed Insights** (a plain `<script defer src="/_vercel/speed-insights/script.js">`)
  — real-user Core Web Vitals. Dashboard: project → Speed Insights. Loaded as a script rather
  than via `@vercel/speed-insights` deliberately: it is the same endpoint the package injects,
  and it avoids a dependency whose `package-lock.json` entry cannot be regenerated from the
  agent sandbox (npm is firewalled). Switch to the package if you add it with a real install.

Both are disclosed on `/privacy`. Search Console covers Google organic search only; the
**referrers panel in Web Analytics is where AI-assistant traffic shows up** (`chatgpt.com`,
`perplexity.ai`, `claude.ai`, …), which is the payoff metric for the discoverability work.

Search-engine verification meta tags (Google + Bing `msvalidate.01`) also live in
`BaseLayout.astro`. Both are public by design — do not treat them as secrets.

### IndexNow

After a live run publishes, the pipeline pushes the changed URLs to
`api.indexnow.org` so Bing (and Yandex, Naver, Seznam) crawl them in minutes rather than
days. Bing matters disproportionately here: it is what Copilot retrieves from.

- Code: `pipeline/src/indexnow.ts`, called at the end of `run.ts` (live runs only).
- Submitted per run: each new post URL, plus `/blog/` and `/` (both list new posts).
- **It waits for the Vercel deploy first** (`waitUntilLive`, polls one URL for up to ~12 min),
  because submitting straight after the commit would point crawlers at a 404. If the wait
  times out it submits anyway — deploys always land, and IndexNow crawls are "minutes to
  hours", so a slightly-late page beats waiting for an organic crawl.
- Never throws: a failed ping must not fail a run that already published.
- **The key is public, not a secret.** It lives in `indexnow.ts` and must stay identical to
  the file `public/<key>.txt`, which search engines fetch to verify ownership. A unit test
  enforces that (filename, contents, and no stale key files) — rotating the key means
  changing both in one commit.
- Kill switch: `INDEXNOW_ENABLED=0`.

### Measuring whether any of it works

`measurement/` is the falsification loop for everything above: 12 frozen **unbranded** queries
run monthly against a retrieval engine, recording whether kenashe.ai places in the top 25.
Results are committed per month (`measurement/results/<month>.json`) with a trend table in
`measurement/history.md`, so the record lives in git rather than a dashboard.

Run: `cd pipeline && EXA_API_KEY=... npm run visibility` (or copy
`pipeline/ci/llm-visibility.yml` into `.github/workflows/` for the monthly cron). Logic and
tests: `pipeline/src/visibility.ts`, `pipeline/test/visibility.test.ts`.

**Baseline 2026-08: 1 of 12**, best rank 2. Read
[measurement/README.md](measurement/README.md) before changing a query — rewording one
silently destroys the trend, and a test pins the set to prevent it.

### Related posts

`src/data/related.json` is a slug → related-posts map regenerated by the pipeline each run
from the pgvector embeddings (top 5, cosine ≥ 0.4). The site renders it as a Related block
and as `relatedLink` in the Article schema. No API calls at build time.

## The pipeline

Entry point `pipeline/src/run.ts`. One pass, in order:

| # | Stage | File | Notes |
|---|---|---|---|
| 1 | **ingest** | `ingest.ts` | Six connectors: `rss`, `youtube`, `arxiv`, `github_releases`, `hackernews`, `reddit`. De-dupes by source id against the `items` table. Logs `[ingest] <name>: <n> items` per source. |
| 2 | **embed** | `llm.ts` | OpenAI `text-embedding-3-small` (1536-dim). Falls back to a lexical embedder when `OPENAI_API_KEY` is absent, so dev runs work. |
| 3 | **cluster** | `core.ts` | Greedy cosine clustering at `CLUSTER_SIMILARITY` (0.78) → "stories". |
| 4 | **dedup** | `core.ts` | Each story vs. covered memory at `DEDUP_SIMILARITY` (0.82). This is the core fix over the old n8n pipeline, which wrote a topic history it never read. |
| 5 | **rank** | `run.ts` | `rankScore = Σweight + 0.5 if any tier-1 item + 0.15×min(items,5)`. |
| 6 | **select** | `run.ts` | See "Selection" below. Logs `[select] reserved -> ...`. |
| 7 | **synthesize** | `synthesize.ts`, `prompts.ts` | Tier-appropriate model writes MDX. Records `sources` + detected `entities` into frontmatter. |
| 8 | **gate** | `gate.ts` | A *different* model scores the draft 0–40 and lists critical fails. Pass → `draft:false`; fail → `draft:true` (auto-drafted, never deleted). |
| 9 | **images** | `images.ts` | Hero + inline images; art direction rotates per slug. Skipped unless `IMAGES_ENABLED=1`. Output is GPT-Image-2.6 Sunburst (`gpt-image-2.6-sunburst`, falling back to `gpt-image-2`, [D20](DECISIONS.md#d20)) compressed WebP requested at exactly 1200×800 (`image-output.ts`: `size`/`output_format`/`output_compression`), not PNG; `validateGeneratedImage` refuses to write anything else ([D18](DECISIONS.md#d18)). `assertImageBudget` fails the run before commit if a day's images exceed 15 MB ([D16](DECISIONS.md#d16)) or any new asset is not WebP, is wider than 1200px, or (unless listed in `IMAGE_ASSET_EXEMPTIONS`) is not 1200×800. |
| 10 | **publish** | `publish.ts` | Writes MDX, regenerates `related.json`, commits, pushes, pings the Vercel deploy hook. |
| 11 | **digest** | `run.ts` | Telegram summary. A hard failure sends a plain-text error ping. |

### Selection

Daily budget: `DAILY_FLAGSHIPS` (3) + `DAILY_NOTES_MAX` (7) ≈ 10 posts.

Three **reserved slots** are taken off the top, because these beachheads are tier-2 and
single-source and would otherwise never outrank an arXiv paper on merit:

- 1 domains story, 1 crypto story (`DA_DOMAINS` / `DA_CRYPTO` source sets)
- 1 marketing story (`MK_SOURCES`)

Reserved picks come out of the notes budget, so total volume stays flat. Each is still
gated — **a slot is not a publish**. After synthesis they get canonical beachhead tags
(`digital-assets` + `domains`/`crypto`, or `marketing-ops`) so they land in the right hub.

`withCanonicalTags()` additionally maps tag aliases onto canonical hub tags
(e.g. `agentic` → `ai-agents`).

### Lucky Domains links (since 2026-09-12)

Ken Ashe owns Lucky Domains (luckydomains.io), so Digest posts about domain names, website
builds, or SEO may carry one disclosed mention linking to the most specific Lucky Domains
page. Two layers:

1. **Prompt** (`prompts.ts`, "Publisher context"): the model may write ONE natural
   first-person sentence disclosing the relationship ("I run Lucky Domains, which ...";
   never "Ashe runs ...", see D19) and link it to one of five deep
   links: `how-we-buy-domains.html`, `services.html#domains`, `#selling`, `#websites`, `#seo`.
   Never a pitch, never pricing, never on unrelated stories.
2. **Guardrail** (`partner-links.ts`, applied in `run.ts` after tags are final): only those
   five URLs survive (others on luckydomains.io are remapped to the closest allowed page for
   the post's tags), at most one Lucky Domains link per post, and if the post carries none of
   `domains`, `seo`, `ai-search`, `content-strategy`, `website-builds`, `digital-assets` every
   Lucky Domains link is unlinked (prose kept). Bare luckydomains.io URLs are removed.

The 2026-09-12 retroactive pass added one closing "Related:" line to 32 existing posts using
four fixed sentences (buy process, domains, SEO, websites); those are static text in the
posts and are not touched by the guardrail. `contact.html`, `about.html`, and the founder page
are deliberately not link targets from kenashe.ai.

3. **Voice guard** (`voice.ts`, applied right after the link guardrail, D19): the Digest is
   written in Ken's first person, so `enforcePublisherVoice()` rewrites third-person
   publisher references ("Ashe runs", "Ken's take", "Ashe's day job") into the first person
   and collapses a doubled "I run Lucky Domains ... through [Lucky Domains](...)" sentence.
   `thirdPersonPublisherRefs()` then reports anything left; `run.ts` records it as a
   critical fail so the post is drafted, not published. Tests: `test/voice.test.ts`.

### Topics vs tags (tag governance, since 2026-09-09)

**Topics** are the four fixed hubs in `src/data/topics.ts` (`/topics/<slug>/`); each aggregates
a *family* of tags. **Tags** are the reusable vocabulary underneath them, one level more
granular than a Topic but still durable: `coding-agents`, `agent-evaluation`, `model-reliability`,
not a headline or a company-plus-event phrase. Before this rule the model minted tags freely
and 685 posts produced 685 distinct tags (419 used once), each with its own `/blog/tags/` page.

How tags are assigned now (`pipeline/src/tags.ts`):

1. The synthesis prompt lists the canonical vocabulary (`CANONICAL_TAGS`) and asks the model
   to choose 3 to 5 from it and nothing else.
2. `governTags(tags, title)` post-processes whatever comes back: lowercase and hyphenate,
   collapse trivial plural/singular variants, map `TAG_SYNONYMS` onto canonical forms
   (`agents` -> `ai-agents`, `evaluation` -> `evals`, `open-weights` -> `open-source-ai`, ...),
   de-duplicate, keep every canonical tag, **drop anything not in the vocabulary**
   (`MAX_NEW_TAGS_PER_POST = 0`), and cap at `MAX_TAGS = 5`.
3. New concepts enter the vocabulary only by editing `CANONICAL_TAGS` in a reviewed commit.
   A tag invented at publish time would exist on one post and never be offered to later runs
   (the vocabulary is a static list), which is exactly the one-off pattern this replaces. If
   `MAX_NEW_TAGS_PER_POST` is ever raised, `isAcceptableNewTag()` still rejects headline-like
   tags (over `MAX_TAG_WORDS = 3` words, under 3 or over 32 characters, numeric, or a fragment
   of the post title).
4. `withCanonicalTags()` (selection.ts) then adds the hub tag when a family alias is present,
   and run.ts adds `digital-assets` / `marketing-ops` / `deep-dive` where sources or tier
   require. Those hub tags are canonical, so they pass governance unchanged.

Adding to the vocabulary: append to `CANONICAL_TAGS` only when several published posts would
share the concept; add surface variants to `TAG_SYNONYMS`. `pipeline/test/tags.test.ts` checks
that every synonym points at a canonical tag and that no canonical tag is also a synonym key.

**Historical tags are not rewritten.** Existing post frontmatter and `/blog/tags/` pages keep
their tags; this governs future publication only. A retroactive merge is a separate decision
to be made on Search Console evidence.

### The weekly deep-dive (pillar)

Config: `pipeline/config/deepdive.json`.

```json
{ "enabled": true, "weekday": 2, "minStories": 2, "maxStories": 3, "force": false }
```

On the configured weekday (2 = Tuesday) a **pillar** replaces one flagship slot: 1800–2600
words, multi-source, spoke-linked to 8 related posts, gate bar 31 (vs 30 flagship / 27 note).

Selection rules, in order:
1. Rotate beachheads by `isoWeek % 4`.
2. A beachhead is **eligible** only with ≥ `minStories` stories **and** ≥1 story anchored by
   a *primary* source (`tier === 1 || primary === true`). Commentary can never anchor a
   pillar, no matter how many sources corroborate it — see [DECISIONS.md](DECISIONS.md#d7).
3. If the rotation pick is ineligible, fall back to the **least-recently-covered** eligible
   beachhead (derived from published posts' frontmatter — the repo is the state).
4. If nothing qualifies, **skip** and run a normal day.

Logs `[deepdive] <bh> pillar from N primary stories | <counts>` or
`[deepdive] skipped: ... | <counts>`, where counts read `beachhead:total(Np)`.

`force: true` is a **shadow-only** test override; it can never publish off-schedule.

## Data store

Postgres + pgvector (`STORE_BACKEND=postgres`), schema in `pipeline/db/schema.sql`:

| Table | Purpose |
|---|---|
| `items` | every ingested source id — the exact-dup guard. `markSeen` inserts ids only; the other columns exist for future use. |
| `covered` | published posts + `vector(1536)` embedding. Powers dedup *and* related-posts. ivfflat cosine index. |
| `runs` | per-run JSON report, for observability. |

Dev uses `JSONFileStore` (`STORE_BACKEND=file`) — same interface, a local JSON file.

Apply the schema with `psql "$DATABASE_URL" -f pipeline/db/schema.sql` (idempotent).

## Models

`pipeline/src/config.ts` → `MODELS`. A **different model gates than drafts**, deliberately,
so the review is independent.

| Stage | Model |
|---|---|
| flagship + deep-dive prose | `claude-opus-4-8` (Anthropic) |
| notes | `gpt-5.5` (OpenAI) |
| gate | `gpt-5.5` (OpenAI) |
| triage / alt-text | `deepseek-chat` |
| embeddings | `text-embedding-3-small` |
| images | OpenAI `gpt-image-2.6-sunburst`, fallback `gpt-image-2` until its 2027-02-10 shutdown (`IMAGE_MODELS` in `image-output.ts`; 1200×800 WebP, [D18](DECISIONS.md#d18), [D20](DECISIONS.md#d20)) |

⚠️ **Known wart:** `MODELS.image` says `gemini-3-pro-image`, but `images.ts` calls OpenAI
`IMAGE_MODELS` (Sunburst, then `gpt-image-2`) directly and ignores that config. Likewise `config.IMAGES` is unused —
image count is driven by `{{IMAGE:inline:...}}` placeholders in the prompt output. Harmless
but misleading; fix or delete if you touch that area.

## Deployment & operations

### Site
Vercel builds `master` automatically. Build ~8–10 min at current post count.
**Commits must be authored `Ken Ashe <kenashe@gmail.com>`** or Hobby skips the deploy.

### Video sync
GitHub Actions, `.github/workflows/sync-videos.yml` (template copy `pipeline/ci/sync-videos.yml`,
same PAT rule as below). Every 30 minutes; commits as Ken Ashe only when YouTube changed
something, which triggers the normal Vercel build. Gate: repo variable `VIDEO_SYNC_ENABLED`
(runs only when it is exactly `true`; unset = off). Its own `permissions:` block is all it needs.
Public videos listed in `src/data/video-exclusions.json` stay off the site. Problems open one `video-sync` issue. Runbook:
[docs/video-sync.md](docs/video-sync.md).

### Pipeline
GitHub Actions, `.github/workflows/pipeline.yml`. `pipeline/ci/pipeline.yml` is a template
copy: a fine-grained PAT without `workflows` scope **cannot push to `.github/workflows`**,
so agents edit the template and a human copies it across. If the two differ,
`.github/workflows` is what actually runs.

> ⚠️ **Pending copy:** the template adds a `Test` step (`npm test`) after `Typecheck`. Copy
> `pipeline/ci/pipeline.yml` over `.github/workflows/pipeline.yml` to activate it in CI.

- Gate: repo **variable** `PIPELINE_ENABLED` must equal `true`.
- `schedule` → **live**; `workflow_dispatch` → dropdown, default **shadow**. **Paused since
  2026-11:** the `schedule` block in the workflow file is commented out, so nothing publishes
  daily until Ken approves restoring it.
- Modes: `live` (`npm run run:once`), `shadow` (`run:shadow`), `backfill`.
- Concurrency group `content-pipeline`, no cancel-in-progress.

### Runbook

**Pause everything:** set `PIPELINE_ENABLED` to `false`. No code change, no revert.

**A run failed.** Check the Actions log:
- Failure at *"Set up job"* with "Failed to resolve action download info" = GitHub
  infrastructure, not your code. Check githubstatus.com and wait.
- Failure inside *Run* = read the Telegram error ping or the job log. Nothing is marked
  seen until ingest completes, so a failed run loses nothing — the next run picks the
  stories up.

**A bad post broke the Vercel build.** Content errors surface only at build time (see
[DECISIONS.md](DECISIONS.md#d5)). Fix or delete the offending `.mdx` on `master`; the
sanitizers should prevent recurrence.

**Preview changes safely:** manual dispatch in `shadow` mode → drafts land on the
`pipeline-shadow` branch, force-pushed each run, publishing nothing.

**Rotate a key:** update the secret in Settings → Secrets and variables → Actions. No code
change. For `DATABASE_URL` also confirm pgvector is enabled on the new instance.

**Change run shape** without touching code: `DAILY_FLAGSHIPS`, `DAILY_NOTES_MAX`,
`DEDUP_SIMILARITY`, `CLUSTER_SIMILARITY`, `RELATED_K`, `RELATED_MIN_SIM` are all env vars;
gate thresholds and models are in `config.ts`; feeds in `sources.yaml`; pillar cadence in
`deepdive.json`.

## Testing

`npm test` (repo root) — site rules and the video sync, no install, no network: the content
model (`src/lib/site.test.ts`), the existing data/indexing tests, and
`scripts/sync-videos.test.mjs`, which runs the real sync script against a local stand-in for
YouTube. The Video sync workflow runs the sync tests before every sync.

`cd pipeline && npm test` — Node's built-in runner (`node:test`), no dependencies, no
network, no keys. Covers the pure logic: YAML/MDX escaping (both caused production
outages), slug/tag governance, cosine + related-post selection, clustering/dedup, entity
detection, and the selection/rotation math. CI runs it before every pipeline run.

### Site review refinements (2026-11-07)

- Inner-page titles use the short suffix `– Ken Ashe`; homepage and site-name metadata
  retain the full site title. Explicit social-title overrides remain intact.
- Writing listing thumbnails render reviewed alt descriptions. `thumbnailAlt` in
  `writing.ts` describes an optional alternate composition; article images keep their own
  alt text. Listing order and build counts are unchanged.
- All nine existing static build write-ups use `BuildLayout.astro`, which adds Article,
  WebSite and canonical Person nodes. Ship months are not publication dates, so no dates
  are invented. Only explicitly supplied page images enter the Article node. No new
  collection or content-config changes. Breadcrumbs still come from BaseLayout.
- `/sitemap.xml` permanently redirects to the working `/sitemap-index.xml`. This is a
  convenience alias, not a change to the canonical sitemap or a catch-all 404 redirect.
- The inactive Substack entry is removed from llms.txt. FollowNote supplies X/YouTube
  links below home, build write-ups, essays and dated Digest posts. Both RSS feeds remain.
- The homepage contact panel has a 2.5rem gap above it. Hero, content selection and copy
  are otherwise unchanged. Photo, press strip, email service, sponsorship offer and Digest
  migration remain decisions for Ken; this patch does not implement them.


### Approved follow-up (2026-11-07)

- Ken elected to keep the Digest at its current URLs. No redirects, tag changes, or
  editorial selection changes are introduced.
- The What I bring section includes the existing current portrait (not AI-generated or
  edited). Astro emits 160/320px derivatives with explicit 160x200 display dimensions;
  desktop places it beside the existing paragraph, mobile above it. The top hero is intact.
- /work/ offers an honest sponsored test or build, linked from the homepage contact panel.
  No public prices or reach claims are invented. Scope, rights, budget and factual review
  are explicit; no positive-review promise or automated Digest placement is sold.
- Only the Digest lead image becomes eager/high priority; its dimensions and responsive
  sources remain. Ken rejected reordering the disclosure, image or headline. Inline images
  retain their lazy-loading behavior.
- Email service selection and press highlights are still pending. No signup provider,
  mailing list, sponsor outreach, or press strip is configured by this change.
