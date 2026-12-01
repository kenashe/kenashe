# Video sync

Keeps `/videos/` and the homepage in step with the YouTube channel without anyone editing the site.
Publish, rename, re-thumbnail, delete or privatise a video on YouTube and the site follows.

| Piece | Where | State |
|---|---|---|
| The script | `scripts/sync-videos.mjs` (no dependencies) | Implemented and tested |
| Its tests | `scripts/sync-videos.test.mjs` (18 tests, a stand-in for YouTube) | Pass |
| The archive it maintains | `src/data/videos.json`, `src/assets/videos/*.jpg` | Committed; 16 videos as of 2026-11-29 |
| The exclusion list | `src/data/video-exclusions.json` | Implemented and tested; empty |
| The schedule | `.github/workflows/sync-videos.yml` (mirror: `pipeline/ci/sync-videos.yml`) | In the repository. **Off until `VIDEO_SYNC_ENABLED` is set to `true`.** See "Switching it on" |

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
4. **Checks every archived video the feeds did not mention**: is it still public? See "How it
   decides a video is gone" below.
5. **Removes deleted and private videos, carefully.** A video leaves the site only after YouTube has
   clearly said "deleted" or "private" on **two separate runs at least ten minutes apart**. A
   timeout, a 5xx, a rate limit, a missing feed or an unclear answer never counts. If more than 30% of the archive (and more than two videos)
   looks gone in one run, nothing is removed and the run reports that it needs a look. A removed
   video is marked `status: "removed"` in the archive (its pictures are deleted); if it becomes public
   again it returns by itself.
