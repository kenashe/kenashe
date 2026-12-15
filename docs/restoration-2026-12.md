# The original look, restored (December 1, 2026): what it is and how to roll it back

Pull request #161 (`restore/original-aesthetic`) put the site's original look back on top of the
creator-site redesign's features. The decision and what was kept are in
[DECISIONS.md, D24](../DECISIONS.md#d24). This file is the rollback procedure.

## What a rollback does

It returns the redesign's look (the graphite and mint design launched as `40f9a11`). It does **not**
return the site as it was before the redesign; for that, see "Further back" below.

A rollback changes only how pages look and are laid out. Nothing in #161 migrates or deletes data,
changes an address, a redirect, the sitemap, the page metadata, the structured data, the video
archive or a workflow, so nothing is lost and no automation has to be switched on or off for it.

## Find the merge commit

```sh
git log --merges --oneline --grep "#161" master     # the merge commit of pull request #161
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
   git checkout -b revert/original-look master
   git revert -m 1 <merge commit of #161>
   npm test && npm run build
   ```

   Commits made to `master` after the merge stay. If one of them edited a file the restoration
   rewrote (a page, `global.css`, `Header.astro`, `Footer.astro`, `BuildCard.astro`), git reports a
   conflict in that file: keep the later commit's content and the redesign's layout. Content
   records (`src/data/`), the video archive and the docs are not touched by the revert, so "videos:"
   commits from the sync never conflict with it.

   Merge the pull request with a merge commit. If step 2 was used first, promote the new deployment.
4. **Check production** as after any launch: the homepage, `/building/`, `/videos/`, `/writing/`,
   `/about/`, one project page and one essay, on a phone width and a desktop width; then
   `/sitemap-index.xml`, `/robots.txt` and `/rss.xml`.

## Further back: the site before the redesign

Revert both merges, newest first, on one branch: #161's merge, then `40f9a11`
(`git revert -m 1` each). The second revert removes `/videos/`, the video sync workflow and the
shared records; follow [redesign-2026-11.md, "Rollback"](redesign-2026-11.md#rollback) for it,
including switching the sync off first.

## To bring the restoration back after a rollback

Revert the revert commit (`git revert <revert commit>`), again through a pull request.

## Homepage portrait and WebSite name (preview, December 2026)

The homepage displays `HOME_IMAGE` first in the hero, using its stable square WebP URL, explicit
1122 × 1122 dimensions, eager loading and high fetch priority. The lower personal note retains its
copy and links but no longer repeats the portrait. The WebSite node's primary name is `Ken Ashe`
with `KenAshe.ai` as `alternateName`; its ID and relationships and the shared Person node stay
unchanged. Because the WebSite node is shared, the naming correction appears on other pages which
emit that node, without changing their article metadata or indexing rules. Image prominence provides
consistent signals, not a guarantee of Google's choice of search-result thumbnail.
