# Autonomous AI Blog

**Status**: shown on the project page based on the scheduled publishing workflow<br>
**Date**: June 2026  
**Stack**: GitHub Actions, TypeScript, Claude Opus 4.8, GPT-5.5, GPT-Image-2.6 Sunburst, Postgres, pgvector, Vercel, Telegram

An experiment in autonomous AI publishing: a pipeline that read AI sources each day, selected what was worth writing about, wrote and reviewed its own posts, then published only the drafts that passed. Publishing is currently paused.

**Update, August 2026:** the public feed this system publishes is now labeled as the machine-published Digest (/blog/) and is no longer the front door of the site. The system itself remains the exhibit. Publishing can be paused at any time with the `PIPELINE_ENABLED` repository variable.

### The Goal

I wanted a blog that could publish daily analysis of AI news under my real name, without me writing every post and without the output reading like AI slop.

The hard part was never generating text. The hard part was everything around the text: finding the right stories, avoiding rumors, not repeating the same topic on day 30, citing real sources, and knowing when a draft was not good enough to publish.

The test I set was simple: could the site run for months, with no human approval loop, and still remain something I would put my name on?

### What I Built

Version 1 was an n8n workflow: one curated YouTube transcript in, one blog post out. Gemini and GPT-5.5 handled the writing, and a 40-point QA rubric checked the finished draft.

It worked, but it exposed the real problem. The system could only see one source at a time, and it kept a history of covered topics that it never actually consulted. By week three, it was repeating itself.

Version 2 was a ground-up rebuild in TypeScript.

The new pipeline runs every day on GitHub Actions at 13:00 UTC. It ingests roughly 36 sources, including official lab blogs, arXiv, GitHub releases, Hacker News, Reddit, YouTube transcripts, and trade press for the niches I care about.

Every item is embedded, clustered into distinct stories, and checked against a vector memory of everything already published. Only genuinely new stories move forward.

The strongest stories become long-form pieces written by Claude Opus 4.8. The rest become shorter notes written by GPT-5.5. GPT-5.5 then grades every draft against an editorial rubric in a separate review pass, and only passing drafts publish. Failed pieces are saved as drafts instead of being deleted or shipped.

Each published post also receives generated artwork in one of five rotating art directions, structured data for search engines and AI assistants, and semantically related-post links computed from the same embeddings. A Telegram digest tells me what happened each day. Most days, that digest is the only part I read.

### How It Works

The daily loop is:

**ingest → embed → cluster → dedup against memory → rank → select → synthesize → gate → images → publish → digest**

A few pieces do most of the work.

The dedup memory is Postgres with pgvector. Every published post lives there as an embedding, and a new story only survives if it is far enough from what came before.

Selection is not purely merit-based. A few beats I care about get one reserved slot per day, because a tier-two trade story will never outrank an arXiv paper on raw signal. A reserved slot is still not a guaranteed publish. The editorial gate can reject it.

Once a week, the pipeline attempts a deep dive: a 2,000-plus-word pillar piece that is only allowed to anchor on primary sources, links out to its most related existing posts, and has to clear a higher bar than daily notes. If the week’s material is too thin, it skips rather than shipping filler.

The entire system is controlled by one repo variable, so I can pause publishing with a settings change instead of a code revert.

### Editorial Review

Every draft is graded in a separate pass by a reviewer that sees only the title and the draft. The reviewer is GPT-5.5. Flagship pieces and weekly deep dives are written by Claude Opus 4.8, so for those the reviewer is a different model from the writer. Daily notes are written by GPT-5.5, so for those the reviewer is the same model as the writer, running as a separate pass with its own instructions.

The reviewer scores four things from 1 to 10: originality, voice match, factual defensibility, and reader value. A daily note needs 27 out of 40 to publish, a flagship needs 30, and a weekly deep dive needs 31.

The score is only half of the decision. The reviewer also lists critical fails, and a single one sends the piece to drafts whatever it scored. Examples: hiding the primary source, a thin summary of one source dressed up as analysis, fabricated statistics or claims, a title the body contradicts, or price predictions and investment advice in posts about crypto and digital assets.

No person approves a post before it publishes. That is the experiment, and it is also its main limit.

### Transparency

The Digest is labeled as machine-published everywhere it appears.

Every post opens with a note saying it was written and published by an autonomous system I built, that I am the publisher, and that I am accountable for it. The byline reads “KenAshe Digest (automated) · Ken Ashe, publisher.” The structured data says the same thing: the automated system is the author, and I am the publisher.

Posts name the sources they are based on, and since July 2026 those sources are also recorded with each post and published in its structured data. The [disclosure page](/disclosure/) explains what is written by me, what is written by the system, and how corrections work.

### Results So Far

As of November 25, 2026, the repository holds 1,610 Digest posts dated from May 14, 2026. Of those, 1,399 are published and 211 were held back as drafts.

