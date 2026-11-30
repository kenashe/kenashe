# Maintaining KenAshe.ai

The redesign is live. For content edits, use a branch and a pull request, run `npm test` and `npm run build`, check the preview, then merge the approved change to `master`. Vercel publishes the build. The automated Digest is separate and remains paused.

| I want to… | What to do | What happens on the site |
|---|---|---|
| Publish a YouTube video | Publish it publicly on Ken's channel. Once **Video sync** is enabled, there is no site edit. | The next successful scheduled check (normally twice per hour, not an exact deadline) picks up new full-length videos and Shorts. A changed archive or thumbnail gets a `videos:` commit; a successful Vercel deployment makes it visible. No file change means no sync commit. The newest full-length video is eligible for the homepage feature; Shorts stay in the Shorts list. |
| Add a project | Copy a similar record in `src/data/builds.ts`; set `title`, `status`, `dek`, `stack`, and the ship date. For a write-up, create `src/pages/building/<slug>.astro` and set `link` to `/building/<slug>/`. Add `video` only when a video actually relates to it. | Without a write-up it can appear under Smaller builds. Every listing card is text-only. No artwork is required. |
| Publish my own article | Add an `essays` record in `src/data/writing.ts` with `slug`, `title`, display `date`, original ISO `published`, `dek`, and the correct authorship label. Copy a similar essay page under `src/pages/writing/` and have it read the matching record. | It gets a permanent `/writing/<slug>/` page and a Writing entry. The three newest eligible pieces appear on the homepage. Keep `published` unchanged on later edits. |
| Add an externally published byline | Add one `externalArticles` record in `src/data/writing.ts`: title, direct URL, publication, site, original date and an original description. See [the template](external-articles.md) for `via`, republications and Newsroom-only items. | It links directly to the publication and feeds Writing, homepage selection, Newsroom Bylines and the Media Kit. No local article page. |
| Exclude a video | Add its 11-character ID or YouTube URL as a string in the JSON array in `src/data/video-exclusions.json`. Commit that file; do not delete its archive record. | The next site build hides it, and later syncs honour the exclusion. Remove that entry to allow it again. |
| Stop synchronization | In **kenashe/kenashe → Settings → Secrets and variables → Actions → Variables**, set `VIDEO_SYNC_ENABLED` to `false` or delete it. Cancel or let any in-flight Video sync job finish. | Future scheduled write jobs are skipped. Existing videos remain on the site. Do not change `PIPELINE_ENABLED` or the Digest workflow. |

## Verify a run

Open **Actions → Video sync → Summary**. A green *skipped* job is not proof of a sync. For an unchanged run, verify that the Sync step ran, “Commit what changed” was skipped or reported no diff, and no `videos:` commit was made. For a genuine update, match its video ID and change to the commit on `master`, the Vercel production deployment for that exact SHA, and the entry or thumbnail on `/videos/`. Do not manufacture a video update just to prove deployment. Scheduled runs, GitHub write access in use and a genuine deployment are separate checks.

The sync retains historical records, refreshes thumbnails, and keeps and flags videos when an embed lookup returns 400/404 followed by a bot check. See [video sync](video-sync.md) for limits and recovery.
