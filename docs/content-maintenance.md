# Maintaining KenAshe.ai

The site wears its original look again (restored December 1, 2026, [D24](../DECISIONS.md#d24)) and
keeps the records, the Videos page and the video sync added by the November redesign. Everything
below is a change to a record; no page layout needs editing.

**How a change goes live.** Make it on a branch, open a pull request, run `npm test` and
`npm run build`, look at the Vercel preview, then merge to `master`. Vercel publishes `master`.
Commits must be authored as Ken Ashe (`kenashe@gmail.com`), or Vercel's Hobby plan will not deploy
them. The automated Digest is separate and stays paused.

| I want to… | What to do | What happens on the site |
|---|---|---|
| **Add a project** | Add one record to `src/data/builds.ts` (copy a similar one): `title`, `status` (`LIVE` or `SHIPPED`), `summary` (one or two plain-English sentences), `dek` (the technical line), `stack` (the tags), `shippedAt` written as a month and year (`'Dec 2026'`), and optionally `metric`. | A receipt card on Projects (`/building/`). Cards are ordered by ship month, newest first; within a month they follow the file. The card shows the `summary`, the tags, the badge and the ship date, and never a picture. The homepage shows three: the newest with a write-up, unless `homeProjects` in `src/data/home.ts` names others. |
| Give a project a write-up | Create `src/pages/building/<slug>.astro` (copy a similar page; it uses `BuildLayout.astro`) and set `link: '/building/<slug>/'` in the record. `cta` changes the link's label. Set `video: '<YouTube id>'` only when a video is about that project. | The card gains "Read the build →" and the page gets a "next build" link automatically. The `// build` mark comes with the page you copied. For a related-video link on the page, copy a page that has one (`ai-agent-economy.astro` includes `<RelatedVideo />`). |
| **Publish my own article** | Add a record to `essays` in `src/data/writing.ts`: `slug`, `title`, the display `date`, the ISO `published` date, `dek`, the authorship label, and `image: { file, alt }` with the picture in `src/assets/writing/` (every essay needs one, or the build stops). Create `src/pages/writing/<slug>/index.astro` from a similar essay. Full rules: [AGENTS.md](../AGENTS.md), "Publishing a Writing essay". | A permanent page at `/writing/<slug>/`, an entry on Writing, and a place in "Recent Writing" on the homepage while it is one of the three newest. Never change `published` on later edits. |
| **Add an article published elsewhere** | Add one record to `externalArticles` in `src/data/writing.ts`: `title`, `url`, `publication`, `site`, `published`, `dek` in your own words, and `via` where it applies (Forbes Business Council). Template: [external-articles.md](external-articles.md). | An entry on Writing and, while it is one of the three newest, on the homepage, reading "Published in … ↗" and opening the original in a new tab. Also the Newsroom's Bylines, and the Media Kit while it is the newest byline. No local page. |
| **Publish a video** | Publish it publicly on YouTube. Nothing on the site is edited. | Once the sync is switched on, the next run adds it to Videos (`/videos/`) as a full-length video or a Short, with its thumbnail, in a commit named `videos: …` that Vercel deploys. The newest full-length video becomes the homepage's "Latest video". Never edit `src/data/videos.json` by hand. |
| **Keep a video off the site** | Add its address or 11-character id, as a string, to the list in `src/data/video-exclusions.json`, for example `["https://www.youtube.com/watch?v=XXXXXXXXXXX"]`, and merge. | The next build takes it off Videos and the homepage, and no sync brings it back. Its archive record is kept. A player written into a project or essay page is not affected. Remove the entry to show it again; if a sync has run in between, it returns on the next sync. |
| Choose what the homepage shows | Optional: `src/data/home.ts` (`featured`, `homeProjects`, `hide`, and `corrections` to reword a video's title or description). | `featured`, `homeProjects` and `hide` change only the homepage; `corrections` rewords the video everywhere on the site. A choice that cannot be honoured is skipped with a message in the build log. |
| Stop the video sync | **Settings → Secrets and variables → Actions → Variables**: set `VIDEO_SYNC_ENABLED` to `false`, or delete it. | Scheduled runs are skipped. The site keeps the videos it has. Do not touch `PIPELINE_ENABLED` or the Digest workflow. |

## What the video sync guarantees

- **The exclusion list is honoured** on every run and every build.
- **The archive is kept.** A video that leaves YouTube's feeds stays in `src/data/videos.json`; a
  video that is removed or made private is marked, not deleted, and returns by itself if it becomes
  public again.
- **Thumbnails are refreshed** when YouTube serves a new one: on every run for recent videos, once
  a day for older ones. On any failure the previous picture stays.
- **An unclear answer never removes a video.** If YouTube's reply is ambiguous (for example a
  bot check after a 400 or 404), the video stays on the site and the run is flagged for a look.
  A removal needs two confirming runs, and many removals at once are held back.

Details, limits and recovery: [video-sync.md](video-sync.md).

## Checking a sync run

**Actions → Video sync → the run → Summary.** A grey *skipped* run means the sync is switched off.
A green run with nothing to do makes no commit. For a real update, follow it through: the video in
the summary, the `videos: …` commit on `master`, the Vercel production deployment of that commit,
and the entry on `/videos/`.

## If something goes wrong

- The look: [restoration-2026-12.md](restoration-2026-12.md) (roll back to the redesign's look, or
  further).
- The redesign's features: [redesign-2026-11.md](redesign-2026-11.md#rollback).
- The sync: switch it off first, then [video-sync.md](video-sync.md).
