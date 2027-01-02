# KenAshe.ai editorial upkeep

## What's in progress

Edit `src/data/working-on.ts`. The homepage uses the file order. Each note has a title, status and short summary; `related` is optional and should point to a real project page. Omit it for private or unpublished work. Remove a note when it no longer belongs on the active list; publish the finished result through the existing project workflow (`src/data/builds.ts` and a write-up in `src/pages/building/` where warranted). Don't move dates or rewrite past evidence to match new positioning.

## Feature a published YouTube trailer

1. Publish it on YouTube and let the existing sync import it. Check the video ID in `src/data/videos.json` and `/videos/`. No separate homepage upload is needed.
2. In `src/data/home.ts`, set `featured: 'video:YOUR_YOUTUBE_ID'`. Keep `featured: null` to use the latest eligible full-length video automatically.
3. Preview before merging. Confirm the trailer plays and does not appear again under Recent Videos. To unpin, set the value back to `null`. An unknown ID falls back to the automatic selection with a warning.

## Project write-ups

Use these prompts selectively rather than imposing them as headings: What did I want to do, and why? What did I know beforehand? What did I try, where did AI help, and where did I struggle? What did it cost in time and money (only when documented)? What happened? What would I change, and would I try it again? Keep limits, no-results and retired experiments visible. Distinguish a test run from real usage, and internal experiments from client delivery.
