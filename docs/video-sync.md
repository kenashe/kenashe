# Video sync

Keeps `/videos/` and the homepage in step with the YouTube channel without anyone editing the site.
Publish, rename, re-thumbnail, delete or privatise a video on YouTube and the site follows.

| Piece | Where | State |
|---|---|---|
| The script | `scripts/sync-videos.mjs` (no dependencies) | Implemented and tested |
| Its tests | `scripts/sync-videos.test.mjs` (15 tests, a stand-in for YouTube) | Pass |
| The archive it maintains | `src/data/videos.json`, `src/assets/videos/*.jpg` | Committed; 16 videos as of 2026-11-29 |
| The schedule | `.github/workflows/sync-videos.yml` (mirror: `pipeline/ci/sync-videos.yml`) | **Needs installing by a person, once.** See "Set-up" |

The site never contacts YouTube when it builds. It reads the committed archive, so if YouTube, the
script or GitHub Actions is down, the site keeps building and serving exactly what it had.

## What it does on each run

1. **Lists the channel's public uploads** from three keyless YouTube feeds: the channel feed, the
   full-length playlist (`UULF…`) and the Shorts playlist (`UUSH…`). Each lists the latest 15, so a
   run sees up to 15 full-length videos and 15 Shorts.
2. **Adds new videos; updates titles and descriptions** of the ones the feeds list.
3. **Sorts Shorts from full-length videos** by which of YouTube's playlists a video is in. If the
   playlists are unavailable it falls back to the link in the channel feed, then to asking
   `youtube.com/shorts/<id>` (a Short answers; a full-length video redirects).
4. **Checks every archived video the feeds did not mention**: is it still public? (YouTube's oEmbed
   endpoint: 200 = available, 401/403 = private, 400/404 = deleted.)
5. **Removes deleted and private videos, carefully.** A video leaves the site only after YouTube has
   said "not available" on **two separate runs at least ten minutes apart**. A timeout, a 5xx, a rate
   limit or a missing feed never counts. If more than 30% of the archive (and more than two videos)
   looks gone in one run, nothing is removed and the run reports that it needs a look. A removed
   video is marked `status: "removed"` in the archive (its pictures are deleted); if it becomes public
   again it returns by itself.
6. **Refreshes thumbnails** by fingerprint for every listed video, validates each download (a
   truncated file, an error page or YouTube's grey placeholder is rejected) and keeps the last good
   picture on any failure. Shorts also get a **portrait** picture (`<id>-portrait.jpg`).
   With `--all` (once a day) it also re-checks the pictures of videos the feeds no longer list.
7. **Commits only when something changed.** That commit starts the normal Vercel build. A run with
   nothing new commits nothing and builds nothing.

One record per video id: the archive is a map keyed by id, so a video cannot appear twice, and an
archive that somehow contains a duplicate is repaired on the next run.

## Timing

Every 30 minutes (`7,37 * * * *`), plus `--all` daily at 09:52 UTC. GitHub's scheduler can run a few
minutes late under load. From a change on YouTube to the live site: up to ~30 minutes for the sync,
plus the Vercel build (about 10 minutes). A removal takes one run longer because it must be confirmed.

## Set-up (one time, by Ken)

1. **Install the workflow.** Agent tokens cannot write to `.github/workflows`. If
   `.github/workflows/sync-videos.yml` is not in the repository yet, copy `pipeline/ci/sync-videos.yml`
   to that path (GitHub web editor: open the file, copy, "Add file" at the new path, commit to `master`).
2. **Allow it to commit and to open issues.** Settings → Actions → General → Workflow permissions:
   "Read and write permissions". (The Digest pipeline already commits, so this is probably set.)
3. **Nothing else is required.** No API key, no secret, no paid service.

Optional:

- **`YOUTUBE_API_KEY` secret** (Settings → Secrets and variables → Actions → New repository secret).
  A YouTube Data API v3 key from Google Cloud (enable "YouTube Data API v3", create an API key,
  restrict it to that API). With it the sync reads both playlists in full instead of the latest 15,
  so it also picks up title and description changes on *older* videos and can tell **unlisted** from
  public (the keyless check cannot: an unlisted video still answers "available"). Cost: about 6 quota
  units a run, roughly 300 of the free 10,000 units a day. If the key stops working the sync falls
  back to the feeds for that run and says so.
- **`VIDEO_SYNC_ENABLED` variable** set to `false` switches the schedule off with no code change.

## Seeing what it did, and when something is wrong

- **Actions tab → Video sync.** Every run has a summary table: sources, what was added, updated,
  removed, restored, and whether a commit was made.
- **A run that could reach none of its sources is red**, and GitHub emails the workflow owner.
- **A problem that is not a total failure opens one issue**, labelled `video-sync` ("Video sync needs
  a look"), updated at most every six hours and closed automatically by the next clean run.

| Outcome | Meaning | What to do |
|---|---|---|
| `ok` | Everything answered | Nothing |
| `degraded` | One feed (or the API key) did not answer; the others were used | Nothing unless it persists for a day |
| `failed` | No source answered. Nothing was changed | Usually YouTube or GitHub having a moment. If it lasts, run it by hand (below) and read the log |
| `attention` | Many videos looked unavailable at once; nothing was removed | If you really did remove them: Actions → Video sync → Run workflow, tick "allow mass removal". Otherwise wait: it clears by itself when YouTube answers normally again |

## Doing things by hand

```sh
npm run sync:videos                 # the ordinary run
node scripts/sync-videos.mjs --all  # also re-check older thumbnails
node scripts/sync-videos.mjs --dry-run   # report only, write nothing
npm test                            # includes the 15 sync tests
```

- **Run it now:** Actions → Video sync → Run workflow (tick "all" to refresh older thumbnails).
- **Reword a title or description for the site only:** `corrections` in `src/data/home.ts`.
- **Hide a video from the homepage:** `hide` in `src/data/home.ts`. It stays on `/videos/`.
- **Take a video off the site while keeping it public on YouTube:** set `"status": "removed"` on its
  record in `src/data/videos.json`. Note the next sync will restore it if YouTube lists it; for a
  lasting exclusion ask for a `hidden` list (not built: no need has come up).
- **Link a video to a project or essay:** add `video: '<YouTube id>'` to the project's record in
  `src/data/builds.ts` or the essay's in `src/data/writing.ts`. The video card then links to it.

## Known limits

- Without an API key: title and description changes on videos older than the latest 15 of their type
  are not seen (use `corrections`), and an unlisted video is treated as public.
- A video with embedding switched off answers the keyless check like a private one and would be removed.
- YouTube's portrait frame for a Short (`oar2.jpg`) is an automatic frame, not a custom cover. If
  YouTube stops serving it, the Short falls back to its ordinary thumbnail, cropped to portrait.
- Scheduled workflows run only from the default branch, so the schedule starts with the merge.
- GitHub disables scheduled workflows in a repository with no activity for 60 days. Any commit
  re-arms it; so does pressing "Enable workflow".