6. **Refreshes thumbnails** by fingerprint for every listed video, validates each download (a
   truncated file, an error page or YouTube's grey placeholder is rejected) and keeps the last good
   picture on any failure. Shorts also get a **portrait** picture (`<id>-portrait.jpg`).
   With `--all` (once a day) it also re-checks the pictures of videos the feeds no longer list.
7. **Commits only when something changed.** That commit starts the normal Vercel build. A run with
   nothing new commits nothing and builds nothing.

8. **Honours the exclusion list** on every run (see "Keeping a public video off the site").

One record per video id: the archive is a map keyed by id, so a video cannot appear twice, and an
archive that somehow contains a duplicate is repaired on the next run.

## Timing

Asked for every 30 minutes (`7,37 * * * *`), plus `--all` daily at 09:52 UTC. GitHub starts
scheduled runs late and can skip them (see "About the schedule" below), so from a change on YouTube
to the live site is the wait for the next run that actually starts, plus the Vercel build (about
10 minutes). A manual run removes the wait. A removal takes one run longer because it must be confirmed.

## How it decides a video is gone

A video that YouTube's feeds still list is public, and nothing below applies to it. For an older
video the sync asks two questions, the second only when the first is not a plain yes.

| YouTube's embed check (oEmbed) | The video's own page | Result |
|---|---|---|
| 200 | not asked | Public. Kept |
| 401 or 403 | Playable | Public with embedding switched off. **Kept** |
| 401 or 403 | "This video is private" | Private. Removed after a second confirmation |
| 401 or 403 | Unreadable, or a "confirm you're not a bot" page | **Unclear. Kept**, and the run finishes as `attention` |
| 404 or 400 | Playable | Public. Kept |
| 404 or 400 | "This video is unavailable" (YouTube's error page) or "This video is private" | Deleted or private. Removed after a second confirmation |
| 404 or 400 | Unreadable, a sign-in wall, or a "confirm you're not a bot" page | **Unclear. Kept**, and the run finishes as `attention` |
| 5xx, 429, timeout, no answer | not asked | Could not ask. Nothing changes |

**The rule: no answer from the embed check removes a video on its own.** A video counts as gone
only when its own page says so in plain terms (private, or YouTube's "unavailable" error page).
Anything else, after any embed-check answer including 404 and 400, keeps the video, records it as
unclear and finishes the run as `attention`, which opens the "Video sync needs a look" issue. An
unclear answer in the middle of a removal cancels that removal instead of completing it.

The 401/403 answer means "you may not embed this", which YouTube gives both for a private video
and for a public one whose owner switched embedding off.
The cost of being careful: when YouTube will not show the video's page to GitHub's servers, a video
that really was deleted or made private stays on the site until someone looks. The run says so, and the fix
is one line in the exclusion list. With a `YOUTUBE_API_KEY` this question does not arise: the API
states each video's privacy exactly.

Tested with a stand-in for YouTube (tests 8, 9, 10, 11, 16 and 18; test 18 is the regression test
for "404 or 400, then a bot check"), and on real YouTube for a public
video and for an id that does not exist. Not seen on real YouTube: a private video and a video with
embedding off, because none was available to try.

## Keeping a public video off the site

`src/data/video-exclusions.json` is the list of public YouTube videos that should not appear on
the site. Add the video's address (or its id), commit, and it is gone from every page on the next
build. No later sync brings it back, whatever happens to it on YouTube.

```json
[
  "https://www.youtube.com/watch?v=XXXXXXXXXXX",
  { "video": "https://www.youtube.com/shorts/YYYYYYYYYYY", "note": "why, for your own reference" }
]
```

- Either form works: a plain address, or `{ "video": …, "note": … }`. Watch, Shorts and `youtu.be`
  addresses and bare ids are all accepted.
- It works in two places, so it does not depend on the sync: the site leaves a listed video out
  when it builds, and the sync never adds a listed video and marks one it already has as
  `excluded` (deleting its pictures).
- To bring a video back, remove its line. The next sync restores it with its current title and
  pictures.
- A project or essay that points to an excluded video simply shows no video.
- A line that is not a YouTube address or id is reported (a warning in the build log, and the sync
  finishes as `attention`) instead of being silently ignored. If the file is not valid JSON the
  Vercel build fails and the site stays on its last good deployment; fix the file and it builds.
- The sync never writes to this file. It commits only the archive and the thumbnails.

`hide` in `src/data/home.ts` is different: it keeps an item off the homepage only.

## Switching it on (one time, by Ken)

The workflow is deployed. Its operational state is controlled by the repository variable, not this document. It runs only when the repository variable
`VIDEO_SYNC_ENABLED` is exactly `true`. With no variable, or any other value, scheduled runs are
skipped and nothing is committed. This keeps the website launch and the automation separate.

The website is live and checked (December 1, 2026), so only these steps remain. All are done in the
browser at https://github.com/kenashe/kenashe, signed in as the repository's owner.

1. Optional rehearsal: **Actions** → **Video sync** (left column) → **Run workflow** → tick
   **"Report only; commit nothing"** → **Run workflow**. Allowed while the sync is off; it changes
   nothing.
2. **Settings** → **Secrets and variables** → **Actions** → the **Variables** tab →
   **New repository variable**. Name: `VIDEO_SYNC_ENABLED`. Value: `true` (lower case, nothing
   else). **Add variable**. It is a *variable*, not a secret.
3. **Actions** → **Video sync** → **Run workflow** → branch `master`, nothing ticked →
   **Run workflow**. Open the run and read its **Summary**.
4. Watch for two scheduled runs, then for the first run that commits a real change and the Vercel
   deployment that follows it.

**About the schedule.** The workflow asks for a run at :07 and :37 past every hour and once a day
at 09:52 UTC. GitHub does not promise to honour a schedule on time, and on this repository it has
not: in the first 17 hours after the workflow reached `master`, only the daily run started (17
minutes late) and none of the half-hourly ones, and the Digest's daily run used to start six to ten
hours late. Expect gaps. Once the variable is `true`, a manual run (step 3) always works and does
what a half-hourly run does; tick "Also re-check thumbnails of older videos" for the daily one.

### Checking it after switching on

| Check | Where | Expected |
|---|---|---|
| The manual run | Actions → Video sync → the run's Summary | Outcome `ok`; "Removed: none"; "Unclear, left on the site: none"; the count of public videos matches the site |
| What it committed | `master` history | Nothing, or one "videos: …" commit authored by Ken Ashe touching only `src/data/videos.json` and `src/assets/videos/` |
| The deployment | Vercel → Deployments | A production deployment for that commit, assigned to kenashe.ai |
| The site | https://kenashe.ai/videos/ | Same videos as before plus anything new; every picture loads |
| The schedule | Actions → Video sync | Two runs start by themselves and finish green. They may be late or skip slots (see "About the schedule") |
| Nothing flagged | Issues | No open "Video sync needs a look" issue |

If a run finishes as `attention`, read its summary before doing anything: it names each video and
says why. Nothing has been removed in that case.

### Switching it off, and undoing what it did

1. Set `VIDEO_SYNC_ENABLED` to `false`, or delete it. Scheduled runs are skipped from then on.
   Let a run already in progress finish, or cancel it.
2. The site keeps the videos it has. Nothing else is needed to stop.
3. To undo a sync commit: `git revert <commit>` on `master`, authored as Ken Ashe. The archive and
   the pictures are ordinary files, so the revert restores them exactly. Do this only with the
   sync off, or the next run will redo the change.
4. A video wrongly taken off the site comes back by itself on the next run that sees it as public.
   To force it: set its `status` back to `public` in `src/data/videos.json` and remove its
   `removedAt` and `removedReason`, then run `node scripts/sync-videos.mjs --all` to fetch its picture.

**Switch it off before any rollback of the website** (`docs/restoration-2026-12.md` for the look,
`docs/redesign-2026-11.md`, "Rollback", for the redesign itself).

**Nothing else is required.** No API key, no secret, no paid service, and **no change to the
repository's Actions permissions**. The workflow asks for exactly two permissions for itself,
`contents: write` (to commit the archive) and `issues: write` (to open and close its one issue).
GitHub grants a workflow what its own `permissions:` block asks for even when the repository
default is read-only, so that default can stay as it is. The run on the pull request logged its
token as "Contents: write, Issues: write, Metadata: read". `master` has no branch protection that
would refuse the push. If branch protection is added later, the sync's push will need an exception.

Optional:

- **`YOUTUBE_API_KEY` secret** (Settings → Secrets and variables → Actions → New repository secret).
  A YouTube Data API v3 key from Google Cloud (enable "YouTube Data API v3", create an API key,
  restrict it to that API). With it the sync reads both playlists in full instead of the latest 15,
  so it also picks up title and description changes on *older* videos, can tell **unlisted** from
  public (the keyless check cannot: an unlisted video still answers "available"), and knows exactly
  whether a video is private. Cost: about 6 quota units a run, roughly 300 of the free 10,000
  units a day. If the key stops working the sync falls back to the feeds for that run and says so.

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
| `attention` | One of three things, named in the run summary and the issue. Nothing was removed | See below |

`attention` means a person should decide:

- **Many videos looked unavailable at once.** If you really did remove them: Actions → Video sync →
  Run workflow, tick "I really did remove many videos: allow the removal the sync is holding back". Otherwise wait: it clears when YouTube answers normally.
- **YouTube would not say whether a video is still public** (the summary names it). It is still on
  the site. If you made it private, add it to `src/data/video-exclusions.json`. If it is public
  with embedding switched off, allow embedding on YouTube or add a `YOUTUBE_API_KEY`.
- **The exclusion list has a line that is not a video, or cannot be read.** Fix the line.

## Doing things by hand

```sh
npm run sync:videos                 # the ordinary run
node scripts/sync-videos.mjs --all  # also re-check older thumbnails
node scripts/sync-videos.mjs --dry-run   # report only, write nothing
npm test                            # includes the 18 sync tests
```

- **Run it now:** Actions → Video sync → Run workflow (tick "Also re-check thumbnails of older videos" to refresh older thumbnails).
- **Reword a title or description for the site only:** `corrections` in `src/data/home.ts`.
- **Hide a video from the homepage:** `hide` in `src/data/home.ts`. It stays on `/videos/`.
- **Take a video off the site while keeping it public on YouTube:** add it to
  `src/data/video-exclusions.json` (above).
- **Link a video to a project or essay:** add `video: '<YouTube id>'` to the project's record in
  `src/data/builds.ts` or the essay's in `src/data/writing.ts`. The video card then links to it.

## Known limits

- Without an API key: title and description changes on videos older than the latest 15 of their type
  are not seen (use `corrections`), and an unlisted video is treated as public.
- Without an API key, a video YouTube will not answer clearly about (private, or public with
  embedding off) is kept and reported, not removed. See "How it decides a video is gone".
- A video with embedding switched off cannot play inside the site's player. Its card still opens
  it on YouTube.
- YouTube's portrait frame for a Short (`oar2.jpg`) is an automatic frame, not a custom cover. If
  YouTube stops serving it, the Short falls back to its ordinary thumbnail, cropped to portrait.
- Scheduled workflows run only from the default branch, so nothing is scheduled before the merge,
  and after it nothing runs until `VIDEO_SYNC_ENABLED` is `true`.
- GitHub disables scheduled workflows in a repository with no activity for 60 days. Any commit
  re-arms it; so does pressing "Enable workflow".