I also measure whether any of this gets found. Once a month, 12 fixed, unbranded search queries are run against a retrieval engine, and the run records whether kenashe.ai appears in the top 25 results. It appeared for 1 of 12 queries in August, 1 in September, 2 in October, and 1 in November 2026. The queries are frozen so the trend cannot be flattered by rewording them.

An AI-assisted news site has cited the Digest as a source. I wrote about what that does and does not prove in [My automated blog got cited](/writing/my-automated-blog-got-cited/).

**Update, November 25, 2026: search visibility fell sharply.** Google Search Console recorded 4,460 impressions and 52 clicks for kenashe.ai from November 13 to 16. From November 20 to 23 it recorded 112 impressions and 3 clicks. That is about 97.5% fewer impressions and about 94.2% fewer clicks. The decline began on November 20, while Google’s November 2026 core update was rolling out.

**What is confirmed.** Several automated articles that had been indexed, and one original tutorial, were later found to be no longer indexed. A technical investigation found no obvious technical fault that explains the decline. The technical audit counted 2,086 of the 2,124 sitemap URLs, about 98%, as Digest posts or tag pages.

**What is not confirmed.** Google has not said why. My working hypothesis is that its systems reassessed the site as a whole, and that the volume of automated pages next to a small amount of original work was a factor. That is a hypothesis. I am not claiming that Google penalized the site for publishing AI-generated content, and I have no evidence that it did.

**November 25, 2026:** I initially excluded the Digest and its archives from search indexing. That was a response to the drop, not evidence that exclusion improves rankings.

**November 26, 2026: discovery across platforms.** The revised policy restores eligibility for published articles, the blog landing page, the tag directory and topic hubs. Only individual tag listings with fewer than three published articles get `noindex, follow` and leave the sitemap. The cutoff measures archive breadth, not article quality. The project page describes this as a proposal in preview and as implemented on production. Search traffic and AI citations are separate outcomes; eligibility guarantees neither. The historical archive is public, and this decision does not restart publishing.

### Limitations

**Most posts respond to a single source.** Of the 1,143 published posts that record their sources, 1,043 cite exactly one. The gate rejects thin summaries, but a commentary on one paper or one announcement is still a commentary on one source.

**The reviewer is a model.** It catches a lot. It is not a person reading the piece, and I do not read posts before they publish.

**Volume outweighs everything else on the site.** About ten posts a day adds up to 1,399 machine-written posts next to nine essays I directed myself. That is why I chose to present the Digest as an experiment rather than a search-driven publication.

### What Broke & What I Learned

Plenty broke. The recurring theme was that the model was almost never the problem. The plumbing was.

**Feed text is hostile input.** Titles from academic feeds carry LaTeX and characters that can break the formats they are written into. One post took the production site down at build time. Everything the pipeline ingests is now sanitized as untrusted input, and there are regression tests for the exact failures.

**Silent failure is the dangerous kind.** At one point the pipeline was committing posts successfully and the site simply never updated, because the hosting platform quietly skipped deploys from commit authors it did not recognize. Another time, a selection path skipped every week without explaining why. The fix both times was the same: log the inputs to every silent decision, and make the daily digest say what did not happen, not just what did.

**Verify access, not existence.** I once swapped in a newly released model whose ID was real and documented. My account did not have access yet. The next run published zero posts. Every risky change now goes through shadow mode, which runs the full pipeline and publishes nothing.

**Quality is a selection problem before it is a writing problem.** Early deep dives kept failing the editorial gate for building confidently on rumors. No amount of prompt engineering fixed it, because the problem was upstream: the pipeline was choosing commentary-heavy stories to go deep on. Requiring a primary source before a pillar can even be attempted fixed in one change what three prompt revisions could not.

**The gate has to be independent.** The reviewer runs as a separate pass and reads only the draft. For flagship pieces it is also a different model than the writer. For daily notes it is the same model, which is a weaker check. When posts kept failing for vague sourcing, the durable fix was to tell the writer the standard it would be judged against. The pass rate nearly doubled, and every post now names its primary source.

### Outcome

The Autonomous AI Blog launched in June 2026. When scheduled publishing is paused, the historical archive remains publicly accessible and the underlying application and publishing pipeline are preserved.

During its daily run, the system typically published roughly ten posts, each sourced, illustrated, deduplicated and reviewed automatically. On most days, my involvement was limited to reviewing the Telegram digest. Pieces that did not pass were saved as drafts.

The system has survived model outages, feed rate limits, a GitHub Actions outage, and its own bugs while keeping the daily cadence intact.

The repository contains the architecture and decision log needed to support a future handoff to another engineer or agent.

Related: [The digest is the system. Building is the work.](https://kenashe.ai/writing/the-digest-is-the-system/)
