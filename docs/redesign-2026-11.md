# The creator-site redesign (November 2026)

**Production:** the redesign launched on November 30, 2026. PR [#159](https://github.com/kenashe/kenashe/pull/159) was incorporated into [#158](https://github.com/kenashe/kenashe/pull/158); `40f9a11` is the merge commit on `master`, with pre-launch first parent `8b35b45`. The later README edit `7ce453e` did not change the website. Creative review is complete.

> **Status, December 1, 2026.** The redesign's *look* (graphite and mint, portrait introduction,
> light reading surfaces) is no longer in production: the original look was restored on top of it
> ([restoration-2026-12.md](restoration-2026-12.md), D24). Its *features* are all still live: the
> Videos page and sync, the shared records, the homepage rules, external articles, the navigation.
> Read this file as the record of the redesign. Where it describes how pages look, the restoration
> file is current; where it describes records, the sync, checks and SEO, it still applies.

[Content maintenance guide](content-maintenance.md) · [Video sync operations](video-sync.md) · [Design decisions](../DECISIONS.md#d21)

## What changed (as launched on November 30)

| Area | Before | After |
|---|---|---|
| Palette | Warm dark, amber accent | Graphite, soft white, mint. Light reading surfaces; graphite header, introduction and footer |
| Navigation | Building, Writing, About, Newsroom, Digest | Projects (still `/building/`), Videos, Writing, About. No menu button |
| Footer | Explore / About & Press / Social / Legal | Site / Follow / More (Newsroom, Media kit, Digest, Digest topics, Work with me, Lucky Domains) / legal row with both feeds |
| Homepage | Text hero, builds, writing, "What I bring", credentials, hire line, three Digest posts | Introduction with portrait, one featured piece, three projects, three videos, three essays, a short personal note |
| `/building/` | List of "receipt" cards | "Projects": text cards, then "Smaller builds" |
| `/videos/` | Did not exist | Latest video, a row of Shorts in portrait, the other full-length videos |
| `/writing/` | List with thumbnails | Same list, each row with its authorship label |
| `/about/` | Third-person bio, background, links, speaking, credentials | First-person introduction, what you'll find, "How I got here" (chronology corrected), speaking, credentials, the canonical short bio |
| Project and essay pages | Dark theme | Same content and headings, new palette; mint mark or travelling picture at the top; labels at least 14px; "next project" link |
| Digest pages | Dark theme | Same pages, new palette, header and footer. Nothing else |

## How the site is maintained now

| What I do | What updates | When |
|---|---|---|
| Upload, rename, re-thumbnail, delete or privatise a video on YouTube | `/videos/`, the homepage, the video's project or essay link | Next sync (every 30 minutes, once switched on) plus the build |
| Add a video's address to `src/data/video-exclusions.json` | That public video stays off the whole site, and no sync brings it back | Next build |
| Add one record to `src/data/builds.ts` | Projects page, homepage eligibility, next-project links | Next build |
| Add a page file and `link` to that record (optional) | The card links to the write-up | Next build |
| Add `image: { file, alt }` and a file in `src/assets/building/` (optional) | Never needed. Project cards and the "next build" link are text-only; the picture is used only if the project is pinned as the homepage's featured item | Next build |
| Change `title` or `summary` in the record | Every card and list. The page heading stays with its page file | Next build |
| Add an essay to `src/data/writing.ts` and its page | Writing list, homepage (if it is one of the three most recent) | Next build |
| Add an article published elsewhere to `externalArticles` in `src/data/writing.ts` | Homepage recent writing, Writing list, Newsroom Bylines and its structured data, Media Kit's "most recent byline" | Next build |
| Set `featured`, `homeProjects` or `hide` in `src/data/home.ts` (optional) | The homepage only | Next build |
| Add a profile to `SOCIAL` in `src/consts.ts` | Footer; add it to `FOLLOW_ORDER` for the homepage row | Next build |

Nothing on the homepage is positioned by hand. With `home.ts` left alone it shows the newest
full-length video ("Latest video"), the three newest projects with a write-up, three more videos
and the three most recently published pieces of writing (essays here and articles published
elsewhere, by original publication date). Projects and videos never repeat an item or a subject;
recent writing is simply the latest three.

## SEO: before and after

Method. Both sides were built on the same machine with the same toolchain from `master` at
`8b35b45` and from this branch, then compared page by page (`docs/migrations/redesign-2026-11/`:
the tools and the full results). The baseline build was first checked against a crawl of the live
site on 2026-11-30 01:01 UTC (2,141 pages answering 200, all 1,092 redirects answering 308): titles,
descriptions, canonicals, robots, structured data and links were identical on all 2,124 pages. The
only difference was dates shown a day earlier, because this machine is not on UTC; Vercel is.

| | Before | After |
|---|---|---|
| Pages | 2,124 | 2,125 (`/videos/` added, none removed) |
| Addresses changed or redirected | | 0. `vercel.json` is byte-identical (1,092 rules) |
| Indexable pages | 1,602 | 1,603 (`/videos/`) |
| `noindex` pages (thin tag listings) | 522 | The same 522 |
| Sitemap entries | 1,602 | 1,603: 1,399 Digest articles and 165 tag pages on both sides |
| Canonical = own address | 2,124 of 2,124 | 2,125 of 2,125 |
| `robots.txt`, the Writing feed, `llms-full.txt`, sitemap index, IndexNow key | | Byte-identical |
| Digest feed (`/rss.xml`) | | Every item identical. Only the feed's own description changed ("daily" removed, "Publishing is currently paused." added) |
| `llms.txt` | | 2 of 1,417 lines changed (the same correction). The heading and every article line are identical |
| Analytics, Speed Insights, Google and Bing verification | On every page | On every page |
| Internal links that lead nowhere | 0 | 0 |

Of the 2,124 existing pages:

- **Every Digest article (1,399), tag page (687) and topic hub (5): nothing changed** in title,
  description, canonical, robots, Open Graph, structured data or article text.
- **Title changed on 1 page:** `/building/` is "Projects – Ken Ashe" (was "Building – Ken Ashe"),
  and its heading is "Projects". Deliberate, to match the navigation.
- **Description changed on 2 pages:** the autonomous blog write-up now says publishing is paused,
  and the Digest index (`/blog/`) says "Machine-published brief … Publishing is currently paused."
  instead of "Machine-published daily brief …". Its title, canonical, robots and structured-data
  types are unchanged.
- **Structured data changed on 15 pages**, all small: the breadcrumb name "Building" → "Projects"
  on `/building/` and its 12 write-ups; `dateModified` on About; and one essay's image address
  (same picture, see "Known issues").
- **Text changed on 26 pages:** the Disclosure page (two sentences about the Digest, and its "Last
  updated" date); the four rebuilt main pages; on the 12 project pages only the way
  back ("Projects") and the removed decorative "// build" mark, plus the autonomous blog's summary
  and its video; on the 9 essays only the removed "// writing" mark.
- **Homepage title, description and structured data: unchanged**, including the Person record.

Internal linking (the part to watch):

| | Before | After |
|---|---|---|
| Pages linking to `/blog/` (Digest) | 2,123 | 2,124 (footer of every page) |
| Pages linking to `/topics/`, `/newsroom/` | 2,123 each | 2,124 each |
| Clicks from the homepage to `/blog/`, `/topics/`, `/newsroom/` | 1 | 1 |
| Digest articles one click from the homepage | 3 | 0 |
| Digest articles two clicks from the homepage | 1,396 | 1,399 |
| Tag pages, topic hubs: depth | 2–3 | Unchanged |
| Pages linking to `/work/` | 1 (homepage) | 2,124 (footer) |

**What to weigh before deploying.** The Digest keeps a link from every page and its depth, so
crawl paths are intact. Two things did change. First, those links moved from the header to the
footer; search engines may give a footer link a little less weight than a header link. Second, the
homepage no longer links to the three newest Digest articles, so they lose their one homepage link
(they remain linked from `/blog/`, their tags and topic hubs). With publishing paused there are no
new articles that depend on that slot. Neither is expected to move rankings by itself, but they are
the two real changes, so watch Digest impressions in Search Console for the two weeks after launch.

## What was tested

Automated, on the build of this branch:

- `npm test`: 57 tests pass (content rules, approved wording, identity untouched, the final review
  items, 17 video-sync tests).
- The complete production build (`npm run build`): 2,126 pages.
- Browser checks on 40 pages (the 26 redesigned ones and 14 others) in headless Chromium 148 at
  1440, 820, 390 and 320px and headless Firefox 150 at 1440 and 390px: no console errors, no failed
  requests, no dead links, no sideways scrolling, one `h1`, visible focus on every tab stop, works
  with JavaScript off and with outside hosts blocked, no motion when reduced motion is set, layout
  shift 0. On the redesigned pages also: 14px minimum text, AA contrast, 44px targets.
- Video player in both browsers with a stand-in for YouTube: nothing is requested before play; a
  large picture plays in place, a small one opens a viewer; a Short opens a portrait viewer; Escape
  and Close work; focus returns; the YouTube link is always there.
- Journeys with Back in Chromium (desktop and phone size): all 18 navigations arrive, and in the
  final run all 18 ran as a transition carrying only the picture or mint mark that was pressed. (In
  one earlier recorded run, one of the 18 loaded plainly instead.) Firefox: plain page loads.
- The sync script against real YouTube, locally and in GitHub Actions on the pull request. Also, in
  a scratch copy against real YouTube: two real videos put on the exclusion list were taken off,
  stayed off across runs and returned when the list was emptied; an id that does not exist was
  removed only on the second run; an old public video was kept.
- A trial build with 127 Shorts and 89 full-length videos (synthetic copies): `/videos/` lists all
  127 Shorts (6 in the row, 121 under "More Shorts"), the "All 127 Shorts" link lands on them, the
  last card and its picture load, pictures below the first screen load only when reached, and
  nothing scrolls sideways at 1280 or 390px.

Not tested here, and worth five minutes on the preview:

- **Safari and a real iPhone.** WebKit cannot run in the build environment. Nothing Safari-specific
  is used without a fallback, but it has not been seen.
- **Real YouTube playback.** YouTube answers data-centre browsers with "confirm you're not a bot".
- A screen reader.

## Things only Ken can do

1. **Open the preview** (it sits behind Vercel login) and look at it on an iPhone and in Safari.
2. **Approve the merge.** Nothing else is needed for the website launch.
3. **Later, switch the video sync on:** repository variable `VIDEO_SYNC_ENABLED` = `true`
   (Settings → Secrets and variables → Actions → Variables). See "Stage 2" below.
4. Optional: a `YOUTUBE_API_KEY` secret ([video-sync.md](video-sync.md) says what it adds).

**No repository-wide permission change is needed.** The workflow asks for `contents: write` and
`issues: write` for itself, and GitHub grants a workflow what its own `permissions:` block asks for
whatever the repository default is. Seen, not assumed: the run on this pull request logged its
token as "Contents: write, Issues: write, Metadata: read", and the Content Pipeline has long
committed to `master` with the same kind of block. `master` has no branch protection or rulesets
that would stop the push. The repository default can stay read-only. What has not been seen yet is
this workflow actually committing or opening an issue: every run so far was a dry run.

## Deployment

### Stage 1: complete

The production deployment was verified at https://kenashe.ai/. At launch: 19 text-only cards on Projects, 16 videos, 1,603 sitemap entries, 522 unchanged noindex pages and all 1,092 redirects verified. Digest publishing remains paused.

### Stage 2: approved November 30; verify separately

Approval is not proof of activation. Verify the repository variable, one manual write-enabled run, two scheduled runs, and the first genuine update through its live deployment. See the [run checklist](content-maintenance.md#checking-a-sync-run).

The steps, with the exact places to click and what to expect from GitHub's schedule, are in
[video-sync.md, "Switching it on"](video-sync.md#switching-it-on-one-time-by-ken). In short: set
the variable, run the workflow once by hand, watch two scheduled runs, then follow the first
genuine update (a "videos: …" commit that appears on `master` by itself) through its Vercel
deployment to `/videos/`. Until that has happened once, the last step is unverified.

## Rollback

> Since December 1, 2026 the original look is restored on top of this redesign (D24). To undo
> only that, use [restoration-2026-12.md](restoration-2026-12.md). The steps below undo the redesign
> itself and now require reverting the restoration's merge first.

**Always switch the video sync off first.** Otherwise it can commit to `master` in the middle of a
rollback, which starts a new deployment of the very code being rolled back and can collide with
the revert.

1. **Stop the sync:** set `VIDEO_SYNC_ENABLED` to `false` (or delete the variable). In the Actions
   tab, let a "Video sync" run that is already in progress finish, or cancel it. Nothing more is
   needed if the sync was never switched on.
2. **Vercel → the project → Production Deployment tile → "Instant Rollback".** Seconds, no code
   change. On the Hobby plan this reaches only the deployment immediately before the current one.
   Straight after the launch that is the old site. Once anything else has been deployed to
   production (a later commit, or the sync), it is an earlier build of the *new* site, so use
   step 3 instead. Check in the dialog which deployment it offers before confirming.

   **An Instant Rollback also switches off automatic production deployments.** From that moment
   Vercel no longer assigns new builds of `master` to kenashe.ai: every later push, including the
   revert in step 3 and any fix, builds but does **not** go live. The domain stays on the
   rolled-back deployment until this is undone. To restore normal behaviour:

   - Vercel → the project → Production Deployment tile → **Manage** → choose the deployment that
     should be live (for example the build of the revert commit, or of the fix) → **Confirm**; or
     `vercel promote <deployment-url>`.
   - Promoting a deployment is what re-enables automatic assignment of the production domain.
     Afterwards, confirm it: push or re-deploy `master` and check that the new deployment is marked
     "Current" and that https://kenashe.ai/ serves it.

   Do not switch the video sync back on while the project is in the rolled-back state: its commits
   would build and silently not deploy.
3. **Permanent rollback:** after stopping the sync, branch from current `master` and run `git revert -m 1 40f9a11`. Test the result, resolve any conflicts deliberately, and merge the revert. Preserve unrelated later changes (including `7ce453e`); do not blindly revert the whole range after the merge. Review later video commits individually. On Hobby the immediately previous deployment is already a redesign build, so Instant Rollback alone no longer restores the old site. If a rollback has pinned the domain, promote the verified revert deployment as described above, then verify kenashe.ai.
4. **To stop only the video sync and keep the new site:** step 1 by itself. The site keeps the
   videos it has.

Nothing in this change migrates or deletes data, so a rollback loses nothing.

## Refinements after Ken's review (November 30)

A second, focused change on top of the redesign (decision record: [D23](../DECISIONS.md#d23)).

| What | Before | Now |
|---|---|---|
| Homepage "And to read" | Essays in the order of the records, thinned by the no-repeat rule, so the newest essays were skipped when their video was shown above. Articles published elsewhere were not included | The three most recently published pieces, by original publication date, from the same list `/writing/` shows. Articles published elsewhere are included and labelled |
| Articles published elsewhere | Hand-written markup in the Newsroom | Records in `src/data/writing.ts` ([how to add one](external-articles.md)) feeding the homepage, `/writing/`, Newsroom Bylines and its structured data |
| Hero name on wide screens | Sized from the window only; from about 1,500px wide it outgrew its column and reached the portrait at 1,680px and wider | Sized from its own column. At least 94px from the portrait at every width from 641 to 5,120px and at browser zoom from 50% to 300%. Phone layout unchanged |
| Project cards | Borrowed the thumbnail of the related video | **Text-only, every card, everywhere** (homepage, `/building/`, "Smaller builds"): Ken's final correction. The card component cannot draw a picture. Images stay in the records and on the project pages |
| Video sync: "no such video" (404/400) plus a bot check or unreadable page | Counted as deleted | Unclear: the video stays and the run asks for a look (sync test 18) |
| Video on project pages | Large player on five pages | A one-line "Related video" link on three (AI agent economy, Autonomous SEO agent, Autonomous AI blog). Kept on Returning Your Things (the film is the project) and AI explainer producer (the videos are what the agent produced) |
| Forbes | Council profile link on About | Forbes article in the writing records; Forbes.com author page on About, in the Media Kit and in `personKenAshe.sameAs` |
| Header at 360 to 374px wide | 6px wider than the screen | Fits |

SEO effect, measured against the redesign branch: no page added or removed; titles, descriptions,
canonicals, robots directives and the sitemap are identical on all 2,125 pages. Structured data
changed on 1,429 pages: on 1,426 of them (including every Digest article, because each carries
the Person record) the only difference is the one added `sameAs` line; the other three are About
(`dateModified`), AI agent economy (its `VideoObject` removed with the player) and the Newsroom
(the Forbes byline). Results: `docs/migrations/redesign-2026-11/refinements/`.

The three Lucky Domains Person records were updated in [Lucky Domains PR #6](https://github.com/kenashe/luckydomains/pull/6). All three live records match KenAshe.ai.

## Known issues and open decisions

- **Identity wording.** The visible descriptor is "AI creator and builder" while the page title,
  the meta description and the Person record still say "AI application builder". Deliberate until
  the coordinated identity change across Ken's sites (D9).
  Confirmed by Ken on November 30: keep it as it is for now.
- **The canonical bio sits under "Short bio" on the About page**, word for word. Confirmed by Ken
  on November 30.
- **"Daily" wording, corrected on November 30:** the Digest index (page text and meta description),
  the Disclosure page (two sentences, and its "Last updated" date), `llms.txt` (two lines) and the
  Digest feed's own description in `/rss.xml`. Each now follows the real state of the publishing
  schedule (`src/utils/digest-status.ts`), so it reads "paused" now and returns to "daily" by
  itself if publishing is switched back on. No article, address, canonical, robots rule or sitemap
  entry is involved. The project write-up's history of the daily run is past tense and stays.
- **A video with embedding switched off, or one YouTube will not answer clearly about, stays on the
  site** and the sync asks for a look instead of removing it ([video-sync.md](video-sync.md)).
  Without an API key a video made private can therefore stay listed until that look happens.
- **Page weight.** The homepage is heavier because it now has pictures (about 210 KB → 515 KB on a
  first desktop visit, 435 KB on a phone). Every page carries about 36 KB more font data on a
  first visit: the display font now includes its width axis, used to set large headings slightly
  narrow. Fonts are cached after the first page. Dropping the narrower headings saves it back
  (one import line in `src/styles/global.css`).
- **Embedded players inside existing write-ups** still load from YouTube when the page opens, as
  they did before. Only the new cards wait for a press. Converting them is a small follow-up.
- **Standalone links inside some write-ups** ("View on GitHub →") are under 44px tall, as before.
- **One social image address changed name.** The Burr puzzle essay's social image is the same
  picture as its YouTube thumbnail, byte for byte, so the build keeps one copy and names it after
  the video file. Same image, different file name.
- **Analytics tags moved to the end of the page body.** In the head, the analytics element made
  browsers close the head early and treat every stylesheet as body content (true on the live site
  today). Both scripts load as before; Web Analytics and Speed Insights should be glanced at after
  launch to confirm numbers keep arriving.
- **The picture transition** runs in Chromium-based browsers and recent Safari. A browser may skip
  it (a second quick click, a busy device); the page then simply loads.
- **`/connect/`** has no link pointing at it, before or after. It is the conference card, reached
  by its address or QR code.
- **Seven smaller builds** have no write-up and are listed without links, as agreed.
