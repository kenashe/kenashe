# The original look, restored (December 1, 2026): what it is and how to roll it back

Pull request [#161](https://github.com/kenashe/kenashe/pull/161) (`restore/original-aesthetic`) put
the site's original look back on top of the creator-site redesign's features. It was merged into
`master` on December 1, 2026 as merge commit `67264a0` (first parent `7ce453e`, production before
it) and verified live. The decision is [DECISIONS.md, D24](../DECISIONS.md#d24).

## What production is now

| Part | State |
|---|---|
| Look | The original (production before the redesign, `8b35b45`): warm-dark palette with the amber accent, Bricolage Grotesque / Hanken Grotesk / JetBrains Mono, the `{ ken ashe }` header with a phone menu, grouped footer, `// section` marks, "receipt" project cards |
| Navigation | Projects (`/building/`), Videos, Writing, About. The Digest (paused) and the Newsroom are in the footer |
| Homepage | Text introduction with the approved wording, "Building · 3 of N" receipts, the latest video, more videos, the three most recent pieces of writing, a short personal note with the small portrait. No Digest feed |
| Project cards | Text-only receipts: plain-English `summary`, technology tags, LIVE or SHIPPED, ship date |
| Kept from the redesign | `/videos/` and the video archive and sync, the shared project and writing records, external articles (Forbes), the homepage rules in `src/lib/site-model.ts`, related-video links, analytics at the end of the page |
| Different from the original on purpose | No text under 14px, 44px tap targets, small-screen layout fixes |
| Unchanged by the restoration | Addresses, redirects, metadata, structured data, sitemap, indexing rules, the Digest (paused), the video sync's on/off switch |

Where things live: [AGENTS.md, "The site's look"](../AGENTS.md) and
[ARCHITECTURE.md](../ARCHITECTURE.md). Day-to-day edits: [content-maintenance.md](content-maintenance.md).

The rest of this file is the rollback procedure.

## What a rollback does

It returns the redesign's look (the graphite and mint design launched as `40f9a11`). It does **not**
return the site as it was before the redesign; for that, see "Further back" below.

A rollback changes only how pages look and are laid out. Nothing in #161 migrates or deletes data,
changes an address, a redirect, the sitemap, the page metadata, the structured data, the video
archive or a workflow, so nothing is lost and no automation has to be switched on or off for it.

## Find the merge commit

It is `67264a0`. To find it again:

```sh
git fetch origin
git log --merges --oneline --grep "#161" origin/master     # the merge commit of pull request #161
```

Its first parent is production as it was before the restoration (`7ce453e`).

## Procedure

1. **If the video sync is switched on, switch it off first** (`VIDEO_SYNC_ENABLED` = `false`), so it
   cannot commit to `master` in the middle of the rollback. Let a run in progress finish. Nothing is
   needed if it was never switched on. Switch it back on afterwards only if it was on before.
2. **Fastest: Vercel → the project → Production Deployment tile → "Instant Rollback".** On the Hobby
   plan this reaches only the deployment immediately before the current one, so it returns the
   redesign's look only while #161's merge is the latest production deployment. Check which
   deployment the dialog offers before confirming.

   An Instant Rollback also switches off automatic production deployments: later pushes to `master`
   build but do not go live until a deployment is promoted (Production Deployment tile → Manage →
   choose the deployment → Confirm, or `vercel promote <deployment-url>`). The full explanation is
   in [redesign-2026-11.md, "Rollback"](redesign-2026-11.md#rollback).
3. **Lasting: revert the merge on a branch, through a pull request**, authored as Ken Ashe (D3):

   ```sh
   git fetch origin
   git checkout -b revert/original-look origin/master
   git revert -m 1 67264a0
   # git stops on this file (see below):
   git add docs/restoration-2026-12.md && git revert --continue
   npm test && npm run build
   ```

   Commits made to `master` after the merge stay. If one of them edited a file the restoration
   rewrote (a page, `global.css`, `Header.astro`, `Footer.astro`, `BuildCard.astro`), git reports a
   conflict in that file: keep the later commit's content and the redesign's layout.

   The revert does not touch the project, writing or video records or the video archive, so
   "videos:" commits from the sync never conflict with it. It does touch documentation, because the
   merge carried some:

   - git stops with a conflict on `docs/restoration-2026-12.md` (the merge created this file and it
     has been edited since). Keep the file, as in the commands above.
   - It removes D24 from `DECISIONS.md` and returns the look sections of `AGENTS.md` and
     `ARCHITECTURE.md` to the redesign's. That is correct for a rollback. Afterwards, update the
     first paragraph of `docs/content-maintenance.md`, the status note at the top of
     `docs/redesign-2026-11.md` and the "What production is now" table here, which would then
     describe a look that is no longer live.

   Merge the pull request with a merge commit. If step 2 was used first, promote the new deployment.
4. **Check production** as after any launch: the homepage, `/building/`, `/videos/`, `/writing/`,
   `/about/`, one project page and one essay, on a phone width and a desktop width; then
   `/sitemap-index.xml`, `/robots.txt` and `/rss.xml`.

## Further back: the site before the redesign

Revert both merges, newest first, on one branch: #161's merge, then `40f9a11`
(`git revert -m 1` each). The second revert removes `/videos/`, the video sync workflow and the
shared records; follow [redesign-2026-11.md, "Rollback"](redesign-2026-11.md#rollback) for it,
including switching the sync off first. Read that section before starting: the second revert
conflicts in the documentation written since (`AGENTS.md`, `ARCHITECTURE.md`, `PROJECT.md`, and the
files under `docs/` that the redesign created, including the one that holds those instructions).
Keep the later versions of the documents and correct them afterwards; the site's own files revert
cleanly.

## To bring the restoration back after a rollback

Revert the revert commit (`git revert <revert commit>`), again through a pull request.
