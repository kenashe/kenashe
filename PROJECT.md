# kenashe.ai — project guide

**December 2026:** The automated Digest, its RSS/full-text feeds, and its GitHub
Actions publishing workflow are retired. The remaining pipeline notes below are
historical; do not re-enable publishing. `/blog/*` returns HTTP 410 in production.

The site at **[kenashe.ai](https://kenashe.ai)** and the preserved source for its retired automated publishing experiment.

> This repository doubles as the GitHub **profile** repo for `kenashe`, so the root
> `README.md` is the profile page. **This file is the project entry point.**

**Companion docs:** [ARCHITECTURE.md](ARCHITECTURE.md) · [PRODUCT.md](PRODUCT.md) ·
[DECISIONS.md](DECISIONS.md) · [DATA_SOURCES.md](DATA_SOURCES.md) · [AGENTS.md](AGENTS.md)

---

## What this is

Two things in one repo:

| | |
|---|---|
| **The site** (`src/`) | Astro 6 + Tailwind 4 + MDX, statically built, deployed on Vercel. Ken's brand surfaces (home, Building, Writing, hubs); the retired archive is not part of the build. |
| **Retired pipeline** (`pipeline/`) | Historical TypeScript job that ran daily on GitHub Actions: it read ~36 AI feeds, clustered and deduplicated stories, wrote and reviewed posts, generated images, and committed the results for deployment. |

See the [retirement record](docs/migrations/digest-retirement/README.md) for the preserved archive and URL handling.

## Prerequisites

- **Node >= 22.12** (both packages; the pipeline relies on native TS type-stripping)
- **Postgres with pgvector** was used by the retired pipeline. Not needed for the site.
- API keys — see [`pipeline/.env.example`](pipeline/.env.example). None needed for the
  degraded dev paths below.

## Local development

### The site

```sh
npm install
npm run dev        # http://localhost:4321
npm run build      # production build — run this before pushing site changes
```

`npm run build` is the only real check on `.astro` files. **Always run it before pushing**;
a broken content file fails the Vercel build and takes the site's newest deploy with it.

### The retired pipeline (local reference only)

```sh
cd pipeline && npm install
npm run typecheck      # tsc --noEmit
npm test               # unit tests (node:test, no keys or network needed)
npm run core:demo      # dedup/cluster core against the live corpus, no keys
npm run run:shadow     # full dry run: file store, no publishing
```

`run:shadow` degrades gracefully without keys — connectors that need them return nothing,
images are skipped, and nothing is committed.

## Publishing

The Digest has no production schedule or manual dispatch. Do not restore its workflow. The original writing and project pages ship with the site, and the YouTube sync remains separate.

## Deployment

The site auto-deploys from `master` via Vercel's GitHub integration — no deploy step to run.

> **Critical:** this is a Vercel **Hobby** project, so a commit whose author is not a
> collaborator is **not deployed**. Every automated commit must be authored as
> `Ken Ashe <kenashe@gmail.com>`. See [DECISIONS.md](DECISIONS.md#d3). Getting this wrong
> looks like "the pipeline ran and committed but the site never changed."

## Repo layout

```
src/                     Astro site
  pages/                 routes (writing, topic hubs, building, llms.txt, robots.txt)
  data/                  builds.ts (projects), writing.ts (essays), videos.json (synced),
                         home.ts (homepage choices), topics, schema.ts (canonical entities)
  lib/                   site-model.ts (what the homepage shows, tested), site.ts, images.ts
  components/site/       cards, player and follow row of the 2026-11 creator-site design
pipeline/
  src/                   the job (see ARCHITECTURE.md for the stage map)
  config/sources.yaml    the feed registry
  config/deepdive.json   weekly pillar schedule/tuning
  db/schema.sql          Postgres + pgvector schema
  test/                  unit tests
measurement/             monthly answer-engine visibility check (frozen queries + results)
scripts/sync-videos.mjs  YouTube → src/data/videos.json + src/assets/videos/ (docs/video-sync.md)
.github/workflows/       the monthly visibility check and video sync
```

## Where knowledge lives

| Question | File |
|---|---|
| How does it work? | [ARCHITECTURE.md](ARCHITECTURE.md) |
| What is it for, and what's the editorial line? | [PRODUCT.md](PRODUCT.md) |
| Why is it built this way? What broke before? | [DECISIONS.md](DECISIONS.md) |
| What feeds it, and what are their quirks? | [DATA_SOURCES.md](DATA_SOURCES.md) |
| I'm an AI agent picking this up | [AGENTS.md](AGENTS.md) |
| How do videos get onto the site? | [docs/video-sync.md](docs/video-sync.md) |
| What did the 2026-11 redesign change, and how do I roll it back? | [docs/redesign-2026-11.md](docs/redesign-2026-11.md) |
