# The creator-site redesign (November 2026)

The approved "Round 5" design, built into this codebase on the branch `redesign/creator-site`.
This page is the record: what changed, how the site is maintained now, the before/after SEO
comparison, what was tested, and how to deploy it and roll it back.

Decisions behind it: [DECISIONS.md D21 and D22](../DECISIONS.md#d21). Video sync: [video-sync.md](video-sync.md).

## What changed

| Area | Before | After |
|---|---|---|
| Palette | Warm dark, amber accent | Graphite, soft white, mint. Light reading surfaces; graphite header, introduction and footer |
| Navigation | Building, Writing, About, Newsroom, Digest | Projects (still `/building/`), Videos, Writing, About. No menu button |
| Footer | Explore / About & Press / Social / Legal | Site / Follow / More (Newsroom, Media kit, Digest, Digest topics, Work with me, Lucky Domains) / legal row with both feeds |
| Homepage | Text hero, builds, writing, "What I bring", credentials, hire line, three Digest posts | Introduction with portrait, one featured piece, three projects, three videos, three essays, a short personal note |
| `/building/` | List of "receipt" cards | "Projects": picture cards and text cards, then "Smaller builds" |
| `/videos/` | Did not exist | Latest video, a row of Shorts in portrait, the other full-length videos |
| `/writing/` | List with thumbnails | Same list, each row with its authorship label |
| `/about/` | Third-person bio, background, links, speaking, credentials | First-person introduction, what you'll find, "How I got here" (chronology corrected), speaking, credentials, the canonical short bio |
| Project and essay pages | Dark theme | Same content and headings, new palette; mint mark or travelling picture at the top; labels at least 14px; "next project" link |
| Digest pages | Dark theme | Same pages, new palette, header and footer. Nothing else |

## How the site is maintained now

| What I do | What updates | When |
|---|---|---|
| Upload, rename, re-thumbnail, delete or privatise a video on YouTube | `/videos/`, the homepage, the video's project or essay link | Next sync (every 30 minutes) plus the build |
| Add one record to `src/data/builds.ts` | Projects page, homepage eligibility, next-project links | Next build |
| Add a page file and `link` to that record (optional) | The card links to the write-up | Next build |
| Add `image: { file, alt }` and a file in `src/assets/building/` (optional) | The card and homepage show the picture | Next build |
| Change `title` or `summary` in the record | Every card and list. The page heading stays with its page file | Next build |
| Add an essay to `src/data/writing.ts` and its page | Writing list, homepage | Next build |
| Set `featured`, `homeProjects` or `hide` in `src/data/home.ts` (optional) | The homepage only | Next build |
| Add a profile to `SOCIAL` in `src/consts.ts` | Footer; add it to `FOLLOW_ORDER` for the homepage row | Next build |

Nothing on the homepage is positioned by hand. With `home.ts` left alone it shows the newest
full-length video ("Latest video"), the three newest projects with a write-up, three more videos
and the three newest essays, never repeating an item or a subject.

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
| `robots.txt`, both RSS feeds, `llms.txt`, `llms-full.txt`, sitemap index, IndexNow key | | Byte-identical |
| Analytics, Speed Insights, Google and Bing verification | On every page | On every page |
| Internal links that lead nowhere | 0 | 0 |

Of the 2,124 existing pages:

- **Every Digest article (1,399), tag page (687) and topic hub (5): nothing changed** in title,
  description, canonical, robots, Open Graph, structured data or article text.
- **Title changed on 1 page:** `/building/` is "Projects – Ken Ashe" (was "Building – Ken Ashe"),
  and its heading is "Projects". Deliberate, to match the navigation.
- **Description changed on 1 page:** the autonomous blog write-up now says publishing is paused.
- **Structured data changed on 15 pages**, all small: the breadcrumb name "Building" → "Projects"
  on `/building/` and its 12 write-ups; `dateModified` on About; and one essay's image address
  (same picture, see "Known issues").
- **Text changed on 25 pages:** the four rebuilt main pages; on the 12 project pages only the way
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

- `npm test`: 51 tests pass (content rules, approved wording, identity untouched, 15 video-sync tests).
- The complete production build (`npm run build`): 2,126 pages.
- Browser checks on 40 pages (the 26 redesigned ones and 14 others) in headless Chromium 148 at
  1440, 820, 390 and 320px and headless Firefox 150 at 1440 and 390px: no console errors, no failed
  requests, no dead links, no sideways scrolling, one `h1`, visible focus on every tab stop, works
  with JavaScript off and with outside hosts blocked, no motion when reduced motion is set, layout
  shift 0. On the redesigned pages also: 14px minimum text, AA contrast, 44px targets.
- Video player in both browsers with a stand-in for YouTube: nothing is requested before play; a
  large picture plays in place, a small one opens a viewer; a Short opens a portrait viewer; Escape
  and Close work; focus returns; the YouTube link is always there.
- Journeys with Back in Chromium (desktop and phone size): all 18 navigations arrive. They ran as a
  transition carrying only the picture or mint mark that was pressed on 18 of 18 at each size, and
  on 17 of 18 while the screen was being recorded (one loaded plainly). Firefox: plain page loads.
- The sync script against real YouTube, locally and in GitHub Actions on the pull request.

Not tested here, and worth five minutes on the preview:

- **Safari and a real iPhone.** WebKit cannot run in the build environment. Nothing Safari-specific
  is used without a fallback, but it has not been seen.
- **Real YouTube playback.** YouTube answers data-centre browsers with "confirm you're not a bot".
- A screen reader.

## Things only Ken can do

1. **Open the preview** (it sits behind Vercel login) and look at it on an iPhone and in Safari.
2. **Workflow permissions:** Settings → Actions → General → Workflow permissions → "Read and write
   permissions", so the sync can commit and open an issue. Probably already set for the pipeline.
3. Optional: a `YOUTUBE_API_KEY` secret ([video-sync.md](video-sync.md) says what it adds).
4. After the merge: Actions → Video sync → "Run workflow" once, to see the first real run.

## Deployment and rollback

Deploy (only on Ken's word):

1. Check the preview. Mark the pull request "Ready for review".
2. Merge it into `master` with a merge commit (so one revert undoes all of it). Vercel builds
   `master` as usual; expect the normal build time, since neither `src/content.config.ts` nor
   `astro.config.mjs` changed (D15).
3. When the deployment is live, check: the homepage, `/videos/`, one Digest article, `/sitemap-0.xml`
   contains `/videos/` and 1,603 addresses, `/robots.txt` unchanged.
4. Run the Video sync workflow once by hand and read its summary. It then runs every 30 minutes.
5. In Search Console and Bing Webmaster Tools nothing needs submitting: the sitemap address is the
   same. Optionally inspect `/videos/` and request indexing.

Roll back, fastest first:

1. **Vercel → Deployments → the previous production deployment → "Instant Rollback".** Seconds, no
   code change. The site is back exactly as it was. (New commits to `master` will deploy again, so
   follow with step 2 if the rollback should last.)
2. **Revert the merge commit** on `master` (`git revert -m 1 <merge>`), authored as Ken Ashe (D3).
   Everything returns, including the old navigation. `/videos/` would then answer 404; it is new,
   so nothing else points at it.
3. **Stop only the video sync:** repository variable `VIDEO_SYNC_ENABLED=false`. The site keeps the
   videos it has.

Nothing in this change migrates or deletes data, so a rollback loses nothing.

## Known issues and open decisions

- **Identity wording.** The visible descriptor is "AI creator and builder" while the page title,
  the meta description and the Person record still say "AI application builder". Deliberate until
  the coordinated identity change across Ken's sites (D9).
- **The canonical bio moved down the About page** (under "Short bio", word for word). The earlier
  rule was "first paragraph after the heading". Say if it should go back to the top.
- **Other places still describe the Digest as daily:** the `/blog/` introduction and meta
  description, `/disclosure/`, `llms.txt`. Left alone because they are Digest and SEO surfaces;
  the project card and write-up summary were corrected.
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
